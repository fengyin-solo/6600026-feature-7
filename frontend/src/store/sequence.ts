import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Sequence, AlignmentResult, GCContent, PhyloTreeResult, ScoringConfig } from '../types';
import {
  needlemanWunsch,
  smithWaterman,
  calculateGCContent,
  calculateDistanceMatrix,
  buildNJTree,
  MOCK_SEQUENCES
} from '../utils/alignment';

export const DEFAULT_SCORING_NW: ScoringConfig = {
  match: 1,
  mismatch: -1,
  gap: -2
};

export const DEFAULT_SCORING_SW: ScoringConfig = {
  match: 2,
  mismatch: -1,
  gap: -2
};

export const useSequenceStore = defineStore('sequence', () => {
  const sequences = ref<Sequence[]>([]);
  const alignmentResult = ref<AlignmentResult | null>(null);
  const currentAlgorithm = ref<'nw' | 'sw'>('nw');
  const scoringNw = ref<ScoringConfig>({ ...DEFAULT_SCORING_NW });
  const scoringSw = ref<ScoringConfig>({ ...DEFAULT_SCORING_SW });
  const gcData = ref<GCContent[]>([]);
  const phyloTreeResult = ref<PhyloTreeResult | null>(null);
  const selectedSeq1 = ref<string>('');
  const selectedSeq2 = ref<string>('');

  const alignmentIdentity = computed(() => {
    return alignmentResult.value ? alignmentResult.value.identity : 0;
  });

  const alignmentScore = computed(() => {
    return alignmentResult.value ? alignmentResult.value.score : 0;
  });

  const currentScoring = computed(() => {
    return currentAlgorithm.value === 'nw' ? scoringNw.value : scoringSw.value;
  });

  const phyloTree = computed(() => {
    return phyloTreeResult.value ? phyloTreeResult.value.tree : null;
  });

  function addSequence(id: string, name: string, data: string) {
    sequences.value.push({
      id,
      name,
      data: data.toUpperCase().replace(/[^ACGT]/g, ''),
      length: data.length
    });
  }

  function removeSequence(id: string) {
    sequences.value = sequences.value.filter((s: Sequence) => s.id !== id);
  }

  function setScoring(algorithm: 'nw' | 'sw', config: Partial<ScoringConfig>) {
    if (algorithm === 'nw') {
      scoringNw.value = { ...scoringNw.value, ...config };
    } else {
      scoringSw.value = { ...scoringSw.value, ...config };
    }
  }

  function resetScoring(algorithm: 'nw' | 'sw') {
    if (algorithm === 'nw') {
      scoringNw.value = { ...DEFAULT_SCORING_NW };
    } else {
      scoringSw.value = { ...DEFAULT_SCORING_SW };
    }
  }

  function runAlignment(seq1Id: string, seq2Id: string, algorithm: 'nw' | 'sw') {
    const s1 = sequences.value.find((s: Sequence) => s.id === seq1Id);
    const s2 = sequences.value.find((s: Sequence) => s.id === seq2Id);

    if (!s1 || !s2) return;
    if (s1.data.length === 0 || s2.data.length === 0) return;

    currentAlgorithm.value = algorithm;
    const scoring = algorithm === 'nw' ? scoringNw.value : scoringSw.value;

    if (algorithm === 'nw') {
      alignmentResult.value = needlemanWunsch(s1.data, s2.data, scoring.match, scoring.mismatch, scoring.gap);
    } else {
      alignmentResult.value = smithWaterman(s1.data, s2.data, scoring.match, scoring.mismatch, scoring.gap);
    }
  }

  function loadMockSequences() {
    sequences.value = [];
    for (const mock of MOCK_SEQUENCES) {
      addSequence(mock.id, mock.name, mock.data);
    }
    selectedSeq1.value = MOCK_SEQUENCES[0].id;
    selectedSeq2.value = MOCK_SEQUENCES[1].id;
  }

  function buildTree(): { success: boolean; error?: string } {
    if (sequences.value.length < 2) {
      return { success: false, error: '至少需要2条序列才能构建进化树' };
    }

    const validSeqs = sequences.value.filter((s: Sequence) => s.data.length > 0);
    if (validSeqs.length < 2) {
      return { success: false, error: '有效序列不足，请确保序列数据不为空' };
    }

    const minLength = Math.min(...validSeqs.map((s: Sequence) => s.data.length));
    if (minLength < 10) {
      return { success: false, error: '序列长度过短（至少需要10个碱基），无法可靠构建进化树' };
    }

    const nameSet = new Set(validSeqs.map((s: Sequence) => s.name));
    if (nameSet.size !== validSeqs.length) {
      return { success: false, error: '存在重复的序列名称，请修改后重试' };
    }

    if (scoringNw.value.match <= 0) {
      return { success: false, error: '匹配得分必须大于0，请调整得分规则' };
    }
    if (scoringNw.value.mismatch >= 0) {
      return { success: false, error: '错配罚分必须小于0，请调整得分规则' };
    }
    if (scoringNw.value.gap >= 0) {
      return { success: false, error: '缺口罚分必须小于0，请调整得分规则' };
    }

    const seqData = validSeqs.map((s: Sequence) => ({ name: s.name, data: s.data }));
    const scoring = scoringNw.value;
    const distMatrix = calculateDistanceMatrix(seqData, scoring);
    const names = validSeqs.map((s: Sequence) => s.name);
    const tree = buildNJTree(distMatrix, names);
    phyloTreeResult.value = {
      tree,
      algorithm: 'Neighbor-Joining',
      scoring: { ...scoring }
    };
    return { success: true };
  }

  function analyzeGC(seqId: string, windowSize: number) {
    const seq = sequences.value.find((s: Sequence) => s.id === seqId);
    if (!seq) return;
    if (seq.data.length < windowSize) return;
    gcData.value = calculateGCContent(seq.data, windowSize);
  }

  return {
    sequences,
    alignmentResult,
    currentAlgorithm,
    scoringNw,
    scoringSw,
    currentScoring,
    gcData,
    phyloTree,
    phyloTreeResult,
    selectedSeq1,
    selectedSeq2,
    alignmentIdentity,
    alignmentScore,
    addSequence,
    removeSequence,
    setScoring,
    resetScoring,
    runAlignment,
    loadMockSequences,
    buildTree,
    analyzeGC
  };
});
