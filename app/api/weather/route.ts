import { NextRequest, NextResponse } from 'next/server';
import type { CityItem, DemoScenarioId } from '@/types/weather';
import { fetchWeatherServer } from '@/lib/weather-server';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const lat = Number(searchParams.get('lat'));
  const lng = Number(searchParams.get('lng'));
  const name = searchParams.get('name')?.trim() || '当前位置';
  const region = searchParams.get('region')?.trim() || '';
  const scenarioParam = searchParams.get('scenario');
  const scenario: DemoScenarioId =
    scenarioParam === 'sunny' || scenarioParam === 'thunder' || scenarioParam === 'snowy'
      ? scenarioParam
      : 'rainy';

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json(
      { fallback: true, reason: 'invalid_coordinates', message: '经纬度参数无效' },
      { status: 400 }
    );
  }

  const city: CityItem = {
    id: `coord-${lat.toFixed(2)}-${lng.toFixed(2)}`,
    name,
    region,
    lat,
    lng,
  };

  const tokenOverride = request.headers.get('x-caiyun-token')?.trim() || undefined;
  const weather = await fetchWeatherServer(city, { tokenOverride, demoScenario: scenario });

  return NextResponse.json(weather, {
    status: 200,
    headers: {
      'Cache-Control':
        weather.source === 'caiyun'
          ? 'public, s-maxage=300, stale-while-revalidate=600'
          : 'no-store',
    },
  });
}
