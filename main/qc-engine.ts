import { FastqRead } from './fastq-parser';
import * as path from 'path';

export interface QcResult {
  sampleName: string;
  filePath: string;
  readCount: number;
  avgQuality: number;
  qualityByPosition: number[];
  qualityDistribution: number[];
  readLengths: number[];
  lengthDistribution: { length: number; count: number }[];
  gcContent: number[];
  baseComposition: { position: number; A: number; T: number; G: number; C: number; N: number }[];
  nContent: number[];
  adapterScore: number;
  duplicationRate: number;
  overrepresented: { sequence: string; count: number; percent: number }[];
  warnings: Warning[];
  overallStatus: 'pass' | 'warn' | 'fail';
  timestamp: number;
}

export interface Warning {
  metric: string;
  status: 'pass' | 'warn' | 'fail';
  message: string;
  explanation: string;
  action: string;
}

const ILLUMINA_ADAPTERS = [
  'AGATCGGAAGAGCACACGTCTGAACTCCAGTCA',
  'AGATCGGAAGAGCGTCGTGTAGGGAAAGAGTGT',
  'GATCGGAAGAGCACACGTCTGAACTCCAGTCA',
  'AATGATACGGCGACCACCGAGATCTACAC',
];

function meanQuality(qual: string): number {
  if (!qual) return 0;
  let sum = 0;
  for (let i = 0; i < qual.length; i++) {
    sum += qual.charCodeAt(i) - 33;
  }
  return sum / qual.length;
}

function gcPercent(seq: string): number {
  if (!seq) return 0;
  let gc = 0;
  for (const c of seq) {
    if (c === 'G' || c === 'C') gc++;
  }
  return (gc / seq.length) * 100;
}

function detectAdapter(seq: string): boolean {
  for (const adapter of ILLUMINA_ADAPTERS) {
    if (seq.includes(adapter.substring(0, 16))) return true;
  }
  const last20 = seq.substring(seq.length - 20);
  for (const adapter of ILLUMINA_ADAPTERS) {
    for (let offset = 0; offset < 8; offset++) {
      const sub = adapter.substring(offset, offset + 16);
      if (last20.includes(sub)) return true;
    }
  }
  return false;
}

