import type {AssetRegistry,PreparedAtomsInput,PreparedImageInput,PreparedModelInput} from '../src/asset-types.js';
import type {AssetRegistryOptions} from '../src/asset-registry.js';

export function loadModelPackage(manifestPath:string):Promise<PreparedModelInput|PreparedImageInput>;
export function loadAtomsAsset(path:string):Promise<PreparedAtomsInput>;
/** Model/image package manifests and `.aatm` atoms files (ID = file name without extension). */
export function loadAssetRegistry(manifestPaths:string[],options?:AssetRegistryOptions):Promise<AssetRegistry>;
