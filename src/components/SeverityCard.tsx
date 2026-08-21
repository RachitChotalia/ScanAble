'use client';

import React from 'react';
import { AlertOctagon, AlertTriangle, AlertCircle, Info, Layers } from 'lucide-react';
import { IssueImpact } from '@/types/audit';

interface SeverityCardProps {
  label: string;
  count: number;
  impact?: IssueImpact | 'total';
  selected?: boolean;
  onClick?: () => void;
}

export function SeverityCard({ label, count, impact = 'moderate', selected, onClick }: SeverityCardProps) {
  const formattedCount = String(count).padStart(2, '0');

  const configs = {
    critical: {
      color: 'text-rose-600',
      bg: 'bg-rose-50/50',
      border: 'border-rose-200/80',
      activeBorder: 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50',
      dot: 'bg-rose-500',
      icon: AlertOctagon,
    },
    serious: {
      color: 'text-orange-600',
      bg: 'bg-orange-50/50',
      border: 'border-orange-200/80',
      activeBorder: 'border-orange-500 ring-2 ring-orange-500/20 bg-orange-50',
      dot: 'bg-orange-500',
      icon: AlertTriangle,
    },
    moderate: {
      color: 'text-amber-600',
      bg: 'bg-amber-50/50',
      border: 'border-amber-200/80',
      activeBorder: 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50',
      dot: 'bg-amber-500',
      icon: AlertCircle,
    },
    minor: {
      color: 'text-blue-600',
      bg: 'bg-blue-50/50',
      border: 'border-blue-200/80',
      activeBorder: 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50',
      dot: 'bg-blue-500',
      icon: Info,
    },
    total: {
      color: 'text-brand-navy',
      bg: 'bg-slate-50/50',
      border: 'border-slate-200/80',
      activeBorder: 'border-brand-500 ring-2 ring-brand-500/20 bg-slate-100',
      dot: 'bg-brand-500',
      icon: Layers,
    },
  };

  const current = configs[impact] || configs.total;
  const Icon = current.icon;

  return (
    <button
      onClick={onClick}
      className={`text-left p-4 rounded-xl transition-all duration-200 border w-full flex flex-col justify-between ${
        selected ? current.activeBorder : `${current.bg} ${current.border} hover:border-slate-300 hover:shadow-sm`
      }`}
    >
      <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${current.dot}`} />
          <span className="tech-badge text-slate-500 text-[11px]">{label}</span>
        </div>
        <Icon className={`w-3.5 h-3.5 ${current.color} opacity-70`} />
      </div>

      <div className="mt-3">
        <span className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${current.color}`}>
          {formattedCount}
        </span>
      </div>
    </button>
  );
}
