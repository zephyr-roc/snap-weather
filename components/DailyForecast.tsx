'use client';

import React from 'react';
import { CalendarDays } from 'lucide-react';
import type { DailyPoint, TemperatureUnit } from '@/types/weather';
import { formatTemp } from '@/utils/format';
import { GlassCard } from './GlassCard';
import { WeatherIcon } from './WeatherIcon';

interface DailyForecastProps {
  daily: DailyPoint[];
  currentTemp: number;
  unit: TemperatureUnit;
  tint?: string;
}

export function DailyForecast({ daily, currentTemp, unit, tint }: DailyForecastProps) {
  const weekMin = Math.min(...daily.map((d) => d.minTemp));
  const weekMax = Math.max(...daily.map((d) => d.maxTemp));
  const span = Math.max(1, weekMax - weekMin);

  return (
    <GlassCard tint={tint} className="daily-card flex flex-col p-4 sm:p-5">
      <div className="mb-2 flex items-center gap-2 border-b border-white/12 pb-2.5 text-[13px] font-medium text-white/75">
        <CalendarDays size={14} />
        <span>{daily.length} 日天气预报</span>
      </div>

      <div className="grid flex-1 auto-rows-fr divide-y divide-white/10">
        {daily.map((day, idx) => {
          const leftPct = ((day.minTemp - weekMin) / span) * 100;
          const widthPct = Math.max(10, ((day.maxTemp - day.minTemp) / span) * 100);
          const nowPct = Math.max(
            0,
            Math.min(100, ((currentTemp - weekMin) / span) * 100)
          );

          return (
            <div
              key={day.date}
              className="flex items-center gap-2 py-2.5 text-sm sm:gap-4"
            >
              <div className="w-12 shrink-0">
                <div className={`font-medium ${idx === 0 ? 'text-white' : 'text-white/90'}`}>
                  {day.dayLabel}
                </div>
                <div className="text-[11px] text-white/50">{day.dateShort}</div>
              </div>

              <div className="flex w-11 shrink-0 flex-col items-center">
                <WeatherIcon skycon={day.skycon} size={21} />
                {day.precipitationProb >= 25 && (
                  <span className="mt-0.5 text-[10px] font-medium text-sky-200">
                    {day.precipitationProb}%
                  </span>
                )}
              </div>

              <div className="flex flex-1 items-center gap-2.5">
                <span className="w-8 text-right text-[14px] tabular-nums text-white/65">
                  {formatTemp(day.minTemp, unit)}
                </span>
                {/* 圆点比温度条高，在两端还会超出半个直径。 */}
                <div className="relative h-1.5 flex-1 overflow-visible rounded-full bg-white/15">
                  <div
                    className="absolute inset-y-0 rounded-full"
                    style={{
                      left: `${leftPct}%`,
                      width: `${Math.min(100 - leftPct, widthPct)}%`,
                      background:
                        'linear-gradient(90deg, #5ec4ff 0%, #9ce09f 45%, #ffd159 80%, #ff8b4d 100%)',
                    }}
                  />
                  {idx === 0 && (
                    <span
                      className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-900/40 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                      style={{ left: `${nowPct}%` }}
                    />
                  )}
                </div>
                <span className="w-8 text-[14px] font-medium tabular-nums text-white">
                  {formatTemp(day.maxTemp, unit)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
