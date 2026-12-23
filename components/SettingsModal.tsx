'use client';

import React, { useState } from 'react';
import { X, KeyRound, Trash2, CheckCircle2 } from 'lucide-react';
import type { AppSettings, DemoScenarioId } from '@/types/weather';
import { DEMO_SCENARIOS } from '@/data/mockWeather';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  isDemoMode: boolean;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
}

export function SettingsModal({ open, settings, isDemoMode, onClose, onSave }: SettingsModalProps) {
  const [token, setToken] = useState(settings.customToken);
  const [unit, setUnit] = useState(settings.unit);
  const [scenario, setScenario] = useState<DemoScenarioId>(settings.demoScenario);
  const [cacheCleared, setCacheCleared] = useState(false);

  if (!open) return null;

  const handleClearCache = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      setCacheCleared(true);
      setTimeout(() => setCacheCleared(false), 2400);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="应用设置"
    >
      <div
        className="liquid-glass animate-modal-in w-full max-w-md rounded-[28px] bg-slate-900/86 p-5 text-white sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/12 pb-3">
          <div>
            <h3 className="text-lg font-semibold">设置</h3>
            <p className="text-xs text-white/55">数据源、温度单位与离线缓存</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/10 p-1.5 text-white/75 transition hover:bg-white/20 hover:text-white"
            aria-label="关闭设置"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* 彩云天气 Token */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-white/80">
              <KeyRound size={14} className="text-sky-200" />
              彩云天气 API Token（可选）
            </label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="留空则使用服务端环境变量或演示数据"
              className="w-full rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder-white/40 outline-none transition focus:border-sky-300/60 focus:bg-white/14"
            />
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/55">
              仅保存在本地 <code className="rounded bg-white/10 px-1">localStorage</code>，通过请求头转发给同源 <code className="rounded bg-white/10 px-1">/api/weather</code> 代理，避免 CORS 问题。生产环境更推荐在 Cloudflare Workers 配置 <code className="rounded bg-white/10 px-1">CAIYUN_TOKEN</code> 服务端变量。
            </p>
          </div>

          {/* 温度单位 */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-white/85">温度单位</span>
            <div className="inline-flex rounded-full bg-white/10 p-0.5 text-xs font-medium">
              {(['C', 'F'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`rounded-full px-3.5 py-1 transition ${
                    unit === u ? 'bg-white/26 text-white' : 'text-white/60 hover:text-white'
                  }`}
                >
                  °{u}
                </button>
              ))}
            </div>
          </div>

          {/* 演示场景 */}
          {isDemoMode && (
            <div>
              <span className="mb-2 block text-sm font-medium text-white/85">默认演示天气场景</span>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setScenario(sc.id)}
                    className={`rounded-2xl border px-3 py-2 text-left transition ${
                      scenario === sc.id
                        ? 'border-sky-300/60 bg-sky-400/20 text-white'
                        : 'border-white/10 bg-white/6 text-white/75 hover:bg-white/12'
                    }`}
                  >
                    <div className="text-xs font-semibold">{sc.label}</div>
                    <div className="text-[11px] text-white/55">{sc.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 离线缓存管理 */}
          <div className="flex items-center justify-between rounded-2xl bg-white/8 px-3.5 py-2.5">
            <span className="text-xs text-white/75">Service Worker 离线缓存</span>
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[11px] text-white/85 transition hover:bg-white/22"
            >
              {cacheCleared ? (
                <>
                  <CheckCircle2 size={12} className="text-emerald-300" />
                  已清理
                </>
              ) : (
                <>
                  <Trash2 size={12} />
                  清除缓存
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-6 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl bg-white/10 py-2.5 text-sm font-medium text-white/85 transition hover:bg-white/16"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => {
              onSave({ customToken: token.trim(), unit, demoScenario: scenario });
              onClose();
            }}
            className="flex-1 rounded-2xl bg-sky-400/85 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300 active:scale-[0.98]"
          >
            保存并刷新
          </button>
        </div>
      </div>
    </div>
  );
}
