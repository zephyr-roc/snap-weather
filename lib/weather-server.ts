import type {
  CityItem,
  DailyPoint,
  DemoScenarioId,
  HourlyPoint,
  LifeIndexItem,
  WeatherAlert,
  WeatherData,
} from '@/types/weather';
import { createDemoWeather } from '@/data/mockWeather';
import { getDayLabel, getShortDate } from '@/utils/format';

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
    minutely?: {
      description?: string;
      precipitation_2h?: number[];
      precipitation?: number[];
      probability?: number[];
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
  hasRain: boolean,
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

  const outdoorLevel = hasRain
    ? '较不宜'
    : windSpeed > 28
      ? '较不宜'
      : (rtUv?.index ?? 0) >= 8
        ? '注意防晒'
        : '适宜';
  const outdoorAdvice = hasRain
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
        hasRain ? '未来 2 小时有降水，建议暂缓洗车。' : '天气条件较稳定，可按需安排洗车。'
      }`,
    },
    {
      key: 'outdoor',
      label: '运动',
      index: hasRain ? '3' : '1',
      level: outdoorLevel,
      summary: hasRain ? '推荐室内运动' : '宜户外锻炼',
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

export function parseCaiyunPayload(city: CityItem, payload: CaiyunApiPayload): WeatherData {
  const res = payload.result ?? {};
  const rt = res.realtime ?? {};
  const minutely = res.minutely ?? {};
  const hourlyRaw = res.hourly ?? {};
  const dailyRaw = res.daily ?? {};

  const precip2h =
    Array.isArray(minutely.precipitation_2h) && minutely.precipitation_2h.length > 0
      ? minutely.precipitation_2h
      : Array.isArray(minutely.precipitation)
        ? minutely.precipitation
        : Array.from({ length: 120 }, () => 0);

  const firstRainIdx = precip2h.findIndex((v) => v >= 0.03);
  const peakIntensity = Math.max(...precip2h, 0);
  const hasRain = peakIntensity >= 0.03;

  const currentHour = new Date().getHours();
  const isNight = Boolean(rt.skycon?.includes('NIGHT')) || currentHour < 6 || currentHour >= 19;

  const hourly: HourlyPoint[] = (hourlyRaw.temperature ?? []).slice(0, 48).map((item, idx) => {
    const dt = new Date(item.datetime);
    const label = idx === 0 ? '现在' : `${String(dt.getHours()).padStart(2, '0')}:00`;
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
    airQuality: {
      aqi: Math.round(rt.air_quality?.aqi?.chn ?? 40),
      description: rt.air_quality?.description?.chn ?? '优',
      pm25: Math.round(rt.air_quality?.pm25 ?? 18),
      pm10: Math.round(rt.air_quality?.pm10 ?? 32),
      o3: Math.round(rt.air_quality?.o3 ?? 50),
      no2: Math.round(rt.air_quality?.no2 ?? 20),
    },
    minutely: {
      description:
        minutely.description || (hasRain ? '未来 2 小时有降水过程' : '未来 2 小时无降水'),
      precipitation2h: precip2h.slice(0, 120),
      probability: minutely.probability ?? [],
      summaryStartText:
        firstRainIdx === -1
          ? '未来 2 小时无降水'
          : firstRainIdx === 0
            ? '正在降水'
            : `${firstRainIdx} 分钟后开始降水`,
      hasRain,
      peakIntensity,
      firstRainMinute: firstRainIdx === -1 ? null : firstRainIdx,
    },
    hourly,
    daily,
    alerts,
    lifeIndex: buildLifeIndex(payload, windSpeed, hasRain, uvDesc),
    summaryKeypoint: res.forecast_keypoint || hourlyRaw.description || '祝您出行愉快。',
  };
}

export async function fetchWeatherServer(
  city: CityItem,
  options: {
    tokenOverride?: string;
    demoScenario?: DemoScenarioId;
  } = {}
): Promise<WeatherData> {
  const demoScenario: DemoScenarioId = options.demoScenario ?? 'rainy';
  const serverToken =
    (typeof process !== 'undefined' ? process.env?.CAIYUN_TOKEN : '') ||
    (typeof process !== 'undefined' ? process.env?.NEXT_PUBLIC_CAIYUN_TOKEN : '') ||
    '';
  const token = (options.tokenOverride?.trim() || serverToken || '').trim();

  if (!token) {
    return createDemoWeather(city, demoScenario, 'missing_token');
  }

  const upstreamUrl = `${CAIYUN_API_BASE}/${encodeURIComponent(token)}/${city.lng.toFixed(4)},${city.lat.toFixed(4)}/weather.json?alert=true&dailysteps=7&hourlysteps=48&lang=zh_CN`;

  try {
    const res = await fetch(upstreamUrl, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 300 },
    });
    if (!res.ok) {
      return createDemoWeather(city, demoScenario, `upstream_${res.status}`);
    }
    const payload = (await res.json()) as CaiyunApiPayload;
    if (!payload || payload.status !== 'ok') {
      return createDemoWeather(city, demoScenario, payload?.error || 'api_error');
    }
    return parseCaiyunPayload(city, payload);
  } catch {
    return createDemoWeather(city, demoScenario, 'network_error');
  }
}
