import type { WeatherCategory } from '@/types/weather';

export interface SkyTheme {
  label: string;
  category: WeatherCategory;
  isNight: boolean;
  gradient: string;
  accent: string;
  cardTint: string;
  metaColor: string;
}

const SKYCON_LABELS: Record<string, string> = {
  CLEAR_DAY: '晴',
  CLEAR_NIGHT: '晴',
  PARTLY_CLOUDY_DAY: '多云',
  PARTLY_CLOUDY_NIGHT: '多云',
  CLOUDY: '阴',
  LIGHT_HAZE: '轻度雾霾',
  MODERATE_HAZE: '中度雾霾',
  HEAVY_HAZE: '重度雾霾',
  LIGHT_RAIN: '小雨',
  MODERATE_RAIN: '中雨',
  HEAVY_RAIN: '大雨',
  STORM_RAIN: '暴雨',
  FOG: '雾',
  LIGHT_SNOW: '小雪',
  MODERATE_SNOW: '中雪',
  HEAVY_SNOW: '大雪',
  STORM_SNOW: '暴雪',
  DUST: '浮尘',
  SAND: '沙尘',
  WIND: '大风',
  THUNDER_SHOWER: '雷阵雨',
};

export function getSkyconLabel(skycon: string): string {
  return SKYCON_LABELS[skycon] ?? '多云';
}

export function getWeatherCategory(skycon: string, isNight: boolean): WeatherCategory {
  if (skycon === 'THUNDER_SHOWER' || skycon === 'STORM_RAIN') return 'thunder';
  if (skycon.includes('RAIN')) return 'rain';
  if (skycon.includes('SNOW')) return 'snow';
  if (skycon === 'FOG' || skycon.includes('HAZE') || skycon === 'DUST' || skycon === 'SAND') {
    return 'fog';
  }
  if (skycon === 'WIND') return 'wind';
  if (skycon === 'CLOUDY') return 'cloudy';
  if (skycon === 'PARTLY_CLOUDY_NIGHT' || (skycon === 'PARTLY_CLOUDY_DAY' && isNight)) {
    return 'partly-cloudy-night';
  }
  if (skycon === 'PARTLY_CLOUDY_DAY') return 'partly-cloudy-day';
  if (skycon === 'CLEAR_NIGHT' || (skycon === 'CLEAR_DAY' && isNight)) return 'clear-night';
  return 'clear-day';
}

/**
 * 1:1 对标 iOS Weather 全套 skycon 多层天空渐变色盘
 */
