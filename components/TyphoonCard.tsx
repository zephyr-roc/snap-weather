import { ExternalLink, Orbit as Cyclone } from 'lucide-react';
import type { CycloneHistory, TyphoonReport } from '@/types/weather';
import { GlassCard } from './GlassCard';

const weatherLab = 'https://deepmind.google.com/science/weatherlab/';

function beijingTime(time: number) {
  const iso = new Date(time + 8 * 3600000).toISOString();
  return iso.slice(5, 10).replace('-', '/') + ' ' + iso.slice(11, 16);
}

function Track({ track, city }: { track: CycloneHistory; city: string }) {
  const { id, points } = track;
  const latest = points[points.length - 1];
  const first = points[0];
  const change = latest.km - first.km;
  const hours = (latest.time - first.time) / 3600000;
  const compared = hours > 0 && latest.modelKm !== undefined;
  return (
    <section className="mt-3 border-t border-white/15 pt-3 text-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-1.5">
        <span className="text-white/85">
          {id} · 历史距离 · {city}
        </span>
        <span className="tabular-nums text-white/75">{beijingTime(latest.time)} 北京时间</span>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <strong className="text-2xl font-medium tabular-nums">约 {latest.km} 公里</strong>
        {hours > 0 && (
          <span className="text-cyan-100">
            {hours} 小时内
            {change === 0 ? '距离基本不变' : change < 0 ? `靠近 ${-change} 公里` : `远离 ${change} 公里`}
          </span>
        )}
      </div>
      {compared && (
        <p className="mt-1 leading-relaxed text-white/80">
          {hours} 小时前的模型曾预测该时刻相距约 {latest.modelKm} 公里。
        </p>
      )}
      {hours > 0 && (
        <details className="mt-2 text-white/85">
          <summary className="w-fit cursor-pointer py-1">查看历史距离对比</summary>
          <table className="mt-1 w-full text-right text-xs tabular-nums">
            <thead>
              <tr className="text-white/70">
                <th className="text-left font-normal">北京时间</th>
                <th className="font-normal">起报位置</th>
                <th className="font-normal">早期预测</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.time} className="border-t border-white/10">
                  <td className="py-1.5 text-left">{beijingTime(p.time)}</td>
                  <td>{p.km} km</td>
                  <td>{p.time === first.time || p.modelKm === undefined ? '—' : p.modelKm + ' km'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-[11px]">早期预测取自 {beijingTime(first.time)} 的集合平均路径。</p>
        </details>
      )}
    </section>
  );
}

export function TyphoonCard({ report, city, tint }: { report: TyphoonReport; city: string; tint: string }) {
  return (
    <GlassCard tint={tint} className="min-w-0 px-4 py-4 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Cyclone size={18} className="text-cyan-100" />
          西北太平洋气旋
        </h2>
        <a
          className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-2 text-xs hover:bg-white/25"
          href={weatherLab}
          target="_blank"
          rel="noopener noreferrer"
        >
          查看预测路径 <ExternalLink size={13} />
        </a>
      </div>
      {report.status === 'ready' ? (
        <>
          {report.tracks.map((track) => (
            <Track key={track.id} track={track} city={city} />
          ))}
          <p className="mt-2 text-xs leading-relaxed text-white/80">
            距离按历次模型起报位置计算，附近气旋未必是预警所指台风。历史数据仅供研究，防灾请以当地气象台预警为准。
          </p>
        </>
      ) : (
        <p className="mt-3 text-xs leading-relaxed text-white/85">
          {report.status === 'unavailable'
            ? '暂时无法获取气旋数据。'
            : '本次模型中未找到距所选位置 2,000 公里内的气旋。'}
          请以当地气象台预警为准。
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-x-2 text-[11px] text-white/70">
        <span>Google DeepMind · Weather Lab</span>
        {report.status === 'ready' && (
          <a
            className="underline underline-offset-2"
            target="_blank"
            rel="noopener noreferrer"
            href="https://creativecommons.org/licenses/by/4.0/"
          >
            © Google LLC · CC BY 4.0
          </a>
        )}
      </div>
    </GlassCard>
  );
}
