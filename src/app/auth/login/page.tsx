'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, ArrowRight, Lock, Mail, Sparkles, Key } from 'lucide-react';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Please enter email and password');
      return;
    }

    setLoading(true);
    const toastId = toast.loading('Authenticating...');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || 'Authentication failed', { id: toastId });
        setLoading(false);
        return;
      }

      toast.success(`Welcome back, ${data.user.name}!`, { id: toastId });
      router.push('/');
      router.refresh();
    } catch {
      toast.error('Network error during login', { id: toastId });
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setLoading(true);
    const toastId = toast.loading('Signing in as Demo Auditor...');
    try {
      // Trigger seed which auto-creates demo user
      await fetch('/api/seed', { method: 'POST' });

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'demo@scanable.app', password: 'scanable2026!' }),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success('Logged in as Demo Auditor!', { id: toastId });
        router.push('/');
        router.refresh();
      } else {
        toast.error(data.error || 'Demo login failed', { id: toastId });
      }
    } catch {
      toast.error('Error during demo sign in', { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-12 sm:py-16 max-w-md mx-auto animate-fade-in">
      <div className="glass-panel rounded-3xl p-8 shadow-xl shadow-brand-500/5 border border-slate-200">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-brand-cyan flex items-center justify-center text-white mx-auto mb-3 shadow-md shadow-brand-500/20">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-brand-navy">
            Sign in to ScanAble
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Access your isolated WCAG 2.2 accessibility audit dashboard
          </p>
        </div>

        {/* 1-Click Demo Login */}
        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
          className="w-full mb-6 p-3 rounded-xl bg-brand-50 hover:bg-brand-100/80 border border-brand-200 text-brand-700 font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4 text-brand-500 animate-pulse" />
          <span>Instant 1-Click Demo Login (Auditor Profile)</span>
        </button>

        <div className="flex items-center gap-2 mb-6">
          <div className="flex-1 h-px bg-slate-200" />
          <span className="text-[10px] font-mono text-slate-400 uppercase">Or sign in with email</span>
          <div className="flex-1 h-px bg-slate-200" />
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="auditor@organization.com"
                required
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl font-bold text-xs text-white bg-brand-600 hover:bg-brand-700 shadow-sm active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
          >
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 mt-6">
          Don&apos;t have an account?{' '}
          <Link href="/auth/register" className="font-bold text-brand-600 hover:underline">
            Create Account
          </Link>
        </p>
      </div>
    </div>
  );
}
