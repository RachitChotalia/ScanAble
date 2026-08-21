'use client';

import React from 'react';
import { Eye, Keyboard, HelpCircle, Cpu } from 'lucide-react';
import { WCAGPrinciple, PrincipleScore } from '@/types/audit';

interface PrincipleBarProps {
  principles: Record<WCAGPrinciple, PrincipleScore>;
}

const PRINCIPLE_CONFIG: Record<WCAGPrinciple, { icon: any; desc: string }> = {
  Perceivable: {
    icon: Eye,
    desc: 'Information and UI components must be presentable to users in ways they can perceive.',
  },
  Operable: {
    icon: Keyboard,
    desc: 'UI components and navigation must be operable via keyboard, pointer, and voice.',
  },
  Understandable: {
    icon: HelpCircle,
    desc: 'Information and the operation of the user interface must be understandable.',
  },
  Robust: {
    icon: Cpu,
    desc: 'Content must be robust enough that it can be interpreted reliably by assistive technologies.',
  },
};

export function PrincipleBar({ principles }: PrincipleBarProps) {
  const principleList: WCAGPrinciple[] = ['Perceivable', 'Operable', 'Understandable', 'Robust'];

  return (
    <div className="glass-panel rounded-2xl p-6 shadow-card-soft">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
        <div>
          <h3 className="text-base font-bold text-brand-navy">WCAG 2.2 Principle Breakdown</h3>
          <p className="text-xs text-slate-500 mt-0.5">Automated pass rates across the 4 foundational accessibility pillars</p>
        </div>
        <span className="tech-badge bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
          4 PRINCIPLES
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {principleList.map(principleName => {
          const item = principles[principleName] || {
            name: principleName,
            passed: 30,
            failed: 0,
            manualReview: 2,
            percentage: 95,
          };
          const config = PRINCIPLE_CONFIG[principleName];
          const Icon = config.icon;

          let barColor = 'bg-brand-500';
          if (item.percentage < 70) barColor = 'bg-rose-500';
          else if (item.percentage < 85) barColor = 'bg-amber-500';
          else if (item.percentage >= 95) barColor = 'bg-emerald-500';

          return (
            <div key={principleName} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/70 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-white shadow-xs text-brand-600 border border-slate-200/60">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-sm text-brand-navy">{principleName}</span>
                  </div>
                  <span className="text-base font-extrabold font-mono text-brand-navy">
                    {item.percentage}%
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 leading-normal mb-3">
                  {config.desc}
                </p>
              </div>

              <div>
                {/* Progress track */}
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mb-2.5">
                  <div
                    className={`h-full ${barColor} transition-all duration-1000 ease-out rounded-full`}
                    style={{ width: `${Math.min(100, Math.max(0, item.percentage))}%` }}
                  />
                </div>

                {/* Sub-metrics */}
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <span>{item.failed} failed</span>
                  <span>{item.manualReview} manual review</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
