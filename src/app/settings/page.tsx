'use client';

import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Sliders, Sparkles, Download, Save, ShieldCheck, Check } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const [depth, setDepth] = useState(10);
  const [wcagLevel, setWcagLevel] = useState<'A' | 'AA' | 'AAA'>('AA');
  const [followSubdomains, setFollowSubdomains] = useState(false);
  const [maxPages, setMaxPages] = useState(50);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiFixSuggestions, setAiFixSuggestions] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.settings) {
          setDepth(data.settings.defaultDepth || 10);
          setWcagLevel(data.settings.defaultWcagLevel || 'AA');
          setFollowSubdomains(Boolean(data.settings.followSubdomains));
          setMaxPages(data.settings.maxPages || 50);
          setAiEnabled(data.settings.aiEnabled !== false);
          setAiFixSuggestions(data.settings.aiFixSuggestions !== false);
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const toastId = toast.loading('Saving configuration preferences...');

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          defaultDepth: depth,
          defaultWcagLevel: wcagLevel,
          followSubdomains,
          maxPages,
          aiEnabled,
          aiFixSuggestions,
        }),
      });

      if (res.ok) {
        toast.success('Settings updated successfully', { id: toastId });
      } else {
        toast.error('Failed to save settings', { id: toastId });
      }
    } catch {
      toast.error('Network error saving settings', { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="py-8 max-w-3xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div className="pb-4 border-b border-slate-200">
        <h1 className="font-serif text-3xl font-bold text-brand-navy">Settings</h1>
        <p className="text-xs text-slate-500 mt-1">Configure default crawler parameters, WCAG compliance criteria, and AI features</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Scan Configuration */}
        <div className="glass-panel rounded-2xl p-6 shadow-card-soft space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Sliders className="w-4 h-4 text-brand-600" />
            <h3 className="font-bold text-sm text-brand-navy">Scan Configuration</h3>
          </div>

          {/* Depth Slider */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs font-bold text-brand-navy">Crawl Depth Limit</label>
              <span className="tech-badge bg-blue-50 text-brand-700 px-2 py-0.5 rounded border border-blue-200 font-bold">
                DEPTH: {depth}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="50"
              value={depth}
              onChange={(e) => setDepth(Number(e.target.value))}
              className="w-full accent-brand-600"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Maximum traversal hops from the starting URL (1 to 50 links deep).
            </p>
          </div>

          {/* WCAG Level Segmented Control */}
          <div>
            <label className="text-xs font-bold text-brand-navy block mb-2">Target WCAG 2.2 Conformance Level</label>
            <div className="grid grid-cols-3 gap-2">
              {(['A', 'AA', 'AAA'] as const).map(lvl => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setWcagLevel(lvl)}
                  className={`p-3 rounded-xl border text-xs font-bold transition-all text-center ${
                    wcagLevel === lvl
                      ? 'border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-500/20'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="block text-sm">Level {lvl}</span>
                  <span className="text-[10px] font-normal text-slate-400">
                    {lvl === 'A' ? 'Essential Base' : lvl === 'AA' ? 'Industry Standard' : 'Enhanced Strict'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Max Pages safety limit */}
          <div>
            <label className="text-xs font-bold text-brand-navy block mb-2">Maximum Pages Per Audit</label>
            <div className="flex gap-2">
              {[10, 25, 50, 100].map(cnt => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setMaxPages(cnt)}
                  className={`flex-1 py-2 rounded-lg border text-xs font-mono font-bold transition-all ${
                    maxPages === cnt
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {cnt} pages
                </button>
              ))}
            </div>
          </div>

          {/* Follow Subdomains Toggle */}
          <div className="pt-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={followSubdomains}
                onChange={(e) => setFollowSubdomains(e.target.checked)}
                className="mt-0.5 rounded text-brand-600 focus:ring-brand-500"
              />
              <div>
                <span className="text-xs font-bold text-brand-navy block">Follow Same-Domain Subdomains</span>
                <span className="text-[11px] text-slate-500 block leading-relaxed">
                  When enabled, the crawler traverses subdomains (e.g. <code>blog.example.com</code> or <code>docs.example.com</code>).
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Section 2: AI Intelligence */}
        <div className="glass-panel rounded-2xl p-6 shadow-card-soft space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-sm text-brand-navy">AI Intelligence & Remediation</h3>
          </div>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => setAiEnabled(e.target.checked)}
              className="mt-0.5 rounded text-brand-600 focus:ring-brand-500"
            />
            <div>
              <span className="text-xs font-bold text-brand-navy block">AI Plain-English Explanations</span>
              <span className="text-[11px] text-slate-500 block">
                Generate contextual explanations explaining why accessibility violations impact users with disabilities.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={aiFixSuggestions}
              onChange={(e) => setAiFixSuggestions(e.target.checked)}
              className="mt-0.5 rounded text-brand-600 focus:ring-brand-500"
            />
            <div>
              <span className="text-xs font-bold text-brand-navy block">AI Code Fix Suggestions</span>
              <span className="text-[11px] text-slate-500 block">
                Generate production-ready corrected HTML, CSS, and ARIA code snippets for all detected violations.
              </span>
            </div>
          </label>
        </div>

        {/* Section 3: Export & Reports Defaults */}
        <div className="glass-panel rounded-2xl p-6 shadow-card-soft space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Download className="w-4 h-4 text-brand-600" />
            <h3 className="font-bold text-sm text-brand-navy">Export & Reports</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="font-bold block text-brand-navy">PDF Report</span>
              <span className="text-[10px] text-slate-400">Executive summary & charts</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="font-bold block text-brand-navy">CSV Data</span>
              <span className="text-[10px] text-slate-400">Tabular spreadsheet import</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="font-bold block text-brand-navy">Raw JSON</span>
              <span className="text-[10px] text-slate-400">Full telemetry payload</span>
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs text-white bg-brand-600 hover:bg-brand-700 shadow-sm active:scale-95 transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
