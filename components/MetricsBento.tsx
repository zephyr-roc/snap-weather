'use client';

import React from 'react';
import { Wind, Droplets, Eye, Gauge, Thermometer, Sparkles } from 'lucide-react';
import type { TemperatureUnit, WeatherData } from '@/types/weather';
import {
  formatTemp,
  getAqiMeta,
  usAqiGradient,
  getWindDirectionLabel,
  getWindScale,
} from '@/utils/format';
import { AstronomyCard } from './AstronomyCard';
import { GlassCard } from './GlassCard';

interface MetricsBentoProps {
  data: WeatherData;
  unit: TemperatureUnit;
  initialTime: number;
  tint?: string;
}

const airSources = { iqair: 'IQAir', caiyun: '彩云', qweather: '和风', demo: '演示' };

export function AirQualityCard({ data, tint }: Pick<MetricsBentoProps, 'data' | 'tint'>) {
  const { airQuality } = data;
  if (airQuality?.standard !== 'us-epa') return null;
  const { mainPollutant, city, observedAt, pm25, pm10, o3, concentrationSource } = airQuality;
  const observationTime = observedAt && new Date(observedAt).toLocaleTimeString('zh-CN', {
    timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const aqiMeta = getAqiMeta(airQuality.aqi);
  return (
    <GlassCard tint={tint} className="air-card flex min-w-0 flex-col justify-between p-4 sm:p-5">
      <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-white/70">
        <Sparkles size={13} />
        <span>空气质量 · US AQI</span>
        <span className="ml-auto">
          {airQuality.source === 'iqair'
            ? <a href="https://www.iqair.com/" target="_blank" rel="noopener noreferrer">IQAir</a>
            : airSources[airQuality.source]}
        </span>
      </div>
      <div className="flex items-baseline gap-2.5">
        <span className="text-3xl font-semibold tabular-nums">{airQuality.aqi}</span>
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <span className="size-2 shrink-0 rounded-full ring-1 ring-white/30" style={{ backgroundColor: aqiMeta.color }} />
          {aqiMeta.label}
        </span>
      </div>
      <div
        aria-hidden="true"
        className="relative mt-3 h-1.5 w-full overflow-visible rounded-full"
        style={{ background: usAqiGradient }}
      >
        <span
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-900/40 bg-white shadow"
          style={{ left: `${aqiMeta.barPct}%` }}
        />
      </div>
      {airQuality.source === 'iqair' && (
        <div className="mt-3 flex flex-wrap gap-x-2 text-xs text-white/80">
          {city && <span className="max-w-full truncate" title={city}>{city}</span>}
          {observationTime && <time dateTime={observedAt}>北京时间 {observationTime}</time>}
          {mainPollutant && <span>首要污染物 {mainPollutant}</span>}
        </div>
      )}
      {(pm25 != null || pm10 != null || o3 != null) && (
        <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-xs text-white/70">
          {concentrationSource && <span>{airSources[concentrationSource]}浓度</span>}
          {pm25 != null && <span>PM2.5 {pm25}</span>}
          {pm10 != null && <span>PM10 {pm10}</span>}
          {o3 != null && <span>O₃ {o3}</span>}
          <span>μg/m³</span>
        </div>
      )}
    </GlassCard>
  );
}

export function MetricsBento({ data, unit, tint, initialTime }: MetricsBentoProps) {
  const { realtime } = data;
  return (
    <div className="metrics-grid">
      <AstronomyCard data={data} tint={tint} initialTime={initialTime} />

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
