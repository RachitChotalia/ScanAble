'use client';

import React from 'react';
import { ShieldAlert, CheckCircle2, AlertTriangle, Clock, Database, Hash } from 'lucide-react';

interface ScoreGaugeProps {
  score: number;
  durationSeconds?: number;
  scanId?: string;
  pagesScanned?: number;
  manualReviewCount?: number;
  automatedPassedCount?: number;
  wcagLevel?: string;
}

export function ScoreGauge({
  score,
  durationSeconds = 12.4,
  scanId = 'D25C318B-AF3',
  pagesScanned = 1,
  manualReviewCount = 7,
  automatedPassedCount = 132,
  wcagLevel = 'AA',
}: ScoreGaugeProps) {
  // Determine score color theme
  let scoreColor = '#10B981'; // Green
  let scoreTheme = 'from-emerald-500 to-teal-400';
  let badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';

  if (score < 60) {
    scoreColor = '#EF4444';
    scoreTheme = 'from-rose-500 to-red-400';
    badgeColor = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (score < 80) {
    scoreColor = '#F59E0B';
    scoreTheme = 'from-amber-500 to-yellow-400';
    badgeColor = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (score < 90) {
    scoreColor = '#0066FF';
    scoreTheme = 'from-blue-600 via-brand-500 to-brand-cyan';
    badgeColor = 'bg-blue-50 text-brand-700 border-blue-200';
  }

  // Circular gauge stroke calculation
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  const shortId = (scanId || 'D25C318B').substring(0, 12).toUpperCase();

  return (
    <div className="glass-panel rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-card-soft">
      {/* Background ambient glow */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-brand-500/5 rounded-full blur-3xl -z-10 pointer-events-none" />

      {/* Technical Header Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
          <span className="tech-badge text-slate-500">AUDIT COMPLETE</span>
          <span className="tech-badge bg-brand-50 text-brand-700 px-2 py-0.5 rounded border border-brand-200/80 font-bold">
            WCAG 2.2 {wcagLevel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
          <div className="flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/60">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>DURATION: <strong>{durationSeconds}s</strong></span>
          </div>
          <div className="flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/60">
            <Hash className="w-3.5 h-3.5 text-slate-400" />
            <span>REQ: <strong>{shortId}</strong></span>
          </div>
          <div className="flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/60">
            <Database className="w-3.5 h-3.5 text-emerald-500" />
            <span>STORAGE: <strong>STORED</strong></span>
          </div>
        </div>
      </div>

      {/* Main Score & Audit Summary */}
      <div className="mt-6 flex flex-col lg:flex-row items-center justify-between gap-8">
        {/* Left: Score Gauge */}
        <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
          <div className="relative w-36 h-36 flex items-center justify-center flex-shrink-0">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 160 160">
              {/* Background track */}
              <circle
                cx="80"
                cy="80"
                r={radius}
                className="text-slate-100"
                strokeWidth="12"
                stroke="currentColor"
                fill="transparent"
              />
              {/* Animated Progress Track */}
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke={scoreColor}
                strokeWidth="12"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
                style={{ transition: 'stroke-dashoffset 1.5s ease-in-out' }}
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-4xl font-extrabold tracking-tight text-brand-navy">{score}</span>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider -mt-1">/ 100</span>
            </div>
          </div>

          <div className="flex flex-col">
            <h2 className="text-lg font-bold text-brand-navy">Automated Accessibility Score</h2>
            <p className="text-xs text-slate-500 max-w-sm mt-1 leading-relaxed">
              Derived from automated DOM evaluations across <strong>{pagesScanned} page(s)</strong>.
              Normalized using WCAG severity-weighted penalty calculation.
            </p>

            <div className="flex flex-wrap items-center gap-2 mt-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Manual Review Required ({manualReviewCount} criteria)</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{automatedPassedCount} Checks Passed</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Key Notice on Conformance */}
        <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-4 text-xs text-slate-600 max-w-md">
          <div className="font-semibold text-brand-navy flex items-center gap-1.5 mb-1">
            <ShieldAlert className="w-4 h-4 text-brand-500" />
            <span>WCAG 2.2 Conformance Principle</span>
          </div>
          <p className="leading-relaxed">
            Automated tools verify programmatically testable rules (contrast, ARIA, target size).
            Official conformance also requires manual verification of subjective criteria such as focus order and cognitive flows.
          </p>
        </div>
      </div>
    </div>
  );
}