export function runQcAnalysis(reads: FastqRead[], filePath: string): QcResult {
  const sampleName = path.basename(filePath).replace(/\.(fastq|fq)(\.gz)?$/i, '');
  const readCount = reads.length;

  if (readCount === 0) {
    return {
      sampleName,
      filePath,
      readCount: 0,
      avgQuality: 0,
      qualityByPosition: [],
      qualityDistribution: new Array(42).fill(0),
      readLengths: [],
      lengthDistribution: [],
      gcContent: [],
      baseComposition: [],
      nContent: [],
      adapterScore: 0,
      duplicationRate: 0,
      overrepresented: [],
      warnings: [{
        metric: 'File',
        status: 'fail',
        message: 'No reads found',
        explanation: 'The file contains no valid FASTQ reads.',
        action: 'Check that the file is a valid FASTQ file.',
      }],
      overallStatus: 'fail',
      timestamp: Date.now(),
    };
  }

  const maxLen = Math.max(...reads.map(r => r.sequence.length));
  const qualByPos = new Array(maxLen).fill(0);
  const qualByPosCount = new Array(maxLen).fill(0);
  const qualDist = new Array(42).fill(0);
  const lengthMap = new Map<number, number>();
  const gcBins = new Array(50).fill(0);
  const baseComp: { A: number[]; T: number[]; G: number[]; C: number[]; N: number[] } = {
    A: new Array(maxLen).fill(0),
    T: new Array(maxLen).fill(0),
    G: new Array(maxLen).fill(0),
    C: new Array(maxLen).fill(0),
    N: new Array(maxLen).fill(0),
  };
  const nByPos = new Array(maxLen).fill(0);
  let totalQual = 0;
  let adapterHits = 0;
  const seqSeen = new Map<string, number>();

  for (const read of reads) {
    const q = meanQuality(read.quality);
    totalQual += q;

    for (let i = 0; i < read.quality.length && i < maxLen; i++) {
      const phred = read.quality.charCodeAt(i) - 33;
      qualByPos[i] += phred;
      qualByPosCount[i]++;
    }

    const qBucket = Math.min(Math.round(q), 41);
    qualDist[qBucket]++;

    const len = read.sequence.length;
    lengthMap.set(len, (lengthMap.get(len) || 0) + 1);

    const gc = gcPercent(read.sequence);
    const gcBin = Math.min(Math.floor(gc / 2), 49);
    gcBins[gcBin]++;

    for (let i = 0; i < read.sequence.length && i < maxLen; i++) {
      const base = read.sequence[i].toUpperCase();
      if (base in baseComp) {
        (baseComp as any)[base][i]++;
      }
      if (base === 'N') nByPos[i]++;
    }

    if (detectAdapter(read.sequence)) adapterHits++;

    const kmer = read.sequence.substring(0, 32);
    seqSeen.set(kmer, (seqSeen.get(kmer) || 0) + 1);
  }

  const avgQuality = totalQual / readCount;
  const qualityByPosition = qualByPos.map((sum, i) => qualByPosCount[i] > 0 ? sum / qualByPosCount[i] : 0);
  const qualityDistribution = qualDist;
  const readLengths = Array.from(lengthMap.entries()).map(([length, count]) => length);
  const lengthDistribution = Array.from(lengthMap.entries())
    .map(([length, count]) => ({ length, count }))
    .sort((a, b) => a.length - b.length);
  const gcContent = gcBins.map(c => (c / readCount) * 100);
  const adapterScore = (adapterHits / readCount) * 100;

  const baseComposition = [];
  for (let i = 0; i < maxLen; i++) {
    const total = baseComp.A[i] + baseComp.T[i] + baseComp.G[i] + baseComp.C[i] + baseComp.N[i] || 1;
    baseComposition.push({
      position: i,
      A: (baseComp.A[i] / total) * 100,
      T: (baseComp.T[i] / total) * 100,
      G: (baseComp.G[i] / total) * 100,
      C: (baseComp.C[i] / total) * 100,
      N: (baseComp.N[i] / total) * 100,
    });
  }

  const nContent = nByPos.map(c => (c / readCount) * 100);

  const dupThreshold = Math.max(2, Math.floor(readCount * 0.001));
  let dupSeqs = 0;
  for (const count of seqSeen.values()) {
    if (count >= dupThreshold) dupSeqs++;
  }
  const duplicationRate = (dupSeqs / Math.max(seqSeen.size, 1)) * 100;

  const overrepresented: { sequence: string; count: number; percent: number }[] = [];
  const orThreshold = Math.max(10, Math.floor(readCount * 0.0001));
  for (const [seq, count] of seqSeen) {
    if (count >= orThreshold) {
      overrepresented.push({ sequence: seq, count, percent: (count / readCount) * 100 });
    }
  }
  overrepresented.sort((a, b) => b.count - a.count);
  const topOverrep = overrepresented.slice(0, 10);

  const warnings: Warning[] = [];

  const lowQualPositions = qualityByPosition.filter((q, i) => i >= 5 && q < 20).length;
  if (lowQualPositions > maxLen * 0.3) {
    warnings.push({
      metric: 'Per-base Quality',
      status: 'warn',
      message: 'Low-quality tail detected',
      explanation: 'Base quality drops significantly in later positions, which is common but may affect downstream analysis.',
      action: 'Consider trimming the 3\' end with a quality cutoff of Q20.',
    });
  } else if (lowQualPositions > maxLen * 0.1) {
    warnings.push({
      metric: 'Per-base Quality',
      status: 'warn',
      message: 'Moderate quality decline',
      explanation: 'Some positions show declining quality scores.',
      action: 'Monitor these positions during alignment.',
    });
  } else {
    warnings.push({
      metric: 'Per-base Quality',
      status: 'pass',
      message: 'Quality scores are acceptable',
      explanation: 'Base quality is consistently high across positions.',
      action: 'No action needed.',
    });
  }

  if (adapterScore > 10) {
    warnings.push({
      metric: 'Adapter Content',
      status: 'fail',
      message: 'Adapter contamination likely',
      explanation: `${adapterScore.toFixed(1)}% of reads show adapter sequences. This can interfere with alignment.`,
      action: 'Run adapter trimming (e.g., Trimmomatic, Cutadapt) before analysis.',
    });
  } else if (adapterScore > 3) {
    warnings.push({
      metric: 'Adapter Content',
      status: 'warn',
      message: 'Some adapter contamination',
      explanation: `${adapterScore.toFixed(1)}% of reads may contain adapter sequences.`,
      action: 'Consider adapter trimming for cleaner results.',
    });
  } else {
    warnings.push({
      metric: 'Adapter Content',
      status: 'pass',
      message: 'No significant adapter contamination',
      explanation: 'Adapter content is within normal range.',
      action: 'No action needed.',
    });
  }

  const gcMean = gcContent.reduce((a, b) => a + b, 0) / Math.max(gcContent.length, 1);
  const gcVariance = gcContent.reduce((a, b) => a + Math.pow(b - gcMean, 2), 0) / Math.max(gcContent.length, 1);
  if (gcVariance > 100) {
    warnings.push({
      metric: 'GC Content',
      status: 'warn',
      message: 'Abnormal GC distribution',
      explanation: 'The GC content distribution shows unusual variation, which may indicate contamination or bias.',
      action: 'Compare with expected organism GC content.',
    });
  } else {
    warnings.push({
      metric: 'GC Content',
      status: 'pass',
      message: 'GC content is normal',
      explanation: 'The GC distribution is within expected range.',
      action: 'No action needed.',
    });
  }

  if (topOverrep.length > 5) {
    warnings.push({
      metric: 'Overrepresented Sequences',
      status: 'warn',
      message: 'Overrepresented sequences present',
      explanation: `${topOverrep.length} sequences appear more frequently than expected.`,
      action: 'Check if these are adapter dimers, rRNA, or biological.',
    });
  } else {
    warnings.push({
      metric: 'Overrepresented Sequences',
      status: 'pass',
      message: 'No overrepresentation issues',
      explanation: 'Sequence diversity is within normal range.',
      action: 'No action needed.',
    });
  }

  const maxN = Math.max(...nContent);
  if (maxN > 5) {
    warnings.push({
      metric: 'N Content',
      status: 'fail',
      message: 'High ambiguous base content',
      explanation: `Up to ${maxN.toFixed(1)}% of positions have ambiguous (N) calls.`,
      action: 'Filter reads with excessive N bases.',
    });
  } else if (maxN > 1) {
    warnings.push({
      metric: 'N Content',
      status: 'warn',
      message: 'Some ambiguous bases detected',
      explanation: `Up to ${maxN.toFixed(1)}% of positions have N calls.`,
      action: 'Monitor during alignment.',
    });
  } else {
    warnings.push({
      metric: 'N Content',
      status: 'pass',
      message: 'N content is minimal',
      explanation: 'Ambiguous base calls are within acceptable range.',
      action: 'No action needed.',
    });
  }

  if (duplicationRate > 30) {
    warnings.push({
      metric: 'Duplication',
      status: 'warn',
      message: 'High duplication rate',
      explanation: `${duplicationRate.toFixed(1)}% of unique sequences are highly duplicated.`,
      action: 'May indicate PCR bias or low library complexity.',
    });
  } else {
    warnings.push({
      metric: 'Duplication',
      status: 'pass',
      message: 'Duplication rate is acceptable',
      explanation: 'Sequence duplication is within normal range.',
      action: 'No action needed.',
    });
  }

  const failCount = warnings.filter(w => w.status === 'fail').length;
  const warnCount = warnings.filter(w => w.status === 'warn').length;
  let overallStatus: 'pass' | 'warn' | 'fail' = 'pass';
  if (failCount > 0) overallStatus = 'fail';
  else if (warnCount > 1) overallStatus = 'warn';

  return {
    sampleName,
    filePath,
    readCount,
    avgQuality,
    qualityByPosition,
    qualityDistribution,
    readLengths,
    lengthDistribution,
    gcContent,
    baseComposition,
    nContent,
    adapterScore,
    duplicationRate,
    overrepresented: topOverrep,
    warnings,
    overallStatus,
    timestamp: Date.now(),
  };
}