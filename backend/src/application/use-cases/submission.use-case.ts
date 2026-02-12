import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { Submission } from '../../domain/entities/submission.entity';
import { 
  ISubmissionRepository, 
  SUBMISSION_REPOSITORY 
} from '../../domain/repositories/submission.repository.interface';
import { CreateSubmissionDto, UpdateSubmissionDto } from '../dtos/submission.dto';

@Injectable()
export class SubmissionUseCase {
  constructor(
    @Inject(SUBMISSION_REPOSITORY)
    private readonly submissionRepository: ISubmissionRepository,
  ) {}

  async getAllSubmissions(): Promise<Submission[]> {
    return this.submissionRepository.findAll();
  }

  async getSubmissionById(id: string): Promise<Submission> {
    const submission = await this.submissionRepository.findById(id);
    if (!submission) {
      throw new NotFoundException(`Submission with ID ${id} not found`);
    }
    return submission;
  }

  async createSubmission(createDto: CreateSubmissionDto): Promise<Submission> {
    return this.submissionRepository.create(createDto);
  }

  async updateSubmission(id: string, updateDto: UpdateSubmissionDto): Promise<Submission> {
    const submission = await this.submissionRepository.update(id, updateDto);
    if (!submission) {
      throw new NotFoundException(`Submission with ID ${id} not found`);
    }
    return submission;
  }

  async deleteSubmission(id: string): Promise<void> {
    const deleted = await this.submissionRepository.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Submission with ID ${id} not found`);
    }
  }
}
