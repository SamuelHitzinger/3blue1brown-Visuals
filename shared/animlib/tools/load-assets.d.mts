import type {AssetRegistry,PreparedAtomsInput,PreparedImageInput,PreparedModelInput} from '../dist/asset-types.js';
import type {AssetRegistryOptions} from '../dist/asset-registry.js';

export function loadModelPackage(manifestPath:string):Promise<PreparedModelInput|PreparedImageInput>;
export function loadAtomsAsset(path:string):Promise<PreparedAtomsInput>;
/** Model/image package manifests and `.aatm` atoms files (ID = file name without extension). */
export function loadAssetRegistry(manifestPaths:string[],options?:AssetRegistryOptions):Promise<AssetRegistry>;
