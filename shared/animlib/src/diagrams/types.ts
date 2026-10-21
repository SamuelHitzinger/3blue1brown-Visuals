import type { AnimationAction, ElementHandle, ElementProps, ElementStyle, ReactiveDependency, Vec2, Vec3 } from '../types.js';

export interface CollectionItem {readonly id:string;readonly value:string|number;/** Optional existing unparented content, wrapped as one identity. Author it around the local origin. */readonly handle?:ElementHandle;}
export interface CollectionOptions {origin?:Vec2;/** Custom content must fit these dimensions for lane clearance. */width?:number;height?:number;gap?:number;orientation?:'horizontal'|'vertical';style?:ElementStyle;fontSize?:number;}
export interface SwapOptions {start:number;duration:number;/** Extra edge-to-edge separation at crossing. */clearance?:number;}
export interface CollectionDiagram {readonly items:ReadonlyMap<string,ElementHandle>;readonly slots:ReadonlyMap<string,number>;readonly data:readonly CollectionItem[];swap(a:string,b:string,options:SwapOptions):void;/** Complete permutation. Lift to separate lanes, move, then settle; caller controls visibility for insertion/removal. */reorder(order:readonly string[],options:SwapOptions):void;}

export interface CompactQueueOptions extends CollectionOptions {
  /** Visible subset at time zero. Defaults to all records in input order. */
  initialOrder?:readonly string[];
}
export interface CompactQueueTransition {
  start:number;
  duration:number;
  /** Offset from the destination slot, faded away during insertion. */
  entryOffset?:Vec2;
  /** Offset from the departure slot, reached while fading out. */
  exitOffset?:Vec2;
}
export interface CompactQueueDiagram {
  readonly items:ReadonlyMap<string,ElementHandle>;
  readonly data:readonly CollectionItem[];
  /** A fresh copy of the order after all scheduled operations. */
  readonly order:readonly string[];
  /** Surviving records must preserve their relative order. */
  transition(order:readonly string[],options:CompactQueueTransition):void;
  insert(id:string,index:number,options:CompactQueueTransition):void;
  remove(id:string,options:CompactQueueTransition):void;
}

export type DiagramStyle = Pick<ElementProps,'fill'|'stroke'|'strokeWidth'|'opacity'>;
export interface PlaneOptions {
  xRange: Vec2; yRange: Vec2; origin?: Vec2; scale?: number | Vec2; step?: number;
  grid?: false | DiagramStyle; axes?: false | DiagramStyle; ticks?: false | DiagramStyle;
}
export type CoordinateMap = (point: Vec2, ...values: number[]) => Vec2;
export interface CoordinatePlane {
  toWorld(point: Vec2): Vec2;
  readonly grid: readonly ElementHandle[]; readonly axes: readonly ElementHandle[]; readonly ticks: readonly ElementHandle[];
  path(id: string, points: Vec2[], style?: DiagramStyle & {closed?: boolean}): ElementHandle;
  vector(id: string, endpoint: Vec2, style?: DiagramStyle): ElementHandle;
  components(id: string, endpoint: Vec2, styles?: {x?: DiagramStyle;y?: DiagramStyle}): {x:ElementHandle;y:ElementHandle};
  curve(id: string, fn: (t:number)=>Vec2, range: Vec2, samples?: number, style?: DiagramStyle): ElementHandle;
  label(id:string,tex:string,point:Vec2,offset?:Vec2,style?:DiagramStyle & {fontSize?:number}):ElementHandle;
  /** Apply once. Captures source coordinates; labels remain upright. New members inherit the map. */
  map(dependencies: ReactiveDependency[], fn: CoordinateMap): void;
}

export interface GraphNode {readonly id:string;readonly position:readonly [number,number];readonly label?:string;}
export interface GraphEdge {readonly id:string;readonly from:string;readonly to:string;readonly weight:number;}
export interface GraphData {readonly directed?:boolean;readonly nodes:readonly GraphNode[];readonly edges:readonly GraphEdge[];}
export interface FrontierCandidate {readonly node:string;readonly cost:number;readonly predecessor?:string;readonly edge?:string;}
export interface SearchEvent {readonly type:'pop'|'relax'|'stale'|'frontier';readonly node:string;readonly cost:number;readonly predecessor?:string;readonly edge?:string;readonly accepted?:boolean;readonly frontier:readonly FrontierCandidate[];}
export interface SearchTrace {readonly distances:Readonly<Record<string,number>>;readonly predecessors:Readonly<Record<string,{node:string;edge:string}|null>>;readonly events:readonly SearchEvent[];}
export type GraphState='neutral'|'source'|'goal'|'frontier'|'active'|'settled';
export interface GraphOptions {radius?:number;nodeStyle?:ElementStyle;edgeStyle?:ElementStyle;fontSize?:number;weightOffset?:Vec2;costOffset?:Vec2;
  /** Native cost precision: 0–4 decimals, 1–6 integer digits. Defaults to edge precision (capped at 4) and 6 digits; finer values are rounded. */
  costFormat?: {decimals?:number;digits?:number};
}
export interface GraphDiagram {readonly data:GraphData;readonly nodes:ReadonlyMap<string,ElementHandle>;readonly edges:ReadonlyMap<string,ElementHandle>;readonly labels:ReadonlyMap<string,ElementHandle>;readonly weights:ReadonlyMap<string,ElementHandle>;readonly costs:ReadonlyMap<string,ElementHandle>;readonly states:ReadonlyMap<string,GraphState>;state(node:string,state:GraphState,style?:ElementStyle):AnimationAction;}

export interface SampledStateOptions {
  /** Strictly increasing finite sample times, at most 20,000. */
  times: readonly number[];
  /** 1–64 components, <=20,000 total component slots. Null breaks a trajectory. */
  values: readonly (readonly number[] | null)[];
  /** Explicit linear projection, exactly three rows of N finite coefficients. */
  projection: readonly (readonly number[])[];
}
export interface SampledState {
  /** Contiguous nonmissing runs; a one-sample run has count 2 for drawable topology. */
  readonly segments: readonly {readonly start:number;readonly end:number;readonly count:number}[];
  /** Linear interpolation, or null outside the domain / within a missing interval. */
  at(time:number): {values:number[];position:Vec3} | null;
  /** Fixed-count prefix, future vertices repeated at current endpoint; clamped to this run. */
  prefix(segment:number,time:number): Vec3[];
}
