import { Controller, Post, UseInterceptors, UploadedFiles, BadRequestException, Body } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { SubmissionUseCase } from '../../../application/use-cases/submission.use-case';
import { CompareTokensUseCase } from '../../../application/use-cases/compare-tokens.use-case';

interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

@Controller('analyze')
export class TokenAnalysisController {
  constructor(
    private readonly submissionUseCase: SubmissionUseCase,
    private readonly compareTokensUseCase: CompareTokensUseCase,
  ) {}

  @Post('token')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'file1', maxCount: 1 },
      { name: 'file2', maxCount: 1 },
    ]),
  )
  async analyzeTokenSimilarity(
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

    // DEBUG: Log file information
    console.log('=== FILE UPLOAD DEBUG ===');
    console.log('File 1:', file1.originalname, 'Size:', file1.size, 'bytes');
    console.log('File 2:', file2.originalname, 'Size:', file2.size, 'bytes');

    // Detect language from filename or use provided language
    const language1 = body.language1 || this.detectLanguage(file1.originalname);
    const language2 = body.language2 || this.detectLanguage(file2.originalname);

    // Convert buffer to string
    console.log('=== BUFFER CONVERSION DEBUG ===');
    console.log('File 1 buffer type:', typeof file1.buffer);
    console.log('File 1 buffer is Buffer:', Buffer.isBuffer(file1.buffer));
    console.log('File 1 buffer length:', file1.buffer?.length);
    console.log('File 2 buffer type:', typeof file2.buffer);
    console.log('File 2 buffer is Buffer:', Buffer.isBuffer(file2.buffer));
    console.log('File 2 buffer length:', file2.buffer?.length);
    
    const content1 = file1.buffer.toString('utf-8');
    const content2 = file2.buffer.toString('utf-8');
    
    console.log('Content 1 type:', typeof content1);
    console.log('Content 2 type:', typeof content2);

    // DEBUG: Log first 100 characters of content
    console.log('File 1 content (first 100 chars):', content1.substring(0, 100));
    console.log('File 2 content (first 100 chars):', content2.substring(0, 100));
    console.log('File 1 total length:', content1.length);
    console.log('File 2 total length:', content2.length);
    console.log('Contents are identical:', content1 === content2);
    console.log('========================');

    try {
      // Save both submissions
      const submission1 = await this.submissionUseCase.createSubmission({
        filename: file1.originalname,
        content: content1,
        language: language1,
      });

      const submission2 = await this.submissionUseCase.createSubmission({
        filename: file2.originalname,
        content: content2,
        language: language2,
      });

      // Run token comparison
      const result = await this.compareTokensUseCase.execute({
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
          tokenSimilarity: result.tokenSimilarity,
          status: result.status,
        },
      };
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Analysis failed',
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
