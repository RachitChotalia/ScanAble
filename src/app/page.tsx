'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Sparkles, Globe, Shield, Zap, CheckCircle, Search, Layers, Sliders } from 'lucide-react';
import toast from 'react-hot-toast';

export default function LandingPage() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [depth, setDepth] = useState(10);
  const [wcagLevel, setWcagLevel] = useState<'A' | 'AA' | 'AAA'>('AA');
  const [followSubdomains, setFollowSubdomains] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [showConfig, setShowConfig] = useState(false);
  const [loading, setLoading] = useState(false);

  // Load user default settings if set
  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.settings) {
          setDepth(data.settings.defaultDepth || 10);
          setWcagLevel(data.settings.defaultWcagLevel || 'AA');
          setFollowSubdomains(Boolean(data.settings.followSubdomains));
          setAiEnabled(data.settings.aiEnabled !== false);
        }
      })
      .catch(() => {});
  }, []);

  const handleStartScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      toast.error('Please enter a website URL to audit');
      return;
    }

    setLoading(true);
    const toastId = toast.loading('Initiating WCAG 2.2 crawler audit...');

    try {
      const res = await fetch('/api/scans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          depth,
          wcagLevel,
          followSubdomains,
          aiEnabled,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || 'Failed to start audit', { id: toastId });
        setLoading(false);
        return;
      }

      toast.success('Crawler dispatched! Opening live monitor...', { id: toastId });
      router.push(`/scans/${data.scanId}/progress`);
    } catch (err: any) {
      toast.error(err.message || 'Network error initiating scan', { id: toastId });
      setLoading(false);
    }
  };

  const sampleUrls = [
    { name: 'National Portal of India', url: 'https://india.gov.in' },
    { name: 'W3C Accessibility Initiative', url: 'https://w3.org/WAI' },
    { name: 'Wikipedia', url: 'https://en.wikipedia.org' },
  ];

  return (
    <div className="py-8 sm:py-16 max-w-4xl mx-auto flex flex-col items-center text-center">
      {/* Editorial Pill */}
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-50 border border-brand-200/80 shadow-xs mb-6 animate-fade-in">
        <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
        <span className="tech-badge text-brand-700 text-[11px] font-bold">
          WCAG 2.2 Normative Audit Engine
        </span>
      </div>

      {/* Editorial Serif Display Heading */}
      <h1 className="font-serif text-4xl sm:text-6xl font-bold tracking-tight text-brand-navy max-w-2xl leading-[1.15]">
        Run an audit
      </h1>

      <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
        Enter any URL to scan for WCAG 2.2 accessibility violations and get actionable fixes.
      </p>

      {/* Hero Scanner Form Card */}
      <div className="w-full mt-8 sm:mt-10">
        <form onSubmit={handleStartScan} className="relative">
          <div className="glass-panel rounded-2xl p-2.5 sm:p-3 shadow-xl shadow-brand-500/5 flex flex-col sm:flex-row items-center gap-2 border border-slate-200/80 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10 transition-all">
            <div className="relative flex-1 w-full flex items-center pl-3">
              <Globe className="w-5 h-5 text-slate-400 mr-2 flex-shrink-0" />
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full bg-transparent border-0 text-sm sm:text-base font-medium text-brand-navy placeholder:text-slate-400 focus:outline-none focus:ring-0"
                disabled={loading}
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setShowConfig(!showConfig)}
                className={`p-2.5 rounded-xl border transition-colors ${
                  showConfig ? 'bg-brand-50 border-brand-300 text-brand-600' : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-brand-navy'
                }`}
                title="Configure crawl parameters"
              >
                <Sliders className="w-4 h-4" />
              </button>

              <button
                type="submit"
                disabled={loading}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-brand-600 via-brand-500 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-md shadow-brand-500/25 active:scale-95 transition-all disabled:opacity-50"
              >
                <span>{loading ? 'Starting...' : 'Scan'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Settings Drawer */}
          {showConfig && (
            <div className="mt-3 p-5 rounded-xl bg-white border border-slate-200/80 shadow-card-soft text-left grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs animate-fade-in">
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Crawl Depth: {depth}</label>
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={depth}
                  onChange={(e) => setDepth(Number(e.target.value))}
                  className="w-full accent-brand-600"
                />
                <span className="text-[10px] text-slate-400">Max link traversal depth</span>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">WCAG Level</label>
                <div className="flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                  {(['A', 'AA', 'AAA'] as const).map(lvl => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setWcagLevel(lvl)}
                      className={`flex-1 py-1 rounded text-xs font-bold transition-all ${
                        wcagLevel === lvl ? 'bg-white text-brand-600 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Subdomains & AI</label>
                <div className="flex flex-col gap-1.5 text-slate-600">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={followSubdomains}
                      onChange={(e) => setFollowSubdomains(e.target.checked)}
                      className="rounded text-brand-600"
                    />
                    <span>Follow Subdomains</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={aiEnabled}
                      onChange={(e) => setAiEnabled(e.target.checked)}
                      className="rounded text-brand-600"
                    />
                    <span>AI Remediation</span>
                  </label>
                </div>
              </div>
            </div>
          )}
        </form>

        {/* Configuration Status Chips (Prompt section 16 requirement) */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 mt-4 text-xs font-mono">
          <div className="tech-badge bg-white px-2.5 py-1 rounded-md border border-slate-200 text-slate-600 shadow-xs">
            DEPTH: <strong className="text-brand-600">{depth}</strong>
          </div>
          <div className="tech-badge bg-white px-2.5 py-1 rounded-md border border-slate-200 text-slate-600 shadow-xs">
            LEVEL: <strong className="text-brand-600">{wcagLevel}</strong>
          </div>
          <div className="tech-badge bg-white px-2.5 py-1 rounded-md border border-slate-200 text-slate-600 shadow-xs">
            AI: <strong className={aiEnabled ? 'text-emerald-600' : 'text-slate-400'}>{aiEnabled ? 'ACTIVE' : 'OFF'}</strong>
          </div>
        </div>

        {/* Quick Sample Targets */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
          <span>Try quick sample:</span>
          {sampleUrls.map(s => (
            <button
              key={s.url}
              type="button"
              onClick={() => setUrl(s.url)}
              className="text-brand-600 hover:text-brand-800 bg-brand-50 hover:bg-brand-100/80 px-2.5 py-1 rounded-md border border-brand-200/60 font-medium transition-colors"
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* Feature Cards (Prompt section 16 requirement) */}
      <div className="w-full mt-16 sm:mt-20 grid grid-cols-1 sm:grid-cols-3 gap-6 text-left">
        <div className="glass-panel glass-panel-hover rounded-2xl p-6 shadow-card-soft">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-brand-600 mb-4 shadow-xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base text-brand-navy">AI Remediation</h3>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            Intelligent fix suggestions for every violation found with before & after corrected code.
          </p>
        </div>

        <div className="glass-panel glass-panel-hover rounded-2xl p-6 shadow-card-soft">
          <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center text-cyan-600 mb-4 shadow-xs">
            <Globe className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base text-brand-navy">Live DOM Scanning</h3>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            Crawl multiple pages and test the fully rendered JavaScript DOM using headless Chromium.
          </p>
        </div>

        <div className="glass-panel glass-panel-hover rounded-2xl p-6 shadow-card-soft">
          <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 mb-4 shadow-xs">
            <Shield className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base text-brand-navy">WCAG 2.2 Coverage</h3>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            Full A, AA, and AAA success criteria coverage including Target Size and Focus Obscured checks.
          </p>
        </div>
      </div>
    </div>
  );
}
