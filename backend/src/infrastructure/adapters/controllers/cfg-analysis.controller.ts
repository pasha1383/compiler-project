import { Controller, Post, Get, Param, UseInterceptors, UploadedFiles, BadRequestException, Body } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { SubmissionUseCase } from '../../../application/use-cases/submission.use-case';
import { CompareCFGUseCase } from '../../../application/use-cases/compare-cfg.use-case';
import { GetSubmissionHistoryUseCase } from '../../../application/use-cases/get-submission-history.use-case';

interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

@Controller('analyze')
export class CFGAnalysisController {
  constructor(
    private readonly submissionUseCase: SubmissionUseCase,
    private readonly compareCFGUseCase: CompareCFGUseCase,
    private readonly getSubmissionHistoryUseCase: GetSubmissionHistoryUseCase,
  ) {}

  @Post('cfg')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'file1', maxCount: 1 },
      { name: 'file2', maxCount: 1 },
    ]),
  )
  async analyzeCFGSimilarity(
    @UploadedFiles() files: { file1?: UploadedFile[]; file2?: UploadedFile[] },
    @Body() body: { language1?: string; language2?: string },
  ) {
    // Validate files
    if (!files.file1 || files.file1.length === 0) {
      throw new BadRequestException('First file is required');
    }
    if (!files.file2 || files.file2.length === 0) {
      throw new BadRequestException('Second file is required');
    }

    const file1 = files.file1[0];
    const file2 = files.file2[0];

    // Detect language from filename
    const language1 = body.language1 || this.detectLanguage(file1.originalname);
    const language2 = body.language2 || this.detectLanguage(file2.originalname);

    try {
      // Save both submissions
      const submission1 = await this.submissionUseCase.createSubmission({
        filename: file1.originalname,
        content: file1.buffer.toString('utf-8'),
        language: language1,
      });

      const submission2 = await this.submissionUseCase.createSubmission({
        filename: file2.originalname,
        content: file2.buffer.toString('utf-8'),
        language: language2,
      });

      // Run CFG comparison
      const result = await this.compareCFGUseCase.execute({
        submissionId1: submission1.id,
        submissionId2: submission2.id,
      });

      return {
        success: true,
        data: {
          submission1: {
            id: submission1.id,
            filename: submission1.filename,
            language: submission1.language,
          },
          submission2: {
            id: submission2.id,
            filename: submission2.filename,
            language: submission2.language,
          },
          analysisResultId: result.analysisResultId,
          cfgSimilarity: result.cfgSimilarity,
          details: result.details,
          status: result.status,
        },
      };
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'CFG analysis failed',
      );
    }
  }

  @Get('history/:submissionId')
  async getSubmissionHistory(@Param('submissionId') submissionId: string) {
    try {
      const history = await this.getSubmissionHistoryUseCase.execute({ submissionId });
      return {
        success: true,
        data: history,
      };
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Failed to fetch history',
      );
    }
  }

  private detectLanguage(filename: string): string {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    const languageMap: { [key: string]: string } = {
      js: 'javascript',
      ts: 'typescript',
      py: 'python',
      java: 'java',
      c: 'c',
      cpp: 'cpp',
      h: 'c',
      hpp: 'cpp',
      cs: 'csharp',
      go: 'go',
      rs: 'rust',
      rb: 'ruby',
      php: 'php',
      swift: 'swift',
      kt: 'kotlin',
      scala: 'scala',
      r: 'r',
      m: 'objectivec',
      txt: 'text',
    };
    return languageMap[ext] || 'unknown';
  }
}
