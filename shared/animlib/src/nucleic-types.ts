import type {Geometry,PaletteColor,Vec3} from './types.js';

export type DNABase='A'|'C'|'G'|'T';
export type RNABase='A'|'C'|'G'|'U';
export interface NucleicSite {id:string;base:DNABase;}
export interface NucleicDuplexProps {
  axis:Vec3[];template:NucleicSite[];coding:NucleicSite[];pairs:[string,string][];
  templateDirection:'3to5';codingDirection:'5to3';initialNormal:Vec3;
  radius:number;backboneRadius:number;twistPerBase:number;
  window:{start:number;end:number;separation:number};
  radialSegments?:number;samplesPerLink?:number;baseColors?:PaletteColor[];
}
export interface NucleicAnchor {id:string;base:DNABase|RNABase;strand:'template'|'coding'|'rna';shape:'purine'|'pyrimidine';backbone:Vec3;tip:Vec3;tangent:Vec3;normal:Vec3;}
export interface NucleicPart {id:string;role:string;geometry:Geometry;opacity:number;}
export interface NucleicDuplexResult {
  parts:NucleicPart[];anchors:NucleicAnchor[];pairs:{templateId:string;codingId:string;pairedFraction:number}[];
  ends:{template:{fivePrime:string;threePrime:string};coding:{fivePrime:string;threePrime:string}};
  linkLengths:{template:number[];coding:number[]};opening:number;
  provenance:{kind:'schematic';description:string};
}
export interface NucleicTranscriptProps {
  id:string;bases:{id:string;base:RNABase;templateId:string}[];duplex:NucleicDuplexResult;
  start:number;secondsPerBase:number;approachFraction:number;radius:number;incomingOffset?:Vec3;
  /** World-space rotation about the free nucleotide's backbone anchor, easing to zero at incorporation. */
  incomingRotation?:{axis:Vec3;angle:number};
  /** Deliberate post-incorporation exit motion. Absent keeps formed anchors fixed.
   * The entire schedule is preflighted at every call: desired adjacent links must
   * remain nonzero and outside the antipodal frame tolerance. Unsupported folds
   * throw even before motion starts; reduce distance, extend duration, or use an
   * oblique direction. See helpers-and-assets.md for the analytic sufficient bound.
   * Nonterminal frames follow their outgoing links; the terminal base translates
   * with its docked orientation because it has no outgoing link.
   */
  emergence?:{direction:Vec3;distance:number;delay:number;duration:number};
}
export interface NucleicTranscriptResult {
  parts:NucleicPart[];anchors:NucleicAnchor[];incorporated:number;incomingId?:string;
  bonds:[string,string][];linkLengths:number[];ends?:{fivePrime:string;threePrime:string};triplets:[string,string,string][];
  provenance:{kind:'schematic';description:string};
}

export interface ProcessingSite {id:string;base:RNABase;position:Vec3;}
export interface NucleicSpliceProps {
  sites:ProcessingSite[];intron:{start:number;end:number};initialNormal:Vec3;baseReach:number;joinDistance:number;
  departure:{translation:Vec3;axis:Vec3;angle:number};
  phases?:{cut:number;closeEnd:number;departEnd:number};
  /** Bend the initially straight boundary-to-boundary bridge at fixed analytic arc offsets.
   * Exons translate with endpoints. Euclidean chord lengths change while forming. */
  formation?:{start:number;end:number;angle:number;bendDirection:Vec3};
}
export interface NucleicSpliceResult {
  anchors:NucleicAnchor[];bonds:[string,string][];retainedIds:string[];removedIds:string[];
  cutEnds:string[];phase:'intact'|'closing'|'joined';joinDistance:number;
  provenance:{kind:'schematic';description:string};
}
export interface NucleicThreadProps {
  sites:{id:string;base:RNABase;offset:number}[];path:Vec3[];initialNormal:Vec3;baseReach:number;
  aperture:{center:Vec3;normal:Vec3;radius:number;halfThickness:number;chainRadius:number};
}
export interface NucleicThreadResult {
  anchors:NucleicAnchor[];bonds:[string,string][];arcCoordinates:number[];signedSides:number[];pathLength:number;
  provenance:{kind:'schematic';description:string};
}

