export enum AnalysisStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export enum SimilarityLevel {
  TOKEN = 'token',
  AST = 'ast',
  CFG = 'cfg',
}

export interface SimilarityScore {
  level: SimilarityLevel;
  score: number; // 0-100
  details?: string;
}

export class Submission {
  id: string;
  filename: string;
  content: string;
  language: string;
  createdAt: Date;
  updatedAt: Date;
  
  constructor(partial: Partial<Submission>) {
    Object.assign(this, partial);
    this.createdAt = this.createdAt || new Date();
    this.updatedAt = this.updatedAt || new Date();
  }
}

export class AnalysisResult {
  id: string;
  submissionId1: string;
  submissionId2: string;
  status: AnalysisStatus;
  similarityScores: SimilarityScore[];
  overallSimilarity: number;
  astScore?: number;
  cfgScore?: number;
  finalVerdict?: boolean;
  createdAt: Date;
  completedAt?: Date;
  errorMessage?: string;
  
  constructor(partial: Partial<AnalysisResult>) {
    Object.assign(this, partial);
    this.status = this.status || AnalysisStatus.PENDING;
    this.similarityScores = this.similarityScores || [];
    this.createdAt = this.createdAt || new Date();
  }
}
