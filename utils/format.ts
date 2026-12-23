import type { TemperatureUnit } from '@/types/weather';

export function formatTemp(tempC: number, unit: TemperatureUnit = 'C'): string {
  const val = unit === 'F' ? tempC * 1.8 + 32 : tempC;
  return `${Math.round(val)}°`;
}

export function convertTempValue(tempC: number, unit: TemperatureUnit = 'C'): number {
  return unit === 'F' ? tempC * 1.8 + 32 : tempC;
}

export function getWindDirectionLabel(deg: number): string {
  const directions = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return directions[idx];
}

export function getWindScale(speedKmh: number): string {
  if (speedKmh < 1) return '0级';
  if (speedKmh < 6) return '1级';
  if (speedKmh < 12) return '2级';
  if (speedKmh < 20) return '3级';
  if (speedKmh < 29) return '4级';
  if (speedKmh < 39) return '5级';
  if (speedKmh < 50) return '6级';
  if (speedKmh < 62) return '7级';
  if (speedKmh < 75) return '8级';
  return '9级+';
}

export function getAqiMeta(aqi: number): { label: string; color: string; barPct: number } {
  const barPct = Math.min(100, Math.max(4, (aqi / 300) * 100));
  if (aqi <= 50) return { label: '优', color: '#4ade80', barPct };
  if (aqi <= 100) return { label: '良', color: '#facc15', barPct };
  if (aqi <= 150) return { label: '轻度污染', color: '#fb923c', barPct };
  if (aqi <= 200) return { label: '中度污染', color: '#f87171', barPct };
  if (aqi <= 300) return { label: '重度污染', color: '#c084fc', barPct };
  return { label: '严重污染', color: '#fb7185', barPct };
}

/**
 * 彩云天气降水强度(mm/h)与雷达回波参考分层
 * 0.03~0.25 弱/小雨；0.25~0.50 中雨；>0.50 大雨
 */
export function getPrecipIntensityLabel(val: number): string {
  if (val < 0.03) return '无降水';
  if (val < 0.25) return '小雨';
  if (val < 0.5) return '中雨';
  if (val < 0.8) return '大雨';
  return '暴雨';
}

export function formatUpdatedTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '刚刚';
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function getDayLabel(dateStr: string, index: number): string {
  if (index === 0) return '今天';
  if (index === 1) return '明天';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return `第${index + 1}天`;
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return weekdays[d.getDay()];
}

export function getShortDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function getSunProgress(sunrise: string, sunset: string): number {
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return 0;
    return h * 60 + m;
  };
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const sr = toMin(sunrise);
  const ss = toMin(sunset);
  if (ss <= sr) return 0.5;
  return Math.max(0, Math.min(1, (cur - sr) / (ss - sr)));
}
