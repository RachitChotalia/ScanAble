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
      <body className="min-h-full flex flex-col bg-brand-50 text-brand-900 antialiased bg-scan-grid bg-radial-glow selection:bg-accent-sand selection:text-accent-terracotta">
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              background: '#2B2927',
              color: '#F9F8F6',
              fontSize: '13px',
              fontFamily: '"Epilogue", sans-serif',
              borderRadius: '2px',
              border: '1px solid #756A54',
              boxShadow: '0 10px 25px -5px rgba(43, 41, 39, 0.3)',
            },
          }}
        />
        <Navbar />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-16">
          {children}
        </main>
        <footer className="no-print border-t border-brand-200 bg-brand-50/70 backdrop-blur-md py-8 mt-12 animate-fade-in" style={{ animationDelay: '800ms' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-6 text-sm text-brand-600">
            <div className="flex items-center gap-3">
              <span className="font-serif italic font-bold text-accent-terracotta text-lg tracking-tight">ScanAble</span>
              <span className="hidden sm:inline-block w-px h-4 bg-brand-300"></span>
              <span className="font-medium">WCAG 2.2 Conformance Engine</span>
            </div>
            <div className="flex items-center gap-6">
              <span className="tech-badge text-accent-slate px-2 py-1 bg-brand-100 rounded-sm">NORMATIVE: W3C WCAG 2.2 (A/AA/AAA)</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
