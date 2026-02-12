import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Submission as SubmissionEntity } from '../../../domain/entities/submission.entity';
import { Submission as SubmissionTypeOrm } from '../../../domain/entities/submission-typeorm.entity';
import { ISubmissionRepository } from '../../../domain/repositories/submission.repository.interface';

@Injectable()
export class SubmissionRepository implements ISubmissionRepository {
  constructor(
    @InjectRepository(SubmissionTypeOrm)
    private readonly repository: Repository<SubmissionTypeOrm>,
  ) {}

  async findAll(): Promise<SubmissionEntity[]> {
    const submissions = await this.repository.find();
    return submissions.map(s => this.toDomainEntity(s));
  }

  async findById(id: string): Promise<SubmissionEntity | null> {
    console.log('=== REPOSITORY findById ===');
    console.log('Looking for submission ID:', id);
    const submission = await this.repository.findOne({ where: { id } });
    console.log('Found submission:', submission ? 'YES' : 'NO');
    if (submission) {
      console.log('Content length:', submission.content?.length);
      console.log('Content is empty:', !submission.content || submission.content.length === 0);
      console.log('Content (first 50 chars):', submission.content?.substring(0, 50));
    }
    console.log('==========================');
    return submission ? this.toDomainEntity(submission) : null;
  }

  async create(submission: Partial<SubmissionEntity>): Promise<SubmissionEntity> {
    console.log('=== REPOSITORY CREATE ===');
    console.log('Creating submission with filename:', submission.filename);
    console.log('Content length:', submission.content?.length);
    console.log('Content is empty:', !submission.content || submission.content.length === 0);
    console.log('Content (first 50 chars):', submission.content?.substring(0, 50));
    
    const newSubmission = this.repository.create(submission);
    const saved = await this.repository.save(newSubmission);
    
    console.log('Saved submission ID:', saved.id);
    console.log('Saved content length:', saved.content?.length);
    console.log('==========================');
    
    return this.toDomainEntity(saved);
  }

  async update(id: string, submission: Partial<SubmissionEntity>): Promise<SubmissionEntity | null> {
    await this.repository.update(id, submission);
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  private toDomainEntity(submission: SubmissionTypeOrm): SubmissionEntity {
    return new SubmissionEntity({
      id: submission.id,
      filename: submission.filename,
      content: submission.content,
      language: submission.language,
      createdAt: submission.createdAt,
      updatedAt: submission.updatedAt,
    });
  }
}
