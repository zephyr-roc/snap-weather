'use client';

import React from 'react';
import { Download, Share, X } from 'lucide-react';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';

export function InstallBanner() {
  const { canPrompt, isIosGuide, promptInstall, dismiss } = useInstallPrompt();

  if (!canPrompt && !isIosGuide) return null;

  return (
    <div className="liquid-glass animate-fade-soft fixed bottom-[max(1rem,var(--safe-bottom))] left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl bg-slate-900/75 px-4 py-3 text-white shadow-2xl">
      <div className="flex min-w-0 items-center gap-3">
        <img
          src="/icons/icon-192.png?v=mist1"
          alt="Snap Weather"
          className="h-9 w-9 shrink-0 rounded-xl shadow"
        />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">安装 Snap Weather</div>
          <div className="truncate text-[11.5px] text-white/70">
            {isIosGuide ? (
              <span className="inline-flex items-center gap-1">
                点击 Safari <Share size={11} className="inline" /> → 添加到主屏幕
              </span>
            ) : (
              '全屏离线访问，体验更接近原生应用'
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {canPrompt && (
          <button
            type="button"
            onClick={promptInstall}
            className="inline-flex items-center gap-1 rounded-full bg-sky-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-300 active:scale-95"
          >
            <Download size={12} />
            安装
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          className="rounded-full p-1 text-white/60 transition hover:bg-white/15 hover:text-white"
          aria-label="关闭安装提示"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
