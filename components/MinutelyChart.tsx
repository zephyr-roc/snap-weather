'use client';

import React, { useMemo, useRef, useState } from 'react';
import { CloudRain, Umbrella, Sparkles } from 'lucide-react';
import type { MinutelyData } from '@/types/weather';
import { getPrecipIntensityLabel } from '@/utils/format';
import { GlassCard } from './GlassCard';

interface MinutelyChartProps {
  minutely: MinutelyData;
  tint?: string;
  isDemo?: boolean;
  onPreviewRain?: () => void;
  animationKey: string;
}

const SVG_W = 560;
const SVG_H = 148;
const PAD_LEFT = 38;
const PAD_RIGHT = 14;
const PAD_TOP = 18;
const PAD_BOTTOM = 28;
const CHART_W = SVG_W - PAD_LEFT - PAD_RIGHT;
const CHART_H = SVG_H - PAD_TOP - PAD_BOTTOM;

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const cpX = (prev.x + curr.x) / 2;
    d += ` C ${cpX.toFixed(1)} ${prev.y.toFixed(1)}, ${cpX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

export function MinutelyChart({
  minutely,
  tint,
  isDemo,
  onPreviewRain,
  animationKey,
}: MinutelyChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const series = useMemo(() => {
    const raw = minutely.precipitation2h.length > 0 ? minutely.precipitation2h : new Array(120).fill(0);
    // 采样为 41 个点（每 3 分钟一个点），保证曲线顺滑且 SVG 节点轻量
    const step = Math.max(1, Math.floor((raw.length - 1) / 40));
    const sampled: Array<{ minute: number; value: number }> = [];
    for (let i = 0; i < raw.length; i += step) {
      sampled.push({ minute: i, value: raw[i] });
    }
    if (sampled[sampled.length - 1]?.minute !== raw.length - 1) {
      sampled.push({ minute: raw.length - 1, value: raw[raw.length - 1] });
    }
    return sampled;
  }, [minutely.precipitation2h]);

  const maxY = useMemo(() => {
    const peak = Math.max(...series.map((p) => p.value), 0.55);
    return Math.max(0.75, peak * 1.15);
  }, [series]);

  const coords = useMemo(
    () =>
      series.map((p, idx) => ({
        x: PAD_LEFT + (idx / Math.max(1, series.length - 1)) * CHART_W,
        y: PAD_TOP + CHART_H - Math.min(1, p.value / maxY) * CHART_H,
        minute: p.minute,
        value: p.value,
      })),
    [series, maxY]
  );

  const linePath = useMemo(() => buildSmoothPath(coords), [coords]);
  const areaPath = useMemo(() => {
    if (!coords.length) return '';
    const last = coords[coords.length - 1];
    const first = coords[0];
    const baseline = PAD_TOP + CHART_H;
    return `${linePath} L ${last.x.toFixed(1)} ${baseline} L ${first.x.toFixed(1)} ${baseline} Z`;
  }, [linePath, coords]);

  const refLevels = [
    { label: '小雨', value: 0.14 },
    { label: '中雨', value: 0.35 },
    { label: '大雨', value: 0.6 },
  ];

  const xTicks = [
    { label: '现在', ratio: 0 },
    { label: '30分', ratio: 0.25 },
    { label: '1小时', ratio: 0.5 },
    { label: '1.5小时', ratio: 0.75 },
    { label: '2小时', ratio: 1 },
  ];

  const updatePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * SVG_W;
    const ratio = Math.max(0, Math.min(1, (relX - PAD_LEFT) / CHART_W));
    const idx = Math.round(ratio * (coords.length - 1));
    setHoverIdx(idx);
  };

  const activePoint = hoverIdx !== null ? coords[hoverIdx] : null;

  return (
    <GlassCard tint={tint} className="p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-400/20 text-sky-200">
            {minutely.hasRain ? <CloudRain size={15} /> : <Umbrella size={15} />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[13px] font-medium tracking-wide text-white/75">
                分钟级降水预报
              </h2>
              {minutely.hasRain && (
                <span className="rounded-full bg-sky-400/25 px-2 py-0.5 text-[11px] font-medium text-sky-100">
                  {minutely.summaryStartText}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[15px] font-semibold leading-snug text-white">
              {minutely.description}
            </p>
          </div>
        </div>

        {!minutely.hasRain && isDemo && onPreviewRain && (
          <button
            type="button"
            onClick={onPreviewRain}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 transition hover:bg-white/20 active:scale-95"
          >
            <Sparkles size={13} />
            预览降水曲线
          </button>
        )}
      </div>

      {minutely.hasRain ? (
        <div className="relative select-none">
          {/* 悬浮/拖动实时数值提示 */}
          <div className="mb-1 flex h-5 items-center justify-end text-xs text-sky-100/90">
            {activePoint ? (
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 backdrop-blur-md">
                {activePoint.minute === 0 ? '现在' : `${activePoint.minute} 分钟后`} ·{' '}
                <strong>{getPrecipIntensityLabel(activePoint.value)}</strong>（
                {activePoint.value.toFixed(2)} mm/h）
              </span>
            ) : (
              <span className="text-white/50">滑动曲线查看每分钟降水强度</span>
            )}
          </div>

          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="h-[146px] w-full touch-pan-y overflow-visible sm:h-[160px]"
            onPointerMove={(e) => updatePointer(e.clientX)}
            onPointerDown={(e) => updatePointer(e.clientX)}
            onPointerLeave={() => setHoverIdx(null)}
            role="img"
            aria-label="未来 2 小时分钟级降水预报曲线"
          >
            <defs>
              <linearGradient id={`rainFill-${animationKey}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#60c8ff" stopOpacity="0.62" />
                <stop offset="55%" stopColor="#38a2f7" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.03" />
              </linearGradient>
              <linearGradient id={`rainStroke-${animationKey}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#a5e3ff" />
                <stop offset="50%" stopColor="#67c7ff" />
                <stop offset="100%" stopColor="#bae6fd" />
              </linearGradient>
            </defs>

            {/* 降水强度分层参考线（小雨/中雨/大雨） */}
            {refLevels.map((lvl) => {
              const y = PAD_TOP + CHART_H - Math.min(1, lvl.value / maxY) * CHART_H;
              if (y < PAD_TOP - 2 || y > PAD_TOP + CHART_H) return null;
              return (
                <g key={lvl.label}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={SVG_W - PAD_RIGHT}
                    y2={y}
                    stroke="rgba(255,255,255,0.14)"
                    strokeDasharray="3 5"
                    strokeWidth="1"
                  />
                  <text
                    x={PAD_LEFT - 6}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="rgba(255,255,255,0.58)"
                  >
                    {lvl.label}
                  </text>
                </g>
              );
            })}

            {/* 底部基准线 */}
            <line
              x1={PAD_LEFT}
              y1={PAD_TOP + CHART_H}
              x2={SVG_W - PAD_RIGHT}
              y2={PAD_TOP + CHART_H}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />

            {/* 面积渐变填充 */}
            <path
              key={`area-${animationKey}`}
              d={areaPath}
              fill={`url(#rainFill-${animationKey})`}
              className="animate-fade-soft"
            />

            {/* 平滑降水曲线（带 SVG draw-in 路径绘制动画） */}
            <path
              key={`line-${animationKey}`}
              d={linePath}
              fill="none"
              stroke={`url(#rainStroke-${animationKey})`}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-draw-path"
            />

            {/* X 轴时间刻度 */}
            {xTicks.map((t) => {
              const x = PAD_LEFT + t.ratio * CHART_W;
              return (
                <text
                  key={t.label}
                  x={x}
                  y={SVG_H - 6}
                  textAnchor={
                    t.ratio === 0 ? 'start' : t.ratio === 1 ? 'end' : 'middle'
                  }
                  fontSize="11"
                  fill="rgba(255,255,255,0.68)"
                >
                  {t.label}
                </text>
              );
            })}

            {/* 交互悬停/拖动光点反馈 */}
            {activePoint && (
              <g>
                <line
                  x1={activePoint.x}
                  y1={PAD_TOP}
                  x2={activePoint.x}
                  y2={PAD_TOP + CHART_H}
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="9"
                  fill="rgba(125,211,252,0.32)"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="4.5"
                  fill="#ffffff"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />
              </g>
            )}
          </svg>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-2xl bg-white/8 px-4 py-3 text-sm text-white/75">
          <span>未来 2 小时无降水，天空状况平稳，适合放心出行。</span>
          <span className="shrink-0 pl-3 text-xs text-white/50">0.00 mm/h</span>
        </div>
      )}
    </GlassCard>
  );
}
