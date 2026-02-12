"use client";

import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import axios from "axios";

interface FileUpload {
  file: File;
  content: string;
}

export default function PlagiarismChecker() {
  const [file1, setFile1] = useState<FileUpload | null>(null);
  const [file2, setFile2] = useState<FileUpload | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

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
      "text/typescript": [".ts"],
      "text/x-python": [".py"],
      "text/x-java": [".java"],
      "text/x-c": [".c", ".cpp"],
    },
    multiple: false,
  });

  const dropzone2 = useDropzone({
    onDrop: onDrop2,
    accept: {
      "text/plain": [".txt"],
      "text/javascript": [".js"],
      "text/typescript": [".ts"],
      "text/x-python": [".py"],
      "text/x-java": [".java"],
      "text/x-c": [".c", ".cpp"],
    },
    multiple: false,
  });

  const handleCompare = async () => {
    if (!file1 || !file2) {
      setError("Please upload both files");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Upload first file
      const submission1 = await axios.post(`${API_URL}/submissions`, {
        filename: file1.file.name,
        content: file1.content,
        language: getLanguageFromFilename(file1.file.name),
      });

      // Upload second file
      const submission2 = await axios.post(`${API_URL}/submissions`, {
        filename: file2.file.name,
        content: file2.content,
        language: getLanguageFromFilename(file2.file.name),
      });

      // Compare submissions
      const comparison = await axios.post(`${API_URL}/analysis/compare`, {
        submissionId1: submission1.data.id,
        submissionId2: submission2.data.id,
      });

      setResult(comparison.data);
    } catch (err: any) {
      setError(err.response?.data?.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const getLanguageFromFilename = (filename: string): string => {
    const ext = filename.split(".").pop()?.toLowerCase();
    const languageMap: { [key: string]: string } = {
      js: "javascript",
      ts: "typescript",
      py: "python",
      java: "java",
      c: "c",
      cpp: "cpp",
      txt: "text",
    };
    return languageMap[ext || ""] || "unknown";
  };

  const reset = () => {
    setFile1(null);
    setFile2(null);
    setResult(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-8">
      <div className="max-w-6xl mx-auto">
        <header className="mb-12 text-center">
          <h1 className="text-4xl font-bold text-slate-800 dark:text-white mb-4">
            Code Plagiarism Detection
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-300">
            Compare two source code files using Token, AST, and CFG analysis
          </p>
        </header>

        <div className="grid md:grid-cols-2 gap-8 mb-8">
          {/* File 1 Upload */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6">
            <h2 className="text-xl font-semibold text-slate-800 dark:text-white mb-4">
              Source File 1
            </h2>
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
                  <p className="font-medium text-slate-800 dark:text-white">
                    {file1.file.name}
                  </p>
                  <p className="text-sm text-slate-500">
                    {(file1.file.size / 1024).toFixed(2)} KB
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-slate-600 dark:text-slate-300 mb-2">
                    {dropzone1.isDragActive
                      ? "Drop the file here"
                      : "Drag & drop a file here, or click to select"}
                  </p>
                  <p className="text-sm text-slate-400">
                    Supports: .js, .ts, .py, .java, .c, .cpp, .txt
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* File 2 Upload */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6">
            <h2 className="text-xl font-semibold text-slate-800 dark:text-white mb-4">
              Source File 2
            </h2>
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
                  <p className="font-medium text-slate-800 dark:text-white">
                    {file2.file.name}
                  </p>
                  <p className="text-sm text-slate-500">
                    {(file2.file.size / 1024).toFixed(2)} KB
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-slate-600 dark:text-slate-300 mb-2">
                    {dropzone2.isDragActive
                      ? "Drop the file here"
                      : "Drag & drop a file here, or click to select"}
                  </p>
                  <p className="text-sm text-slate-400">
                    Supports: .js, .ts, .py, .java, .c, .cpp, .txt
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
            className="px-8 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-semibold rounded-xl transition-colors"
          >
            {loading ? "Analyzing..." : "Compare Files"}
          </button>
          <button
            onClick={reset}
            className="px-8 py-3 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white font-semibold rounded-xl transition-colors"
          >
            Reset
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-100 dark:bg-red-900/30 border border-red-400 text-red-700 dark:text-red-300 px-4 py-3 rounded-xl mb-8">
            {error}
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-8">
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-6">
              Analysis Results
            </h2>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-6">
                <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Token Similarity
                </h3>
                <p className="text-3xl font-bold text-slate-800 dark:text-white">
                  {result.similarityScores?.find(
                    (s: any) => s.level === "token"
                  )?.score || 0}
                  %
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-6">
                <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">
                  AST Similarity
                </h3>
                <p className="text-3xl font-bold text-slate-800 dark:text-white">
                  {result.similarityScores?.find(
                    (s: any) => s.level === "ast"
                  )?.score || 0}
                  %
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-6">
                <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">
                  CFG Similarity
                </h3>
                <p className="text-3xl font-bold text-slate-800 dark:text-white">
                  {result.similarityScores?.find(
                    (s: any) => s.level === "cfg"
                  )?.score || 0}
                  %
                </p>
              </div>
            </div>
            <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
              <h3 className="text-sm font-medium text-blue-800 dark:text-blue-300 mb-1">
                Overall Similarity
              </h3>
              <p className="text-4xl font-bold text-blue-600 dark:text-blue-400">
                {result.overallSimilarity || 0}%
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
