import type { CityItem, CycloneHistory, TyphoonReport, WeatherAlert } from '@/types/weather';

const HOUR = 3_600_000;
const CYCLE = 6 * HOUR;
const BASE = 'https://deepmind.google.com/science/weatherlab/download/cyclones/OPER/ensemble_mean/paired/csv';

export function hasTyphoonAlert(alert: Partial<WeatherAlert>): boolean {
  const title = String(alert?.title ?? '');
  if (String(alert?.status ?? '预警中').trim() !== '预警中' || /解除|取消|撤销|失效|终止/.test(title))
    return false;
  const code = String(alert?.code ?? '').trim();
  return code ? /^010[0-4]$/.test(code) : /台风(?:白色|蓝色|黄色|橙色|红色)?预警/.test(title);
}

interface Position {
  id: string;
  time: number;
  lat: number;
  lng: number;
}
interface Run {
  init: number;
  positions: Position[];
}

// Weather Lab CSV timestamps are UTC. Midnight can be a bare date.
function utc(value: string) {
  return Date.parse(value.length === 10 ? value + 'T00:00:00Z' : value.replace(' ', 'T') + 'Z');
}

function parseRun(csv: string, init: number, cutoff: number): Run | null {
  const rows = csv.split(/\r?\n/).filter((line) => line && !line.startsWith('#'));
  const columns = rows.shift()?.split(',') ?? [];
  const fields = ['init_time', 'track_id', 'sample', 'valid_time', 'lat', 'lon'].map((key) =>
    columns.indexOf(key),
  );
  if (fields.includes(-1)) return null;
  const positions: Position[] = [];
  for (const row of rows) {
    const cells = row.split(',');
    const [start, id, sample, valid, y, x] = fields.map((i) => cells[i]?.trim());
    if (!start || !valid || !y || !x || sample !== '-1' || utc(start) !== init) continue;
    const time = utc(valid);
    const lat = Number(y),
      lng = Number(x);
    if (!(time >= init && time <= cutoff) || !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) continue;
    if (/^WP\d{6}$/.test(id)) positions.push({ id, time, lat, lng });
  }
  return { init, positions };
}

// Cache only historical points. A new six-hour window makes another model step eligible.
let cache: { cutoff: number; expires: number; runs: Run[] } | undefined;

async function historicalRuns(now: number): Promise<Run[]> {
  const cutoff = Math.floor((now - HOUR) / CYCLE) * CYCLE;
  if (cache?.cutoff === cutoff && now < cache.expires) return cache.runs;
  const signal = AbortSignal.timeout(2400);
  const runs = await Promise.all(
    Array.from({ length: 5 }, async (_, index) => {
      const init = cutoff - index * CYCLE;
      const stamp = new Date(init).toISOString().slice(0, 13).replaceAll('-', '_');
      try {
        const response = await fetch(`${BASE}/OPER_${stamp}_00_paired.csv`, {
          signal,
          redirect: 'error',
          cache: 'no-store',
          headers: { Accept: 'text/csv' },
        });
        if (!response.ok) return null;
        return parseRun(await response.text(), init, cutoff);
      } catch {
        return null;
      }
    }),
  );
  const available = runs.filter((run): run is Run => run !== null);
  cache = { cutoff, expires: now + (available.length === 5 ? CYCLE : 300_000), runs: available };
  return available;
}

function distance(city: CityItem, position: Position) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((city.lat - position.lat) * rad) / 2) ** 2 +
    Math.cos(city.lat * rad) *
      Math.cos(position.lat * rad) *
      Math.sin(((city.lng - position.lng) * rad) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(Math.min(1, a))));
}

export async function loadTyphoonReport(city: CityItem): Promise<TyphoonReport> {
  const now = Date.now();
  const runs = await historicalRuns(now);
  const latest = runs[0];
  if (!latest || now - latest.init > 13 * HOUR) return { status: 'unavailable' };

  // Pair each cycle's initialization with an older run's forecast for that same time.
  // A nearby WP track is not necessarily the storm named in the local warning.
  const tracks: CycloneHistory[] = [];
  for (const center of latest.positions) {
    if (center.time !== latest.init || distance(city, center) > 2000) continue;
    const history = runs
      .flatMap((run) => {
        const point = run.positions.find((p) => p.id === center.id && p.time === run.init);
        return point ? [{ run, point }] : [];
      })
      .reverse();
    const earliest = history[0].run;
    const points = history.map(({ point }) => {
      const model = earliest.positions.find((p) => p.id === center.id && p.time === point.time);
      return { time: point.time, km: distance(city, point), modelKm: model && distance(city, model) };
    });
    tracks.push({ id: center.id, points });
  }
  return tracks.length ? { status: 'ready', tracks } : { status: 'no_nearby_track' };
}
