import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AnalysisResult as AnalysisResultEntity } from '../../../domain/entities/submission.entity';
import { AnalysisResultTypeOrm } from '../../../domain/entities/analysis-result-typeorm.entity';
import { IAnalysisResultRepository } from '../../../domain/repositories/analysis-result.repository.interface';

@Injectable()
export class AnalysisResultRepository implements IAnalysisResultRepository {
  constructor(
    @InjectRepository(AnalysisResultTypeOrm)
    private readonly repository: Repository<AnalysisResultTypeOrm>,
  ) {}

  async findAll(): Promise<AnalysisResultEntity[]> {
    const results = await this.repository.find();
    return results.map(r => this.toDomainEntity(r));
  }

  async findById(id: string): Promise<AnalysisResultEntity | null> {
    const result = await this.repository.findOne({ where: { id } });
    return result ? this.toDomainEntity(result) : null;
  }

  async findBySubmissionIds(submissionId1: string, submissionId2: string): Promise<AnalysisResultEntity | null> {
    const result = await this.repository.findOne({
      where: [
        { submissionId1, submissionId2 },
        { submissionId1: submissionId2, submissionId2: submissionId1 },
      ],
    });
    return result ? this.toDomainEntity(result) : null;
  }

  async create(analysisResult: Partial<AnalysisResultEntity>): Promise<AnalysisResultEntity> {
    const newResult = this.repository.create(analysisResult);
    const saved = await this.repository.save(newResult);
    return this.toDomainEntity(saved);
  }

  async update(id: string, analysisResult: Partial<AnalysisResultEntity>): Promise<AnalysisResultEntity | null> {
    await this.repository.update(id, analysisResult);
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  private toDomainEntity(result: AnalysisResultTypeOrm): AnalysisResultEntity {
    return new AnalysisResultEntity({
      id: result.id,
      submissionId1: result.submissionId1,
      submissionId2: result.submissionId2,
      status: result.status,
      similarityScores: result.similarityScores,
      overallSimilarity: result.overallSimilarity,
      astScore: result.astScore,
      cfgScore: result.cfgScore,
      finalVerdict: result.finalVerdict,
      createdAt: result.createdAt,
      completedAt: result.completedAt,
      errorMessage: result.errorMessage,
    });
  }
}
