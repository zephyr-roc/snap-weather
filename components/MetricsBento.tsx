'use client';

import React from 'react';
import { Wind, Droplets, Eye, Gauge, Thermometer, Sunrise, Sunset, Sparkles } from 'lucide-react';
import type { TemperatureUnit, WeatherData } from '@/types/weather';
import {
  formatTemp,
  getAqiMeta,
  getSunProgress,
  getWindDirectionLabel,
  getWindScale,
} from '@/utils/format';
import { GlassCard } from './GlassCard';

interface MetricsBentoProps {
  data: WeatherData;
  unit: TemperatureUnit;
  tint?: string;
}

export function AirQualityCard({ data, tint }: Pick<MetricsBentoProps, 'data' | 'tint'>) {
  const { airQuality } = data;
  if (!airQuality) return null;
  const aqiMeta = getAqiMeta(airQuality.aqi);
  return (
    <GlassCard tint={tint} className="air-card flex min-w-0 flex-col justify-between p-4 sm:p-5">
      <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-white/70">
        <Sparkles size={13} />
        <span>空气质量</span>
      </div>
      <div className="flex items-baseline gap-2.5">
        <span className="text-3xl font-semibold tabular-nums">{airQuality.aqi}</span>
        <span className="text-base font-medium" style={{ color: aqiMeta.color }}>
          {aqiMeta.label}
        </span>
      </div>
      <div className="relative mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              'linear-gradient(90deg, #4ade80 0%, #facc15 28%, #fb923c 55%, #f87171 75%, #c084fc 100%)',
          }}
        />
        <span
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900/50 bg-white shadow"
          style={{ left: `${aqiMeta.barPct}%` }}
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-white/70">
        {airQuality.pm25 != null && <span>PM2.5：{airQuality.pm25} μg/m³</span>}
        {airQuality.pm10 != null && <span>PM10：{airQuality.pm10} μg/m³</span>}
        {airQuality.o3 != null && <span>O₃：{airQuality.o3}</span>}
      </div>
    </GlassCard>
  );
}

export function MetricsBento({ data, unit, tint }: MetricsBentoProps) {
  const { realtime, daily } = data;
  const today = daily[0];
  const sunrise = today?.sunrise ?? '06:45';
  const sunset = today?.sunset ?? '17:15';
  const sunProgress = getSunProgress(sunrise, sunset);

  // 计算太阳弧线上的位置
  const arcX = 16 + sunProgress * 148;
  const arcY = 58 - Math.sin(sunProgress * Math.PI) * 38;

  return (
    <div className="metrics-grid">
      {/* 日出日落弧线 */}
      {today?.sunrise && today?.sunset && (
        <GlassCard tint={tint} className="p-4">
          <div className="mb-1 flex items-center gap-1.5 text-[12px] font-medium text-white/70">
            <Sunrise size={13} />
            <span>日出 · 日落</span>
          </div>
          <svg viewBox="0 0 180 72" className="mt-1 h-[52px] w-full overflow-visible">
            <path
              d="M 16 58 Q 90 -18 164 58"
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <line x1="8" y1="58" x2="172" y2="58" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
            <circle cx={arcX} cy={arcY} r="9" fill="rgba(253,224,71,0.32)" />
            <circle cx={arcX} cy={arcY} r="4.5" fill="#fde047" />
          </svg>
          <div className="flex items-center justify-between text-[12px] text-white/80">
            <span className="inline-flex items-center gap-1">
              <Sunrise size={12} className="text-amber-200" />
              {sunrise}
            </span>
            <span className="inline-flex items-center gap-1">
              <Sunset size={12} className="text-orange-200" />
              {sunset}
            </span>
          </div>
        </GlassCard>
      )}

      {/* 体感温度 */}
      <GlassCard tint={tint} className="p-4">
        <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-white/70">
          <Thermometer size={13} />
          <span>体感温度</span>
        </div>
        <div className="text-2xl font-semibold tabular-nums">
          {formatTemp(realtime.apparentTemperature, unit)}
        </div>
        <p className="mt-2 text-[12px] text-white/65">
          {Math.abs(realtime.apparentTemperature - realtime.temperature) < 1
            ? '与实际气温基本一致'
            : realtime.apparentTemperature < realtime.temperature
              ? '受风速与湿度影响略偏凉'
              : '湿度较高体感略暖'}
        </p>
      </GlassCard>

      {/* 湿度 */}
      {Number.isFinite(realtime.humidity) && (
        <GlassCard tint={tint} className="p-4">
          <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-white/70">
            <Droplets size={13} />
            <span>相对湿度</span>
          </div>
          <div className="text-2xl font-semibold tabular-nums">
            {Math.round(realtime.humidity * 100)}%
          </div>
          <p className="mt-2 text-[12px] text-white/65">
            {Number.isFinite(realtime.dewPoint) &&
              `当前露点温度约 ${formatTemp(realtime.dewPoint, unit)}`}
          </p>
        </GlassCard>
      )}

      {/* 风向风速 */}
      {Number.isFinite(realtime.windSpeed) && Number.isFinite(realtime.windDirection) && (
        <GlassCard tint={tint} className="p-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-white/70">
            <Wind size={13} />
            <span>风向与风速</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xl font-semibold tabular-nums">
                {realtime.windSpeed.toFixed(1)}{' '}
                <span className="text-xs font-normal text-white/70">km/h</span>
              </div>
              <div className="mt-1 text-[12px] text-white/70">
                {getWindDirectionLabel(realtime.windDirection)} · {getWindScale(realtime.windSpeed)}
              </div>
            </div>
            <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0">
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.5"
              />
              <text x="24" y="10" textAnchor="middle" fontSize="6.5" fill="rgba(255,255,255,0.65)">
                N
              </text>
              <g transform={`rotate(${realtime.windDirection} 24 24)`}>
                <line
                  x1="24"
                  y1="34"
                  x2="24"
                  y2="14"
                  stroke="#7dd3fc"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <polygon points="24,11 20,17 28,17" fill="#7dd3fc" />
              </g>
            </svg>
          </div>
        </GlassCard>
      )}

      {/* 能见度 */}
      {Number.isFinite(realtime.visibility) && (
        <GlassCard tint={tint} className="p-4">
          <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-white/70">
            <Eye size={13} />
            <span>能见度</span>
          </div>
          <div className="text-2xl font-semibold tabular-nums">
            {realtime.visibility.toFixed(1)}{' '}
            <span className="text-sm font-normal text-white/70">km</span>
          </div>
          <p className="mt-2 text-[12px] text-white/65">
            {realtime.visibility >= 10
              ? '视野清晰开阔'
              : realtime.visibility >= 5
                ? '视野良好'
                : '雾雨较重注意行车'}
          </p>
        </GlassCard>
      )}

      {/* 气压 */}
      {Number.isFinite(realtime.pressure) && (
        <GlassCard tint={tint} className="p-4">
          <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-white/70">
            <Gauge size={13} />
            <span>大气压强</span>
          </div>
          <div className="text-2xl font-semibold tabular-nums">
            {realtime.pressure} <span className="text-sm font-normal text-white/70">hPa</span>
          </div>
          <p className="mt-2 text-[12px] text-white/65">
            {realtime.pressure >= 1018
              ? '偏高，天气相对稳定'
              : realtime.pressure <= 1008
                ? '偏低，可能伴随阴雨'
                : '处于常规气压区间'}
          </p>
        </GlassCard>
      )}
    </div>
  );
}
