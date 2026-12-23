import type { AppSettings, CityItem } from '@/types/weather';

const STORAGE_KEYS = {
  cities: 'snap-weather:cities:v1',
  selectedCityId: 'snap-weather:selected-city-id:v1',
  settings: 'snap-weather:settings:v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  customToken: '',
  unit: 'C',
  demoScenario: 'rainy',
};

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadSavedCities(): CityItem[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.cities);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCities(cities: CityItem[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.cities, JSON.stringify(cities));
  } catch {
    // 忽略隐私模式配额限制
  }
}

export function loadSelectedCityId(): string | null {
  if (!canUseStorage()) return null;
  try {
    return window.localStorage.getItem(STORAGE_KEYS.selectedCityId);
  } catch {
    return null;
  }
}

export function saveSelectedCityId(id: string): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.selectedCityId, id);
  } catch {
    // ignore
  }
}

export function loadSettings(): AppSettings {
  if (!canUseStorage()) return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      customToken: typeof parsed?.customToken === 'string' ? parsed.customToken : '',
      unit: parsed?.unit === 'F' ? 'F' : 'C',
      demoScenario:
        parsed?.demoScenario === 'sunny' ||
        parsed?.demoScenario === 'thunder' ||
        parsed?.demoScenario === 'snowy'
          ? parsed.demoScenario
          : 'rainy',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
