"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { AnalysisResult } from "@/lib/api";

interface SimilarityChartProps {
  result: AnalysisResult;
}

// Helper to safely convert to number
const toNumber = (val: any): number => {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return parseFloat(val) || 0;
  return 0;
};

export function SimilarityBarChart({ result }: SimilarityChartProps) {
  const scores = result.similarityScores || [];
  
  const data = [
    {
      name: "Token Analysis",
      score: toNumber(scores.find((s) => s.level === "token")?.score),
      fullMark: 100,
    },
    {
      name: "AST Analysis",
      score: toNumber(scores.find((s) => s.level === "ast")?.score),
      fullMark: 100,
    },
    {
      name: "CFG Analysis",
      score: toNumber(scores.find((s) => s.level === "cfg")?.score),
      fullMark: 100,
    },
  ];

  return (
    <div className="w-full h-80">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fill: "#64748b" }} />
          <YAxis domain={[0, 100]} tick={{ fill: "#64748b" }} label={{ value: "Similarity %", angle: -90, position: "insideLeft" }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
            }}
            formatter={(value) => [`${toNumber(value).toFixed(1)}%`, "Score"]}
          />
          <Bar dataKey="score" fill="#3b82f6" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OverallSimilarityGauge({ result }: SimilarityChartProps) {
  const overallScore = toNumber(result.overallSimilarity);
  const verdict = result.finalVerdict;

  const data = [
    { name: "Similarity", value: overallScore },
    { name: "Difference", value: 100 - overallScore },
  ];

  const COLORS = verdict ? ["#ef4444", "#f1f5f9"] : ["#22c55e", "#f1f5f9"];

  return (
    <div className="flex flex-col items-center">
      <div className="w-full h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              startAngle={180}
              endAngle={0}
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="text-center -mt-8">
        <p className="text-4xl font-bold text-slate-800 dark:text-white">
          {overallScore.toFixed(1)}%
        </p>
        <p className="text-sm text-slate-500 mt-1">Overall Similarity</p>
      </div>
    </div>
  );
}

export function VerdictCard({ result }: SimilarityChartProps) {
  const verdict = result.finalVerdict;
  const overallScore = toNumber(result.overallSimilarity);

  return (
    <div
      className={`p-6 rounded-2xl ${
        verdict
          ? "bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800"
          : "bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800"
      }`}
    >
      <div className="flex items-center gap-4">
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center ${
            verdict
              ? "bg-red-100 dark:bg-red-800"
              : "bg-green-100 dark:bg-green-800"
          }`}
        >
          {verdict ? (
            <svg
              className="w-8 h-8 text-red-600 dark:text-red-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          ) : (
            <svg
              className="w-8 h-8 text-green-600 dark:text-green-300"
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
          )}
        </div>
        <div>
          <h3 className="text-xl font-bold text-slate-800 dark:text-white">
            {verdict ? "Plagiarism Detected" : "No Plagiarism Detected"}
          </h3>
          <p className="text-slate-600 dark:text-slate-300">
            {verdict
              ? `The code similarity score of ${overallScore.toFixed(1)}% exceeds the threshold of 70%.`
              : `The code similarity score of ${overallScore.toFixed(1)}% is below the threshold of 70%.`}
          </p>
        </div>
      </div>
    </div>
  );
}
