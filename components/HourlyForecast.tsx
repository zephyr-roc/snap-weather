'use client';

import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import type { HourlyPoint, TemperatureUnit } from '@/types/weather';
import { formatTemp } from '@/utils/format';
import { GlassCard } from './GlassCard';
import { WeatherIcon } from './WeatherIcon';

interface HourlyForecastProps {
  hourly: HourlyPoint[];
  unit: TemperatureUnit;
  summary: string;
  tint?: string;
}

export function HourlyForecast({ hourly, unit, summary, tint }: HourlyForecastProps) {
  const [range, setRange] = useState<24 | 48>(24);
  const items = hourly.slice(0, range);

  return (
    <GlassCard tint={tint} className="flex min-w-0 flex-col justify-center overflow-hidden p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-2.5">
        <div className="flex items-center gap-2 text-[13px] font-medium text-white/75">
          <Clock size={14} />
          <span>逐小时预报</span>
          <span className="hidden max-w-52 truncate text-white/60 xl:inline">· {summary}</span>
        </div>

        <div className="inline-flex shrink-0 rounded-full bg-white/10 p-0.5 text-[11px] font-medium">
          {hourly.length > 24 && [24, 48].map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setRange(h as 24 | 48)}
              className={`rounded-full px-2.5 py-0.5 transition ${
                range === h ? 'bg-white/25 text-white shadow-sm' : 'text-white/65 hover:text-white'
              }`}
            >
              {h} 小时
            </button>
          ))}
        </div>
      </div>

      <div className="no-scrollbar -mx-2 flex snap-x snap-mandatory gap-1 overflow-x-auto px-2 pb-1">
        {items.map((item, idx) => (
          <div
            key={item.time}
            className={`flex min-w-[60px] snap-start flex-col items-center gap-2 rounded-2xl px-2 py-2.5 transition hover:bg-white/10 ${
              idx === 0 ? 'bg-white/12' : ''
            }`}
          >
            <span className={`text-[12px] ${idx === 0 ? 'font-semibold text-white' : 'text-white/75'}`}>
              {item.label}
            </span>
            <div className="flex h-7 flex-col items-center justify-center">
              <WeatherIcon skycon={item.skycon} size={22} />
            </div>
            <span className="h-3.5 text-[11px] font-medium text-sky-200">
              {item.precipitationProb >= 20 ? `${item.precipitationProb}%` : ''}
            </span>
            <span className="text-[16px] font-medium tabular-nums text-white">
              {formatTemp(item.temp, unit)}
            </span>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}
