import type { CityItem, DemoScenarioId, WeatherData } from '@/types/weather';
import { createDemoWeather } from '@/data/mockWeather';

export async function fetchWeatherForCity(
  city: CityItem,
  options: { brief?: boolean; customToken?: string; demoScenario: DemoScenarioId }
): Promise<WeatherData> {
  const apiBase =
    (typeof process !== 'undefined' ? process.env?.NEXT_PUBLIC_WEATHER_API_URL : undefined) ||
    '/api/weather';
  const params = new URLSearchParams({
    lat: String(city.lat),
    lng: String(city.lng),
    name: city.name,
    region: city.region,
    scenario: options.demoScenario,
  });

  if (options.brief) params.set('brief', '1');
  const headers: HeadersInit = {};
  if (options.customToken?.trim()) {
    headers['x-caiyun-token'] = options.customToken.trim();
  }

  try {
    const res = await fetch(`${apiBase}?${params.toString()}`, {
      headers,
      cache: options.brief ? 'default' : 'no-cache',
    });
    if (!res.ok) {
      return createDemoWeather(city, options.demoScenario, `HTTP ${res.status}`);
    }
    const data = (await res.json()) as WeatherData;
    if (!data || !data.realtime || !data.minutely) {
      return createDemoWeather(city, options.demoScenario, 'invalid_payload');
    }
    return {
      ...data,
      city,
    };
  } catch {
    return createDemoWeather(city, options.demoScenario, 'offline_or_cors');
  }
}
