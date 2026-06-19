export interface ScoringConfig {
  match: number;
  mismatch: number;
  gap: number;
}

export interface Sequence {
  id: string;
  name: string;
  data: string;
  length: number;
}

export interface AlignmentResult {
  seq1: string;
  seq2: string;
  aligned1: string;
  aligned2: string;
  score: number;
  identity: number;
  gaps: number;
  algorithm: string;
  scoring: ScoringConfig;
}

export interface PhyloNode {
  name: string;
  branchLength: number;
  children: PhyloNode[];
  x?: number;
  y?: number;
}

export interface PhyloTreeResult {
  tree: PhyloNode;
  algorithm: string;
  scoring: ScoringConfig;
}

export interface GCContent {
  window: number;
  position: number;
  gc: number;
}
