import { Suspense } from 'react';
import { WeatherLoading } from '@/components/WeatherLoading';
import { cookies } from 'next/headers';
import type { CityItem, DemoScenarioId, TemperatureUnit } from '@/types/weather';
import { DEFAULT_CITY, POPULAR_CITIES } from '@/data/cities';
import { fetchWeatherServer } from '@/lib/weather-server';
import { WeatherApp } from '@/components/WeatherApp';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getParam(params: Record<string, string | string[] | undefined>, key: string): string {
  const val = params[key];
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

function parseCityCookie(raw?: string): CityItem | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw));
    if (
      parsed &&
      typeof parsed.name === 'string' &&
      Number.isFinite(Number(parsed.lat)) &&
      Number.isFinite(Number(parsed.lng))
    ) {
      return {
        id: String(parsed.id || `cookie-${parsed.lat}-${parsed.lng}`),
        name: parsed.name,
        region: String(parsed.region || ''),
        lat: Number(parsed.lat),
        lng: Number(parsed.lng),
        isCurrentLocation: Boolean(parsed.isCurrentLocation),
      };
    }
  } catch {
    return null;
  }
  return null;
}

export default async function HomePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const cookieStore = await cookies();

  const cityParam = getParam(params, 'city').trim();
  const latParam = Number(getParam(params, 'lat'));
  const lngParam = Number(getParam(params, 'lng'));
  const nameParam = getParam(params, 'name').trim();
  const scenarioParam = getParam(params, 'scenario') || cookieStore.get('snap_scenario')?.value || 'rainy';
  const unitCookie = cookieStore.get('snap_unit')?.value;

  const initialScenario: DemoScenarioId =
    scenarioParam === 'sunny' || scenarioParam === 'thunder' || scenarioParam === 'snowy'
      ? scenarioParam
      : 'rainy';
  const initialUnit: TemperatureUnit = unitCookie === 'F' ? 'F' : 'C';

  // 优先级：URL 经纬度 > URL 城市名 > Cookie 上次选中城市 > 默认城市
  let initialCity: CityItem | null = null;
  if (Number.isFinite(latParam) && Number.isFinite(lngParam) && getParam(params, 'lat').trim() && getParam(params, 'lng').trim() && Math.abs(latParam) <= 90 && Math.abs(lngParam) <= 180) {
    initialCity = {
      id: `url-${latParam.toFixed(2)}-${lngParam.toFixed(2)}`,
      name: nameParam || '当前位置',
      region: '定位城市',
      lat: latParam,
      lng: lngParam,
    };
  } else if (cityParam) {
    initialCity =
      POPULAR_CITIES.find(
        (c) => c.id.toLowerCase() === cityParam.toLowerCase() || c.name === cityParam
      ) ?? null;
  }

  if (!initialCity) {
    initialCity = parseCityCookie(cookieStore.get('snap_city')?.value);
  }

  if (!initialCity) {
    initialCity = DEFAULT_CITY;
  }

  return (
    <Suspense fallback={<WeatherLoading city={initialCity.name} />}>
      <WeatherPage city={initialCity} unit={initialUnit} scenario={initialScenario} />
    </Suspense>
  );
}

async function WeatherPage({ city, unit, scenario }: {
  city: CityItem;
  unit: TemperatureUnit;
  scenario: DemoScenarioId;
}) {
  const weather = await fetchWeatherServer(city, { demoScenario: scenario });
  return (
    <WeatherApp
      initialCity={city}
      initialWeather={weather}
      initialTime={Date.now()}
      initialUnit={unit}
      initialScenario={scenario}
    />
  );
}
