'use client';

import React, { useState } from 'react';
import {
  Shirt,
  ThermometerSnowflake,
  Car,
  Dumbbell,
  SunMedium,
  Smile,
  X,
} from 'lucide-react';
import type { LifeIndexItem } from '@/types/weather';
import { GlassCard } from './GlassCard';

interface LifeIndexGridProps {
  items: LifeIndexItem[];
  tint?: string;
}

const ICON_MAP = {
  dressing: Shirt,
  coldRisk: ThermometerSnowflake,
  carWashing: Car,
  outdoor: Dumbbell,
  ultraviolet: SunMedium,
  comfort: Smile,
};

function getBadgeTone(level: string): string {
  if (level.includes('极不宜') || level.includes('强') || level.includes('寒冷')) {
    return 'bg-amber-400/20 text-amber-100';
  }
  if (level.includes('不宜') || level.includes('易发') || level.includes('较不')) {
    return 'bg-rose-400/20 text-rose-100';
  }
  if (level.includes('适宜') || level.includes('舒适') || level.includes('少发') || level.includes('弱')) {
    return 'bg-emerald-400/20 text-emerald-100';
  }
  return 'bg-sky-400/20 text-sky-100';
}

export function LifeIndexGrid({ items, tint }: LifeIndexGridProps) {
  const [selected, setSelected] = useState<LifeIndexItem | null>(null);

  return (
    <>
      <GlassCard tint={tint} className="life-card flex flex-col p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between border-b border-white/12 pb-2.5">
          <span className="text-[13px] font-medium text-white/75">生活建议指数</span>
          <span className="text-[11px] text-white/50">点击查看详情</span>
        </div>

        <div className="life-tiles">
          {items.map((item) => {
            const Icon = ICON_MAP[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSelected(item)}
                className="liquid-glass-interactive group flex min-w-0 flex-col items-start justify-center rounded-2xl border border-white/12 bg-white/8 p-3 text-left transition hover:bg-white/14"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-white/12 text-white/90 transition-transform duration-300 group-hover:scale-105">
                    <Icon size={15} />
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${getBadgeTone(
                      item.level
                    )}`}
                  >
                    {item.level}
                  </span>
                </div>
                <div className="mt-2.5 text-[14px] font-semibold text-white">{item.label}</div>
                <div className="mt-0.5 w-full truncate text-[12px] text-white/68">
                  {item.summary}
                </div>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* 生活指数详情弹窗（iOS 弹簧曲线入场） */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`${selected.label}指数详情`}
        >
          <div
            className="liquid-glass animate-modal-in w-full max-w-sm rounded-[26px] bg-slate-900/80 p-5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/14 text-white">
                  {React.createElement(ICON_MAP[selected.key], { size: 20 })}
                </div>
                <div>
                  <h3 className="text-lg font-semibold">{selected.label}指数</h3>
                  <span
                    className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${getBadgeTone(
                      selected.level
                    )}`}
                  >
                    {selected.level} · {selected.summary}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-full bg-white/10 p-1.5 text-white/75 transition hover:bg-white/20 hover:text-white"
                aria-label="关闭"
              >
                <X size={16} />
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-white/85">{selected.advice}</p>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="mt-5 w-full rounded-2xl bg-white/18 py-2.5 text-sm font-medium text-white transition hover:bg-white/25 active:scale-[0.98]"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}
