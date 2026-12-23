'use client';

import { useRef, useState } from 'react';
import {
  ChevronRight,
  Shirt,
  ThermometerSnowflake,
  Car,
  Dumbbell,
  SunMedium,
  Smile,
  X,
} from 'lucide-react';
import { formatTemp } from '@/utils/format';
import type { LifeIndexItem, WeatherData, TemperatureUnit } from '@/types/weather';
import { GlassCard } from './GlassCard';

interface LifeIndexGridProps {
  weather: WeatherData;
  unit: TemperatureUnit;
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

export function LifeIndexGrid({ weather, unit, tint }: LifeIndexGridProps) {
  const { lifeIndex: items, realtime, minutely } = weather;
  const today = weather.daily[0];
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<LifeIndexItem['key'] | null>(null);
  const detailItems = selected ? items.filter(item => item.key === selected) : items;

  function showDetails(key: LifeIndexItem['key'] | null) {
    setSelected(key);
    dialog.current?.showModal();
  }

  const feels = `体感 ${formatTemp(realtime.apparentTemperature, unit)}${unit}`;
  const range = today
    ? `今日 ${formatTemp(today.minTemp, unit)} 至 ${formatTemp(today.maxTemp, unit)}${unit}`
    : `气温 ${formatTemp(realtime.temperature, unit)}${unit}`;
  const wind = `风速 ${realtime.windSpeed.toFixed(1)} km/h`;
  const humidity = `湿度 ${Math.round(realtime.humidity * 100)}%`;
  const context = {
    dressing: `${range} · ${feels}`,
    coldRisk: `${range} · ${humidity}`,
    carWashing: minutely.description,
    outdoor: `${wind} · ${feels}`,
    ultraviolet: Number.isFinite(realtime.uvIndex) ? `当前紫外线指数 ${realtime.uvIndex}` : '',
    comfort: `${feels} · ${humidity} · ${wind}`,
  };

  return (
    <>
      <GlassCard tint={tint} className="life-card flex flex-col p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between border-b border-white/12 pb-2.5">
          <span className="text-[13px] font-medium text-white/75">生活建议指数</span>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => showDetails(null)}
            className="-my-2 inline-flex items-center gap-0.5 rounded-lg py-2 pl-2 text-xs text-sky-100 hover:text-white"
          >
            查看全部详情 <ChevronRight size={14} />
          </button>
        </div>

        <div className="life-tiles">
          {items.map((item) => {
            const Icon = ICON_MAP[item.key];
            return (
              <button
                key={item.key}
                type="button"
                aria-haspopup="dialog"
                onClick={() => showDetails(item.key)}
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
                  {item.summary === item.level ? context[item.key] || item.advice : item.summary}
                </div>
              </button>
            );
          })}
        </div>
      </GlassCard>

      <dialog
        ref={dialog}
        aria-labelledby="life-detail-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className="life-detail fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-[26px] bg-transparent text-white shadow-2xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm"
      >
        <div className="flex max-h-[85dvh] flex-col overflow-hidden rounded-[26px] border border-white/20 bg-slate-900/95">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
            <div>
              <h3 id="life-detail-title" className="text-lg font-semibold">
                {selected ? detailItems[0]?.label + '指数详情' : '生活建议详情'}
              </h3>
              <p className="mt-0.5 text-xs text-white/65">
                {weather.city.name} · {weather.source === 'demo' ? '演示数据' : '今日'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded-full bg-white/10 p-2.5 text-white/80 hover:bg-white/20"
              aria-label="关闭详情"
            >
              <X size={18} />
            </button>
          </div>
          <div key={selected ?? 'all'} className="divide-y divide-white/10 overflow-y-auto overscroll-contain px-5">
            {detailItems.map(item => {
              const Icon = ICON_MAP[item.key];
              return (
                <section key={item.key} className="py-4">
                  <div className="flex items-center gap-2">
                    <Icon size={17} className="text-sky-200" />
                    <h4 className="text-sm font-semibold">{item.label}</h4>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs ${getBadgeTone(item.level)}`}>
                      {item.level}
                    </span>
                  </div>
                  {context[item.key] && <p className="mt-2 text-xs leading-relaxed text-sky-200">{context[item.key]}</p>}
                  <p className="mt-1.5 text-sm leading-relaxed text-white/90">{item.advice}</p>
                </section>
              );
            })}
          </div>
          <div className="border-t border-white/10 p-4">
            <button
              type="button"
              onClick={() => selected ? setSelected(null) : dialog.current?.close()}
              className="w-full rounded-2xl bg-white/15 py-2.5 text-sm font-medium text-white hover:bg-white/25"
            >
              {selected ? '查看全部建议' : '知道了'}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
