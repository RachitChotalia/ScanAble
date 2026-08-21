'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import toast from 'react-hot-toast';

interface CodeBlockProps {
  code: string;
  language?: string;
  title?: string;
}

export function CodeBlock({ code, language = 'html', title }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Code copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#0B132B] shadow-inner text-xs font-mono">
      {title && (
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#070D1E] border-b border-slate-800/80 text-slate-400">
          <span className="text-[11px] font-semibold tracking-wide uppercase text-slate-300">{title}</span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-white px-2 py-0.5 rounded bg-slate-800/60 hover:bg-slate-700 transition-colors"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      )}
      <div className="p-3.5 overflow-x-auto text-slate-200 leading-relaxed scrollbar-thin">
        <pre><code>{code}</code></pre>
      </div>
    </div>
  );
}
