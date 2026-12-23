'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronRight, MoonStar, Sunrise, Sunset, X } from 'lucide-react';
import type { WeatherData } from '@/types/weather';
import { nightSky, solarDay } from '@/lib/astronomy';
import { GlassCard } from './GlassCard';

type Sky = ReturnType<typeof nightSky>;

function MoonDisc({ sky }: { sky: Sky }) {
  const id = useId();
  const edge = 1 - 2 * sky.fraction;
  // A semicircle and a half ellipse enclose the illuminated fraction of the disc.
  const lit = `M0 -20 A20 20 0 0 1 0 20 A${(20 * Math.abs(edge)).toFixed(3)} 20 0 0 ${edge < 0 ? 1 : 0} 0 -20Z`;
  return (
    <svg viewBox="-24 -24 48 48" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="68%" cy="28%" r="74%">
          <stop stopColor="#fffef1" />
          <stop offset=".7" stopColor="#e3ebf7" />
          <stop offset="1" stopColor="#9fb5d4" />
        </radialGradient>
      </defs>
      <circle r="20" fill="#19263f" stroke="#daebff" strokeOpacity=".28" />
      <path d={lit} fill={`url(#${id})`} transform={sky.waxing ? undefined : 'scale(-1 1)'} />
      <g fill="#314260" opacity=".13">
        <circle cx="-7" cy="-6" r="6" /><circle cx="-11" cy="0" r="4" />
        <circle cx="5" cy="-4" r="3" /><circle cx="10" cy="1" r="4.5" />
        <circle cx="2" cy="12" r="2.5" /><circle cx="-10" cy="8" r="2" />
      </g>
    </svg>
  );
}

function StarMap({ sky, selected }: { sky: Sky; selected: string }) {
  return (
    <svg viewBox="-110 -110 220 220" className="mx-auto h-48 w-48" aria-hidden="true">
      <g fill="none" stroke="white" strokeOpacity=".18">
        <circle r="88" fill="#071328" fillOpacity=".48" />
        <circle r="59" strokeDasharray="2 4" /><circle r="29" strokeDasharray="2 4" />
        <path d="M-88 0H88 M0 -88V88" />
      </g>
      <g fill="#c0d4ec" textAnchor="middle" fontSize="11">
        <text y="-95">北</text><text y="105">南</text>
        <text x="-100" y="4">东</text><text x="100" y="4">西</text>
      </g>
      {sky.stars.map(star => {
        const angle = star.azimuth * Math.PI / 180;
        const radius = 88 * (1 - star.altitude / 90);
        const active = star.name === selected;
        return (
          <g key={star.name} transform={`translate(${(-radius * Math.sin(angle)).toFixed(2)} ${(-radius * Math.cos(angle)).toFixed(2)})`}>
            {active && <circle r="8" fill="#83d7ff" fillOpacity=".2" stroke="#83d7ff" />}
            <circle r={active ? 3 : 2} fill={active ? '#aee6ff' : '#fff'} />
          </g>
        );
      })}
    </svg>
  );
}

