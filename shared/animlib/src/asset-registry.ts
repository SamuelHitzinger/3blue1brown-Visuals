import type { AssetGeometryRef, AssetImageRef, AssetRef, AssetRegistry, AtomsAssetDescriptor, ImageDescriptor, ModelAssetDescriptor, PreparedAtomsInput, PreparedImageInput, PreparedModelInput, ResolvedImage } from './asset-types.js';
import { atomsAssetChains, decodeAtomsAsset, type DecodedAtoms } from './molecular-resources.js';
import { ASSET_LIMITS, assetCheck, freezeAsset, hashAssetBytes, hashAssetContent, validatePreparedModel } from './asset-validation.js';
import {validatePreparedImage} from './image-validation.js';
export interface AssetRegistryOptions { maxBytes?:number; colorPolicy?:'palette'|'source' }
export function createAssetRegistry(inputs:PreparedModelInput[],options?:AssetRegistryOptions):Promise<AssetRegistry<ModelAssetDescriptor>>;
export function createAssetRegistry(inputs:(PreparedModelInput|PreparedImageInput|PreparedAtomsInput)[],options?:AssetRegistryOptions):Promise<AssetRegistry>;
/** Caller-owned immutable registry. Pixels and mesh arrays never enter the scene VM. */
export async function createAssetRegistry(inputs:(PreparedModelInput|PreparedImageInput|PreparedAtomsInput)[],options:AssetRegistryOptions={}):Promise<AssetRegistry> {
  assetCheck(Array.isArray(inputs)&&inputs.length<=ASSET_LIMITS.models,'registry asset limit exceeded');
  const limit=options.maxBytes??ASSET_LIMITS.registryBytes;
  assetCheck(Number.isSafeInteger(limit)&&limit>0&&limit<=ASSET_LIMITS.registryBytes,'invalid registry memory limit');
  assetCheck(options.colorPolicy===undefined||['palette','source'].includes(options.colorPolicy),'invalid host color policy');
  const models=new Map<string,ReturnType<typeof validatePreparedModel>&{hash:string;pins:number}>();
  const images=new Map<string,{image:ResolvedImage;bytes:number;pins:number}>();
  const atoms=new Map<string,{decoded:DecodedAtoms;descriptor:AtomsAssetDescriptor;bytes:number;pins:number}>();
  let decodedBytes=0,leases=0;const ids=new Set<string>();
  // Snapshot ALL caller data before the first await, including later entries.
  const snapshots=inputs.map(input=>{
    assetCheck(input&&!ids.has(input.id),'duplicate asset ID');ids.add(input.id);
    if(input.kind==='atoms') {
      assetCheck(input.version===1&&input.bytes instanceof Uint8Array&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(input.id),'invalid atoms input');
      // The decoder copies every array; later caller edits cannot alter the registry.
      const bytes=new Uint8Array(input.bytes),decoded=decodeAtomsAsset(bytes);decodedBytes+=decoded.count*24;
      assetCheck(decodedBytes<=limit,'registry memory limit exceeded');assetCheck(input.sha256===undefined||/^[a-f0-9]{64}$/.test(input.sha256),'invalid atoms sha256');return {atoms:true as const,id:input.id,bytes,decoded,sha256:input.sha256};
    }
    if(input.kind==='image') {
      assetCheck(options.colorPolicy==='source','source image colors require host colorPolicy source');
      const image=validatePreparedImage(input);decodedBytes+=image.pixels.byteLength;
      assetCheck(decodedBytes<=limit,'registry memory limit exceeded');return image;
    }
    const model=validatePreparedModel(input);decodedBytes+=model.bytes;
    assetCheck(decodedBytes<=limit,'registry memory limit exceeded');return model;
  });
  const order=snapshots.map(entry=>'atoms' in entry?{id:entry.id,kind:'atoms' as const}:'pixels' in entry?{id:entry.id,kind:entry.kind}:{id:entry.model.id,kind:entry.model.kind});
  for(const entry of snapshots) {
    if('atoms' in entry) {
      // Content hash: SHA-256 of the bytes; without SubtleCrypto (insecure contexts) the host-supplied SHA-256 is trusted.
      const hash=globalThis.crypto?.subtle?await hashAssetBytes(entry.bytes as Uint8Array<ArrayBuffer>):entry.sha256;
      assetCheck(hash&&(entry.sha256===undefined||entry.sha256===hash),hash?'atoms asset hash mismatch: '+entry.id:'atoms assets need SubtleCrypto or a sha256: '+entry.id);
      const decoded={...entry.decoded,identity:`aatm:${hash}`};
      const descriptor:AtomsAssetDescriptor={id:entry.id,kind:'atoms',hash,count:decoded.count,bounds:decoded.bounds,chains:atomsAssetChains(decoded)};
      atoms.set(entry.id,{decoded:Object.freeze(decoded),descriptor,bytes:decoded.count*24,pins:0});continue;
    }
    if('pixels' in entry) {
      const {pixels,id,...metadata}=entry,hash=await hashAssetContent({...metadata,pixels:await hashAssetBytes(pixels as Uint8Array<ArrayBuffer>)});
      const image=Object.freeze({id,kind:'image' as const,hash,width:entry.width,height:entry.height,copyPixels:()=>new Uint8Array(pixels)});
      images.set(id,{image,bytes:pixels.byteLength,pins:0});
    } else {
      const {id:_id,...content}=entry.model;models.set(entry.model.id,{...entry,hash:await hashAssetContent(content),pins:0});
    }
  }
  const checkImage=(ref:AssetImageRef)=>{
    const entry=images.get(ref.id);assetCheck(entry&&entry.image.hash===ref.hash,'missing or stale image '+ref.id);return entry;
  };
  for(const entry of models.values())for(const part of entry.model.parts)if(part.imageTexture)checkImage(part.imageTexture.image);
  const catalog=freezeAsset(order.map(input=>{
    if(input.kind==='atoms')return atoms.get(input.id)!.descriptor;
    if(input.kind==='image'){const {copyPixels:_copy,...descriptor}=images.get(input.id)!.image;return descriptor as ImageDescriptor;}
    const entry=models.get(input.id)!;return {...entry.descriptor,hash:entry.hash};
  }));
  assetCheck(JSON.stringify(catalog).length<=ASSET_LIMITS.catalogBytes,'descriptor catalog size limit exceeded');
  return Object.freeze({catalog,
    acquire(refs:readonly AssetRef[]) {
      const allowed=new Map<string,Set<string>>(),imageIds=new Set<string>(),atomIds=new Set<string>();
      for(const ref of refs) {
        if(!('part' in ref)&&atoms.has(ref.id)){assetCheck(atoms.get(ref.id)!.descriptor.hash===ref.hash,'missing or stale atoms '+ref.id);atomIds.add(ref.id);continue;}
        if(!('part' in ref)){checkImage(ref);imageIds.add(ref.id);continue;}
        const entry=models.get(ref.id);assetCheck(entry&&entry.hash===ref.hash,'missing or stale model '+ref.id);
        const mesh=entry.meshes.get(ref.part);assetCheck(mesh,'missing part '+ref.id+'/'+ref.part);
        const parts=allowed.get(ref.id)??new Set<string>();parts.add(ref.part);allowed.set(ref.id,parts);
        if(mesh.imageTexture){checkImage(mesh.imageTexture.image);imageIds.add(mesh.imageTexture.image.id);}
      }
      for(const id of allowed.keys())models.get(id)!.pins++;
      for(const id of imageIds)images.get(id)!.pins++;
      for(const id of atomIds)atoms.get(id)!.pins++;
      leases++;let disposed=false;
      return Object.freeze({
        resolve(ref:AssetGeometryRef) {
          assetCheck(!disposed,'lease is disposed');const entry=models.get(ref.id);
          assetCheck(entry&&entry.hash===ref.hash&&allowed.get(ref.id)?.has(ref.part),'reference not held by lease: '+ref.id+'/'+ref.part);
          return entry.meshes.get(ref.part)!;
        },
        resolveImage(ref:AssetImageRef) {
          assetCheck(!disposed,'lease is disposed');const entry=checkImage(ref);
          assetCheck(imageIds.has(ref.id),'image reference not held by lease: '+ref.id);return entry.image;
        },
        resolveAtoms(ref:AssetImageRef) {
          assetCheck(!disposed,'lease is disposed');const entry=atoms.get(ref.id);
          assetCheck(entry&&entry.descriptor.hash===ref.hash&&atomIds.has(ref.id),'atoms reference not held by lease: '+ref.id);return entry.decoded;
        },
        dispose(){if(disposed)return;disposed=true;leases--;for(const id of allowed.keys())models.get(id)!.pins--;for(const id of imageIds)images.get(id)!.pins--;for(const id of atomIds)atoms.get(id)!.pins--;},
      });
    },
    stats(){return {decodedBytes,pinnedBytes:[...models.values(),...images.values(),...atoms.values()].reduce((sum,e)=>sum+(e.pins?e.bytes:0),0),leases,models:models.size};},
  });
}
