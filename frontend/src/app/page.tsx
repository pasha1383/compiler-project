"use client";

import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, Submission, AnalysisResult } from "@/lib/api";

interface FileUpload {
  file: File;
  content: string;
}

export default function HomePage() {
  const router = useRouter();
  const [file1, setFile1] = useState<FileUpload | null>(null);
  const [file2, setFile2] = useState<FileUpload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onDrop1 = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setFile1({
          file,
          content: reader.result as string,
        });
      };
      reader.readAsText(file);
    }
  }, []);

  const onDrop2 = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setFile2({
          file,
          content: reader.result as string,
        });
      };
      reader.readAsText(file);
    }
  }, []);

  const dropzone1 = useDropzone({
    onDrop: onDrop1,
    accept: {
      "text/plain": [".txt"],
      "text/javascript": [".js"],
      "text/typescript": [".ts", ".tsx"],
      "text/x-python": [".py"],
      "text/x-java": [".java"],
      "text/x-c": [".c", ".cpp"],
      "text/x-csharp": [".cs"],
      "text/x-go": [".go"],
      "text/x-rust": [".rs"],
      "text/x-ruby": [".rb"],
    },
    multiple: false,
  });

  const dropzone2 = useDropzone({
    onDrop: onDrop2,
    accept: {
      "text/plain": [".txt"],
      "text/javascript": [".js"],
      "text/typescript": [".ts", ".tsx"],
      "text/x-python": [".py"],
      "text/x-java": [".java"],
      "text/x-c": [".c", ".cpp"],
      "text/x-csharp": [".cs"],
      "text/x-go": [".go"],
      "text/x-rust": [".rs"],
      "text/x-ruby": [".rb"],
    },
    multiple: false,
  });

  const getLanguageFromFilename = (filename: string): string => {
    const ext = filename.split(".").pop()?.toLowerCase();
    const languageMap: { [key: string]: string } = {
      js: "javascript",
      ts: "typescript",
      tsx: "typescript",
      py: "python",
      java: "java",
      c: "c",
      cpp: "cpp",
      cs: "csharp",
      go: "go",
      rs: "rust",
      rb: "ruby",
      php: "php",
      swift: "swift",
      kt: "kotlin",
      txt: "text",
    };
    return languageMap[ext || ""] || "unknown";
  };

  const handleCompare = async () => {
    if (!file1 || !file2) {
      setError("Please upload both files");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      console.log('[Frontend] Starting comparison...');
      
      // Step 1: Create submission 1
      console.log('[Frontend] Creating submission 1 for:', file1.file.name);
      let submission1: Submission;
      try {
        submission1 = await api.createSubmission({
          filename: file1.file.name,
          content: file1.content,
          language: getLanguageFromFilename(file1.file.name),
        });
        console.log('[Frontend] Submission 1 created:', submission1.id);
      } catch (err: any) {
        console.error('[Frontend] Failed to create submission 1:', err);
        throw new Error(`Failed to upload file 1: ${err.message}`);
      }

      // Step 2: Create submission 2
      console.log('[Frontend] Creating submission 2 for:', file2.file.name);
      let submission2: Submission;
      try {
        submission2 = await api.createSubmission({
          filename: file2.file.name,
          content: file2.content,
          language: getLanguageFromFilename(file2.file.name),
        });
        console.log('[Frontend] Submission 2 created:', submission2.id);
      } catch (err: any) {
        console.error('[Frontend] Failed to create submission 2:', err);
        throw new Error(`Failed to upload file 2: ${err.message}`);
      }

      // Step 3: Compare submissions
      console.log('[Frontend] Comparing submissions:', submission1.id, submission2.id);
      let result: AnalysisResult;
      try {
        result = await api.compareSubmissions(submission1.id, submission2.id);
        console.log('[Frontend] Comparison result:', result);
        
        // Validate the result has an ID
        if (!result || !result.id) {
          console.error('[Frontend] Invalid result - no ID:', result);
          throw new Error('Invalid response from server: missing analysis ID');
        }
        
        console.log('[Frontend] Redirecting to results page with ID:', result.id);
      } catch (err: any) {
        console.error('[Frontend] Failed to compare:', err);
        throw new Error(`Comparison failed: ${err.message}`);
      }

      // Step 4: Redirect to results page
      router.push(`/results?id=${result.id}`);
    } catch (err: any) {
      console.error('[Frontend] Error during comparison:', err);
      setError(err.message || "An error occurred during analysis");
      setLoading(false);
    }
  };

  const reset = () => {
    setFile1(null);
    setFile2(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* Navigation */}
      <nav className="bg-white dark:bg-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center">
              <svg
                className="w-8 h-8 text-blue-600 mr-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              <h1 className="text-xl font-bold text-slate-800 dark:text-white">
                Plagiarism Detector
              </h1>
            </div>
            <div className="flex space-x-4">
              <Link
                href="/history"
                className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white px-3 py-2 rounded-md text-sm font-medium"
              >
                History
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-slate-800 dark:text-white mb-4">
            Code Plagiarism Detection
          </h2>
          <p className="text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
            Compare two source code files using advanced multi-layer analysis:
            Token-based, AST structural, and CFG behavioral comparison.
          </p>
        </div>

        {/* Upload Section */}
        <div className="grid md:grid-cols-2 gap-8 mb-8">
          {/* File 1 Upload */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6">
            <div className="flex items-center mb-4">
              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mr-3">
                <span className="text-blue-600 dark:text-blue-300 font-bold">1</span>
              </div>
              <h3 className="text-xl font-semibold text-slate-800 dark:text-white">
                Source File A
              </h3>
            </div>
            <div
              {...dropzone1.getRootProps()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                dropzone1.isDragActive
                  ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                  : "border-slate-300 dark:border-slate-600 hover:border-blue-400"
              }`}
            >
              <input {...dropzone1.getInputProps()} />
              {file1 ? (
                <div className="text-left">
                  <div className="flex items-center">
                    <svg
                      className="w-8 h-8 text-green-500 mr-3"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <div>
                      <p className="font-medium text-slate-800 dark:text-white">
                        {file1.file.name}
                      </p>
                      <p className="text-sm text-slate-500">
                        {(file1.file.size / 1024).toFixed(2)} KB •{" "}
                        {getLanguageFromFilename(file1.file.name)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <svg
                    className="w-12 h-12 text-slate-400 mx-auto mb-3"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                  <p className="text-slate-600 dark:text-slate-300 mb-2">
                    {dropzone1.isDragActive
                      ? "Drop the file here"
                      : "Drag & drop a file here, or click to select"}
                  </p>
                  <p className="text-sm text-slate-400">
                    Supports: .js, .ts, .py, .java, .c, .cpp, .go, .rs, .rb
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* File 2 Upload */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6">
            <div className="flex items-center mb-4">
              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mr-3">
                <span className="text-blue-600 dark:text-blue-300 font-bold">2</span>
              </div>
              <h3 className="text-xl font-semibold text-slate-800 dark:text-white">
                Source File B
              </h3>
            </div>
            <div
              {...dropzone2.getRootProps()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                dropzone2.isDragActive
                  ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                  : "border-slate-300 dark:border-slate-600 hover:border-blue-400"
              }`}
            >
              <input {...dropzone2.getInputProps()} />
              {file2 ? (
                <div className="text-left">
                  <div className="flex items-center">
                    <svg
                      className="w-8 h-8 text-green-500 mr-3"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <div>
                      <p className="font-medium text-slate-800 dark:text-white">
                        {file2.file.name}
                      </p>
                      <p className="text-sm text-slate-500">
                        {(file2.file.size / 1024).toFixed(2)} KB •{" "}
                        {getLanguageFromFilename(file2.file.name)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <svg
                    className="w-12 h-12 text-slate-400 mx-auto mb-3"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                  <p className="text-slate-600 dark:text-slate-300 mb-2">
                    {dropzone2.isDragActive
                      ? "Drop the file here"
                      : "Drag & drop a file here, or click to select"}
                  </p>
                  <p className="text-sm text-slate-400">
                    Supports: .js, .ts, .py, .java, .c, .cpp, .go, .rs, .rb
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center gap-4 mb-8">
          <button
            onClick={handleCompare}
            disabled={loading || !file1 || !file2}
            className="px-8 py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-semibold rounded-xl transition-colors flex items-center"
          >
            {loading ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Analyzing...
              </>
            ) : (
              <>
                <svg
                  className="w-5 h-5 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                  />
                </svg>
                Compare Files
              </>
            )}
          </button>
          <button
            onClick={reset}
            disabled={loading}
            className="px-8 py-4 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white font-semibold rounded-xl transition-colors"
          >
            Reset
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="max-w-2xl mx-auto bg-red-100 dark:bg-red-900/30 border border-red-400 text-red-700 dark:text-red-300 px-6 py-4 rounded-xl mb-8">
            <div className="flex items-center">
              <svg
                className="w-5 h-5 mr-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              {error}
            </div>
          </div>
        )}

        {/* Features Section */}
        <div className="mt-16 grid md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-blue-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-2">
              Token Analysis
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm">
              Lexical comparison of code tokens and sequences
            </p>
          </div>
          <div className="text-center">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-green-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-2">
              AST Analysis
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm">
              Structural comparison of Abstract Syntax Trees
            </p>
          </div>
          <div className="text-center">
            <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-purple-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0121 18.382V7.618a1 1 0 01-.806-.984A11.962 11.962 0 0115 11c-3.473 0-6.659-1.466-8.906-3.82a1 1 0 01-.094-1.322L9 7m0 13l6-3m-6 3V7"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-2">
              CFG Analysis
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm">
              Behavioral comparison of Control Flow Graphs
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
