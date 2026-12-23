import { NextRequest, NextResponse } from 'next/server';

const UA = 'snap-weather-pwa/1.0 (https://github.com/zephyr-roc/snap-weather)';

interface NominatimResponse {
  address?: {
    city?: string;
    district?: string;
    town?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

interface OpenMeteoSearchResponse {
  results?: Array<{
    id?: number | string;
    name?: string;
    country?: string;
    admin1?: string;
    latitude?: number;
    longitude?: number;
  }>;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const query = searchParams.get('q')?.trim();
  const lat = searchParams.get('lat');
  const lng = searchParams.get('lng');

  try {
    // 逆地理编码：经纬度 -> 城市名
    if (lat && lng) {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=10&accept-language=zh-CN`;
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) {
        return NextResponse.json({ city: null }, { status: 200 });
      }
      const data = (await res.json()) as NominatimResponse;
      const addr = data?.address ?? {};
      const name =
        addr.city ||
        addr.district ||
        addr.town ||
        addr.county ||
        addr.state ||
        '当前位置';
      const region = [addr.country, addr.state].filter(Boolean).join(' · ') || '当前定位';
      return NextResponse.json({
        city: {
          id: `geo-${Number(lat).toFixed(2)}-${Number(lng).toFixed(2)}`,
          name: String(name).replace(/市$/, ''),
          region,
          lat: Number(lat),
          lng: Number(lng),
          isCurrentLocation: true,
        },
      });
    }

    // 城市关键字搜索：使用 Open-Meteo 免费无 Key 地理编码 API
    if (query) {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=zh&format=json`;
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) {
        return NextResponse.json({ results: [] }, { status: 200 });
      }
      const data = (await res.json()) as OpenMeteoSearchResponse;
      const results = Array.isArray(data?.results)
        ? data.results.map((item) => ({
            id: `om-${item.id}`,
            name: String(item.name ?? ''),
            region: [item.country, item.admin1].filter(Boolean).join(' · ') || '全球',
            lat: Number(item.latitude),
            lng: Number(item.longitude),
          }))
        : [];
      return NextResponse.json({ results }, { status: 200 });
    }

    return NextResponse.json({ results: [] }, { status: 200 });
  } catch {
    return NextResponse.json({ results: [], city: null }, { status: 200 });
  }
}
