import type {
  CityItem,
  DailyPoint,
  DemoScenarioId,
  HourlyPoint,
  LifeIndexItem,
  MinutelyData,
  WeatherAlert,
  WeatherData,
} from '@/types/weather';
import { createDemoWeather } from '@/data/mockWeather';
import { getDayLabel, getShortDate } from '@/utils/format';

import { hasTyphoonAlert, loadTyphoonReport } from './weatherlab';
import { fetchBackup, fetchRain, qweatherConfig, unavailable } from './qweather';

const CAIYUN_API_BASE = 'https://api.caiyunapp.com/v2.6';

export interface CaiyunApiPayload {
  status: string;
  server_time?: number;
  error?: string;
  result?: {
    alert?: {
      content?: Array<{
        alertId?: string;
        title?: string;
        description?: string;
        status?: string;
        code?: string;
        source?: string;
      }>;
    };
    realtime?: {
      temperature?: number;
      apparent_temperature?: number;
      skycon?: string;
      humidity?: number;
      wind?: { speed?: number; direction?: number };
      visibility?: number;
      pressure?: number;
      cloudrate?: number;
      precipitation?: { local?: { intensity?: number } };
      air_quality?: {
        aqi?: { chn?: number; usa?: number };
        description?: { chn?: string };
        pm25?: number;
        pm10?: number;
        o3?: number;
        no2?: number;
      };
      life_index?: {
        ultraviolet?: { index?: number; desc?: string };
        comfort?: { index?: number; desc?: string };
      };
    };
    hourly?: {
      description?: string;
      temperature?: Array<{ datetime: string; value: number }>;
      skycon?: Array<{ datetime: string; value: string }>;
      precipitation?: Array<{ datetime: string; value: number; probability?: number }>;
      wind?: Array<{ datetime: string; speed: number; direction?: number }>;
      humidity?: Array<{ datetime: string; value: number }>;
    };
    daily?: {
      temperature?: Array<{ date: string; max: number; min: number }>;
      skycon?: Array<{ date: string; value: string }>;
      precipitation?: Array<{ date: string; probability?: number }>;
      astro?: Array<{ date: string; sunrise: { time: string }; sunset: { time: string } }>;
      air_quality?: { aqi?: Array<{ date: string; avg?: { chn?: number } }> };
      wind?: Array<{ date: string; avg?: { speed?: number } }>;
      humidity?: Array<{ date: string; avg?: number }>;
      life_index?: {
        dressing?: Array<{ index: string; desc: string }>;
        coldRisk?: Array<{ index: string; desc: string }>;
        carWashing?: Array<{ index: string; desc: string }>;
        ultraviolet?: Array<{ index: string; desc: string }>;
        comfort?: Array<{ index: string; desc: string }>;
      };
    };
    forecast_keypoint?: string;
  };
}

function buildLifeIndex(
  payload: CaiyunApiPayload,
  windSpeed: number,
  hasRain: boolean | null,
  uvDesc: string
): LifeIndexItem[] {
  const dailyIdx = payload.result?.daily?.life_index;
  const rtComfort = payload.result?.realtime?.life_index?.comfort;
  const rtUv = payload.result?.realtime?.life_index?.ultraviolet;

  const dressing = dailyIdx?.dressing?.[0];
  const coldRisk = dailyIdx?.coldRisk?.[0];
  const carWashing = dailyIdx?.carWashing?.[0];
  const ultraviolet = dailyIdx?.ultraviolet?.[0];
  const comfort = dailyIdx?.comfort?.[0];

  const outdoorLevel = hasRain === null ? '请查看实况' : hasRain
    ? '较不宜'
    : windSpeed > 28
      ? '较不宜'
      : (rtUv?.index ?? 0) >= 8
        ? '注意防晒'
        : '适宜';
  const outdoorAdvice = hasRain === null ? '暂时没有短时降水数据，请结合当地天气安排运动。' : hasRain
    ? '近期有降水且路面湿滑，建议转为室内健身或力量训练。'
    : windSpeed > 28
      ? '室外阵风较大，户外跑步或骑行请注意防风与安全。'
      : (rtUv?.index ?? 0) >= 8
        ? '紫外线较强，推荐在清晨或傍晚时段进行户外运动。'
        : '气象条件良好，适合户外慢跑、快走或球类运动。';

  return [
    {
      key: 'dressing',
      label: '穿衣',
      index: String(dressing?.index ?? '4'),
      level: dressing?.desc ?? '舒适',
      summary: dressing?.desc ?? '按温差适度增减',
      advice: `当前穿衣指数等级为「${dressing?.desc ?? '舒适'}」，建议结合早晚温差选择易穿脱的外套。`,
    },
    {
      key: 'coldRisk',
      label: '感冒',
      index: String(coldRisk?.index ?? '2'),
      level: coldRisk?.desc ?? '较易发',
      summary: coldRisk?.desc ?? '留意温差变化',
      advice: `感冒指数为「${coldRisk?.desc ?? '较易发'}」，昼夜交替或降水降温时注意保暖与通风。`,
    },
    {
      key: 'carWashing',
      label: '洗车',
      index: String(carWashing?.index ?? '3'),
      level: carWashing?.desc ?? '较适宜',
      summary: carWashing?.desc ?? '参考未来降水',
      advice: `洗车指数为「${carWashing?.desc ?? '较适宜'}」，${
        hasRain === null ? '短时降水数据暂不可用。' : hasRain ? '未来 2 小时有降水，建议暂缓洗车。' : '天气条件较稳定，可按需安排洗车。'
      }`,
    },
    {
      key: 'outdoor',
      label: '运动',
      index: hasRain ? '3' : '1',
      level: outdoorLevel,
      summary: outdoorLevel,
      advice: outdoorAdvice,
    },
    {
      key: 'ultraviolet',
      label: '紫外线',
      index: String(ultraviolet?.index ?? rtUv?.index ?? '2'),
      level: ultraviolet?.desc ?? rtUv?.desc ?? uvDesc,
      summary: `${ultraviolet?.desc ?? uvDesc}辐射`,
      advice: `当前紫外线等级为「${ultraviolet?.desc ?? uvDesc}」，户外长时间活动请做好相应防晒。`,
    },
    {
      key: 'comfort',
      label: '舒适度',
      index: String(comfort?.index ?? rtComfort?.index ?? '5'),
      level: comfort?.desc ?? rtComfort?.desc ?? '舒适',
      summary: comfort?.desc ?? '体感平稳',
      advice: `当前综合舒适度为「${comfort?.desc ?? rtComfort?.desc ?? '舒适'}」，适合安排日常通勤与出行。`,
    },
  ];
}

