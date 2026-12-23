import type { CityItem } from '@/types/weather';

export const POPULAR_CITIES: CityItem[] = [
  { id: 'shanghai', name: '上海', region: '中国 · 上海市', lat: 31.2304, lng: 121.4737 },
  { id: 'beijing', name: '北京', region: '中国 · 北京市', lat: 39.9042, lng: 116.4074 },
  { id: 'shenzhen', name: '深圳', region: '中国 · 广东省', lat: 22.5431, lng: 114.0579 },
  { id: 'hangzhou', name: '杭州', region: '中国 · 浙江省', lat: 30.2741, lng: 120.1551 },
  { id: 'guangzhou', name: '广州', region: '中国 · 广东省', lat: 23.1291, lng: 113.2644 },
  { id: 'chengdu', name: '成都', region: '中国 · 四川省', lat: 30.5728, lng: 104.0668 },
  { id: 'nanjing', name: '南京', region: '中国 · 江苏省', lat: 32.0603, lng: 118.7969 },
  { id: 'wuhan', name: '武汉', region: '中国 · 湖北省', lat: 30.5928, lng: 114.3055 },
  { id: 'xian', name: '西安', region: '中国 · 陕西省', lat: 34.3416, lng: 108.9398 },
  { id: 'xiamen', name: '厦门', region: '中国 · 福建省', lat: 24.4798, lng: 118.0894 },
  { id: 'taipei', name: '台北', region: '中国 · 台湾省', lat: 25.033, lng: 121.5654 },
  { id: 'hongkong', name: '香港', region: '中国 · 香港特别行政区', lat: 22.3193, lng: 114.1694 },
  { id: 'tokyo', name: '东京', region: '日本 · 关东', lat: 35.6762, lng: 139.6503 },
  { id: 'sanfrancisco', name: '旧金山', region: '美国 · 加利福尼亚州', lat: 37.7749, lng: -122.4194 },
  { id: 'london', name: '伦敦', region: '英国 · 英格兰', lat: 51.5074, lng: -0.1278 },
];

export const DEFAULT_CITY: CityItem = POPULAR_CITIES[0];
