'use client';

import React, { useState } from 'react';
import { Globe, Clock, ExternalLink, ShieldCheck, AlertCircle, Filter } from 'lucide-react';
import { ScannedPageItem } from '@/types/audit';

interface PageDrilldownProps {
  pages: ScannedPageItem[];
  selectedUrl?: string | null;
  onSelectPage?: (url: string | null) => void;
}

export function PageDrilldown({ pages, selectedUrl, onSelectPage }: PageDrilldownProps) {
  return (
    <div className="glass-panel rounded-2xl p-6 shadow-card-soft">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 mb-4">
        <div>
          <h3 className="text-base font-bold text-brand-navy">Scanned Pages Explorer ({pages.length})</h3>
          <p className="text-xs text-slate-500 mt-0.5">Individual page scores and violation distribution</p>
        </div>

        {selectedUrl && (
          <button
            onClick={() => onSelectPage?.(null)}
            className="flex items-center gap-1 text-xs font-semibold text-brand-600 bg-brand-50 hover:bg-brand-100 px-3 py-1.5 rounded-lg border border-brand-200"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Clear Page Filter</span>
          </button>
        )}
      </div>

      <div className="space-y-2.5">
        {pages.map((page, idx) => {
          const isSelected = selectedUrl === page.url;
          const totalIssues = page.violationsCount.total;

          let scoreBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
          if (page.score < 70) scoreBadge = 'bg-rose-50 text-rose-700 border-rose-200';
          else if (page.score < 85) scoreBadge = 'bg-amber-50 text-amber-700 border-amber-200';

          return (
            <div
              key={page.id || idx}
              onClick={() => onSelectPage?.(isSelected ? null : page.url)}
              className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                isSelected
                  ? 'border-brand-500 bg-blue-50/50 shadow-sm ring-1 ring-brand-500/20'
                  : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/60'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 font-mono text-xs font-bold flex-shrink-0">
                  {idx + 1}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-brand-navy truncate block">
                      {page.title || page.url}
                    </span>
                    <a
                      href={page.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-slate-400 hover:text-brand-600 flex-shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500 font-mono">
                    <span className="truncate max-w-xs">{page.url}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {page.loadTimeMs}ms
                    </span>
                    <span>•</span>
                    <span className="tech-badge text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                      DEPTH {page.depth}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 flex-shrink-0 justify-between sm:justify-end border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                {/* Issues counts */}
                <div className="flex items-center gap-1.5 text-xs font-mono">
                  {page.violationsCount.critical > 0 && (
                    <span className="tech-badge bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded border border-rose-200">
                      {page.violationsCount.critical} crit
                    </span>
                  )}
                  {page.violationsCount.serious > 0 && (
                    <span className="tech-badge bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded border border-orange-200">
                      {page.violationsCount.serious} ser
                    </span>
                  )}
                  <span className="text-slate-600 font-semibold">
                    {totalIssues} {totalIssues === 1 ? 'issue' : 'issues'}
                  </span>
                </div>

                {/* Score */}
                <div className={`tech-badge px-2.5 py-1 rounded-lg border font-bold text-xs ${scoreBadge}`}>
                  SCORE {page.score}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
