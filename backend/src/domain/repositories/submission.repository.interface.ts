import { Submission } from '../entities/submission.entity';

export interface ISubmissionRepository {
  findAll(): Promise<Submission[]>;
  findById(id: string): Promise<Submission | null>;
  create(submission: Partial<Submission>): Promise<Submission>;
  update(id: string, submission: Partial<Submission>): Promise<Submission | null>;
  delete(id: string): Promise<boolean>;
}

export const SUBMISSION_REPOSITORY = Symbol('SUBMISSION_REPOSITORY');
