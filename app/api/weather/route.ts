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

  if (
    !searchParams.get('lat')?.trim() ||
    !searchParams.get('lng')?.trim() ||
    !Number.isFinite(lat) ||
    Math.abs(lat) > 90 ||
    !Number.isFinite(lng) ||
    Math.abs(lng) > 180
  ) {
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
  const brief = searchParams.get('brief') === '1';
  const weather = await fetchWeatherServer(city, { tokenOverride, demoScenario: scenario, brief });

  return NextResponse.json(weather, {
    status: 200,
    headers: {
      'Cache-Control':
        tokenOverride ||
        weather.alerts.length > 0 ||
        weather.alertSource === 'unavailable' ||
        weather.source === 'demo' ||
        (!brief && weather.minutely.source === 'unavailable')
          ? 'private, no-store'
          : 'public, s-maxage=60',
      Vary: 'x-caiyun-token',
    },
  });
}
