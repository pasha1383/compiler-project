import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { SimilarityLevel, SimilarityScore, AnalysisStatus } from './submission.entity';

@Entity('analysis_results')
export class AnalysisResultTypeOrm {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'submission_id_1' })
  submissionId1: string;

  @Column({ name: 'submission_id_2' })
  submissionId2: string;

  @Column({
    type: 'enum',
    enum: AnalysisStatus,
    default: AnalysisStatus.PENDING,
  })
  status: AnalysisStatus;

  @Column({ type: 'jsonb', default: [] })
  similarityScores: SimilarityScore[];

  @Column({ name: 'overall_similarity', type: 'decimal', precision: 5, scale: 2, default: 0 })
  overallSimilarity: number;

  @Column({ name: 'ast_score', type: 'decimal', precision: 5, scale: 2, nullable: true })
  astScore?: number;

  @Column({ name: 'cfg_score', type: 'decimal', precision: 5, scale: 2, nullable: true })
  cfgScore?: number;

  @Column({ name: 'final_verdict', type: 'boolean', nullable: true })
  finalVerdict?: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({ name: 'completed_at', nullable: true })
  completedAt?: Date;

  @Column({ name: 'error_message', nullable: true })
  errorMessage?: string;
}
