'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  History,
  Trash2,
  RotateCcw,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
  Globe,
  FileDown,
  Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function HistoryPage() {
  const router = useRouter();
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const fetchScans = async () => {
    try {
      const res = await fetch('/api/scans');
      if (res.ok) {
        const data = await res.json();
        setScans(data.scans || []);
      }
    } catch {
      toast.error('Failed to load scan history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScans();
  }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this scan from history?')) return;

    try {
      const res = await fetch(`/api/scans/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Scan deleted');
        setScans(scans.filter(s => s.id !== id));
      } else {
        toast.error('Failed to delete scan');
      }
    } catch {
      toast.error('Error deleting scan');
    }
  };

  const handleRescan = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const toastId = toast.loading('Initiating rescan...');
    try {
      const res = await fetch(`/api/scans/${id}/rescan`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.scanId) {
        toast.success('Rescan initiated! Opening monitor...', { id: toastId });
        router.push(`/scans/${data.scanId}/progress`);
      } else {
        toast.error(data.error || 'Rescan failed', { id: toastId });
      }
    } catch {
      toast.error('Error triggering rescan', { id: toastId });
    }
  };

  const handleDownloadPdf = async (scan: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setDownloadingPdfId(scan.id);
    const toastId = toast.loading('Generating official WCAG 2.2 PDF report...');

    try {
      const res = await fetch(`/api/scans/${scan.id}/export/pdf`);
      if (!res.ok) throw new Error('Failed to generate PDF');

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;

      const cd = res.headers.get('content-disposition');
      let filename = `scanable-wcag22-audit-${scan.id.substring(0, 8)}.pdf`;
      if (cd) {
        const match = cd.match(/filename="?([^";]+)"?/);
        if (match && match[1]) filename = match[1];
      }

      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);

      toast.success('PDF report downloaded!', { id: toastId });
    } catch (err) {
      toast.error('PDF generation error, opening printable fallback...', { id: toastId });
      window.open(`/api/scans/${scan.id}/export/html?print=true`, '_blank');
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleSeedDemo = async () => {
    const toastId = toast.loading('Seeding sample audit...');
    try {
      const res = await fetch('/api/seed', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.scanId) {
        toast.success('Sample audit created!', { id: toastId });
        fetchScans();
      }
    } catch {
      toast.error('Seed error', { id: toastId });
    }
  };

  const filteredScans = scans.filter(s => {
    const term = searchQuery.toLowerCase();
    return (
      (s.sourceUrl && s.sourceUrl.toLowerCase().includes(term)) ||
      (s.normalizedUrl && s.normalizedUrl.toLowerCase().includes(term))
    );
  });

  return (
    <div className="py-8 space-y-6 animate-fade-in max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="font-serif text-3xl font-bold text-brand-navy">Scan History</h1>
          <p className="text-xs text-slate-500 mt-1">Review and export past automated WCAG 2.2 accessibility audits</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSeedDemo}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 rounded-lg transition-colors shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-brand-500" />
            <span>Generate Sample Audit</span>
          </button>
          <Link
            href="/"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 rounded-lg shadow-sm transition-all"
          >
            <span>New Scan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Search Filter Bar */}
      {scans.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search audits by target URL or domain..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-brand-navy placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 shadow-xs"
          />
        </div>
      )}

      {/* Scans List / Table */}
      {loading ? (
        <div className="py-20 text-center text-xs font-mono text-slate-500">
          Loading historical audits...
        </div>
      ) : scans.length === 0 ? (
        /* Empty State */
        <div className="glass-panel rounded-2xl p-12 text-center shadow-card-soft">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-brand-600 flex items-center justify-center mx-auto mb-4 border border-blue-100 shadow-xs">
            <History className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-base text-brand-navy">No scans yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-6">
            Run your first accessibility audit to evaluate DOM conformance against WCAG 2.2 criteria.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-sm"
            >
              <span>Run First Audit</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              onClick={handleSeedDemo}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-500" />
              <span>Load Sample</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredScans.map((scan) => {
            const dateStr = new Date(scan.createdAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            let scoreBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
            if (scan.score < 70) scoreBadge = 'bg-rose-50 text-rose-700 border-rose-200';
            else if (scan.score < 85) scoreBadge = 'bg-amber-50 text-amber-700 border-amber-200';

            const isDownloadingThis = downloadingPdfId === scan.id;

            return (
              <div
                key={scan.id}
                onClick={() => router.push(`/scans/${scan.id}`)}
                className="glass-panel glass-panel-hover p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-50 to-blue-100/50 border border-blue-200/60 flex items-center justify-center text-brand-600 flex-shrink-0 font-bold">
                    <Globe className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base text-brand-navy truncate block">
                        {scan.sourceUrl}
                      </span>
                      <span className="tech-badge bg-blue-50 text-brand-700 border border-blue-200/80 px-1.5 py-0.5 rounded text-[10px]">
                        {scan.wcagLevel || 'AA'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 mt-1 text-xs text-slate-500 font-mono">
                      <span>{dateStr}</span>
                      <span>•</span>
                      <span>{scan.pagesCompleted || scan.totalPages || 1} pages</span>
                      <span>•</span>
                      <span>{scan.totalIssues || 0} issues</span>
                      <span>•</span>
                      <span className="tech-badge text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.2 rounded">
                        {scan.status}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                  {/* Score pill */}
                  <div className={`tech-badge px-3 py-1.5 rounded-xl border font-extrabold text-sm ${scoreBadge}`}>
                    SCORE {scan.score ?? 100}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1">
                    {/* Quick Download PDF */}
                    <button
                      onClick={(e) => handleDownloadPdf(scan, e)}
                      disabled={isDownloadingThis}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Download WCAG 2.2 PDF Report"
                    >
                      {isDownloadingThis ? (
                        <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                      ) : (
                        <FileDown className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      onClick={(e) => handleRescan(scan.id, e)}
                      className="p-2 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                      title="Rescan target"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => handleDelete(scan.id, e)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Delete scan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <div className="p-2 text-slate-400 hover:text-brand-navy">
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
