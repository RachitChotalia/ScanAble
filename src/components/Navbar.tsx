'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldCheck, History, Settings, Play, LogOut, User, Sparkles, Menu, X } from 'lucide-react';
import toast from 'react-hot-toast';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<{ id: string; email: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.json())
      .then(data => {
        if (data.authenticated && data.user) {
          setCurrentUser(data.user);
        } else {
          setCurrentUser(null);
        }
      })
      .catch(() => setCurrentUser(null))
      .finally(() => setLoading(false));
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setCurrentUser(null);
      toast.success('Signed out successfully');
      router.push('/auth/login');
    } catch {
      toast.error('Logout failed');
    }
  };

  const handleQuickDemoSeed = async () => {
    const toastId = toast.loading('Seeding realistic demo audit data...');
    try {
      const res = await fetch('/api/seed', { method: 'POST' });
      const data = await res.json();
      if (data.success && data.scanId) {
        toast.success('Demo audit ready! Redirecting...', { id: toastId });
        router.push(`/scans/${data.scanId}`);
      } else {
        toast.error('Seed failed', { id: toastId });
      }
    } catch {
      toast.error('Error generating demo data', { id: toastId });
    }
  };

  const navItems = [
    { label: 'Scan', href: '/', icon: Play },
    { label: 'History', href: '/history', icon: History },
    { label: 'Settings', href: '/settings', icon: Settings },
  ];

  return (
    <header className="site-nav sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 border border-accent-terracotta bg-white flex items-center justify-center text-accent-terracotta transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:bg-accent-terracotta group-hover:text-white rounded-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-serif italic font-bold text-2xl text-brand-900 tracking-tight">ScanAble</span>
              <span className="tech-badge bg-brand-100 text-accent-slate px-1.5 py-0.5 border border-brand-200">2.2</span>
            </div>
            <span className="text-[9px] text-brand-500 uppercase tracking-widest font-bold -mt-0.5">WCAG Auditor</span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-6">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href === '/' && pathname.startsWith('/scans'));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 text-sm font-semibold uppercase tracking-wider transition-all duration-300 relative group pb-1 ${
                  isActive
                    ? 'text-accent-terracotta'
                    : 'text-brand-600 hover:text-brand-900'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-accent-terracotta' : 'text-brand-400 group-hover:text-brand-600'}`} />
                {item.label}
                <span className={`absolute bottom-0 left-0 w-full h-[2px] transition-transform duration-300 origin-left ${isActive ? 'scale-x-100 bg-accent-terracotta' : 'scale-x-0 bg-brand-400 group-hover:scale-x-100'}`}></span>
              </Link>
            );
          })}
        </nav>

        {/* Action Controls & User Avatar */}
        <div className="hidden md:flex items-center gap-5">
          <button
            onClick={handleQuickDemoSeed}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-widest text-accent-slate hover:bg-brand-100 border border-brand-200 transition-all rounded-none"
            title="Load sample audit data without crawling"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent-slate animate-pulse" />
            <span>Demo Data</span>
          </button>

          {currentUser ? (
            <div className="flex items-center gap-4 pl-4 border-l border-brand-200">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 border border-brand-300 bg-brand-50 text-brand-800 flex items-center justify-center font-serif text-sm font-bold">
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-xs font-bold text-brand-900 uppercase tracking-wide leading-none mb-1">{currentUser.name}</span>
                  <span className="text-[10px] text-brand-500 leading-tight truncate max-w-[120px] font-mono">{currentUser.email}</span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 text-brand-400 hover:text-accent-terracotta transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4 pl-4 border-l border-brand-200">
              <Link
                href="/auth/login"
                className="text-xs font-bold uppercase tracking-widest text-brand-700 hover:text-accent-terracotta transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className="text-xs font-bold uppercase tracking-widest text-white bg-brand-900 hover:bg-accent-terracotta px-5 py-2.5 transition-colors rounded-none shadow-[2px_2px_0_rgba(211,82,48,0.3)] hover:shadow-none hover:translate-y-[2px]"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="md:hidden flex items-center gap-2">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-brand-600 hover:bg-brand-100"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <div className={`md:hidden overflow-hidden transition-all duration-300 ${mobileMenuOpen ? 'max-h-96 border-b border-brand-200 bg-white/95 backdrop-blur-md' : 'max-h-0'}`}>
        <div className="px-4 py-4 space-y-4">
          {navItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-4 py-3 border border-brand-200 text-sm font-bold uppercase tracking-widest text-brand-700 hover:bg-brand-50 hover:text-accent-terracotta"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-4 border-t border-brand-100 flex flex-col gap-3">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                handleQuickDemoSeed();
              }}
              className="flex items-center justify-center gap-2 w-full py-3 text-xs font-bold uppercase tracking-widest text-accent-slate bg-brand-50 border border-brand-200"
            >
              <Sparkles className="w-4 h-4" />
              <span>Load Demo Audit</span>
            </button>
            {currentUser ? (
              <button
                onClick={handleLogout}
                className="flex items-center justify-center gap-2 w-full py-3 text-xs font-bold uppercase tracking-widest text-white bg-accent-terracotta"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out ({currentUser.name})</span>
              </button>
            ) : (
              <Link
                href="/auth/login"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center py-3 text-xs font-bold uppercase tracking-widest text-white bg-brand-900 block"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
