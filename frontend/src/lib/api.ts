const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export interface Submission {
  id: string;
  filename: string;
  language: string;
  content: string;
  createdAt: string;
}

export interface SimilarityScore {
  level: "token" | "ast" | "cfg";
  score: number;
  details: string;
}

export interface AnalysisResult {
  id: string;
  submissionId1: string;
  submissionId2: string;
  submission1?: Submission;
  submission2?: Submission;
  similarityScores: SimilarityScore[];
  overallSimilarity: number;
  tokenScore?: number;
  astScore?: number;
  cfgScore?: number;
  finalVerdict?: boolean;
  status: "processing" | "completed" | "failed";
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
}

export interface AnalysisHistoryItem {
  id: string;
  submissionId1: string;
  submissionId2: string;
  filename1: string;
  filename2: string;
  overallSimilarity: number;
  finalVerdict: boolean;
  createdAt: string;
}

class ApiClient {
  private baseURL: string;

  constructor() {
    this.baseURL = API_URL;
  }

  async createSubmission(data: {
    filename: string;
    content: string;
    language: string;
  }): Promise<Submission> {
    const response = await fetch(`${this.baseURL}/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error("Failed to create submission");
    }

    return response.json();
  }

  async compareSubmissions(
    submissionId1: string,
    submissionId2: string
  ): Promise<AnalysisResult> {
    const response = await fetch(`${this.baseURL}/analysis/compare`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ submissionId1, submissionId2 }),
    });

    if (!response.ok) {
      throw new Error("Failed to compare submissions");
    }

    return response.json();
  }

  async getAnalysisResult(id: string): Promise<AnalysisResult> {
    const response = await fetch(`${this.baseURL}/analysis/results/${id}`);

    if (!response.ok) {
      throw new Error("Failed to fetch analysis result");
    }

    return response.json();
  }

  async getAnalysisHistory(): Promise<AnalysisHistoryItem[]> {
    const response = await fetch(`${this.baseURL}/analysis/history`);

    if (!response.ok) {
      throw new Error("Failed to fetch analysis history");
    }

    return response.json();
  }

  async analyzeCFG(
    file1: File,
    file2: File,
    language1?: string,
    language2?: string
  ): Promise<AnalysisResult> {
    const formData = new FormData();
    formData.append("file1", file1);
    formData.append("file2", file2);
    if (language1) formData.append("language1", language1);
    if (language2) formData.append("language2", language2);

    const response = await fetch(`${this.baseURL}/analyze/cfg`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error("Failed to analyze CFG");
    }

    const data = await response.json();
    return data.data;
  }
}

export const api = new ApiClient();
