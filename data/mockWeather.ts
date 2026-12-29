import type { CityItem, DemoScenarioId, HourlyPoint, DailyPoint, WeatherData } from '@/types/weather';
import { fallbackOffset, forecastDay } from '@/utils/cityTime';
import { getAqiMeta } from '@/utils/format';

function buildRainySeries(): number[] {
  // 120 分钟：现在无雨 -> 18 分钟后开始小雨 -> 45-68 分钟中雨 -> 95 分钟后转弱至停
  return Array.from({ length: 120 }, (_, i) => {
    if (i < 16) return Number((0.004 * Math.sin(i * 0.4) + 0.005).toFixed(3));
    if (i < 35) {
      const t = (i - 16) / 19;
      return Number((0.04 + 0.21 * Math.sin(t * Math.PI * 0.5)).toFixed(3));
    }
    if (i < 72) {
      const t = (i - 35) / 37;
      return Number((0.26 + 0.24 * Math.sin(t * Math.PI) + 0.04 * Math.sin(i * 0.55)).toFixed(3));
    }
    if (i < 102) {
      const t = (i - 72) / 30;
      return Number((0.22 * (1 - t) + 0.02 * Math.cos(i * 0.4)).toFixed(3));
    }
    return 0;
  });
}

function buildThunderSeries(): number[] {
  return Array.from({ length: 120 }, (_, i) => {
    if (i < 6) return 0.14 + i * 0.04;
    if (i < 54) {
      const wave = 0.52 + 0.22 * Math.sin((i - 6) * 0.14) + 0.07 * Math.cos(i * 0.4);
      return Number(Math.max(0.28, wave).toFixed(3));
    }
    if (i < 95) {
      const t = (i - 54) / 41;
      return Number((0.42 * (1 - t * 0.65) + 0.06 * Math.sin(i * 0.35)).toFixed(3));
    }
    return Number(Math.max(0, 0.11 * (1 - (i - 95) / 25)).toFixed(3));
  });
}

function buildSnowSeries(): number[] {
  return Array.from({ length: 120 }, (_, i) => {
    if (i < 10) return 0.06;
    return Number((0.12 + 0.08 * Math.sin(i * 0.09) + 0.03 * Math.cos(i * 0.3)).toFixed(3));
  });
}

function buildZeroSeries(): number[] {
  return Array.from({ length: 120 }, () => 0);
}

function buildHourly(baseTemp: number, pattern: DemoScenarioId, city: CityItem, time: number): HourlyPoint[] {
  const now = new Date(time);
  now.setUTCMinutes(0, 0, 0);

  return Array.from({ length: 48 }, (_, idx) => {
    const dt = new Date(now.getTime() + idx * 3600 * 1000);
    const hour = new Date(dt.getTime() + fallbackOffset(city, dt.getTime()) * 60_000).getUTCHours();
    const isNightHour = hour < 6 || hour >= 19;
    const diurnal = Math.sin(((hour - 9) / 24) * Math.PI * 2) * 3.5;

    let skycon = isNightHour ? 'PARTLY_CLOUDY_NIGHT' : 'PARTLY_CLOUDY_DAY';
    let prob = 10;
    let intensity = 0;

    if (pattern === 'rainy') {
      if (idx < 3) {
        skycon = idx === 0 ? 'CLOUDY' : 'LIGHT_RAIN';
        prob = idx === 0 ? 55 : 88;
        intensity = idx === 0 ? 0.08 : 0.32;
      } else if (idx < 6) {
        skycon = 'MODERATE_RAIN';
        prob = 82;
        intensity = 0.42;
      } else if (idx < 10) {
        skycon = 'LIGHT_RAIN';
        prob = 45;
        intensity = 0.14;
      } else {
        skycon = isNightHour ? 'PARTLY_CLOUDY_NIGHT' : 'PARTLY_CLOUDY_DAY';
        prob = 15;
      }
    } else if (pattern === 'sunny') {
      skycon = isNightHour ? 'CLEAR_NIGHT' : 'CLEAR_DAY';
      prob = idx > 18 ? 10 : 0;
    } else if (pattern === 'thunder') {
      if (idx < 4) {
        skycon = 'THUNDER_SHOWER';
        prob = 95;
        intensity = 0.65;
      } else if (idx < 8) {
        skycon = 'HEAVY_RAIN';
        prob = 78;
        intensity = 0.48;
      } else {
        skycon = 'CLOUDY';
        prob = 25;
      }
    } else if (pattern === 'snowy') {
      if (idx < 6) {
        skycon = 'LIGHT_SNOW';
        prob = 80;
        intensity = 0.18;
      } else if (idx < 12) {
        skycon = 'MODERATE_SNOW';
        prob = 68;
        intensity = 0.28;
      } else {
        skycon = 'CLOUDY';
        prob = 20;
      }
    }

    return {
      time: dt.toISOString(),
      label: idx === 0 ? '现在' : `${String(hour).padStart(2, '0')}:00`,
      temp: Number((baseTemp + diurnal - (pattern === 'thunder' ? 1 : 0)).toFixed(1)),
      skycon,
      precipitationProb: prob,
      precipitationIntensity: intensity,
      windSpeed: Number((10 + Math.sin(idx * 0.4) * 5).toFixed(1)),
      humidity: pattern === 'sunny' ? 0.46 : pattern === 'snowy' ? 0.78 : 0.84,
    };
  });
}

