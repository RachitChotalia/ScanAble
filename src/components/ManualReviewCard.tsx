'use client';

import React, { useState } from 'react';
import { HelpCircle, CheckCircle2, ChevronDown, ChevronUp, ExternalLink, UserCheck, CheckSquare } from 'lucide-react';
import { ManualReviewItem } from '@/types/audit';

interface ManualReviewCardProps {
  item: ManualReviewItem;
}

export function ManualReviewCard({ item }: ManualReviewCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});

  const toggleStep = (idx: number) => {
    setCheckedSteps(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const isCompleted = item.verificationSteps.length > 0 && item.verificationSteps.every((_, i) => checkedSteps[i]);

  return (
    <div className={`border rounded-xl bg-white shadow-xs overflow-hidden transition-all duration-200 ${
      isCompleted ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200 hover:border-slate-300'
    }`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-5 py-4 flex items-start sm:items-center justify-between text-left gap-4 hover:bg-slate-50/70 transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 flex-1">
          <div className="flex items-center gap-2">
            <span className="tech-badge bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded text-[10px] font-bold">
              MANUAL REVIEW
            </span>
            <span className="tech-badge bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200 text-[10px]">
              Level {item.level}
            </span>
          </div>

          <div>
            <span className="font-bold text-sm text-brand-navy block">
              {item.criterion}
            </span>
            <span className="text-xs text-slate-500 line-clamp-1 mt-0.5">
              {item.title}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          {isCompleted && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              <CheckCircle2 className="w-3 h-3" />
              <span>Verified</span>
            </span>
          )}
          <div className="p-1 rounded-md text-slate-400 hover:text-brand-navy hover:bg-slate-200/60 transition-colors">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 pt-2 border-t border-slate-100 bg-slate-50/40 space-y-4 text-xs">
          {/* Why Manual Reason */}
          <div className="bg-purple-50/60 border border-purple-100 rounded-xl p-4">
            <div className="flex items-center gap-1.5 text-purple-800 font-bold mb-1">
              <UserCheck className="w-4 h-4 text-purple-600" />
              <span>Why Automated Testing Cannot Fully Conclude Conformance</span>
            </div>
            <p className="text-purple-900/80 leading-relaxed">
              {item.whyManual}
            </p>
          </div>

          {/* Step-by-Step Human Verification Checklist */}
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5 text-brand-navy font-bold">
                <CheckSquare className="w-4 h-4 text-brand-500" />
                <span>Manual Verification Checklist</span>
              </div>
              <a
                href={item.w3cUrl}
                target="_blank"
                rel="noreferrer"
                className="text-brand-600 hover:underline flex items-center gap-1 font-medium text-[11px]"
              >
                <span>W3C Understanding Doc</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="space-y-2.5">
              {item.verificationSteps.map((step, idx) => {
                const isChecked = Boolean(checkedSteps[idx]);
                return (
                  <label
                    key={idx}
                    onClick={() => toggleStep(idx)}
                    className={`flex items-start gap-2.5 p-2 rounded-lg cursor-pointer transition-colors ${
                      isChecked ? 'bg-emerald-50/60 border border-emerald-200/60' : 'bg-slate-50 hover:bg-slate-100/70 border border-slate-200/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {}}
                      className="mt-0.5 rounded text-brand-600 focus:ring-brand-500 h-3.5 w-3.5"
                    />
                    <span className={`text-xs leading-normal ${isChecked ? 'line-through text-slate-400' : 'text-slate-700'}`}>
                      {step}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
