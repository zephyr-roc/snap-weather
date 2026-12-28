import type {
  CityItem,
  DailyPoint,
  HourlyPoint,
  LifeIndexItem,
  MinutelyData,
  WeatherAlert,
  WeatherData,
} from '@/types/weather';
import { getDayLabel, getShortDate, usAirQuality } from '@/utils/format';

interface Metadata {
  metadata?: { attributions?: string[]; zeroResult?: boolean };
  refer?: { sources?: string[] };
  code?: string;
}

interface RainResponse extends Metadata {
  summary?: string;
  minutely?: Array<{ fxTime: string; precip: string; type: string }>;
}

export function unavailable(reason: string): MinutelyData {
  return {
    source: 'unavailable',
    unavailableReason: reason,
    intervalMinutes: 5,
    description:
      reason === 'not_configured'
        ? '未配置和风降水服务'
        : reason === 'no_data'
          ? '该位置暂无分钟级降水数据'
          : '暂时无法获取降水预报',
    precipitation2h: [],
    probability: [],
    summaryStartText: '',
    hasRain: null,
    peakIntensity: null,
    firstRainMinute: null,
  };
}

function credits(...responses: (Metadata | undefined)[]) {
  return [
    ...new Set(
      responses.flatMap((r) =>
        [r?.metadata?.attributions, r?.refer?.sources].flatMap((items) =>
          Array.isArray(items) ? items.filter((s) => typeof s === 'string' && s.trim()) : []
        )
      )
    ),
  ];
}

export function parseRain(data: RainResponse): MinutelyData {
  const rows = data.minutely;
  if (data.code !== '200' || !Array.isArray(rows) || rows.length !== 24) return unavailable('no_data');
  const start = Date.parse(rows[0]?.fxTime);
  // A missing interval must not shift the rest of the forecast or turn into a dry period.
  if (
    !Number.isFinite(start) ||
    rows.some(
      (row, i) =>
        !row ||
        Date.parse(row.fxTime) !== start + i * 300_000 ||
        typeof row.precip !== 'string' ||
        !/^\d+(?:\.\d+)?$/.test(row.precip) ||
        !Number.isFinite(Number(row.precip) * 12)
    )
  )
    return unavailable('invalid_data');

  // QWeather reports mm accumulated over five minutes. The app stores mm/h.
  const values = rows.map((row) => Number((Number(row.precip) * 12).toFixed(6)));
  const first = values.findIndex((v) => v > 0);
  const kind = rows[first]?.type === 'snow' ? '降雪' : '降水';
  const firstTime = rows[first]?.fxTime.slice(11, 16);
  return {
    source: 'qweather',
    intervalMinutes: 5,
    startTime: rows[0].fxTime,
    attributions: credits(data),
    types: rows.map((row) => row.type),
    description: data.summary?.trim() || (first < 0 ? '未来 2 小时无降水' : '未来 2 小时有降水'),
    precipitation2h: values,
    probability: [],
    hasRain: first >= 0,
    peakIntensity: Math.max(...values),
    firstRainMinute: first < 0 ? null : first * 5,
    summaryStartText: first < 0 ? '' : `${firstTime} 左右有${kind}`,
  };
}