function buildDaily(baseTemp: number, pattern: DemoScenarioId, city: CityItem, time: number): DailyPoint[] {
  const now = new Date(time + fallbackOffset(city, time) * 60_000);
  const rainIcons = ['LIGHT_RAIN', 'PARTLY_CLOUDY_DAY', 'CLEAR_DAY', 'PARTLY_CLOUDY_DAY', 'LIGHT_RAIN', 'CLOUDY', 'CLEAR_DAY'];
  const sunIcons = ['CLEAR_DAY', 'CLEAR_DAY', 'PARTLY_CLOUDY_DAY', 'CLEAR_DAY', 'PARTLY_CLOUDY_DAY', 'CLOUDY', 'CLEAR_DAY'];
  const thunderIcons = ['THUNDER_SHOWER', 'MODERATE_RAIN', 'CLOUDY', 'PARTLY_CLOUDY_DAY', 'CLEAR_DAY', 'CLEAR_DAY', 'PARTLY_CLOUDY_DAY'];
  const snowIcons = ['LIGHT_SNOW', 'MODERATE_SNOW', 'CLOUDY', 'CLEAR_DAY', 'PARTLY_CLOUDY_DAY', 'LIGHT_SNOW', 'CLEAR_DAY'];

  const map: Record<DemoScenarioId, string[]> = {
    rainy: rainIcons,
    sunny: sunIcons,
    thunder: thunderIcons,
    snowy: snowIcons,
  };

  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(now.getTime() + i * 86400 * 1000);
    const iso = dt.toISOString().slice(0, 10);
    const skycon = map[pattern][i];
    const drift = Math.sin(i * 0.9) * 2.5;
    const minTemp = Math.round(baseTemp - 4 + drift);
    const maxTemp = Math.round(baseTemp + 4 + drift);

    return {
      date: iso,
      ...forecastDay(iso, i),
      skycon,
      minTemp,
      maxTemp,
      precipitationProb: skycon.includes('RAIN') || skycon.includes('THUNDER') || skycon.includes('SNOW') ? 70 - i * 5 : i === 0 ? 10 : 15,
      sunrise: '06:48',
      sunset: '17:04',
      aqi: 38 + ((i * 11) % 34),
      windSpeed: 12 + (i % 4) * 3,
      humidity: pattern === 'sunny' ? 0.48 : 0.76,
    };
  });
}

export const DEMO_SCENARIOS: Array<{ id: DemoScenarioId; label: string; desc: string }> = [
  { id: 'rainy', label: '降水预报', desc: '18 分钟后小雨' },
  { id: 'sunny', label: '晴朗午后', desc: '阳光柔和无雨' },
  { id: 'thunder', label: '雷暴夜晚', desc: '预警与闪电光边' },
  { id: 'snowy', label: '飘雪清晨', desc: '轻柔飘雪氛围' },
];