function NightCard({ data, sky, sun, tint }: {
  data: WeatherData; sky: Sky; sun: ReturnType<typeof solarDay>; tint?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState('');
  const selected = sky.stars.find(star => star.name === chosen) ?? sky.stars[0];
  const illumination = `亮面 ${Math.round(sky.fraction * 100)}%`;
  return (
    <>
      <GlassCard tint={tint} className="overflow-hidden" interactive>
        <button
          type="button" aria-haspopup="dialog"
          className="flex h-full w-full flex-col justify-between gap-1 bg-linear-to-br from-indigo-950/35 to-sky-950/10 p-4 text-left"
          onClick={() => dialog.current?.showModal()}
        >
          <span className="flex w-full items-center gap-1.5 text-xs font-medium text-white/75">
            <MoonStar size={13} />月相 · 星象<ChevronRight size={13} className="ml-auto" />
          </span>
          <span className="flex w-full items-center gap-2">
            <span className="-ml-1 block size-12 shrink-0 drop-shadow-[0_0_9px_#c3dbff40]"><MoonDisc sky={sky} /></span>
            <span>
              <span className="block text-base font-semibold">{sky.phase}</span>
              <span className="block text-xs tabular-nums text-white/75">{illumination}</span>
            </span>
          </span>
          <span className="text-xs text-sky-100">
            {selected ? `${selected.constellation} · ${selected.name}` : '查看夜空'}
          </span>
        </button>
      </GlassCard>
      <dialog
        ref={dialog} aria-labelledby="sky-title"
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        className="life-detail fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm rounded-[26px] border border-white/20 bg-slate-900/95 text-white shadow-2xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm"
      >
        <div className="p-5">
          <div className="flex items-center justify-between">
            <h3 id="sky-title" className="font-semibold">{data.city.name} · {sun.clock} 夜空</h3>
            <button type="button" aria-label="关闭星象详情" className="rounded-full bg-white/10 p-2.5" onClick={() => dialog.current?.close()}><X size={16} /></button>
          </div>
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-linear-to-r from-indigo-400/15 to-sky-200/5 p-3">
            <div className="size-16 shrink-0"><MoonDisc sky={sky} /></div>
            <div>
              <p className="font-medium">{sky.phase} · {illumination}</p>
              <p className="mt-1 text-sm text-sky-100/80">{sky.moon ? `月亮在${sky.moon.direction}方 · 高度 ${sky.moon.altitude}°` : '月亮在地平线下'}</p>
            </div>
          </div>
          <StarMap sky={sky} selected={selected?.name ?? ''} />
          <p className="mb-2 text-center text-xs text-white/60">仰视星图 · 圆心为天顶，外圈为地平线</p>
          <div className="max-h-44 overflow-y-auto overscroll-contain">
            {sky.stars.map(star => (
              <button key={star.name} type="button" aria-pressed={star === selected}
                onClick={() => setChosen(star.name)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm aria-pressed:bg-sky-300/15 aria-pressed:text-sky-200">
                <span>{star.name} · {star.constellation}</span>
                <span className="tabular-nums">{star.direction} · {star.altitude}°</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-white/60">星图显示高度约 10° 以上的部分亮星。方位按当地时间和坐标估算，实际观测受云层和光污染影响。</p>
          {sun.sunrise && sun.sunset && <p className="mt-3 border-t border-white/10 pt-3 text-sm">今日日出 {sun.sunrise} · 日落 {sun.sunset}</p>}
        </div>
      </dialog>
    </>
  );
}

export function AstronomyCard({ data, initialTime, tint }: {
  data: WeatherData; initialTime: number; tint?: string;
}) {
  const [time, setTime] = useState(initialTime);
  useEffect(() => {
    let timer: number;
    const tick = () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = Date.now();
      setTime(now);
      timer = window.setTimeout(tick, 60_000 - now % 60_000);
    };
    tick();
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, []);
  const sun = useMemo(() => solarDay(data, time), [data, time]);
  const sky = useMemo(() => sun.night ? nightSky(data.city, time) : null, [sun.night, data.city, time]);
  if (sky) return <NightCard data={data} sky={sky} sun={sun} tint={tint} />;

  const p = sun.progress ?? 0.5;
  const x = 16 + p * 148;
  const y = 58 - 152 * p * (1 - p);
  return (
    <GlassCard tint={tint} className="p-4">
      <div className="mb-1 flex items-center gap-1.5 text-[12px] font-medium text-white/70">
        <Sunrise size={13} />日出 · 日落
      </div>
      {sun.progress === null ? <p className="mt-3 text-sm">今日持续日照</p> : (
        <>
          <svg viewBox="0 0 180 72" className="mt-1 h-[52px] w-full overflow-visible" aria-hidden="true">
            <path d="M 16 58 Q 90 -18 164 58" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" strokeDasharray="4 4" />
            <line x1="8" y1="58" x2="172" y2="58" stroke="rgba(255,255,255,0.2)" />
            <circle cx={x} cy={y} r="9" fill="rgba(253,224,71,0.32)" />
            <circle cx={x} cy={y} r="4.5" fill="#fde047" />
          </svg>
          <div className="flex items-center justify-between text-xs text-white/80">
            <span className="inline-flex items-center gap-1"><Sunrise size={12} className="text-amber-200" />{sun.sunrise}</span>
            <span className="inline-flex items-center gap-1"><Sunset size={12} className="text-orange-200" />{sun.sunset}</span>
          </div>
        </>
      )}
    </GlassCard>
  );
}