/** Original schematic elongation on a straight DNA axis. All time is absolute. */
export interface NucleicTranscriptionCycleProps {
  template:{id:string;base:DNABase}[];
  coding:{id:string;base:DNABase}[];
  pairs:[string,string][];
  transcript:{id:string;base:RNABase;templateId:string}[];
  templateDirection:'3to5';codingDirection:'5to3';
  axis:{origin:Vec3;direction:Vec3;normal:Vec3};
  radius:number;pitch:number;twistPerBase:number;baseReach:number;
  window:{halfWidth:number;separation:number;lockOrientation?:boolean};
  start:number;cycleDuration:number;dockFraction:number;
  /** Optional initial opening; otherwise the first active window starts open. */
  opening?:{start:number;duration:number};
  /** Components in exitFrame: axis tangent, baseward normal, and cross product. */
  exitDirection:Vec3;
  /** Default active frame; axis uses the fixed declared anatomical basis. */
  exitFrame?:'active'|'axis';
  /** Circular exit radians per link, axis frame only; total turn <= pi/2. */
  exitBend?:number;
  rnaLinkLength:number;
  incomingOffset?:Vec3;
  incomingAngle?:number;
}
export interface NucleicTranscriptionCycleResult {
  dna:{anchors:NucleicAnchor[];pairs:{templateId:string;codingId:string;opening:number}[];bonds:[string,string][];linkLength:number};
  rna:{anchors:NucleicAnchor[];bonds:[string,string][];visibleIds:string[];incorporated:number;incomingId?:string;linkLength:number};
  activeSite:{position:Vec3;templatePosition:Vec3;tangent:Vec3;normal:Vec3;binormal:Vec3;register:number;templateIds:[string,string]};
  progress:number;complete:boolean;
  provenance:{kind:'schematic';description:string};
}

/** Original kinematic translation diagram, not molecular dynamics. */
export interface NucleicTranslationProps {
 sites:{id:string;base:RNABase}[];
 direction:'5to3';anticodonDirection:'3to5';
 /** One per sense codon; anticodon is written antiparallel to the input codon. */
 carriers:{id:string;anticodon:string;residueId:string;aminoAcid:string}[];
 origin:Vec3;axis:Vec3;normal:Vec3;
 pitch:number;carrierHeight:number;peptideSpacing:number;
 /** Optional original schematic helix. Adjacent residue chords remain peptideSpacing. */
 productCoil?:{radius:number;twist:number};
 arrivalOffset:Vec3;exitOffset:Vec3;subunitSeparation:number;
 assembly:{start:number;duration:number};start:number;cycleDuration:number;
 releaseDuration:number;disassemblyDuration:number;
}
export interface NucleicTranslationResult {
 rna:{anchors:NucleicAnchor[];bonds:[string,string][];register:number};
 codons:{index:number;ids:[string,string,string];sequence:string;aminoAcid:string|null}[];
 sites:{A:Vec3;P:Vec3;E:Vec3};
 carriers:{id:string;anticodon:string;position:Vec3;anticodonPosition:Vec3;payloadPosition:Vec3;tangent:Vec3;normal:Vec3;phase:'waiting'|'arriving'|'docked'|'translocating'|'exiting'|'spent';visible:boolean;loaded:boolean}[];
 product:{residues:{id:string;aminoAcid:string;position:Vec3;visible:boolean;incorporated:boolean}[];bonds:[string,string][];attachedCarrierId?:string;transfer?:{fromCarrierId:string;toCarrierId:string;progress:number};released:boolean};
 subunits:{id:'large'|'small';position:Vec3}[];
 stopRecognized:boolean;complete:boolean;
 provenance:{kind:'schematic';description:string};
}
