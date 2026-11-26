'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Sparkles, Globe, Shield, Sliders } from 'lucide-react';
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
    <div className="hero-shell py-12 sm:py-24 max-w-5xl mx-auto flex flex-col items-center text-center">
      
      <div className="inline-flex items-center gap-3 px-4 py-2 rounded-none border border-brand-200 bg-brand-50 shadow-[4px_4px_0_rgba(211,82,48,0.1)] mb-10 animate-fade-in stagger-1">
        <span className="w-1.5 h-1.5 rounded-full bg-accent-terracotta animate-pulse" />
        <span className="tech-badge text-[10px] text-accent-slate uppercase tracking-widest">
          WCAG 2.2 Normative Audit Engine
        </span>
      </div>

      <h1 className="hero-title font-serif text-5xl sm:text-7xl lg:text-[5rem] text-brand-900 max-w-3xl leading-[1.05] tracking-tight animate-fade-in stagger-2">
        Make every <em>interface</em> profoundly accessible.
      </h1>

      <p className="mt-8 text-lg sm:text-xl text-brand-600 max-w-2xl leading-relaxed font-light animate-fade-in stagger-3">
        Enter any URL to scan for WCAG 2.2 accessibility violations. Real-time DOM traversal meets intelligent remediation.
      </p>

      {/* Hero Scanner Form Card */}
      <div className="w-full max-w-3xl mt-12 sm:mt-16 animate-fade-in" style={{ animationDelay: '600ms' }}>
        <form onSubmit={handleStartScan} className="relative z-10">
          <div className="glass-panel p-2 shadow-card-soft flex flex-col sm:flex-row items-center gap-3 border-2 border-brand-200 focus-within:border-accent-slate focus-within:shadow-[8px_8px_0_rgba(58,96,110,0.1)] transition-all duration-500 rounded-sm">
            <div className="relative flex-1 w-full flex items-center pl-4 py-2">
              <Globe className="w-5 h-5 text-brand-400 mr-3 flex-shrink-0" />
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full bg-transparent border-0 text-lg font-medium text-brand-900 placeholder:text-brand-400 focus:outline-none focus:ring-0 font-sans"
                disabled={loading}
              />
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto px-2 pb-2 sm:px-0 sm:pb-0">
              <button
                type="button"
                onClick={() => setShowConfig(!showConfig)}
                className={`p-3 rounded-none border transition-colors ${
                  showConfig ? 'bg-brand-100 border-accent-slate text-accent-slate' : 'bg-transparent border-transparent text-brand-500 hover:bg-brand-100 hover:text-brand-800'
                }`}
                title="Configure parameters"
              >
                <Sliders className="w-5 h-5" />
              </button>

              <button
                type="submit"
                disabled={loading}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-3 px-8 py-4 rounded-none font-bold text-sm tracking-wide uppercase text-white bg-accent-terracotta hover:bg-[#b84323] shadow-[4px_4px_0_rgba(43,41,39,0.9)] hover:translate-y-[2px] hover:shadow-[2px_2px_0_rgba(43,41,39,0.9)] active:translate-y-[4px] active:shadow-none transition-all disabled:opacity-60 disabled:pointer-events-none"
              >
                <span>{loading ? 'Scanning' : 'Audit'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Settings Drawer */}
          <div className={`overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] ${showConfig ? 'max-h-96 opacity-100 mt-4' : 'max-h-0 opacity-0 mt-0'}`}>
            <div className="p-6 bg-white border border-brand-200 text-left grid grid-cols-1 sm:grid-cols-3 gap-8 shadow-inner rounded-sm relative">
              <div className="absolute top-0 left-0 w-1 h-full bg-accent-slate"></div>
              <div>
                <label className="font-bold text-brand-800 block mb-3 text-sm tracking-wide">CRAWL DEPTH: <span className="text-accent-slate font-mono">{depth}</span></label>
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={depth}
                  onChange={(e) => setDepth(Number(e.target.value))}
                  className="w-full accent-accent-slate"
                />
                <span className="text-xs text-brand-500 mt-2 block italic">Max link traversal depth</span>
              </div>

              <div>
                <label className="font-bold text-brand-800 block mb-3 text-sm tracking-wide">WCAG LEVEL</label>
                <div className="flex border border-brand-200 bg-brand-50 p-1">
                  {(['A', 'AA', 'AAA'] as const).map(lvl => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setWcagLevel(lvl)}
                      className={`flex-1 py-1.5 text-xs font-bold tracking-wider transition-all rounded-sm ${
                        wcagLevel === lvl ? 'bg-white text-accent-terracotta shadow-sm border border-brand-200' : 'text-brand-500 hover:text-brand-800'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-bold text-brand-800 block mb-3 text-sm tracking-wide">BEHAVIOR</label>
                <div className="flex flex-col gap-3 text-brand-700 text-sm">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className={`w-5 h-5 flex items-center justify-center border transition-colors ${followSubdomains ? 'bg-accent-slate border-accent-slate' : 'border-brand-300 bg-white group-hover:border-accent-slate'}`}>
                      {followSubdomains && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                    </div>
                    <input
                      type="checkbox"
                      checked={followSubdomains}
                      onChange={(e) => setFollowSubdomains(e.target.checked)}
                      className="hidden"
                    />
                    <span className="select-none">Follow Subdomains</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className={`w-5 h-5 flex items-center justify-center border transition-colors ${aiEnabled ? 'bg-accent-terracotta border-accent-terracotta' : 'border-brand-300 bg-white group-hover:border-accent-terracotta'}`}>
                      {aiEnabled && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                    </div>
                    <input
                      type="checkbox"
                      checked={aiEnabled}
                      onChange={(e) => setAiEnabled(e.target.checked)}
                      className="hidden"
                    />
                    <span className="select-none">AI Remediation</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Configuration Status Chips */}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-6 text-[10px] font-mono tracking-widest uppercase">
          <div className="px-3 py-1.5 border border-brand-200 bg-white text-brand-600">
            DEPTH: <strong className="text-accent-slate">{depth}</strong>
          </div>
          <div className="px-3 py-1.5 border border-brand-200 bg-white text-brand-600">
            LEVEL: <strong className="text-accent-terracotta">{wcagLevel}</strong>
          </div>
          <div className="px-3 py-1.5 border border-brand-200 bg-white text-brand-600">
            AI: <strong className={aiEnabled ? 'text-accent-terracotta' : 'text-brand-400'}>{aiEnabled ? 'ACTIVE' : 'OFF'}</strong>
          </div>
        </div>

        {/* Quick Sample Targets */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-xs text-brand-500 font-medium">
          <span className="italic">Try a sample:</span>
          {sampleUrls.map(s => (
            <button
              key={s.url}
              type="button"
              onClick={() => setUrl(s.url)}
              className="text-brand-700 hover:text-accent-terracotta border-b border-dashed border-brand-400 hover:border-accent-terracotta pb-0.5 transition-colors"
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* Feature Cards */}
      <div className="w-full mt-24 grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
        <div className="feature-tile glass-panel glass-panel-hover p-8 animate-fade-in" style={{ animationDelay: '800ms' }}>
          <div className="w-12 h-12 rounded-full bg-[#F2EDE4] flex items-center justify-center text-accent-terracotta mb-6">
            <Sparkles className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-xl font-semibold text-brand-900">AI Remediation</h3>
          <p className="mt-3 text-sm text-brand-600 leading-relaxed font-light">
            Intelligent fix suggestions for every violation found with before & after corrected code directly integrated.
          </p>
        </div>

        <div className="feature-tile glass-panel glass-panel-hover p-8 animate-fade-in" style={{ animationDelay: '1000ms' }}>
          <div className="w-12 h-12 rounded-full bg-[#E5E9EC] flex items-center justify-center text-accent-slate mb-6">
            <Globe className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-xl font-semibold text-brand-900">Live DOM Scanning</h3>
          <p className="mt-3 text-sm text-brand-600 leading-relaxed font-light">
            Crawl multiple pages and test the fully rendered JavaScript DOM using headless Chromium in real-time.
          </p>
        </div>

        <div className="feature-tile glass-panel glass-panel-hover p-8 animate-fade-in" style={{ animationDelay: '1200ms' }}>
          <div className="w-12 h-12 rounded-full bg-[#EAECE4] flex items-center justify-center text-accent-olive mb-6">
            <Shield className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-xl font-semibold text-brand-900">WCAG 2.2 Coverage</h3>
          <p className="mt-3 text-sm text-brand-600 leading-relaxed font-light">
            Full A, AA, and AAA success criteria coverage including Target Size and Focus Obscured contextual checks.
          </p>
        </div>
      </div>
    </div>
  );
}

function CheckCircle({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}
