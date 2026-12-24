'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { WeatherAlert, WeatherData } from '@/types/weather';
import { hasTyphoonAlert } from '@/lib/alerts';
import { GlassCard } from './GlassCard';
import { TyphoonCard } from './TyphoonCard';

function tone(alert: WeatherAlert) {
  const { title, color } = alert;
  if (color === 'red' || title.includes('红色预警')) return 'bg-red-400/25 text-red-100';
  if (color === 'orange' || title.includes('橙色预警')) return 'bg-orange-400/25 text-orange-100';
  if (color === 'blue' || title.includes('蓝色预警')) return 'bg-sky-400/25 text-sky-100';
  if (color === 'yellow' || color === 'amber' || title.includes('黄色预警')) return 'bg-yellow-300/25 text-yellow-100';
  return 'bg-white/15 text-white';
}

function localTime(iso: string) {
  // QWeather supplies location-local ISO times. Caiyun timestamps are absolute.
  if (iso.endsWith('Z')) {
    return new Date(iso).toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }) + ' 北京时间';
  }
  return iso.slice(5, 16).replace('-', '/').replace('T', ' ');
}

export function WeatherAlerts({ data, initialTime, tint }: {
  data: WeatherData; initialTime: number; tint: string;
}) {
  const [now, setNow] = useState(initialTime);
  useEffect(() => {
    if (!data.alerts.some(a => a.expireTime)) return;
    let timer: number;
    const update = () => {
      window.clearTimeout(timer);
      const time = Date.now();
      setNow(time);
      const deadlines = data.alerts.map(a => Date.parse(a.expireTime ?? '')).filter(t => t > time);
      if (deadlines.length) timer = window.setTimeout(update, Math.min(86_400_000, Math.min(...deadlines) - time));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [data.alerts]);

  const alerts = data.alerts.filter(a => !a.expireTime || Date.parse(a.expireTime) > now);
  if (!alerts.length) {
    if (data.alertSource === 'unavailable') {
      return <p role="status" className="text-center text-xs text-white/80">气象预警暂时无法获取，请以当地气象台发布为准</p>;
    }
    return null;
  }

  return (
    <>
      <section aria-label="气象预警" aria-live="polite" className="space-y-3">
        {alerts.map(a => (
          <GlassCard key={a.id} tint="rgba(20, 30, 49, .46)" className="flex items-start gap-3 p-4">
            <span className={`grid size-8 shrink-0 place-items-center rounded-full ${tone(a)}`}>
              <AlertTriangle size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 wrap-anywhere">
              <h3 className="text-sm font-semibold leading-relaxed">{a.title}</h3>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-white/75">
                <span>{a.source || (a.provider === 'qweather' ? '和风天气' : a.provider === 'caiyun' ? '彩云天气' : '演示预警')}</span>
                {a.issuedTime && <time dateTime={a.issuedTime}>{localTime(a.issuedTime)} 发布</time>}
                {a.expireTime && <time dateTime={a.expireTime}>有效至 {localTime(a.expireTime)}</time>}
              </div>
              {a.description && <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-white/90">{a.description}</p>}
              {a.instruction && (
                <details className="mt-2 border-t border-white/15 pt-2 text-[13px]">
                  <summary className="cursor-pointer font-medium text-sky-100">查看防御指南</summary>
                  <p className="mt-2 whitespace-pre-line leading-relaxed">{a.instruction}</p>
                </details>
              )}
            </div>
          </GlassCard>
        ))}
      </section>
      {data.typhoon && alerts.some(hasTyphoonAlert) && (
        <TyphoonCard report={data.typhoon} city={data.city.name} tint={tint} />
      )}
    </>
  );
}
