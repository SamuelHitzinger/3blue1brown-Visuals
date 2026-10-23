import type { AssetDescriptor, AssetGeometryRef, AssetImageRef, ModelPartDescriptor, ImageDescriptor, AtomsAssetDescriptor } from './asset-types.js';
import type { Bounds3D } from './types.js';
import {imageBytes,validateImageTexture} from './image-validation.js';
import { ASSET_LIMITS, assetCheck, assetHash, assetId, assetKeys } from './asset-validation.js';

export function validateAssetCatalog(catalog: AssetDescriptor[] = []): void {
  assetCheck(Array.isArray(catalog) && catalog.length <= ASSET_LIMITS.models, 'catalog model limit exceeded');
  const ids=new Set<string>();
  for(const asset of catalog) {
    if(asset.kind==='image') {
      assetKeys(asset,['id','kind','hash','width','height']);assetId(asset.id);assetHash(asset.hash);imageBytes(asset.width,asset.height);
      assetCheck(!ids.has(asset.id),'duplicate catalog asset');ids.add(asset.id);continue;
    }
    if(asset.kind==='atoms') {
      assetKeys(asset,['id','kind','hash','count','bounds','chains']);assetId(asset.id);assetHash(asset.hash);
      assetCheck(!ids.has(asset.id),'duplicate catalog asset');ids.add(asset.id);
      assetCheck(Number.isInteger(asset.count)&&asset.count>0&&asset.count<=4_000_000,'catalog atom count limit exceeded');
      assetCheck(Array.isArray(asset.chains)&&asset.chains.length>0&&asset.chains.length<=4096,'catalog chain limit exceeded');
      const chains=new Set<string>();validBounds(asset.bounds);
      for(const chain of asset.chains) {
        assetKeys(chain,['id','name','kind','atomCount','bounds','residueRange','center','axis']);
        const vec3=(v:unknown)=>Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e6);
        assetCheck(chain.center===undefined||vec3(chain.center),'invalid chain center');
        assetCheck(chain.axis===undefined||!!chain.axis&&typeof chain.axis==='object'&&vec3(chain.axis.center)&&vec3(chain.axis.direction)&&typeof chain.axis.length==='number'&&Number.isFinite(chain.axis.length)&&chain.axis.length>=0&&Array.isArray(chain.axis.path)&&chain.axis.path.length>=2&&chain.axis.path.length<=64&&chain.axis.path.every(vec3),'invalid chain axis');
        assetCheck(chain.residueRange===undefined||Array.isArray(chain.residueRange)&&chain.residueRange.length===2&&chain.residueRange.every(v=>Number.isInteger(v)&&Math.abs(v)<=1e7)&&chain.residueRange[0]<=chain.residueRange[1],'invalid chain residue range');
        assetCheck(typeof chain.id==='string'&&chain.id.length>0&&chain.id.length<=64&&!chains.has(chain.id),'invalid or duplicate catalog chain');chains.add(chain.id);
        assetCheck(chain.name===undefined||typeof chain.name==='string'&&chain.name.length<=128,'invalid chain name');
        assetCheck(['protein','dna','rna','ligand'].includes(chain.kind)&&Number.isInteger(chain.atomCount)&&chain.atomCount>=0,'invalid catalog chain');
        validBounds(chain.bounds);
      }
      continue;
    }
    assetKeys(asset,['id','kind','hash','bounds','parts']); assetId(asset.id); assetHash(asset.hash);
    assetCheck(asset.kind==='model'&&!ids.has(asset.id),'invalid or duplicate catalog asset'); ids.add(asset.id);
    assetCheck(Array.isArray(asset.parts)&&asset.parts.length>0&&asset.parts.length<=ASSET_LIMITS.parts,'catalog part limit exceeded');
    const parts=new Set<string>();
    for(const part of asset.parts) {
      assetKeys(part,['id','vertexCount','triangleCount','bounds','hasUV0','imageTexture']); assetId(part.id);
      if(part.hasUV0!==undefined)assetCheck(part.hasUV0===true,'invalid UV0 descriptor');
      if(part.imageTexture){validateImageTexture(part.imageTexture);assetCheck(part.hasUV0,'image texture requires UV0');catalogImage(part.imageTexture.image,catalog);}
      assetCheck(!parts.has(part.id),'duplicate catalog part'); parts.add(part.id);
      assetCheck(Number.isInteger(part.vertexCount)&&part.vertexCount>0&&part.vertexCount<=ASSET_LIMITS.vertices,'catalog vertex count limit exceeded');
      assetCheck(Number.isInteger(part.triangleCount)&&part.triangleCount>0&&part.triangleCount<=ASSET_LIMITS.triangles,'catalog triangle count limit exceeded');
    }
    for(const bounds of [asset.bounds,...asset.parts.map(part=>part.bounds)]) validBounds(bounds);
  }
  assetCheck(JSON.stringify(catalog).length<=ASSET_LIMITS.catalogBytes,'catalog size limit exceeded');
}
function validBounds(bounds:Bounds3D):void {
  assetCheck(bounds&&typeof bounds==='object','missing catalog bounds'); assetKeys(bounds,['min','max']);
  for(const p of [bounds.min,bounds.max]) assetCheck(Array.isArray(p)&&p.length===3&&p.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e6),'invalid catalog bounds');
  assetCheck(bounds.min.every((v,i)=>v<=bounds.max[i]),'reversed catalog bounds');
}
export function catalogAtoms(ref:AssetImageRef,catalog:AssetDescriptor[]):AtomsAssetDescriptor {
  assetCheck(ref&&typeof ref==='object','invalid atoms reference');assetKeys(ref,['id','hash']);assetId(ref.id);assetHash(ref.hash);
  const asset=catalog.find(a=>a.id===ref.id&&a.hash===ref.hash);
  assetCheck(asset?.kind==='atoms',`missing or stale atoms reference: ${ref.id}`);return asset;
}
export function catalogPart(ref: AssetGeometryRef, catalog: AssetDescriptor[]): ModelPartDescriptor {
  assetCheck(ref&&typeof ref==='object','invalid model reference'); assetKeys(ref,['id','hash','part']); assetId(ref.id);assetId(ref.part);assetHash(ref.hash);
  const asset=catalog.find(a=>a.id===ref.id&&a.hash===ref.hash), part=asset?.kind==='model'?asset.parts.find(p=>p.id===ref.part):undefined;
  assetCheck(part,`missing or stale model reference: ${ref.id}/${ref.part}`); return part;
}
export function catalogImage(ref:AssetImageRef,catalog:AssetDescriptor[]):ImageDescriptor {
  const asset=catalog.find(a=>a.id===ref.id&&a.hash===ref.hash);
  assetCheck(asset?.kind==='image',`missing or stale image reference: ${ref.id}`);return asset;
}