export function createDemoWeather(
  city: CityItem,
  scenario: DemoScenarioId = 'rainy',
  fallbackReason?: string
): WeatherData {
  // 给不同城市一点真实的温差变化
  const latAdjust = Math.round((31 - Math.abs(city.lat)) * 0.35);

  const configs: Record<
    DemoScenarioId,
    {
      temp: number;
      apparent: number;
      skycon: string;
      isNight: boolean;
      humidity: number;
      windSpeed: number;
      windDir: number;
      visibility: number;
      pressure: number;
      cloudrate: number;
      uvIndex: number;
      uvDesc: string;
      aqi: number;
      pm25: number;
      minutelyDesc: string;
      summaryStart: string;
      precip2h: number[];
      firstRainMinute: number | null;
      keypoint: string;
      alerts: WeatherData['alerts'];
      lifeIndex: WeatherData['lifeIndex'];
    }
  > = {
    rainy: {
      temp: 16 + latAdjust,
      apparent: 14.8 + latAdjust,
      skycon: 'LIGHT_RAIN',
      isNight: false,
      humidity: 0.86,
      windSpeed: 15.2,
      windDir: 135,
      visibility: 7.4,
      pressure: 1011,
      cloudrate: 0.88,
      uvIndex: 2,
      uvDesc: '弱',
      aqi: 42,
      pm25: 19,
      minutelyDesc: '预计 18 分钟后开始小雨，45 分钟左右转为中雨，约 1.5 小时后渐弱',
      summaryStart: '18 分钟后开始小雨',
      precip2h: buildRainySeries(),
      firstRainMinute: 18,
      keypoint: '未来两小时有一次明显降水过程，出门请随身携带雨具。',
      alerts: [],
      lifeIndex: [
        {
          key: 'dressing',
          label: '穿衣',
          index: '4',
          level: '较舒适',
          summary: '风衣 / 薄外套',
          advice: '气温温和但湿度较高，建议穿着防风薄外套或风衣，内搭透气长袖。',
        },
        {
          key: 'coldRisk',
          label: '感冒',
          index: '2',
          level: '较易发',
          summary: '注意防潮保暖',
          advice: '降雨前后体感偏凉，早晚温差明显，请及时添衣并避免淋雨着凉。',
        },
        {
          key: 'carWashing',
          label: '洗车',
          index: '4',
          level: '不宜',
          summary: '雨天易溅泥水',
          advice: '未来 24 小时有降水过程，洗车后车身容易积水沾灰，建议延后。',
        },
        {
          key: 'outdoor',
          label: '运动',
          index: '3',
          level: '较不宜',
          summary: '推荐室内运动',
          advice: '路面湿滑且即将降水，建议改为室内健身、瑜伽或力量训练。',
        },
        {
          key: 'ultraviolet',
          label: '紫外线',
          index: '2',
          level: '弱',
          summary: '无需特别防晒',
          advice: '云层较厚，紫外线辐射较弱，户外短暂活动一般无需涂抹高倍防晒。',
        },
        {
          key: 'comfort',
          label: '舒适度',
          index: '5',
          level: '舒适',
          summary: '微凉湿润',
          advice: '空气清新、PM2.5 较低，室内保持适度通风即可获得较好体感。',
        },
      ],
    },
    sunny: {
      temp: 22 + latAdjust,
      apparent: 21.5 + latAdjust,
      skycon: 'CLEAR_DAY',
      isNight: false,
      humidity: 0.45,
      windSpeed: 10.4,
      windDir: 195,
      visibility: 18.6,
      pressure: 1019,
      cloudrate: 0.12,
      uvIndex: 7,
      uvDesc: '强',
      aqi: 28,
      pm25: 11,
      minutelyDesc: '未来 2 小时晴朗无降水，能见度极佳',
      summaryStart: '未来 2 小时无降水',
      precip2h: buildZeroSeries(),
      firstRainMinute: null,
      keypoint: '阳光明媚，微风和煦，午后紫外线较强注意防晒补水。',
      alerts: [],
      lifeIndex: [
        {
          key: 'dressing',
          label: '穿衣',
          index: '3',
          level: '舒适',
          summary: '衬衫 / 针织衫',
          advice: '白天温暖宜人，建议穿着棉麻衬衫、薄针织衫或休闲长裤。',
        },
        {
          key: 'coldRisk',
          label: '感冒',
          index: '1',
          level: '少发',
          summary: '气候平稳宜人',
          advice: '各项气象条件舒适，感冒发生概率低，保持正常作息即可。',
        },
        {
          key: 'carWashing',
          label: '洗车',
          index: '1',
          level: '适宜',
          summary: '适合洗车晾晒',
          advice: '未来两天天气晴好、风力较小，非常适宜洗车及户外晾晒衣物。',
        },
        {
          key: 'outdoor',
          label: '运动',
          index: '1',
          level: '非常适宜',
          summary: '宜户外晨跑骑行',
          advice: '空气洁净、风速柔和，非常适合户外跑步、徒步和球类运动。',
        },
        {
          key: 'ultraviolet',
          label: '紫外线',
          index: '4',
          level: '强',
          summary: '注意遮阳防晒',
          advice: '午间 11:00–15:00 紫外线较强，建议佩戴太阳镜并涂抹 SPF30+ 防晒霜。',
        },
        {
          key: 'comfort',
          label: '舒适度',
          index: '1',
          level: '很舒适',
          summary: '清爽明朗',
          advice: '湿度适宜、阳光充足，是近期体感最惬意的一天。',
        },
      ],
    },
    thunder: {
      temp: 19 + latAdjust,
      apparent: 18.2 + latAdjust,
      skycon: 'THUNDER_SHOWER',
      isNight: true,
      humidity: 0.92,
      windSpeed: 29.6,
      windDir: 225,
      visibility: 4.1,
      pressure: 1003,
      cloudrate: 0.98,
      uvIndex: 0,
      uvDesc: '无',
      aqi: 34,
      pm25: 14,
      minutelyDesc: '正在下雷阵雨，未来 45 分钟雨势较大，注意防范短时强降水与阵风',
      summaryStart: '雷阵雨持续中，约 1.5 小时后减弱',
      precip2h: buildThunderSeries(),
      firstRainMinute: 0,
      keypoint: '强对流云团正在经过，请关好门窗并减少不必要的外出。',
      alerts: [
        {
          id: 'demo-alert-thunder',
          title: '雷电黄色预警',
          description: '预计未来 2 小时内本地区将出现雷电活动，局地伴有短时强降水和 6–7 级阵风，请注意防范。',
          status: '预警中',
          code: '0102',
          source: '演示预警',
        },
      ],
      lifeIndex: [
        {
          key: 'dressing',
          label: '穿衣',
          index: '5',
          level: '凉爽',
          summary: '防水冲锋衣',
          advice: '风雨交加，外出请穿着防水外套和防滑鞋具，避免受潮。',
        },
        {
          key: 'coldRisk',
          label: '感冒',
          index: '3',
          level: '易发',
          summary: '注意防风保暖',
          advice: '气压波动且风力较大，体弱人群请关闭窗缝并保持室内温暖。',
        },
        {
          key: 'carWashing',
          label: '洗车',
          index: '4',
          level: '不宜',
          summary: '强降水不宜洗车',
          advice: '强对流天气伴随雷阵雨，建议将车辆停放在室内或远离大树的位置。',
        },
        {
          key: 'outdoor',
          label: '运动',
          index: '4',
          level: '极不宜',
          summary: '请取消户外活动',
          advice: '雷电期间请勿在空旷地带、树下或水边活动，建议留在室内休息。',
        },
        {
          key: 'ultraviolet',
          label: '紫外线',
          index: '1',
          level: '最弱',
          summary: '夜间无紫外线',
          advice: '当前为夜间雷暴天气，无需防晒措施。',
        },
        {
          key: 'comfort',
          label: '舒适度',
          index: '7',
          level: '较不舒适',
          summary: '潮湿多风',
          advice: '空气湿度偏高且雷声明显，可开启除湿模式提升居家舒适度。',
        },
      ],
    },
    snowy: {
      temp: 1 + Math.round((31 - Math.abs(city.lat)) * 0.15),
      apparent: -2.4,
      skycon: 'LIGHT_SNOW',
      isNight: false,
      humidity: 0.78,
      windSpeed: 13.8,
      windDir: 350,
      visibility: 5.8,
      pressure: 1024,
      cloudrate: 0.85,
      uvIndex: 2,
      uvDesc: '弱',
      aqi: 36,
      pm25: 16,
      minutelyDesc: '小雪持续飘落，预计 10 分钟后略微加密，路面易出现湿滑',
      summaryStart: '小雪持续飘落',
      precip2h: buildSnowSeries(),
      firstRainMinute: 0,
      keypoint: '气温接近冰点，外出请穿着保暖羽绒服并留意结冰路段。',
      alerts: [],
      lifeIndex: [
        {
          key: 'dressing',
          label: '穿衣',
          index: '7',
          level: '寒冷',
          summary: '羽绒服 / 围巾手套',
          advice: '气温较低，建议穿着厚羽绒服、保暖内衣，并搭配围巾与防滑保暖鞋。',
        },
        {
          key: 'coldRisk',
          label: '感冒',
          index: '3',
          level: '易发',
          summary: '做好头部颈部保暖',
          advice: '冷空气活动频繁，进出空调房注意过渡，多喝温水增强抵抗力。',
        },
        {
          key: 'carWashing',
          label: '洗车',
          index: '4',
          level: '不宜',
          summary: '雪天易留融雪渍',
          advice: '持续降雪且路面湿冷，建议等待放晴气温回升后再行洗车。',
        },
        {
          key: 'outdoor',
          label: '运动',
          index: '3',
          level: '较不宜',
          summary: '防滑并充分热身',
          advice: '室外寒冷且地面可能结冰，推荐室内运动；若外出慢跑请提前热身。',
        },
        {
          key: 'ultraviolet',
          label: '紫外线',
          index: '2',
          level: '弱',
          summary: '注意雪地反光',
          advice: '云层遮挡下紫外线较弱，但积雪反光明显，长时间外出可佩戴墨镜。',
        },
        {
          key: 'comfort',
          label: '舒适度',
          index: '7',
          level: '冷',
          summary: '清冷静谧',
          advice: '空气纯净、雪景静谧，室内保持适宜暖气温度与湿度即可。',
        },
      ],
    },
  };

  const c = configs[scenario];
  const time = Date.now();
  const peakIntensity = Math.max(...c.precip2h, 0);

  return {
    city,
    source: 'demo',
    demoScenario: scenario,
    fallbackReason,
    updatedAt: new Date(time).toISOString(),
    isNight: c.isNight,
    realtime: {
      temperature: c.temp,
      apparentTemperature: c.apparent,
      skycon: c.skycon,
      humidity: c.humidity,
      windSpeed: c.windSpeed,
      windDirection: c.windDir,
      visibility: c.visibility,
      pressure: c.pressure,
      cloudrate: c.cloudrate,
      uvIndex: c.uvIndex,
      uvDesc: c.uvDesc,
      dewPoint: Number((c.temp - (1 - c.humidity) * 18).toFixed(1)),
      precipitationIntensity: c.precip2h[0] ?? 0,
    },
    airQuality: {
      aqi: c.aqi,
      standard: 'us-epa',
      source: 'demo',
      description: getAqiMeta(c.aqi).label,
      pm25: c.pm25,
      pm10: Math.round(c.pm25 * 1.65),
      o3: 48,
      no2: 22,
    },
    minutely: {
      source: 'demo',
      intervalMinutes: 1,
      description: c.minutelyDesc,
      precipitation2h: c.precip2h,
      probability: [0.35, 0.72, 0.65, 0.3],
      summaryStartText: c.summaryStart,
      hasRain: peakIntensity >= 0.03,
      peakIntensity,
      firstRainMinute: c.firstRainMinute,
    },
    hourly: buildHourly(c.temp, scenario, city, time),
    daily: buildDaily(c.temp, scenario, city, time),
    alerts: c.alerts,
    lifeIndex: c.lifeIndex,
    summaryKeypoint: c.keypoint,
  };
}
