import type { CityItem, WeatherData } from '@/types/weather';

function offsetMinutes(iso?: string) {
  if (iso?.endsWith('Z')) return 0;
  const match = iso?.match(/([+-])(\d\d):?(\d\d)$/);
  if (!match) return undefined;
  return (match[1] === '-' ? -1 : 1) * (+match[2] * 60 + +match[3]);
}

export function cityOffset(data: WeatherData, time: number) {
  // Use the forecast's offset, even when the browser and edge server are in other zones.
  if (data.source !== 'demo') {
    const hour = data.hourly.findLast(point => Date.parse(point.time) <= time) ?? data.hourly[0];
    const offset = offsetMinutes(hour?.time) ?? offsetMinutes(data.daily[0]?.date)
      ?? (data.source === 'qweather' ? offsetMinutes(data.updatedAt) : undefined);
    if (offset !== undefined) return offset;
  }
  return fallbackOffset(data.city, time);
}

export function fallbackOffset({ id, lat, lng }: CityItem, time: number) {
  const zone = id === 'sanfrancisco' ? 'America/Los_Angeles' : id === 'london' ? 'Europe/London'
    : id === 'tokyo' ? 'Asia/Tokyo' : undefined;
  if (zone) {
    const local = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset' });
    return offsetMinutes(local.formatToParts(time).find(p => p.type === 'timeZoneName')?.value) ?? 0;
  }
  if (lat >= 18 && lat <= 54 && lng >= 73 && lng <= 135) return 480;
  return Math.round(lng / 15) * 60;
}

export function formatUpdatedTime(data: WeatherData): string {
  const time = Date.parse(data.updatedAt);
  if (!Number.isFinite(time)) return '刚刚';
  return new Date(time + cityOffset(data, time) * 60_000).toISOString().slice(11, 16);
}

// Daily forecasts are civil dates in the provider's zone. Converting local midnight
// to an instant first would shift the date on servers west of the forecast city.
export function forecastDay(date: string, index: number) {
  const key = date?.slice(0, 10);
  const calendar = new Date(`${key}T00:00:00Z`);
  const valid = Number.isFinite(calendar.getTime()) && calendar.toISOString().startsWith(key);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return {
    dayLabel: index === 0 ? '今天' : index === 1 ? '明天'
      : valid ? weekdays[calendar.getUTCDay()] : `第${index + 1}天`,
    dateShort: valid ? `${calendar.getUTCMonth() + 1}/${calendar.getUTCDate()}` : '',
  };
}
