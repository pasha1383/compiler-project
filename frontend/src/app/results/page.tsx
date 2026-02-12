"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, AnalysisResult } from "@/lib/api";
import {
  SimilarityBarChart,
  OverallSimilarityGauge,
  VerdictCard,
} from "@/components/SimilarityCharts";

// Helper to safely convert to number
const toNumber = (val: any): number => {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return parseFloat(val) || 0;
  return 0;
};

function ResultsContent() {
  const searchParams = useSearchParams();
  const resultId = searchParams.get("id");
  
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resultId) {
      setError("No analysis result ID provided");
      setLoading(false);
      return;
    }

    const fetchResult = async () => {
      try {
        const data = await api.getAnalysisResult(resultId);
        setResult(data);
      } catch (err) {
        setError("Failed to fetch analysis result");
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [resultId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-300">Loading results...</p>
        </div>
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-8">
        <div className="max-w-4xl mx-auto text-center">
          <div className="bg-red-100 dark:bg-red-900/30 border border-red-400 text-red-700 dark:text-red-300 px-6 py-4 rounded-xl mb-6">
            {error || "Analysis result not found"}
          </div>
          <Link
            href="/"
            className="inline-block px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors"
          >
            Back to Upload
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="mb-8">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-slate-800 dark:text-white mb-2">
                Analysis Results
              </h1>
              <p className="text-slate-600 dark:text-slate-300">
                Detailed similarity comparison between the two source files
              </p>
            </div>
            <div className="flex gap-3">
              <Link
                href="/history"
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white font-medium rounded-lg transition-colors"
              >
                View History
              </Link>
              <Link
                href="/"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
              >
                New Comparison
              </Link>
            </div>
          </div>
        </header>

        {/* File Info */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6">
            <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">
              File 1
            </h3>
            <p className="text-lg font-semibold text-slate-800 dark:text-white">
              {result.submission1?.filename || "Unknown"}
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Language: {result.submission1?.language || "Unknown"}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6">
            <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">
              File 2
            </h3>
            <p className="text-lg font-semibold text-slate-800 dark:text-white">
              {result.submission2?.filename || "Unknown"}
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Language: {result.submission2?.language || "Unknown"}
            </p>
          </div>
        </div>

        {/* Verdict */}
        <div className="mb-8">
          <VerdictCard result={result} />
        </div>

        {/* Charts */}
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Similarity Metrics
            </h3>
            <SimilarityBarChart result={result} />
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Overall Score
            </h3>
            <OverallSimilarityGauge result={result} />
          </div>
        </div>

        {/* Score Details */}
        <div className="mt-8 bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
            Detailed Scores
          </h3>
          <div className="grid md:grid-cols-3 gap-6">
            {result.similarityScores?.map((score) => (
              <div
                key={score.level}
                className="p-4 bg-slate-50 dark:bg-slate-700 rounded-xl"
              >
                <h4 className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase">
                  {score.level} Analysis
                </h4>
                <p className="text-3xl font-bold text-slate-800 dark:text-white mt-2">
                  {toNumber(score.score).toFixed(1)}%
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                  {score.details}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Metadata */}
        <div className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
          <p>Analysis ID: {result.id}</p>
          <p>
            Created: {new Date(result.createdAt).toLocaleString()}
            {result.completedAt &&
              ` | Completed: ${new Date(result.completedAt).toLocaleString()}`}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-slate-600 dark:text-slate-300">Loading...</p>
          </div>
        </div>
      }
    >
      <ResultsContent />
    </Suspense>
  );
}
