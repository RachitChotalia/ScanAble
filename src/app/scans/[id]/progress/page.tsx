'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Globe, Layers, AlertCircle, Compass, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';

export default function ScanProgressPage() {
  const params = useParams();
  const router = useRouter();
  const scanId = params.id as string;

  const [progress, setProgress] = useState({
    status: 'IN_PROGRESS',
    discovered: 1,
    scanned: 0,
    currentUrl: 'Connecting to headless Chromium...',
    violationsFound: 0,
    statusText: 'Initializing crawl queue and DOM renderer...',
  });

  const [pollErrorCount, setPollErrorCount] = useState(0);

  useEffect(() => {
    let interval: any;

    const fetchStatus = async () => {
      try {
        const res = await fetch(`/api/scans/${scanId}/status`);
        if (res.ok) {
          const data = await res.json();
          setProgress(prev => ({
            ...prev,
            status: data.status,
            discovered: data.discovered ?? prev.discovered,
            scanned: data.scanned ?? prev.scanned,
            currentUrl: data.currentUrl || prev.currentUrl,
            violationsFound: data.violationsFound ?? prev.violationsFound,
            statusText: data.statusText || prev.statusText,
          }));

          if (data.status === 'COMPLETED') {
            toast.success('Audit successfully completed!');
            clearInterval(interval);
            setTimeout(() => {
              router.push(`/scans/${scanId}`);
            }, 800);
          } else if (data.status === 'FAILED') {
            toast.error(data.error || 'Audit encountered an issue');
            clearInterval(interval);
          }
        }
      } catch {
        setPollErrorCount(c => c + 1);
      }
    };

    fetchStatus();
    interval = setInterval(fetchStatus, 1500);

    return () => clearInterval(interval);
  }, [scanId, router]);

  // Calculate percentage
  const total = Math.max(1, progress.discovered);
  const percentage = Math.min(100, Math.max(10, Math.round((progress.scanned / total) * 100)));

  const steps = [
    { label: 'Dispatched Chromium', active: true, done: progress.scanned > 0 },
    { label: 'Rendering Dynamic DOM', active: progress.status === 'IN_PROGRESS', done: progress.scanned > 0 },
    { label: 'Running axe & WCAG 2.2 Checks', active: progress.status === 'IN_PROGRESS', done: progress.violationsFound > 0 },
    { label: 'Mapping Success Criteria', active: progress.status === 'IN_PROGRESS', done: progress.status === 'COMPLETED' },
    { label: 'Generating AI Remediations', active: progress.status === 'IN_PROGRESS', done: progress.status === 'COMPLETED' },
  ];

  return (
    <div className="py-10 max-w-3xl mx-auto">
      <div className="glass-panel rounded-3xl p-8 sm:p-12 shadow-xl shadow-brand-500/5 relative overflow-hidden border border-slate-200">
        {/* Glow effect */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-brand-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Top Header */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-mono font-bold mb-4 shadow-xs">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-600" />
            <span>AUDIT IN PROGRESS</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-brand-navy">
            Scanning Target Website
          </h1>
          <p className="font-mono text-xs sm:text-sm text-brand-600 mt-2 truncate max-w-md mx-auto">
            {progress.currentUrl}
          </p>
        </div>

        {/* Real-time Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-8">
          <div className="bg-white/80 p-3.5 rounded-xl border border-slate-200/80 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Discovered</span>
            <span className="text-2xl font-extrabold text-brand-navy font-mono">{progress.discovered}</span>
          </div>
          <div className="bg-white/80 p-3.5 rounded-xl border border-slate-200/80 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Scanned</span>
            <span className="text-2xl font-extrabold text-brand-600 font-mono">{progress.scanned}</span>
          </div>
          <div className="bg-white/80 p-3.5 rounded-xl border border-slate-200/80 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Violations</span>
            <span className="text-2xl font-extrabold text-amber-600 font-mono">{progress.violationsFound}</span>
          </div>
          <div className="bg-white/80 p-3.5 rounded-xl border border-slate-200/80 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Progress</span>
            <span className="text-2xl font-extrabold text-emerald-600 font-mono">{percentage}%</span>
          </div>
        </div>

        {/* Animated Progress Bar */}
        <div className="mt-8">
          <div className="flex justify-between items-center text-xs font-mono text-slate-500 mb-2">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-brand-500 animate-ping" />
              {progress.statusText}
            </span>
            <span>{percentage}%</span>
          </div>

          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
            <div
              className="h-full bg-gradient-to-r from-brand-600 via-brand-500 to-brand-cyan rounded-full transition-all duration-700 ease-out"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>

        {/* Live Step Tracker */}
        <div className="mt-10 pt-8 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Pipeline Execution Stages</h3>
          <div className="space-y-3">
            {steps.map((step, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  {step.done ? (
                    <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                  ) : step.active ? (
                    <div className="w-5 h-5 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center animate-pulse">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    </div>
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                    </div>
                  )}
                  <span className={`font-medium ${step.done ? 'text-slate-700' : step.active ? 'text-brand-navy font-bold' : 'text-slate-400'}`}>
                    {step.label}
                  </span>
                </div>

                <span className="font-mono text-[10px] text-slate-400 uppercase">
                  {step.done ? 'Complete' : step.active ? 'Running...' : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
