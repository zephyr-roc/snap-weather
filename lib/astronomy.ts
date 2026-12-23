import { getMoonIllumination, getMoonPosition, getPosition, getTimes } from 'suncalc';
import type { WeatherData } from '@/types/weather';

const minute = 60_000;
const rad = Math.PI / 180;
const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

function offsetMinutes(iso?: string) {
  if (iso?.endsWith('Z')) return 0;
  const match = iso?.match(/([+-])(\d\d):?(\d\d)$/);
  if (!match) return undefined;
  return (match[1] === '-' ? -1 : 1) * (+match[2] * 60 + +match[3]);
}

function cityOffset(data: WeatherData, time: number) {
  // Use the forecast's offset, even when the browser and edge server are in other zones.
  if (data.source !== 'demo') {
    const hour = data.hourly.findLast(point => Date.parse(point.time) <= time) ?? data.hourly[0];
    const offset = offsetMinutes(hour?.time) ?? offsetMinutes(data.daily[0]?.date)
      ?? (data.source === 'qweather' ? offsetMinutes(data.updatedAt) : undefined);
    if (offset !== undefined) return offset;
  }
  // Demo timestamps are UTC. Keep the built-in cities on their own civil clocks.
  const { id, lat, lng } = data.city;
  const zone = id === 'sanfrancisco' ? 'America/Los_Angeles' : id === 'london' ? 'Europe/London'
    : id === 'tokyo' ? 'Asia/Tokyo' : undefined;
  if (zone) {
    const local = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset' });
    return offsetMinutes(local.formatToParts(time).find(p => p.type === 'timeZoneName')?.value) ?? 0;
  }
  if (lat >= 18 && lat <= 54 && lng >= 73 && lng <= 135) return 480;
  return Math.round(lng / 15) * 60;
}

export function solarDay(data: WeatherData, time: number) {
  const { lat, lng } = data.city;
  const offset = cityOffset(data, time);
  const local = (ms: number) => new Date(ms + offset * minute).toISOString();
  const date = local(time).slice(0, 10);
  const clock = local(time).slice(11, 16);
  const day = data.daily.find(d => d.date.slice(0, 10) === date);
  let sunrise = day?.sunrise ?? '';
  let sunset = day?.sunset ?? '';
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (data.source === 'demo' || !valid.test(sunrise) || !valid.test(sunset)) {
    const times = getTimes(new Date(time), lat, lng, 0, offset);
    sunrise = times.sunrise ? local(times.sunrise.getTime()).slice(11, 16) : '';
    sunset = times.sunset ? local(times.sunset.getTime()).slice(11, 16) : '';
  }
  if (!sunrise || !sunset || sunrise === sunset) {
    return { clock, sunrise, sunset, night: getPosition(new Date(time), lat, lng).altitude < -0.83, progress: null };
  }
  const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const sinceRise = (minutes(clock) - minutes(sunrise) + 1440) % 1440;
  const daylight = (minutes(sunset) - minutes(sunrise) + 1440) % 1440;
  return { clock, sunrise, sunset, night: sinceRise >= daylight, progress: sinceRise / daylight };
}

// Selected bright stars, J2000 right ascension (hours) and declination (degrees).
// https://astro101.wwu.edu/a101_brightstars.html
const stars = [
  ['天狼星', '大犬座', 6.752, -16.72], ['老人星', '船底座', 6.399, -52.7],
  ['南门二', '半人马座', 14.66, -60.84], ['大角星', '牧夫座', 14.261, 19.18],
  ['织女星', '天琴座', 18.616, 38.78], ['五车二', '御夫座', 5.278, 46],
  ['参宿七', '猎户座', 5.242, -8.2], ['南河三', '小犬座', 7.655, 5.23],
  ['水委一', '波江座', 1.629, -57.24], ['参宿四', '猎户座', 5.919, 7.41],
  ['河鼓二', '天鹰座', 19.846, 8.87], ['毕宿五', '金牛座', 4.599, 16.51],
  ['角宿一', '室女座', 13.42, -11.16], ['心宿二', '天蝎座', 16.49, -26.43],
  ['北落师门', '南鱼座', 22.961, -29.62], ['天津四', '天鹅座', 20.69, 45.28],
  ['轩辕十四', '狮子座', 10.14, 11.97], ['北极星', '小熊座', 2.53, 89.26],
] as const;

function bearing(azimuth: number, altitude: number) {
  const direction = directions[Math.round(azimuth / 45) % 8];
  return { azimuth, altitude: Math.round(altitude), direction };
}

// Approximate horizontal coordinates, ignoring precession and atmospheric refraction.
// https://aa.usno.navy.mil/faq/alt_az
export function nightSky({ lat, lng }: WeatherData['city'], time: number) {
  const date = new Date(time);
  const moon = getMoonPosition(date, lat, lng);
  const { phase, fraction, waxing } = getMoonIllumination(date);
  const names = ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'];
  const quarter = Math.round(phase * 4);
  // Give each principal phase a roughly one-day window around its instant.
  const index = Math.abs(phase - quarter / 4) < 0.017 ? quarter * 2 : Math.floor(phase * 4) * 2 + 1;
  const days = (time - Date.UTC(2000, 0, 1, 12)) / 86_400_000;
  const sidereal = (280.46061837 + 360.98564736629 * days + lng) % 360;
  const sinLat = Math.sin(lat * rad);
  const cosLat = Math.cos(lat * rad);
  const visible = stars.map(([name, constellation, ra, dec]) => {
    const angle = (sidereal - 15 * ra) * rad;
    const alt = Math.asin(sinLat * Math.sin(dec * rad) + cosLat * Math.cos(dec * rad) * Math.cos(angle));
    const az = Math.atan2(-Math.sin(angle), Math.tan(dec * rad) * cosLat - sinLat * Math.cos(angle));
    return { name, constellation, ...bearing((az / rad + 360) % 360, alt / rad) };
  }).filter(star => star.altitude >= 10).sort((a, b) => b.altitude - a.altitude);
  return {
    phase: names[index % 8], fraction, waxing,
    moon: moon.altitude < 0 ? null : bearing(moon.azimuth, moon.altitude),
    stars: visible,
  };
}
