import { AnalysisResult } from '../entities/submission.entity';

export interface IAnalysisResultRepository {
  findAll(): Promise<AnalysisResult[]>;
  findById(id: string): Promise<AnalysisResult | null>;
  findBySubmissionIds(submissionId1: string, submissionId2: string): Promise<AnalysisResult | null>;
  create(analysisResult: Partial<AnalysisResult>): Promise<AnalysisResult>;
  update(id: string, analysisResult: Partial<AnalysisResult>): Promise<AnalysisResult | null>;
  delete(id: string): Promise<boolean>;
}

export const ANALYSIS_RESULT_REPOSITORY = Symbol('ANALYSIS_RESULT_REPOSITORY');
