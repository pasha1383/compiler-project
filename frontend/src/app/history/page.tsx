"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, AnalysisHistoryItem } from "@/lib/api";

// Helper to safely convert to number
const toNumber = (val: any): number => {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return parseFloat(val) || 0;
  return 0;
};

export default function HistoryPage() {
  const [history, setHistory] = useState<AnalysisHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const data = await api.getAnalysisHistory();
        setHistory(data);
      } catch (err) {
        setError("Failed to fetch analysis history");
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, []);

  const getSimilarityColor = (score: number): string => {
    if (score >= 70) return "text-red-600 dark:text-red-400";
    if (score >= 40) return "text-yellow-600 dark:text-yellow-400";
    return "text-green-600 dark:text-green-400";
  };

  const getVerdictBadge = (verdict: boolean): React.ReactNode => {
    if (verdict) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
          Plagiarism
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
        Clean
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <header className="mb-8">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-slate-800 dark:text-white mb-2">
                Analysis History
              </h1>
              <p className="text-slate-600 dark:text-slate-300">
                View all previous plagiarism detection analyses
              </p>
            </div>
            <Link
              href="/"
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors"
            >
              New Comparison
            </Link>
          </div>
        </header>

        {/* Error Message */}
        {error && (
          <div className="bg-red-100 dark:bg-red-900/30 border border-red-400 text-red-700 dark:text-red-300 px-4 py-3 rounded-xl mb-6">
            {error}
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-6">
                <p className="text-sm text-slate-500 dark:text-slate-400">Total Analyses</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-white">
                  {history.length}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-6">
                <p className="text-sm text-slate-500 dark:text-slate-400">Plagiarism Detected</p>
                <p className="text-3xl font-bold text-red-600">
                  {history.filter((h) => h.finalVerdict).length}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-6">
                <p className="text-sm text-slate-500 dark:text-slate-400">Clean</p>
                <p className="text-3xl font-bold text-green-600">
                  {history.filter((h) => !h.finalVerdict).length}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-6">
                <p className="text-sm text-slate-500 dark:text-slate-400">Avg Similarity</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-white">
                  {history.length > 0
                    ? (
                        history.reduce((sum, h) => sum + toNumber(h.overallSimilarity), 0) /
                        history.length
                      ).toFixed(1)
                    : 0}
                  %
                </p>
              </div>
            </div>

            {/* Table */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className="bg-slate-50 dark:bg-slate-700">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Date
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        File A
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        File B
                      </th>
                      <th className="px-6 py-4 text-center text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Similarity
                      </th>
                      <th className="px-6 py-4 text-center text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Verdict
                      </th>
                      <th className="px-6 py-4 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {history.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-12 text-center text-slate-500 dark:text-slate-400"
                        >
                          <div className="flex flex-col items-center">
                            <svg
                              className="w-16 h-16 mb-4 text-slate-300 dark:text-slate-600"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.5}
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                              />
                            </svg>
                            <p className="text-lg font-medium mb-2">No analyses yet</p>
                            <p className="text-sm mb-4">
                              Upload two files to perform your first plagiarism check
                            </p>
                            <Link
                              href="/"
                              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
                            >
                              Start Analysis
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      history.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <p className="text-sm text-slate-900 dark:text-white">
                              {new Date(item.createdAt).toLocaleDateString()}
                            </p>
                            <p className="text-xs text-slate-500">
                              {new Date(item.createdAt).toLocaleTimeString()}
                            </p>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm font-medium text-slate-900 dark:text-white truncate max-w-xs">
                              {item.filename1}
                            </p>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm font-medium text-slate-900 dark:text-white truncate max-w-xs">
                              {item.filename2}
                            </p>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span
                              className={`text-lg font-bold ${getSimilarityColor(
                                toNumber(item.overallSimilarity)
                              )}`}
                            >
                              {toNumber(item.overallSimilarity).toFixed(1)}%
                            </span>
                          </td>
                          <td className="px-6 py-4 text-center">
                            {getVerdictBadge(item.finalVerdict)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Link
                              href={`/results?id=${item.id}`}
                              className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 font-medium text-sm"
                            >
                              View Details
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
