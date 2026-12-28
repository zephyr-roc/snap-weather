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
import { getDayLabel, getShortDate, usAirQuality } from '@/utils/format';

import { hasTyphoonAlert, mergeAlerts } from './alerts';
import { loadTyphoonReport } from './weatherlab';
import { fetchIQAir } from './iqair';
import { fetchBackup, fetchBackupAir, fetchRain, fetchWarnings, qweatherConfig, unavailable } from './qweather';

const CAIYUN_API_BASE = 'https://api.caiyunapp.com/v2.6';

export interface CaiyunApiPayload {
  status: string;
  server_time?: number;
  error?: string;
  result?: {
    alert?: {
      status?: string;
      content?: Array<{
        alertId?: string;
        pubtimestamp?: number;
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
      air_quality?: { aqi?: Array<{ date: string; avg?: { usa?: number } }> };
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

  const comfortLevel = comfort?.desc || rtComfort?.desc || '暂无';
  const uvLevel = ultraviolet?.desc || rtUv?.desc || uvDesc;
  const cold = /冷|寒/.test(comfortLevel);
  const hot = /炎热|闷热|酷热/.test(comfortLevel);
  const dressingLevel = dressing?.desc || '暂无';
  const skipWash = /不宜|不适合|不适宜/.test(carWashing?.desc ?? '');

  let outdoor = { level: '适宜', advice: '未来两小时未预报降水。出门前再查看当地预警和空气质量。' };
  if (hasRain) {
    outdoor = { level: '较不宜', advice: '未来两小时有降水，路面可能湿滑。可以改为室内活动。' };
  } else if (windSpeed > 28) {
    outdoor = { level: '较不宜', advice: '当前风速较大，建议推迟户外骑行或改为室内活动。' };
  } else if (hasRain === null) {
    outdoor = { level: '请查看实况', advice: '短时降水数据暂不可用，请结合当地天气安排运动。' };
  } else if (cold || hot || (rtUv?.index ?? 0) >= 8) {
    outdoor = cold
      ? { level: '注意保暖', advice: '体感偏冷，尽量选择避风的路线，出门时带上保暖外套。' }
      : { level: '注意防晒', advice: '尽量避开正午的强烈日照，可将户外活动安排在清晨或傍晚。' };
  }

  return [
    {
      key: 'dressing',
      label: '穿衣',
      index: String(dressing?.index ?? ''),
      level: dressingLevel,
      summary: dressingLevel,
      advice: /寒|冷/.test(dressingLevel) || cold
        ? '建议穿保暖内搭和防风外套，早晚外出可加围巾。进室内后可逐层脱下。'
        : /热|炎/.test(dressingLevel) || hot
          ? '建议穿轻薄透气的衣物。长时间待在空调房里，可以带一件薄衫。'
          : '早晚出门可以带一件易穿脱的外套，按当天温差增减衣物。',
    },
    {
      key: 'coldRisk',
      label: '感冒',
      index: String(coldRisk?.index ?? ''),
      level: coldRisk?.desc || '暂无',
      summary: '留意早晚温差',
      advice: hasRain
        ? '出门带好雨具，衣物淋湿后及时更换。室内可适时开窗通风。'
        : '早晚按气温变化增减衣物。室内适时通风，外出回家后记得洗手。',
    },
    {
      key: 'carWashing',
      label: '洗车',
      index: String(carWashing?.index ?? ''),
      level: carWashing?.desc || '暂无',
      summary: hasRain || skipWash ? '建议暂缓洗车' : '参考短时降水',
      advice: hasRain ? '未来两小时有降水，建议等降水结束、路面干燥后再洗车。'
        : skipWash ? '今天不太适合洗车，可以先清洁车窗和后视镜，改天再清洗车身。'
        : '洗车前可再查看逐小时预报，尽量选择洗后有足够时间晾干的时段。',
    },
    {
      key: 'outdoor',
      label: '运动',
      index: outdoor.level === '适宜' ? '1' : '3',
      level: outdoor.level,
      summary: outdoor.level,
      advice: outdoor.advice,
    },
    {
      key: 'ultraviolet',
      label: '紫外线',
      index: String(ultraviolet?.index ?? rtUv?.index ?? ''),
      level: uvLevel,
      summary: uvLevel,
      advice: /强/.test(uvLevel) ? '日间外出尽量走阴凉路线，准备遮阳帽、太阳镜或防晒衣。'
        : '紫外线强度会随时段和云量变化。长时间在户外时，仍建议带好遮阳用品。',
    },
    {
      key: 'comfort',
      label: '舒适度',
      index: String(comfort?.index ?? rtComfort?.index ?? ''),
      level: comfortLevel,
      summary: comfortLevel,
      advice: cold ? '体感偏冷，在风口等车时会更冷。建议穿防风外套，尽量在避风处等候。'
        : hot ? '体感偏热，尽量在阴凉处休息，外出携带饮用水。'
        : '风速和湿度会影响体感，出行前可结合体感温度和降水预报安排衣物及雨具。',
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
      sunrise: dailyRaw.astro?.[idx]?.sunrise?.time ?? '',
      sunset: dailyRaw.astro?.[idx]?.sunset?.time ?? '',
      aqi: usAirQuality('caiyun', dailyRaw.air_quality?.aqi?.[idx]?.avg?.usa)?.aqi,
      windSpeed: Math.round(dailyRaw.wind?.[idx]?.avg?.speed ?? rt.wind?.speed ?? 10),
      humidity: dailyRaw.humidity?.[idx]?.avg ?? rt.humidity ?? 0.55,
    };
  });

  const block = res.alert;
  const reports = (!block?.status || block.status === 'ok') && Array.isArray(block?.content)
    ? block.content : undefined;
  const alerts: WeatherAlert[] = [];
  for (const a of reports ?? []) {
    if (!a || (!a.title && !a.description) || (a.status && a.status !== '预警中') ||
        /解除|撤销|取消|失效|终止/.test(a.title ?? '')) continue;
    const issued = Number(a.pubtimestamp) * 1000;
    alerts.push({
      id: a.alertId || `caiyun-${alerts.length}`, provider: 'caiyun',
      title: a.title || '天气预警', description: a.description || '',
      status: '预警中', code: String(a.code ?? ''), source: a.source,
      issuedTime: issued > 0 && Number.isFinite(new Date(issued).getTime())
        ? new Date(issued).toISOString() : undefined,
    });
  }

  const windSpeed = rt.wind?.speed ?? 0;
  const uvDesc = rt.life_index?.ultraviolet?.desc || '暂无';
  const air = rt.air_quality;
  const reading = usAirQuality('caiyun', air?.aqi?.usa);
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
      uvIndex: rt.life_index?.ultraviolet?.index,
      uvDesc,
      dewPoint: Number((temp - (1 - humidity) * 18).toFixed(1)),
      precipitationIntensity: rt.precipitation?.local?.intensity ?? 0,
    },
    airQuality: air && reading ? {
      ...reading,
      pm25: air.pm25, pm10: air.pm10, o3: air.o3, no2: air.no2,
    } : null,
    minutely,
    hourly,
    daily,
    alerts,
    alertSource: reports ? 'caiyun' : 'unavailable',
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

  // Start supplemental requests once, independent of which provider supplies the forecast.
  const rain = brief ? Promise.resolve(unavailable('not_requested')) : fetchRain(city, config);
  const warnings = brief ? undefined : fetchWarnings(city, config);
  const iqair = brief ? undefined : fetchIQAir(city);
  async function finish(weather: WeatherData) {
    if (brief) {
      delete weather.alertSource;
      return weather;
    }
    const [supplement, observation] = await Promise.all([warnings, iqair]);
    const local = weather.airQuality;
    if (observation) {
      // IQAir Community provides the index, not the local pollutant concentrations.
      if (local && (local.source === 'caiyun' || local.source === 'qweather')) {
        const { pm25, pm10, o3, no2 } = local;
        weather.airQuality = { ...observation, pm25, pm10, o3, no2, concentrationSource: local.source };
      } else {
        weather.airQuality = observation;
      }
    } else if (!local && weather.source === 'caiyun' && config) {
      const backup = await fetchBackupAir(city, config).catch(() => undefined);
      if (backup?.reading) {
        weather.airQuality = backup.reading;
        weather.attributions = [...new Set([...(weather.attributions ?? []), ...backup.attributions])];
      }
    }

    if (supplement) {
      const existing = weather.source === 'demo' ? [] : weather.alerts;
      weather.alerts = mergeAlerts(supplement.alerts, existing);
      weather.alertSource = 'qweather';
      if (weather.alerts.some(a => a.provider === 'caiyun')) {
        weather.alertSource = supplement.alerts.length ? 'both' : 'caiyun';
      }
      weather.attributions = [...new Set([...(weather.attributions ?? []), ...supplement.attributions])];
    } else if (weather.source === 'demo') {
      weather.alertSource = 'unavailable';
    }
    if (weather.source !== 'demo' && weather.alerts.some(hasTyphoonAlert)) {
      weather.lifeIndex = weather.lifeIndex.map(item => item.key !== 'outdoor' ? item : {
        ...item, index: '3', level: '不宜', summary: '不宜',
        advice: '当地有台风预警，请按气象台指引调整户外活动计划。',
      });
      weather.typhoon = await loadTyphoonReport(city).catch(() => ({ status: 'unavailable' as const }));
    }
    return weather;
  }

  let reason = 'missing_token';
  if (token) {
    const url = `${CAIYUN_API_BASE}/${encodeURIComponent(token)}/${city.lng.toFixed(4)},${city.lat.toFixed(4)}/weather.json?alert=${!brief}&dailysteps=7&hourlysteps=48&lang=zh_CN`;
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
        return finish(parseCaiyunPayload(city, payload, await rain));
      }
      reason = response.ok ? 'caiyun_invalid_data' : `caiyun_http_${response.status}`;
    } catch {
      reason = 'caiyun_request_failed';
    }
  }

  if (config) {
    try {
      const backup = await fetchBackup(city, config, reason, brief);
      return finish({ ...backup, minutely: await rain });
    } catch {
      reason = 'weather_providers_unavailable';
    }
  }
  return finish(createDemoWeather(city, demoScenario, reason));
}
