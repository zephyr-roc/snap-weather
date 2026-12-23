import type { CityItem } from '@/types/weather';
import { POPULAR_CITIES } from '@/data/cities';

interface ReverseGeocodeResponse {
  city?: CityItem | null;
}

interface SearchGeocodeResponse {
  results?: CityItem[];
}

export function getBrowserPosition(timeoutMs = 8000): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('浏览器不支持定位'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      (err) => reject(err),
      {
        enableHighAccuracy: false,
        timeout: timeoutMs,
        maximumAge: 10 * 60 * 1000,
      }
    );
  });
}

export async function reverseGeocode(lat: number, lng: number): Promise<CityItem> {
  try {
    const res = await fetch(
      `/api/geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
    );
    if (res.ok) {
      const json = (await res.json()) as ReverseGeocodeResponse;
      if (json?.city) return json.city;
    }
  } catch {
    // 静默降级
  }

  return {
    id: `geo-${lat.toFixed(2)}-${lng.toFixed(2)}`,
    name: '当前位置',
    region: `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`,
    lat,
    lng,
    isCurrentLocation: true,
  };
}

export async function searchCities(query: string): Promise<CityItem[]> {
  const q = query.trim().toLowerCase();
  if (!q) return POPULAR_CITIES;

  const localMatches = POPULAR_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.region.toLowerCase().includes(q) ||
      c.id.includes(q)
  );

  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(query.trim())}`);
    if (res.ok) {
      const json = (await res.json()) as SearchGeocodeResponse;
      const remote: CityItem[] = Array.isArray(json?.results) ? json.results : [];
      const seen = new Set(localMatches.map((c) => c.name));
      return [...localMatches, ...remote.filter((r) => !seen.has(r.name))].slice(0, 10);
    }
  } catch {
    // 离线或无网络时仅返回本地匹配
  }

  return localMatches;
}
