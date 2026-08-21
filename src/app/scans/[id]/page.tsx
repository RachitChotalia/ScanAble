'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Download,
  RotateCcw,
  Globe,
  Share2,
  ExternalLink,
  Filter,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Layers,
  Sparkles,
  Printer,
  ChevronRight,
  Shield,
  ArrowLeft,
  X,
  FileDown,
  Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { ScanDetails, IssueImpact, ViolationItem } from '@/types/audit';
import { ScoreGauge } from '@/components/ScoreGauge';
import { SeverityCard } from '@/components/SeverityCard';
import { PrincipleBar } from '@/components/PrincipleBar';
import { ViolationCard } from '@/components/ViolationCard';
import { ManualReviewCard } from '@/components/ManualReviewCard';
import { PageDrilldown } from '@/components/PageDrilldown';
import { VisualInspector } from '@/components/VisualInspector';

export default function AuditResultsPage() {
  const params = useParams();
  const router = useRouter();
  const scanId = params.id as string;

  const [scan, setScan] = useState<ScanDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'violations' | 'inspector' | 'pages' | 'manual'>('violations');
  const [selectedSeverity, setSelectedSeverity] = useState<IssueImpact | 'all'>('all');
  const [selectedPageUrl, setSelectedPageUrl] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [rescanning, setRescanning] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/scans/${scanId}`)
      .then(res => {
        if (!res.ok) throw new Error('Scan not found');
        return res.json();
      })
      .then(data => {
        setScan(data.scan);
      })
      .catch(err => {
        toast.error('Failed to load audit results');
      })
      .finally(() => setLoading(false));
  }, [scanId]);

  const handleRescan = async () => {
    setRescanning(true);
    const toastId = toast.loading('Initiating fresh rescan...');
    try {
      const res = await fetch(`/api/scans/${scanId}/rescan`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.scanId) {
        toast.success('Rescan initiated! Opening monitor...', { id: toastId });
        router.push(`/scans/${data.scanId}/progress`);
      } else {
        toast.error(data.error || 'Rescan failed', { id: toastId });
      }
    } catch {
      toast.error('Error triggering rescan', { id: toastId });
    } finally {
      setRescanning(false);
    }
  };

  /**
   * Directly downloads authentic binary PDF, CSV, JSON or opens HTML preview
   */
  const handleDownloadExport = async (format: 'pdf' | 'html' | 'csv' | 'json') => {
    const url = `/api/scans/${scanId}/export/${format}`;

    if (format === 'html') {
      window.open(`${url}?print=true`, '_blank');
      toast.success('Opening interactive executive report in new tab...');
      setExportModalOpen(false);
      return;
    }

    setExportingFormat(format);
    if (format === 'pdf') setIsExportingPdf(true);

    const toastId = toast.loading(
      format === 'pdf'
        ? 'Rendering complete WCAG 2.2 PDF report with Chromium...'
        : `Generating ${format.toUpperCase()} export payload...`
    );

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Export generation failed');

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;

      // Extract filename from header or fallback
      const cd = res.headers.get('content-disposition');
      let filename = `scanable-wcag22-audit-${scanId.substring(0, 8)}.${format}`;
      if (cd) {
        const match = cd.match(/filename="?([^";]+)"?/);
        if (match && match[1]) filename = match[1];
      }

      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);

      toast.success(
        format === 'pdf'
          ? 'Official WCAG 2.2 PDF report downloaded!'
          : `${format.toUpperCase()} file downloaded successfully!`,
        { id: toastId }
      );
      setExportModalOpen(false);
    } catch (err: any) {
      console.error('[Export Download Error]:', err);
      toast.error('Export download failed. Opening printable view fallback...', { id: toastId });
      window.open(`/api/scans/${scanId}/export/html?print=true`, '_blank');
    } finally {
      setExportingFormat(null);
      setIsExportingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block w-8 h-8 border-3 border-brand-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-mono text-slate-500">Loading audit results...</p>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="py-20 text-center max-w-md mx-auto">
        <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-brand-navy">Audit Not Found</h2>
        <p className="text-xs text-slate-500 mt-2 mb-6">
          The requested scan could not be retrieved. It may have expired or been deleted.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-xs font-bold rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Run New Scan</span>
        </Link>
      </div>
    );
  }

  // Filter violations based on severity and page
  const filteredViolations = scan.violations.filter(v => {
    const matchesSeverity = selectedSeverity === 'all' || v.impact === selectedSeverity;
    const matchesPage = !selectedPageUrl || v.pageUrl === selectedPageUrl;
    return matchesSeverity && matchesPage;
  });

  return (
    <div className="py-6 space-y-8 animate-fade-in">
      {/* Top Action Breadcrumb & Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 text-slate-400 hover:text-brand-navy bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors shadow-xs"
            title="Back to scanner"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-xl sm:text-2xl font-bold text-brand-navy tracking-tight">
                {scan.sourceUrl}
              </span>
              <a
                href={scan.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="text-slate-400 hover:text-brand-600"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
            <span className="tech-badge text-[11px] text-slate-400 block mt-0.5 font-mono">
              SCANNED ON {new Date(scan.createdAt).toLocaleDateString()} • {scan.summary.pagesScanned} PAGES CRAWLED • LEVEL {scan.wcagLevel}
            </span>
          </div>
        </div>

        {/* Action Buttons: Download PDF, Export & Rescan */}
        <div className="flex items-center gap-2.5">
          {/* Direct 1-Click Download PDF button */}
          <button
            onClick={() => handleDownloadExport('pdf')}
            disabled={isExportingPdf}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl shadow-xs active:scale-95 transition-all disabled:opacity-50"
            title="Download Official WCAG 2.2 PDF Report"
          >
            {isExportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
            ) : (
              <FileDown className="w-4 h-4 text-rose-600" />
            )}
            <span>{isExportingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>

          <button
            onClick={() => setExportModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-xs active:scale-95 transition-all"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Export More</span>
          </button>

          <button
            onClick={handleRescan}
            disabled={rescanning}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-sm active:scale-95 transition-all disabled:opacity-50"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${rescanning ? 'animate-spin' : ''}`} />
            <span>Rescan</span>
          </button>
        </div>
      </div>

      {/* 1. Score Gauge & Top Metadata */}
      <ScoreGauge
        score={scan.summary.score}
        durationSeconds={scan.summary.durationSeconds}
        scanId={scan.id}
        pagesScanned={scan.summary.pagesScanned}
        manualReviewCount={scan.summary.manualReview}
        automatedPassedCount={scan.summary.automatedPassedCount}
        wcagLevel={scan.wcagLevel}
      />

      {/* 2. Severity Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
        <SeverityCard
          label="Critical"
          count={scan.summary.critical}
          impact="critical"
          selected={selectedSeverity === 'critical'}
          onClick={() => setSelectedSeverity(selectedSeverity === 'critical' ? 'all' : 'critical')}
        />
        <SeverityCard
          label="Serious"
          count={scan.summary.serious}
          impact="serious"
          selected={selectedSeverity === 'serious'}
          onClick={() => setSelectedSeverity(selectedSeverity === 'serious' ? 'all' : 'serious')}
        />
        <SeverityCard
          label="Moderate"
          count={scan.summary.moderate}
          impact="moderate"
          selected={selectedSeverity === 'moderate'}
          onClick={() => setSelectedSeverity(selectedSeverity === 'moderate' ? 'all' : 'moderate')}
        />
        <SeverityCard
          label="Minor"
          count={scan.summary.minor}
          impact="minor"
          selected={selectedSeverity === 'minor'}
          onClick={() => setSelectedSeverity(selectedSeverity === 'minor' ? 'all' : 'minor')}
        />
        <SeverityCard
          label="Total Issues"
          count={scan.summary.totalIssues}
          impact="total"
          selected={selectedSeverity === 'all'}
          onClick={() => setSelectedSeverity('all')}
        />
      </div>

      {/* 3. WCAG 2.2 Principle Breakdown */}
      <PrincipleBar principles={scan.principles} />

      {/* 4. Tabbed Explorer (Violations, Pages, Manual Review) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={() => setActiveTab('violations')}
              className={`pb-2 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === 'violations'
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-slate-500 hover:text-brand-navy'
              }`}
            >
              <span>Automated Violations</span>
              <span className="tech-badge bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full text-[10px]">
                {scan.violations.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('inspector')}
              className={`pb-2 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === 'inspector'
                  ? 'border-rose-600 text-rose-600'
                  : 'border-transparent text-slate-500 hover:text-brand-navy'
              }`}
            >
              <span>Visual Red Box Inspector</span>
              <span className="tech-badge bg-rose-50 text-rose-700 px-1.5 py-0.2 rounded-full text-[10px] border border-rose-200">
                LIVE OVERLAYS
              </span>
            </button>

            <button
              onClick={() => setActiveTab('pages')}
              className={`pb-2 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === 'pages'
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-slate-500 hover:text-brand-navy'
              }`}
            >
              <span>Pages Explorer</span>
              <span className="tech-badge bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full text-[10px]">
                {scan.pages.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('manual')}
              className={`pb-2 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === 'manual'
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-slate-500 hover:text-brand-navy'
              }`}
            >
              <span>Manual Review</span>
              <span className="tech-badge bg-purple-100 text-purple-700 px-1.5 py-0.2 rounded-full text-[10px]">
                {scan.manualReviewItems.length}
              </span>
            </button>
          </div>

          {/* Active Filter Chips */}
          {selectedSeverity !== 'all' && (
            <button
              onClick={() => setSelectedSeverity('all')}
              className="text-xs font-semibold text-brand-600 hover:underline flex items-center gap-1"
            >
              <span>Filter: {selectedSeverity}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Tab 1: Violations List */}
        {activeTab === 'violations' && (
          <div className="space-y-3">
            {selectedPageUrl && (
              <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center justify-between text-xs">
                <span className="text-brand-800 font-medium truncate">
                  Filtering violations for page: <strong>{selectedPageUrl}</strong>
                </span>
                <button
                  onClick={() => setSelectedPageUrl(null)}
                  className="font-bold text-brand-600 hover:underline flex-shrink-0"
                >
                  Clear filter
                </button>
              </div>
            )}

            {filteredViolations.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-2xl border border-slate-200/80">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <h4 className="font-bold text-brand-navy">No violations match this filter</h4>
                <p className="text-xs text-slate-500 mt-1">All evaluated checks in this category passed successfully.</p>
              </div>
            ) : (
              filteredViolations.map((violation, idx) => (
                <ViolationCard
                  key={violation.id || idx}
                  violation={violation}
                  index={idx}
                  defaultExpanded={idx === 0}
                />
              ))
            )}
          </div>
        )}

        {/* Tab 2: Visual Red Box Inspector */}
        {activeTab === 'inspector' && (
          <VisualInspector
            pages={scan.pages}
            violations={scan.violations}
            selectedPageUrl={selectedPageUrl}
            onSelectPage={(url) => setSelectedPageUrl(url)}
          />
        )}

        {/* Tab 3: Pages Drilldown */}
        {activeTab === 'pages' && (
          <PageDrilldown
            pages={scan.pages}
            selectedUrl={selectedPageUrl}
            onSelectPage={(url) => {
              setSelectedPageUrl(url);
              if (url) setActiveTab('violations');
            }}
          />
        )}

        {/* Tab 4: Manual Review Checklist */}
        {activeTab === 'manual' && (
          <div className="space-y-3">
            <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-xl text-xs text-purple-900">
              <span className="font-bold block mb-1">Human Verification Guidelines</span>
              Full WCAG 2.2 Level {scan.wcagLevel} compliance requires human verification of cognitive flows, focus progression, and meaningful sequence. Use the checklist below to document conformance.
            </div>

            {scan.manualReviewItems.map((item, idx) => (
              <ManualReviewCard key={idx} item={item} />
            ))}
          </div>
        )}
      </div>

      {/* Export Modal */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-navy/60 backdrop-blur-xs">
          <div className="glass-panel rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-fade-in bg-white">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <Download className="w-5 h-5 text-brand-600" />
                <h3 className="font-bold text-base text-brand-navy">Export WCAG 2.2 Audit Report</h3>
              </div>
              <button
                onClick={() => setExportModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 mb-6">
              Select export format for <strong>{scan.sourceUrl}</strong>:
            </p>

            <div className="space-y-3">
              {/* Official Downloadable PDF */}
              <button
                onClick={() => handleDownloadExport('pdf')}
                disabled={isExportingPdf}
                className="w-full p-3.5 rounded-xl border border-rose-200 bg-rose-50/30 hover:border-rose-300 hover:bg-rose-50 flex items-center justify-between text-left transition-all group disabled:opacity-60"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-rose-100 text-rose-700 group-hover:bg-rose-200">
                    {isExportingPdf ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <FileDown className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-brand-navy block">Download Executive PDF (.pdf)</span>
                      <span className="tech-badge bg-rose-100 text-rose-800 text-[9px] px-1.5 py-0.2 rounded font-mono">OFFICIAL PDF</span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {isExportingPdf ? 'Generating PDF binary with Chromium...' : 'Official multi-page WCAG 2.2 report with charts, fixes & conformance seal'}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600" />
              </button>

              {/* Printable Interactive HTML Report */}
              <button
                onClick={() => handleDownloadExport('html')}
                className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-brand-50/50 flex items-center justify-between text-left transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-50 text-brand-600 group-hover:bg-blue-100">
                    <Printer className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-bold text-sm text-brand-navy block">Interactive Print / Web View</span>
                    <span className="text-[11px] text-slate-400">Open clean printable HTML in a new tab with browser print dialog</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600" />
              </button>

              {/* CSV Spreadsheet */}
              <button
                onClick={() => handleDownloadExport('csv')}
                disabled={exportingFormat === 'csv'}
                className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-brand-50/50 flex items-center justify-between text-left transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-bold text-sm text-brand-navy block">CSV Spreadsheet (.csv)</span>
                    <span className="text-[11px] text-slate-400">Tabular violations data for Jira, Excel, and ticketing imports</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600" />
              </button>

              {/* Raw JSON Data */}
              <button
                onClick={() => handleDownloadExport('json')}
                disabled={exportingFormat === 'json'}
                className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-brand-50/50 flex items-center justify-between text-left transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-slate-200">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-bold text-sm text-brand-navy block">Raw JSON Payload (.json)</span>
                    <span className="text-[11px] text-slate-400">Complete structured DOM telemetry and violation items</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
