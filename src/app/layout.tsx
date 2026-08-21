import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from 'react-hot-toast';
import { Navbar } from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'ScanAble — WCAG 2.2 Website Accessibility Auditor',
  description: 'Enterprise-grade WCAG 2.2 website accessibility auditing platform with live DOM crawler, deterministic scoring, and AI-assisted remediation.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-[#FAFCFF] text-brand-navy antialiased selection:bg-brand-100 selection:text-brand-800 bg-scan-grid bg-radial-glow">
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              background: '#0B132B',
              color: '#FFFFFF',
              fontSize: '13px',
              borderRadius: '8px',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2)',
            },
          }}
        />
        <Navbar />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
        <footer className="no-print border-t border-slate-200/80 bg-white/70 backdrop-blur-sm py-6 mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="font-bold text-brand-500 tracking-tight">ScanAble</span>
              <span>• WCAG 2.2 Conformance Engine</span>
            </div>
            <div className="flex items-center gap-6">
              <span className="tech-badge text-slate-400">NORMATIVE: W3C WCAG 2.2 (A/AA/AAA)</span>
              <span>Deterministic Scorer & AI Remediation</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
