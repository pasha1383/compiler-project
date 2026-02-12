import { IsString, IsNotEmpty } from 'class-validator';

export class CompareSubmissionsDto {
  @IsString()
  @IsNotEmpty()
  submissionId1: string;

  @IsString()
  @IsNotEmpty()
  submissionId2: string;
}
