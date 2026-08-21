'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Sparkles, CheckCircle, AlertCircle, FileCode, CheckSquare, Compass } from 'lucide-react';
import { ViolationItem } from '@/types/audit';
import { CodeBlock } from './CodeBlock';

interface ViolationCardProps {
  violation: ViolationItem;
  index: number;
  defaultExpanded?: boolean;
}

export function ViolationCard({ violation, index, defaultExpanded = false }: ViolationCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const impactStyles = {
    critical: 'bg-rose-50 text-rose-700 border-rose-200',
    serious: 'bg-orange-50 text-orange-700 border-orange-200',
    moderate: 'bg-amber-50 text-amber-800 border-amber-200',
    minor: 'bg-blue-50 text-blue-700 border-blue-200',
  };

  const currentImpactStyle = impactStyles[violation.impact] || impactStyles.moderate;

  return (
    <div className="border border-slate-200 rounded-xl bg-white shadow-xs overflow-hidden transition-all duration-200 hover:border-slate-300">
      {/* Header Bar */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-5 py-4 flex items-start sm:items-center justify-between text-left gap-4 hover:bg-slate-50/70 transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3.5 flex-1">
          <div className="flex items-center gap-2">
            <span className={`tech-badge px-2 py-0.5 rounded border uppercase font-bold text-[10px] ${currentImpactStyle}`}>
              {violation.impact}
            </span>
            <span className="tech-badge bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200 text-[10px]">
              {violation.wcagLevel}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="font-bold text-sm text-brand-navy">
              {violation.wcagCriterion}
            </span>
            <span className="text-xs text-slate-500 line-clamp-1 mt-0.5">
              {violation.description}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <span className="hidden md:inline-block tech-badge text-slate-400 text-[10px]">
            {violation.principle}
          </span>
          <div className="p-1 rounded-md text-slate-400 hover:text-brand-navy hover:bg-slate-200/60 transition-colors">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </div>
      </button>

      {/* Expanded Details */}
      {expanded && (
        <div className="px-5 pb-5 pt-2 border-t border-slate-100 bg-slate-50/40 space-y-5 text-xs">
          {/* Metadata Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
            <div className="bg-white p-3 rounded-lg border border-slate-200/80">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Affected Page</span>
              <a
                href={violation.pageUrl}
                target="_blank"
                rel="noreferrer"
                className="text-brand-600 hover:underline font-mono truncate block flex items-center gap-1"
              >
                <span className="truncate">{violation.pageUrl}</span>
                <ExternalLink className="w-3 h-3 flex-shrink-0" />
              </a>
            </div>

            <div className="bg-white p-3 rounded-lg border border-slate-200/80">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Selector</span>
              <code className="text-slate-700 font-mono text-[11px] block truncate bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200/60">
                {violation.target || 'body'}
              </code>
            </div>

            <div className="bg-white p-3 rounded-lg border border-slate-200/80">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Official Standard</span>
              <a
                href={violation.helpUrl || 'https://www.w3.org/WAI/WCAG22/quickref/'}
                target="_blank"
                rel="noreferrer"
                className="text-brand-600 hover:underline font-medium flex items-center gap-1"
              >
                <span>W3C WCAG 2.2 Spec</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* HTML Snapshot */}
          {violation.html && (
            <div>
              <div className="flex items-center gap-1.5 text-slate-700 font-semibold mb-1.5">
                <FileCode className="w-3.5 h-3.5 text-slate-500" />
                <span>Detected HTML Snippet</span>
              </div>
              <CodeBlock code={violation.html} language="html" title="Rendered DOM Element" />
            </div>
          )}

          {/* Why This Matters (AI / Expert Context) */}
          <div className="bg-white rounded-xl p-4 border border-blue-100 shadow-xs">
            <div className="flex items-center gap-1.5 text-brand-700 font-bold mb-1">
              <Compass className="w-4 h-4 text-brand-500" />
              <span>Why This Matters to Users</span>
            </div>
            <p className="text-slate-600 text-xs leading-relaxed">
              {violation.whyItMatters || violation.explanation || violation.description}
            </p>
          </div>

          {/* Suggested Fix (AI Code Remediation) */}
          {violation.correctedCode && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                  <span>AI-Assisted Corrected Code Suggestion</span>
                </div>
                <span className="tech-badge text-[9px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200">
                  REMEDIATION
                </span>
              </div>
              <CodeBlock code={violation.correctedCode} language="html" title="WCAG 2.2 Conforming Solution" />
            </div>
          )}

          {/* Step-by-Step Developer Verification */}
          {violation.verification && (
            <div className="bg-slate-100/80 rounded-lg p-3 border border-slate-200 text-slate-700">
              <div className="flex items-center gap-1.5 font-bold text-xs text-brand-navy mb-1">
                <CheckSquare className="w-3.5 h-3.5 text-brand-500" />
                <span>How to Verify the Fix</span>
              </div>
              <p className="text-xs text-slate-600">
                {violation.verification}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
