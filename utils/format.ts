import type { AirQualityData, TemperatureUnit } from '@/types/weather';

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

// US EPA AQI categories. Keep the indicator, colour stops and API labels in sync.
const usAqiLevels = [
  { max: 50, label: '优', color: '#00e400' },
  { max: 100, label: '中等', color: '#ffff00' },
  { max: 150, label: '对敏感人群不健康', color: '#ff7e00' },
  { max: 200, label: '不健康', color: '#ff0000' },
  { max: 300, label: '非常不健康', color: '#8f3f97' },
  { max: 500, label: '危险', color: '#7e0023' },
];
const lastLevel = usAqiLevels[usAqiLevels.length - 1];
const barPosition = (aqi: number) => Math.min(lastLevel.max, Math.max(0, aqi)) / (lastLevel.max / 100);

const stops = usAqiLevels.flatMap(({ max, color }, i) => {
  const min = i === 0 ? 0 : usAqiLevels[i - 1].max + 1;
  return [`${color} ${barPosition(min)}%`, `${color} ${barPosition(max)}%`];
});
export const usAqiGradient = `linear-gradient(90deg, ${stops.join(', ')})`;

export function getAqiMeta(aqi: number) {
  const { label, color } = usAqiLevels.find(level => aqi <= level.max) ?? lastLevel;
  return { label, color, barPct: barPosition(aqi) };
}

export function usAirQuality(source: AirQualityData['source'], value: unknown): AirQualityData | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  const aqi = Math.round(value);
  return { source, standard: 'us-epa', aqi, description: getAqiMeta(aqi).label };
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
