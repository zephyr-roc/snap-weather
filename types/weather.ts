export type TemperatureUnit = 'C' | 'F';

export type DemoScenarioId = 'rainy' | 'sunny' | 'thunder' | 'snowy';

export type WeatherCategory =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'thunder'
  | 'snow'
  | 'wind';

export interface CityItem {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  isCurrentLocation?: boolean;
}

export interface WeatherAlert {
  id: string;
  title: string;
  description: string;
  status: string;
  code: string;
  source?: string;
  provider?: 'caiyun' | 'qweather';
  issuedTime?: string;
  expireTime?: string;
  instruction?: string;
  color?: string;
  severity?: string;
}

export interface LifeIndexItem {
  key: 'dressing' | 'coldRisk' | 'carWashing' | 'outdoor' | 'ultraviolet' | 'comfort';
  label: string;
  index: string;
  level: string;
  summary: string;
  advice: string;
}

export interface HourlyPoint {
  time: string;
  label: string;
  temp: number;
  skycon: string;
  precipitationProb: number;
  precipitationIntensity: number;
  windSpeed: number;
  humidity: number;
}

export interface DailyPoint {
  date: string;
  dayLabel: string;
  dateShort: string;
  skycon: string;
  minTemp: number;
  maxTemp: number;
  precipitationProb: number;
  sunrise: string;
  sunset: string;
  aqi?: number;
  windSpeed?: number;
  humidity?: number;
}

export interface MinutelyData {
  source: 'qweather' | 'demo' | 'unavailable';
  intervalMinutes: 1 | 5;
  startTime?: string;
  types?: string[];
  attributions?: string[];
  unavailableReason?: string;
  description: string;
  // Equivalent intensity in mm/h, sampled once per interval.
  precipitation2h: number[];
  probability: number[];
  summaryStartText: string;
  hasRain: boolean | null;
  peakIntensity: number | null;
  firstRainMinute: number | null;
}

export interface AirQualityData {
  standard: 'us-epa';
  source: 'iqair' | 'caiyun' | 'qweather' | 'demo';
  city?: string;
  observedAt?: string;
  mainPollutant?: string;
  concentrationSource?: 'caiyun' | 'qweather';
  aqi: number;
  description: string;
  pm25?: number;
  pm10?: number;
  o3?: number;
  no2?: number;
}

export interface CycloneHistory {
  id: string;
  points: { time: number; km: number; modelKm?: number }[];
}

export type TyphoonReport =
  | { status: 'unavailable' | 'no_nearby_track' }
  | { status: 'ready'; tracks: CycloneHistory[] };

export interface WeatherData {
  city: CityItem;
  source: 'caiyun' | 'qweather' | 'demo';
  attributions?: string[];
  demoScenario?: DemoScenarioId;
  fallbackReason?: string;
  updatedAt: string;
  isNight: boolean;
  realtime: {
    temperature: number;
    apparentTemperature: number;
    skycon: string;
    humidity: number; // 0..1
    windSpeed: number; // km/h
    windDirection: number; // deg
    visibility: number; // km
    pressure: number; // hPa
    cloudrate: number; // 0..1
    uvIndex?: number;
    uvDesc: string;
    dewPoint: number;
    precipitationIntensity: number;
  };
  airQuality: AirQualityData | null;
  minutely: MinutelyData;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  alerts: WeatherAlert[];
  alertSource?: 'caiyun' | 'qweather' | 'both' | 'unavailable';
  typhoon?: TyphoonReport;
  lifeIndex: LifeIndexItem[];
  summaryKeypoint: string;
}

export interface AppSettings {
  customToken: string;
  unit: TemperatureUnit;
  demoScenario: DemoScenarioId;
}