interface Config {
  host: string;
  key: string;
}
export function qweatherConfig(): Config | undefined {
  const host = process.env.QWEATHER_API_HOST?.trim()
    .replace(/^https:\/\//i, '')
    .replace(/\/$/, '');
  const key = process.env.QWEATHER_API_KEY?.trim();
  if (!host || !key || !/^(?:[a-z0-9-]+\.)+qweatherapi\.com$/i.test(host)) return;
  return { host, key };
}

// Per-instance, bounded cache. Do not share pending fetches across Worker request contexts.
const cache = new Map<string, { expires: number; data: Metadata }>();
async function get<T extends Metadata>(config: Config, path: string, ttl = 300): Promise<T> {
  const url = `https://${config.host}${path}`;
  const cached = cache.get(url);
  if (cached && cached.expires > Date.now()) return cached.data as T;
  const res = await fetch(url, {
    headers: { 'X-QW-Api-Key': config.key, Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(4000),
    cache: 'no-store',
  });
  if (res.status === 204) throw new Error('no_data');
  if (!res.ok) throw new Error(`qweather_${res.status}`);
  const data = (await res.json()) as T;
  if (!data || typeof data !== 'object' || (data.code && data.code !== '200')) {
    throw new Error(data?.code === '204' ? 'no_data' : 'qweather_error');
  }
  if (cache.size >= 256) cache.delete(cache.keys().next().value!);
  cache.set(url, { data, expires: Date.now() + ttl * 1000 });
  return data;
}

function location(city: CityItem) {
  return encodeURIComponent(`${city.lng.toFixed(2)},${city.lat.toFixed(2)}`);
}

export async function fetchRain(city: CityItem, config?: Config): Promise<MinutelyData> {
  if (!config) return unavailable('not_configured');
  // Skip obviously out-of-coverage locations. The provider determines coverage inside the box.
  if (city.lat < 3 || city.lat > 54 || city.lng < 73 || city.lng > 136) return unavailable('no_data');
  try {
    const data = await get<RainResponse>(config, `/v7/minutely/5m?location=${location(city)}&lang=zh`);
    return parseRain(data);
  } catch (err) {
    return unavailable(err instanceof Error && err.message === 'no_data' ? 'no_data' : 'request_failed');
  }
}

interface Measurement {
  value: number;
}
interface Conditions {
  condition: { code: string; text: string };
  humidity: number;
  wind: { speed: Measurement; direction: { degree: number } };
  precipitation: { probability?: number; intensity?: Measurement };
}
interface Current extends Metadata, Conditions {
  validTime: string;
  temperature: Measurement;
  feelsLike: Measurement;
  pressure: Measurement;
  visibility: Measurement;
  dewPoint: Measurement;
  cloudCover: number;
  uvIndex: number;
}
interface Hours extends Metadata {
  hours: Array<Conditions & { forecastTime: string; temperature: Measurement }>;
}
interface Days extends Metadata {
  days: Array<{
    forecastStartTime: string;
    temperatureMin: Measurement;
    temperatureMax: Measurement;
    astro?: { sunrise?: string; sunset?: string };
    daytime: Conditions;
    nighttime: Conditions;
  }>;
}
interface Air extends Metadata {
  indexes?: Array<{ code: string; aqi: number; category: string }>;
  pollutants?: Array<{ code: string; concentration: Measurement & { unit: string } }>;
}
interface Indices extends Metadata {
  daily?: Array<{ type: string; level: string; category: string; text: string }>;
}
interface Warnings extends Metadata {
  alerts?: Array<{
    id: string;
    senderName: string;
    headline: string;
    description: string;
    messageType: { code: string; supersedes?: string[] };
    eventType: { code: string; name: string };
    issuedTime?: string;
    expireTime?: string;
    instruction?: string;
    color?: { code?: string };
    severity?: string;
    urgency?: string;
  }>;
}

// Alerts are independent of the current-conditions provider. Recheck expiry on cache hits.
export async function fetchWarnings(city: CityItem, config?: Config) {
  if (!config) return;
  const coords = `${city.lat.toFixed(2)}/${city.lng.toFixed(2)}`;
  try {
    const data = await get<Warnings>(config, `/weatheralert/v1/current/${coords}?localTime=true&lang=zh`);
    const attributions = credits(data);
    if (data.metadata?.zeroResult === true) return { alerts: [], attributions };
    if (!Array.isArray(data.alerts)) return;
    const replaced = new Set(data.alerts.flatMap(a =>
      Array.isArray(a?.messageType?.supersedes) ? a.messageType.supersedes : []
    ));
    const alerts: WeatherAlert[] = [];
    for (const a of data.alerts) {
      if (!a?.id) return;
      if (replaced.has(a.id) || a.messageType?.code === 'cancel' || a.urgency === 'past') continue;
      if (a.expireTime && !Number.isFinite(Date.parse(a.expireTime))) return;
      if (a.expireTime && Date.parse(a.expireTime) <= Date.now()) continue;
      const title = a.headline || a.eventType?.name;
      if (typeof title !== 'string' || !title) return;
      if (/解除|撤销|取消|终止/.test(title)) continue;
      alerts.push({
        id: a.id, provider: 'qweather', source: a.senderName,
        title, description: a.description || '', status: '预警中', code: a.eventType?.code || '',
        color: a.color?.code, severity: a.severity, instruction: a.instruction,
        issuedTime: a.issuedTime, expireTime: a.expireTime,
      });
    }
    return { alerts, attributions };
  } catch {
    // A failed request must not be interpreted as confirmation that no alerts exist.
    return undefined;
  }
}

function sky(code: string, night = false) {
  const n = Number(code);
  if (n === 100 || n === 150) return night || n === 150 ? 'CLEAR_NIGHT' : 'CLEAR_DAY';
  if ([101, 102, 103, 151, 152, 153].includes(n))
    return night || n >= 151 ? 'PARTLY_CLOUDY_NIGHT' : 'PARTLY_CLOUDY_DAY';
  if (n >= 200 && n < 300) return 'WIND';
  if ([302, 303, 304].includes(n)) return 'THUNDER_SHOWER';
  if (n >= 300 && n < 400) {
    if ([310, 311, 312, 317, 318].includes(n)) return 'STORM_RAIN';
    if ([307, 308, 316].includes(n)) return 'HEAVY_RAIN';
    if ([301, 306, 315, 351].includes(n)) return 'MODERATE_RAIN';
    return 'LIGHT_RAIN';
  }
  if (n >= 400 && n < 500) {
    if (n === 403) return 'STORM_SNOW';
    if ([402, 410].includes(n)) return 'HEAVY_SNOW';
    if ([401, 409].includes(n)) return 'MODERATE_SNOW';
    return 'LIGHT_SNOW';
  }
  if ([503, 504, 507, 508].includes(n)) return 'SAND';
  if ([502, 511, 512, 513].includes(n)) return 'MODERATE_HAZE';
  if (n >= 500 && n < 600) return 'FOG';
  return 'CLOUDY';
}

function airQuality(air?: Air): WeatherData['airQuality'] {
  if (!Array.isArray(air?.indexes)) return null;
  const idx = air.indexes.find((i) => i?.code === 'us-epa');
  const reading = usAirQuality('qweather', idx?.aqi);
  if (!reading) return null;
  const read = (code: string) => {
    if (!Array.isArray(air?.pollutants)) return;
    const c = air.pollutants.find((p) => p?.code === code)?.concentration;
    return c && Number.isFinite(c.value) && /^[µμu]g\/m[³3]$/.test(c.unit)
      ? Math.round(c.value)
      : undefined;
  };
  return {
    ...reading,
    pm25: read('pm2p5'),
    pm10: read('pm10'),
    o3: read('o3'),
    no2: read('no2'),
  };
}

export async function fetchBackupAir(city: CityItem, config: Config) {
  const coords = `${city.lat.toFixed(2)}/${city.lng.toFixed(2)}`;
  const air = await get<Air>(config, `/airquality/v1/current/${coords}?lang=zh`, 900);
  return { reading: airQuality(air), attributions: credits(air) };
}

const indexNames: Record<string, [LifeIndexItem['key'], string]> = {
  1: ['outdoor', '运动'],
  2: ['carWashing', '洗车'],
  3: ['dressing', '穿衣'],
  5: ['ultraviolet', '紫外线'],
  8: ['comfort', '舒适度'],
  9: ['coldRisk', '感冒'],
};

function lifeIndices(indices?: Indices): LifeIndexItem[] {
  if (!Array.isArray(indices?.daily)) return [];
  return indices.daily.flatMap((item) => {
    if (!item || !Object.hasOwn(indexNames, item.type)) return [];
    const name = indexNames[item.type];
    if (!name || !item.category || !item.text) return [];
    return [
      {
        key: name[0],
        label: name[1],
        index: item.level,
        level: item.category,
        summary: item.text,
        advice: item.text,
      },
    ];
  });
}

export async function fetchBackup(city: CityItem, config: Config, reason: string, brief: boolean) {
  const coords = `${city.lat.toFixed(2)}/${city.lng.toFixed(2)}`;
  const query = `${coords}?localTime=true&lang=zh`;
  // Only request extended forecasts after the primary failed and current conditions work.
  const now = await get<Current>(config, `/weather/v1/current/${query}`);
  if (
    !Number.isFinite(now.temperature?.value) ||
    !now.condition?.code ||
    !Number.isFinite(Date.parse(now.validTime))
  )
    throw new Error('invalid_current');
  const optional = async <T extends Metadata>(path: string, ttl: number) =>
    brief ? undefined : get<T>(config, path, ttl).catch(() => undefined);
  const [hours, days, indices, air] = await Promise.all([
    optional<Hours>(`/weather/v1/hourly/${query}&hours=48`, 900),
    optional<Days>(`/weather/v1/daily/${query}&days=7`, 1800),
    optional<Indices>(`/v7/indices/1d?location=${location(city)}&type=1,2,3,5,8,9&lang=zh`, 3600),
    brief ? undefined : fetchBackupAir(city, config).catch(() => undefined),
  ]);

  const hourly: HourlyPoint[] = (Array.isArray(hours?.hours) ? hours.hours : [])
    .slice(0, 48)
    .filter((h) => h?.forecastTime && Number.isFinite(h.temperature?.value) && h.condition?.code)
    .map((h) => ({
      time: h.forecastTime,
      label: h.forecastTime.slice(11, 16),
      temp: h.temperature.value,
      skycon: sky(h.condition.code),
      precipitationProb: Math.round((h.precipitation?.probability ?? 0) * 100),
      precipitationIntensity: h.precipitation?.intensity?.value ?? 0,
      windSpeed: h.wind?.speed?.value * 3.6,
      humidity: h.humidity,
    }));
  const daily: DailyPoint[] = (Array.isArray(days?.days) ? days.days : [])
    .slice(0, 7)
    .filter(
      (d) =>
        d?.forecastStartTime &&
        d.daytime?.condition?.code &&
        Number.isFinite(d.temperatureMax?.value) &&
        Number.isFinite(d.temperatureMin?.value)
    )
    .map((d, i) => {
      const date = d.forecastStartTime.slice(0, 10);
      return {
        date,
        dayLabel: getDayLabel(date, i),
        dateShort: getShortDate(date),
        minTemp: Math.round(d.temperatureMin.value),
        maxTemp: Math.round(d.temperatureMax.value),
        skycon: sky(d.daytime.condition.code),
        precipitationProb: Math.round(
          100 *
            Math.max(
              d.daytime.precipitation?.probability ?? 0,
              d.nighttime?.precipitation?.probability ?? 0
            )
        ),
        sunrise: d.astro?.sunrise?.slice(11, 16) ?? '',
        sunset: d.astro?.sunset?.slice(11, 16) ?? '',
        windSpeed: d.daytime.wind?.speed?.value * 3.6,
        humidity: d.daytime.humidity,
      };
    });
  const time = now.validTime.slice(11, 16);
  const isNight = time < (daily[0]?.sunrise || '06:00') || time >= (daily[0]?.sunset || '19:00');
  const lifeIndex = lifeIndices(indices);
  const weather: Omit<WeatherData, 'minutely'> = {
    source: 'qweather',
    fallbackReason: reason,
    city,
    updatedAt: now.validTime,
    isNight,
    attributions: [...new Set([...credits(now, hours, days, indices), ...(air?.attributions ?? [])])],
    realtime: {
      temperature: now.temperature.value,
      apparentTemperature: now.feelsLike?.value ?? now.temperature.value,
      skycon: sky(now.condition.code, isNight),
      humidity: now.humidity,
      windSpeed: now.wind?.speed?.value * 3.6,
      windDirection: now.wind?.direction?.degree,
      visibility: now.visibility?.value / 1000,
      pressure: Math.round(now.pressure?.value),
      cloudrate: now.cloudCover,
      uvIndex: now.uvIndex,
      uvDesc: lifeIndex.find((i) => i.key === 'ultraviolet')?.level ?? '',
      dewPoint: now.dewPoint?.value,
      precipitationIntensity: now.precipitation?.intensity?.value ?? 0,
    },
    hourly,
    daily,
    lifeIndex,
    airQuality: air?.reading ?? null,
    alerts: [],
    summaryKeypoint: now.condition.text,
  };
  return weather;
}
