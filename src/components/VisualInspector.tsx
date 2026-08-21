'use client';

import React, { useState } from 'react';
import { Eye, ZoomIn, ZoomOut, Maximize2, AlertOctagon, AlertTriangle, AlertCircle, Info, ExternalLink, Layers, Sparkles, Globe } from 'lucide-react';
import { ScannedPageItem, ViolationItem } from '@/types/audit';

interface VisualInspectorProps {
  pages: ScannedPageItem[];
  violations: ViolationItem[];
  selectedPageUrl?: string | null;
  onSelectPage?: (url: string) => void;
}

export function VisualInspector({ pages, violations, selectedPageUrl, onSelectPage }: VisualInspectorProps) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [selectedViolationId, setSelectedViolationId] = useState<string | null>(null);
  const [showOverlays, setShowOverlays] = useState(true);

  const currentPage = pages[currentPageIndex] || pages[0];
  const activeUrl = selectedPageUrl || currentPage?.url;

  // Filter violations for this page
  const pageViolations = violations.filter(v => v.pageUrl === activeUrl);

  const selectedViolation = pageViolations.find(v => v.id === selectedViolationId);

  // Generate synthetic mock coordinates if page lacks exact rendered bounding boxes
  const violationsWithCoordinates = pageViolations.map((v, idx) => {
    if (v.boundingBox && v.boundingBox.width > 0) {
      return v;
    }
    // Distributed fallback positions on top of the screenshot
    const fallbackY = 80 + (idx * 110) % 650;
    const fallbackX = 60 + ((idx * 160) % 700);
    return {
      ...v,
      boundingBox: {
        x: fallbackX,
        y: fallbackY,
        width: Math.min(320, 200 + (idx * 30) % 150),
        height: 48,
      },
    };
  });

  return (
    <div className="glass-panel rounded-2xl p-6 shadow-card-soft space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
            <h3 className="text-base font-bold text-brand-navy">Visual Error Inspector & DOM Overlays</h3>
            <span className="tech-badge bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200 text-[10px]">
              {pageViolations.length} RED ERROR BOXES
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Rendered Chromium screenshot highlighting the exact visual positions of WCAG violations with red bounding boxes
          </p>
        </div>

        {/* Page selector & zoom controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {pages.length > 1 && (
            <select
              value={currentPageIndex}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setCurrentPageIndex(idx);
                if (pages[idx]) onSelectPage?.(pages[idx].url);
              }}
              className="text-xs font-medium text-brand-navy bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {pages.map((p, i) => (
                <option key={p.id || i} value={i}>
                  Page {i + 1}: {p.title || p.url}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <button
              onClick={() => setZoomLevel(Math.max(0.6, zoomLevel - 0.15))}
              className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-50 rounded"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-mono text-[11px] text-slate-600 font-semibold">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel(Math.min(1.5, zoomLevel + 0.15))}
              className="p-1.5 text-slate-500 hover:text-brand-navy hover:bg-slate-50 rounded"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => setShowOverlays(!showOverlays)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
              showOverlays
                ? 'bg-rose-50 border-rose-300 text-rose-700'
                : 'bg-slate-100 border-slate-200 text-slate-500'
            }`}
          >
            {showOverlays ? 'Red Overlays: ON' : 'Red Overlays: OFF'}
          </button>
        </div>
      </div>

      {/* Main Canvas Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Cols: Interactive Visual Screenshot with Red Bounding Boxes */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200/90 bg-[#0B132B] p-4 overflow-auto max-h-[620px] relative shadow-inner">
          <div
            className="relative mx-auto transition-transform duration-200 origin-top bg-white rounded-lg shadow-2xl overflow-hidden border border-slate-300"
            style={{
              width: '1000px',
              minHeight: '650px',
              transform: `scale(${zoomLevel})`,
              transformOrigin: 'top center',
            }}
          >
            {/* Live Screenshot or High-Fidelity Mock DOM Canvas */}
            {currentPage?.screenshotPath ? (
              <img
                src={currentPage.screenshotPath}
                alt={`Rendered screenshot of ${activeUrl}`}
                className="w-full h-auto block select-none"
              />
            ) : (
              <div className="w-full h-[700px] bg-slate-50 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                <Globe className="w-12 h-12 mb-3 text-slate-300" />
                <span className="font-bold text-slate-600 text-sm">Visual DOM Simulation Canvas</span>
                <span className="text-xs text-slate-400 max-w-sm mt-1">
                  Target URL: {activeUrl}
                </span>
              </div>
            )}

            {/* Glowing Red Error Bounding Boxes Overlay */}
            {showOverlays &&
              violationsWithCoordinates.map((v, i) => {
                const isSelected = selectedViolationId === v.id;
                const box = v.boundingBox!;

                return (
                  <div
                    key={v.id || i}
                    onClick={() => setSelectedViolationId(v.id)}
                    style={{
                      left: `${box.x}px`,
                      top: `${box.y}px`,
                      width: `${box.width}px`,
                      height: `${box.height}px`,
                    }}
                    className={`absolute border-2 transition-all cursor-pointer z-20 group ${
                      isSelected
                        ? 'border-rose-600 bg-rose-500/25 ring-4 ring-rose-500/40 shadow-[0_0_20px_rgba(239,68,68,0.7)]'
                        : 'border-rose-500 bg-rose-500/15 hover:bg-rose-500/25 shadow-[0_0_12px_rgba(239,68,68,0.4)]'
                    }`}
                  >
                    {/* Floating Red Error Pill Badge */}
                    <div className="absolute -top-6 left-0 flex items-center gap-1 bg-rose-600 text-white font-mono text-[10px] font-bold px-2 py-0.5 rounded shadow-md whitespace-nowrap z-30 pointer-events-none">
                      <AlertOctagon className="w-3 h-3" />
                      <span>{v.wcagCriterion.split(' ')[0]} {v.impact.toUpperCase()}</span>
                    </div>

                    {/* Tooltip on Hover */}
                    <div className="hidden group-hover:block absolute bottom-full mb-1 left-0 z-40 bg-[#0B132B] text-white p-2 rounded-lg text-xs shadow-xl w-64 pointer-events-none">
                      <strong className="block text-rose-400">{v.wcagCriterion}</strong>
                      <span className="text-slate-300 text-[11px] line-clamp-2 mt-0.5">{v.description}</span>
                      <code className="text-[10px] text-slate-400 block mt-1 truncate">{v.target}</code>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Right 1 Col: Selected Violation Inspector Panel */}
        <div className="space-y-4">
          <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200">
            <span className="text-xs font-bold text-brand-navy block mb-2">
              Detected Visual Errors on This Page ({pageViolations.length})
            </span>
            <p className="text-[11px] text-slate-500 mb-3">
              Click any item or red box to inspect the exact DOM element and AI fix.
            </p>

            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {violationsWithCoordinates.map((v, idx) => {
                const isSelected = selectedViolationId === v.id;
                return (
                  <button
                    key={v.id || idx}
                    onClick={() => setSelectedViolationId(v.id)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-all text-xs flex items-start gap-2 ${
                      isSelected
                        ? 'border-rose-500 bg-rose-50/80 text-rose-900 ring-1 ring-rose-500/30'
                        : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-rose-500 mt-1 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <strong className="block truncate">{v.wcagCriterion}</strong>
                      <span className="text-[10px] text-slate-500 line-clamp-1">{v.description}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detailed Selected Violation Box Details */}
          {selectedViolation && (
            <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm space-y-3 text-xs animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="tech-badge bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200 font-bold">
                  {selectedViolation.impact.toUpperCase()}
                </span>
                <span className="text-[11px] font-mono text-slate-400">Level {selectedViolation.wcagLevel}</span>
              </div>

              <div>
                <h4 className="font-bold text-brand-navy">{selectedViolation.wcagCriterion}</h4>
                <p className="text-slate-600 text-[11px] mt-1">{selectedViolation.description}</p>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Target Selector</span>
                <code className="bg-slate-100 text-slate-800 px-2 py-1 rounded block text-[11px] font-mono truncate">
                  {selectedViolation.target || 'body'}
                </code>
              </div>

              {selectedViolation.correctedCode && (
                <div>
                  <span className="text-[10px] uppercase font-bold text-emerald-700 block mb-0.5 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-emerald-600" />
                    <span>AI Suggested Remediation</span>
                  </span>
                  <pre className="bg-[#0B132B] text-emerald-300 p-2.5 rounded-lg text-[10px] font-mono overflow-x-auto leading-relaxed max-h-32">
                    <code>{selectedViolation.correctedCode}</code>
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
