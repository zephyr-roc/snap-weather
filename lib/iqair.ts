import type { AirQualityData, CityItem } from '@/types/weather';
import { usAirQuality } from '@/utils/format';

interface CityResponse {
  status: string;
  data?: {
    city?: string;
    current?: { pollution?: { ts: string; aqius?: number; mainus?: string } };
  };
}

const pollutants = new Map([
  ['p2', 'PM2.5'], ['p1', 'PM10'], ['o3', 'O₃'], ['n2', 'NO₂'], ['s2', 'SO₂'], ['co', 'CO'],
]);

// Store only parsed observations, never authenticated URLs or pending Worker requests.
const cache = new Map<string, { expires: number; reading: AirQualityData | null }>();
const maxAge = 6 * 60 * 60_000;

async function nearestCity(coords: string, key: string): Promise<AirQualityData | null> {
  const response = await fetch(`https://api.airvisual.com/v2/nearest_city?${coords}&key=${encodeURIComponent(key)}`, {
    headers: { Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(2200),
    cache: 'no-store',
  });
  if (!response.ok) return null;
  const payload = await response.json() as CityResponse;
  if (payload?.status !== 'success') return null;
  const pollution = payload.data?.current?.pollution;
  if (typeof pollution?.ts !== 'string') return null;
  const reading = usAirQuality('iqair', pollution.aqius);
  if (!reading) return null;
  const time = Date.parse(pollution.ts);
  const age = Date.now() - time;
  if (!Number.isFinite(time) || age > maxAge || age < -15 * 60_000) return null;
  return {
    ...reading,
    observedAt: new Date(time).toISOString(),
    city: typeof payload.data?.city === 'string' ? payload.data.city.trim() : undefined,
    mainPollutant: pollutants.get(pollution.mainus ?? ''),
  };
}

export async function fetchIQAir(city: CityItem): Promise<AirQualityData | null> {
  const key = process.env.IQAIR_API_KEY?.trim();
  if (!key) return null;
  const coords = new URLSearchParams({ lat: city.lat.toFixed(2), lon: city.lng.toFixed(2) }).toString();
  const cached = cache.get(coords);
  if (cached && cached.expires > Date.now()) return cached.reading;

  const reading = await nearestCity(coords, key).catch(() => null);
  const expires = reading?.observedAt
    ? Math.min(Date.now() + 30 * 60_000, Date.parse(reading.observedAt) + maxAge)
    : Date.now() + 60_000;
  if (cache.size >= 128) cache.delete(cache.keys().next().value!);
  cache.set(coords, { expires, reading });
  return reading;
}