export function parseCaiyunPayload(city: CityItem, payload: CaiyunApiPayload, minutely: MinutelyData): WeatherData {
  const res = payload.result ?? {};
  const rt = res.realtime ?? {};
  const hourlyRaw = res.hourly ?? {};
  const dailyRaw = res.daily ?? {};

  const localTime = hourlyRaw.temperature?.[0]?.datetime?.slice(11, 16);
  const astro = dailyRaw.astro?.[0];
  const isNight = rt.skycon?.endsWith('_NIGHT') || (!rt.skycon?.endsWith('_DAY') && !!localTime &&
    (localTime < (astro?.sunrise?.time || '06:00') || localTime >= (astro?.sunset?.time || '19:00')));

  const hourly: HourlyPoint[] = (hourlyRaw.temperature ?? []).slice(0, 48).map((item, idx) => {
    const label = idx === 0 ? '现在' : item.datetime.slice(11, 16);
    const rawProb = hourlyRaw.precipitation?.[idx]?.probability ?? 0;
    return {
      time: item.datetime,
      label,
      temp: item.value,
      skycon: hourlyRaw.skycon?.[idx]?.value ?? rt.skycon ?? 'CLOUDY',
      precipitationProb: Math.round(rawProb <= 1 ? rawProb * 100 : rawProb),
      precipitationIntensity: hourlyRaw.precipitation?.[idx]?.value ?? 0,
      windSpeed: hourlyRaw.wind?.[idx]?.speed ?? 0,
      humidity: hourlyRaw.humidity?.[idx]?.value ?? rt.humidity ?? 0.5,
    };
  });

  const daily: DailyPoint[] = (dailyRaw.temperature ?? []).slice(0, 7).map((item, idx) => {
    const rawProb = dailyRaw.precipitation?.[idx]?.probability ?? 0;
    return {
      date: item.date,
      dayLabel: getDayLabel(item.date, idx),
      dateShort: getShortDate(item.date),
      skycon: dailyRaw.skycon?.[idx]?.value ?? 'CLOUDY',
      minTemp: Math.round(item.min),
      maxTemp: Math.round(item.max),
      precipitationProb: Math.round(rawProb <= 1 ? rawProb * 100 : rawProb),
      sunrise: dailyRaw.astro?.[idx]?.sunrise?.time ?? '06:30',
      sunset: dailyRaw.astro?.[idx]?.sunset?.time ?? '17:30',
      aqi: Math.round(dailyRaw.air_quality?.aqi?.[idx]?.avg?.chn ?? rt.air_quality?.aqi?.chn ?? 45),
      windSpeed: Math.round(dailyRaw.wind?.[idx]?.avg?.speed ?? rt.wind?.speed ?? 10),
      humidity: dailyRaw.humidity?.[idx]?.avg ?? rt.humidity ?? 0.55,
    };
  });

  const alerts: WeatherAlert[] = (res.alert?.content ?? []).map((a, i) => ({
    id: a.alertId || `alert-${i}`,
    title: a.title || '天气预警',
    description: a.description || '',
    status: a.status || '预警中',
    code: a.code || '',
    source: a.source,
  }));

  const windSpeed = rt.wind?.speed ?? 0;
  const uvDesc = rt.life_index?.ultraviolet?.desc ?? '弱';
  const air = rt.air_quality;
  const temp = rt.temperature ?? 20;
  const humidity = rt.humidity ?? 0.5;

  return {
    city,
    source: 'caiyun',
    updatedAt: payload.server_time
      ? new Date(payload.server_time * 1000).toISOString()
      : new Date().toISOString(),
    isNight,
    realtime: {
      temperature: temp,
      apparentTemperature: rt.apparent_temperature ?? temp,
      skycon: rt.skycon ?? 'PARTLY_CLOUDY_DAY',
      humidity,
      windSpeed,
      windDirection: rt.wind?.direction ?? 0,
      visibility: rt.visibility ?? 10,
      pressure: Math.round((rt.pressure ?? 101325) / 100),
      cloudrate: rt.cloudrate ?? 0.5,
      uvIndex: rt.life_index?.ultraviolet?.index ?? 2,
      uvDesc,
      dewPoint: Number((temp - (1 - humidity) * 18).toFixed(1)),
      precipitationIntensity: rt.precipitation?.local?.intensity ?? 0,
    },
    airQuality: air && typeof air.aqi?.chn === 'number' ? {
      aqi: Math.round(air.aqi.chn),
      description: air.description?.chn ?? '',
      pm25: air.pm25, pm10: air.pm10, o3: air.o3, no2: air.no2,
    } : null,
    minutely,
    hourly,
    daily,
    alerts,
    lifeIndex: buildLifeIndex(payload, windSpeed, minutely.hasRain, uvDesc),
    summaryKeypoint: res.forecast_keypoint || hourlyRaw.description || '祝您出行愉快。',
  };
}

