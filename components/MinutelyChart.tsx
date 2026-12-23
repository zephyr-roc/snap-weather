'use client';

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CloudRain, Umbrella, Sparkles } from 'lucide-react';
import type { MinutelyData } from '@/types/weather';
import { GlassCard } from './GlassCard';

interface MinutelyChartProps {
  minutely: MinutelyData;
  tint?: string;
  isDemo?: boolean;
  onPreviewRain?: () => void;
  animationKey: string;
}

const PAD_LEFT = 42;
const PAD_RIGHT = 14;
const PAD_TOP = 18;
const PAD_BOTTOM = 28;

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

  // Use CSS pixels for both axes, so labels and pointer markers keep their proportions.
  const [{ width, height }, setSize] = useState({ width: 560, height: 148 });
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const width = svg.clientWidth;
      const height = svg.clientHeight;
      if (width && height) setSize(prev => prev.width === width && prev.height === height ? prev : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [minutely.hasRain]);
  const plotWidth = width - PAD_LEFT - PAD_RIGHT;
  const plotHeight = height - PAD_TOP - PAD_BOTTOM;

  const live = minutely.source === 'qweather';
  const step = minutely.intervalMinutes;
  const clock = (offset: number) => {
    const time = minutely.startTime?.slice(11, 16);
    if (!time) return offset === 0 ? '现在' : `${offset}分`;
    const [h, m] = time.split(':').map(Number);
    const minutes = h * 60 + m + offset;
    return [Math.floor(minutes / 60) % 24, minutes % 60].map(v => String(v).padStart(2, '0')).join(':');
  };

  const maxY = Math.max(0.1, (minutely.peakIntensity ?? 0) * 1.15);
  const coords = useMemo(() => minutely.precipitation2h.map((value, i) => ({
    x: PAD_LEFT + ((i + 0.5) * step / 120) * plotWidth,
    y: PAD_TOP + plotHeight - (value / maxY) * plotHeight,
    minute: i * step,
    value,
    kind: minutely.types?.[i] === 'snow' ? '降雪' : '降水',
  })), [minutely, step, maxY, plotWidth, plotHeight]);

  const linePath = useMemo(() => buildSmoothPath(coords), [coords]);
  const areaPath = useMemo(() => {
    if (!coords.length) return '';
    const last = coords[coords.length - 1];
    const first = coords[0];
    const baseline = PAD_TOP + plotHeight;
    return `${linePath} L ${last.x.toFixed(1)} ${baseline} L ${first.x.toFixed(1)} ${baseline} Z`;
  }, [linePath, coords, plotHeight]);

  const refLevels = [0.25, 0.5, 0.75, 1].map(ratio => ({
    value: ratio * maxY, label: (ratio * maxY).toFixed(maxY < 1 ? 2 : 1),
  }));
  const xTicks = (plotWidth < 204 ? [0, 60, 120] : [0, 30, 60, 90, 120]).map(minute => ({ label: clock(minute), ratio: minute / 120 }));

  const updatePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    const ratio = Math.max(0, Math.min(1, (relX - PAD_LEFT) / plotWidth));
    const idx = Math.min(coords.length - 1, Math.floor(ratio * coords.length));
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
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[13px] font-medium tracking-wide text-white/75">
                短时降水预报{live ? ' · 和风天气 · 每 5 分钟' : isDemo ? ' · 演示' : ''}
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
          <div className="mb-1 flex min-h-5 items-center justify-end text-[11px] sm:text-xs text-sky-100/90">
            {activePoint ? (
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 backdrop-blur-md">
                {clock(activePoint.minute)}–{clock(activePoint.minute + step)} · {activePoint.kind}{' '}
                <strong>{(activePoint.value * step / 60).toFixed(live ? 2 : 3)} mm</strong>
                {' '}（{activePoint.value.toFixed(2)} mm/h）
              </span>
            ) : (
              <span className="text-white/50">降水强度 mm/h · 滑动查看每 {step} 分钟累计量</span>
            )}
          </div>

          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            className="block h-[146px] w-full touch-pan-y overflow-visible tabular-nums sm:h-[160px]"
            onPointerMove={(e) => updatePointer(e.clientX)}
            onPointerDown={(e) => updatePointer(e.clientX)}
            onPointerLeave={(e) => { if (e.pointerType !== 'touch') setHoverIdx(null); }}
            onPointerCancel={() => setHoverIdx(null)}
            role="img"
            aria-label="未来 2 小时短时降水预报曲线"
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

            {/* 降水强度参考线（mm/h） */}
            {refLevels.map((lvl) => {
              const y = PAD_TOP + plotHeight - Math.min(1, lvl.value / maxY) * plotHeight;
              if (y < PAD_TOP - 2 || y > PAD_TOP + plotHeight) return null;
              return (
                <g key={lvl.label}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={width - PAD_RIGHT}
                    y2={y}
                    stroke="rgba(255,255,255,0.14)"
                    strokeDasharray="3 5"
                    strokeWidth="1"
                  />
                  <text
                    x={PAD_LEFT - 6}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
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
              y1={PAD_TOP + plotHeight}
              x2={width - PAD_RIGHT}
              y2={PAD_TOP + plotHeight}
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
              pathLength={1000}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-draw-path"
            />

            {/* X 轴时间刻度 */}
            {xTicks.map((t) => {
              const x = PAD_LEFT + t.ratio * plotWidth;
              return (
                <text
                  key={t.label}
                  x={x}
                  y={height - 6}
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
                  y2={PAD_TOP + plotHeight}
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
      ) : live ? (
        <p className="text-xs text-white/75">{clock(0)}–{clock(120)} · 累计降水 0 mm</p>
      ) : null}
    </GlassCard>
  );
}