export function getSkyTheme(skycon: string, isNight: boolean): SkyTheme {
  const category = getWeatherCategory(skycon, isNight);
  const label = getSkyconLabel(skycon);

  switch (skycon) {
    case 'CLEAR_DAY':
      return {
        label,
        category: isNight ? 'clear-night' : 'clear-day',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #061024 0%, #10254a 48%, #224477 100%)'
          : 'linear-gradient(180deg, #0f5ec4 0%, #2e8ae6 44%, #68b8f8 84%, #88cdfc 100%)',
        accent: '#7cd1ff',
        cardTint: isNight ? 'rgba(10, 22, 48, 0.38)' : 'rgba(18, 66, 134, 0.24)',
        metaColor: isNight ? '#061024' : '#0f5ec4',
      };
    case 'CLEAR_NIGHT':
      return {
        label,
        category: 'clear-night',
        isNight: true,
        gradient: 'linear-gradient(180deg, #050d20 0%, #0d1f42 46%, #1a3566 85%, #27477a 100%)',
        accent: '#9cc5ff',
        cardTint: 'rgba(8, 19, 44, 0.40)',
        metaColor: '#050d20',
      };
    case 'PARTLY_CLOUDY_DAY':
      return {
        label,
        category: isNight ? 'partly-cloudy-night' : 'partly-cloudy-day',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #0d182d 0%, #1b2f4e 52%, #2f4668 100%)'
          : 'linear-gradient(180deg, #2b63a3 0%, #4d86bd 48%, #7fabd1 82%, #9dc0dc 100%)',
        accent: '#a9d4ff',
        cardTint: isNight ? 'rgba(14, 24, 44, 0.40)' : 'rgba(29, 57, 88, 0.26)',
        metaColor: isNight ? '#0d182d' : '#2b63a3',
      };
    case 'PARTLY_CLOUDY_NIGHT':
      return {
        label,
        category: 'partly-cloudy-night',
        isNight: true,
        gradient: 'linear-gradient(180deg, #0c172b 0%, #1a2d4c 52%, #2c4364 100%)',
        accent: '#9bb8e8',
        cardTint: 'rgba(14, 24, 44, 0.40)',
        metaColor: '#0c172b',
      };
    case 'CLOUDY':
      return {
        label,
        category: 'cloudy',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #161f2d 0%, #263346 52%, #38475e 100%)'
          : 'linear-gradient(180deg, #4b5d73 0%, #66798f 48%, #8899ac 100%)',
        accent: '#c5d7ec',
        cardTint: isNight ? 'rgba(20, 29, 44, 0.40)' : 'rgba(42, 54, 70, 0.27)',
        metaColor: isNight ? '#161f2d' : '#4b5d73',
      };
    case 'LIGHT_HAZE':
      return {
        label,
        category: 'fog',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #2b2c32 0%, #40414a 52%, #595962 100%)'
          : 'linear-gradient(180deg, #747c86 0%, #92969c 50%, #b4b2ad 100%)',
        accent: '#e2dfd8',
        cardTint: 'rgba(54, 56, 62, 0.30)',
        metaColor: isNight ? '#2b2c32' : '#747c86',
      };
    case 'MODERATE_HAZE':
      return {
        label,
        category: 'fog',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #2e2a28 0%, #46403c 52%, #605851 100%)'
          : 'linear-gradient(180deg, #7c756c 0%, #9a9185 52%, #bab0a0 100%)',
        accent: '#e8dcc8',
        cardTint: 'rgba(62, 56, 48, 0.32)',
        metaColor: isNight ? '#2e2a28' : '#7c756c',
      };
    case 'HEAVY_HAZE':
      return {
        label,
        category: 'fog',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #2b2420 0%, #443830 52%, #5f5044 100%)'
          : 'linear-gradient(180deg, #6e6357 0%, #8e8070 52%, #afa08c 100%)',
        accent: '#ebd6bc',
        cardTint: 'rgba(60, 48, 38, 0.34)',
        metaColor: isNight ? '#2b2420' : '#6e6357',
      };
    case 'DUST':
    case 'SAND':
      return {
        label,
        category: 'fog',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #352b20 0%, #52412f 52%, #6d5841 100%)'
          : 'linear-gradient(180deg, #8b6f4e 0%, #ad8e68 50%, #cdb18a 100%)',
        accent: '#f5dec0',
        cardTint: 'rgba(72, 56, 38, 0.30)',
        metaColor: isNight ? '#352b20' : '#8b6f4e',
      };
    case 'FOG':
      return {
        label,
        category: 'fog',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #232b35 0%, #36414d 52%, #4c5968 100%)'
          : 'linear-gradient(180deg, #62707e 0%, #81909e 50%, #a5b2be 100%)',
        accent: '#dce6f0',
        cardTint: 'rgba(42, 52, 62, 0.28)',
        metaColor: isNight ? '#232b35' : '#62707e',
      };
    case 'LIGHT_RAIN':
      return {
        label,
        category: 'rain',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #0f1e30 0%, #1c344f 52%, #2c4c6b 100%)'
          : 'linear-gradient(180deg, #2c4763 0%, #446482 52%, #62829e 100%)',
        accent: '#7cd0ff',
        cardTint: isNight ? 'rgba(13, 25, 42, 0.42)' : 'rgba(24, 44, 66, 0.31)',
        metaColor: isNight ? '#0f1e30' : '#2c4763',
      };
    case 'MODERATE_RAIN':
      return {
        label,
        category: 'rain',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #0c1727 0%, #162a42 52%, #233f5b 100%)'
          : 'linear-gradient(180deg, #1f364d 0%, #324f6b 52%, #486784 100%)',
        accent: '#6dc4ff',
        cardTint: 'rgba(18, 34, 54, 0.36)',
        metaColor: isNight ? '#0c1727' : '#1f364d',
      };
    case 'HEAVY_RAIN':
      return {
        label,
        category: 'rain',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #091220 0%, #122238 52%, #1d344e 100%)'
          : 'linear-gradient(180deg, #182b3f 0%, #274059 52%, #3a5671 100%)',
        accent: '#60baff',
        cardTint: 'rgba(14, 26, 44, 0.40)',
        metaColor: isNight ? '#091220' : '#182b3f',
      };
    case 'STORM_RAIN':
      return {
        label,
        category: 'thunder',
        isNight: true,
        gradient: 'linear-gradient(180deg, #070d1c 0%, #111c36 48%, #1e2a4a 100%)',
        accent: '#90d0ff',
        cardTint: 'rgba(10, 16, 34, 0.46)',
        metaColor: '#070d1c',
      };
    case 'THUNDER_SHOWER':
      return {
        label,
        category: 'thunder',
        isNight: true,
        gradient: 'linear-gradient(180deg, #0c0d24 0%, #1b1e40 48%, #2e2c59 86%, #3d356b 100%)',
        accent: '#a7d8ff',
        cardTint: 'rgba(14, 15, 38, 0.44)',
        metaColor: '#0c0d24',
      };
    case 'LIGHT_SNOW':
      return {
        label,
        category: 'snow',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #1c2a42 0%, #2f4463 52%, #4c6687 100%)'
          : 'linear-gradient(180deg, #647f9c 0%, #84a0bc 50%, #acc2d6 100%)',
        accent: '#e4f3ff',
        cardTint: isNight ? 'rgba(20, 34, 54, 0.36)' : 'rgba(54, 72, 92, 0.24)',
        metaColor: isNight ? '#1c2a42' : '#647f9c',
      };
    case 'MODERATE_SNOW':
      return {
        label,
        category: 'snow',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #18253a 0%, #2a3e5b 52%, #425c7d 100%)'
          : 'linear-gradient(180deg, #56708c 0%, #7590ac 50%, #9ab3c9 100%)',
        accent: '#dcf0ff',
        cardTint: isNight ? 'rgba(18, 30, 48, 0.38)' : 'rgba(48, 66, 86, 0.26)',
        metaColor: isNight ? '#18253a' : '#56708c',
      };
    case 'HEAVY_SNOW':
    case 'STORM_SNOW':
      return {
        label,
        category: 'snow',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #121d2e 0%, #21324c 52%, #354c6b 100%)'
          : 'linear-gradient(180deg, #455c75 0%, #617a96 50%, #869fb8 100%)',
        accent: '#d4ecff',
        cardTint: isNight ? 'rgba(14, 24, 40, 0.42)' : 'rgba(40, 56, 74, 0.30)',
        metaColor: isNight ? '#121d2e' : '#455c75',
      };
    case 'WIND':
      return {
        label,
        category: 'wind',
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #112238 0%, #213c5a 52%, #355878 100%)'
          : 'linear-gradient(180deg, #275f8f 0%, #4683b2 50%, #70a9cf 100%)',
        accent: '#9bd8ff',
        cardTint: 'rgba(20, 46, 74, 0.28)',
        metaColor: isNight ? '#112238' : '#275f8f',
      };
    default:
      return {
        label,
        category,
        isNight,
        gradient: isNight
          ? 'linear-gradient(180deg, #0e192d 0%, #1d2f4d 55%, #2f4363 100%)'
          : 'linear-gradient(180deg, #326499 0%, #5586b5 50%, #89aeca 100%)',
        accent: '#a9d4ff',
        cardTint: 'rgba(29, 57, 88, 0.26)',
        metaColor: isNight ? '#0e192d' : '#326499',
      };
  }
}