export async function fetchWeatherServer(
  city: CityItem,
  options: {
    tokenOverride?: string;
    brief?: boolean;
    demoScenario?: DemoScenarioId;
  } = {}
): Promise<WeatherData> {
  const demoScenario: DemoScenarioId = options.demoScenario ?? 'rainy';
  const token = options.tokenOverride?.trim() || process.env.CAIYUN_TOKEN?.trim()
    || process.env.NEXT_PUBLIC_CAIYUN_TOKEN?.trim(); // Existing deployments only; prefer CAIYUN_TOKEN.
  const brief = options.brief === true;
  const config = qweatherConfig();
  if (!Number.isFinite(city.lat) || Math.abs(city.lat) > 90 ||
      !Number.isFinite(city.lng) || Math.abs(city.lng) > 180) {
    return createDemoWeather(city, demoScenario, 'invalid_coordinates');
  }

  // Run the nowcast independently. A missing enterprise-only Caiyun minutely block
  // is normal and must never trigger another set of weather requests.
  const rain = brief ? Promise.resolve(unavailable('not_requested')) : fetchRain(city, config);
  let reason = 'missing_token';
  if (token) {
    const url = `${CAIYUN_API_BASE}/${encodeURIComponent(token)}/${city.lng.toFixed(4)},${city.lat.toFixed(4)}/weather.json?alert=true&dailysteps=7&hourlysteps=48&lang=zh_CN`;
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(3500),
        redirect: 'error', ...(options.tokenOverride ? { cache: 'no-store' as const } : { next: { revalidate: 300 } }),
      });
      const payload = response.ok ? await response.json() as CaiyunApiPayload : null;
      const result = payload?.result;
      const day = result?.daily?.temperature?.[0];
      const hour = result?.hourly?.temperature?.[0];
      if (payload?.status === 'ok' && Number.isFinite(result?.realtime?.temperature) &&
          (brief || (Number.isFinite(day?.min) && Number.isFinite(day?.max) && Number.isFinite(hour?.value)))) {
        const typhoon = !brief && result?.alert?.content?.some(hasTyphoonAlert)
          ? loadTyphoonReport(city).catch(() => ({ status: 'unavailable' as const }))
          : undefined;
        const weather = parseCaiyunPayload(city, payload, await rain);
        if (typhoon) weather.typhoon = await typhoon;
        return weather;
      }
      reason = response.ok ? 'caiyun_invalid_data' : `caiyun_http_${response.status}`;
    } catch {
      reason = 'caiyun_request_failed';
    }
  }

  if (config) {
    try {
      const backup = await fetchBackup(city, config, reason, brief);
      return { ...backup, minutely: await rain };
    } catch {
      reason = 'weather_providers_unavailable';
    }
  }
  return createDemoWeather(city, demoScenario, reason);
}
