'use client';

import React, { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import {
  Menu,
  RefreshCw,
  Settings,
  AlertTriangle,
  MapPin,
  Sparkles,
} from 'lucide-react';
import type {
  AppSettings,
  CityItem,
  DemoScenarioId,
  TemperatureUnit,
  WeatherData,
} from '@/types/weather';
import { createDemoWeather } from '@/data/mockWeather';
import { fetchWeatherForCity } from '@/lib/caiyun';
import { onForeground } from '@/lib/foreground';
import { getBrowserPosition, reverseGeocode } from '@/lib/geocoding';
import {
  loadSavedCities,
  loadSelectedCityId,
  loadSettings,
  saveCities,
  saveSelectedCityId,
  saveSettings,
} from '@/lib/storage';
import { convertTempValue, formatTemp, formatUpdatedTime } from '@/utils/format';
import { getSkyTheme } from '@/utils/skycon';
import { SkyBackground } from './SkyBackground';
import { CitySidebar } from './CitySidebar';
import { MinutelyChart } from './MinutelyChart';
import { HourlyForecast } from './HourlyForecast';
import { DailyForecast } from './DailyForecast';
import { LifeIndexGrid } from './LifeIndexGrid';
import { AirQualityCard, MetricsBento } from './MetricsBento';
import { SettingsModal } from './SettingsModal';
import { InstallBanner } from './InstallBanner';
import { TyphoonCard } from './TyphoonCard';
import { GlassCard } from './GlassCard';

interface WeatherAppProps {
  initialCity: CityItem;
  initialWeather: WeatherData;
  initialTime: number;
  initialUnit: TemperatureUnit;
  initialScenario: DemoScenarioId;
}

function writeCookie(name: string, value: string, maxAgeDays = 365) {
  if (typeof document === 'undefined') return;
  const maxAge = maxAgeDays * 86400;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

export function WeatherApp({
  initialCity,
  initialWeather,
  initialTime,
  initialUnit,
  initialScenario,
}: WeatherAppProps) {
  const [hydrated, setHydrated] = useState(false);
  const [cities, setCities] = useState<CityItem[]>([initialCity]);
  const [activeCityId, setActiveCityId] = useState<string>(initialCity.id);
  const [settings, setSettings] = useState<AppSettings>({
    customToken: '',
    unit: initialUnit,
    demoScenario: initialScenario,
  });
  const [cityWeatherMap, setCityWeatherMap] = useState<Record<string, WeatherData>>(() => ({
    [initialCity.id]: initialWeather,
  }));
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const mainRef = useRef<HTMLDivElement | null>(null);

  const activeCity = useMemo(
    () => cities.find((c) => c.id === activeCityId) ?? cities[0] ?? initialCity,
    [cities, activeCityId, initialCity]
  );

  const activeWeather = useMemo(
    () =>
      cityWeatherMap[activeCity.id] ??
      createDemoWeather(activeCity, settings.demoScenario),
    [cityWeatherMap, activeCity, settings.demoScenario]
  );

  const theme = useMemo(
    () => getSkyTheme(activeWeather.realtime.skycon, activeWeather.isNight),
    [activeWeather.realtime.skycon, activeWeather.isNight]
  );

  // 同步当前城市/单位/场景到 Cookie，供下次 SSR 首屏直出使用
  useEffect(() => {
    if (!hydrated) return;
    writeCookie(
      'snap_city',
      JSON.stringify({
        id: activeCity.id,
        name: activeCity.name,
        region: activeCity.region,
        lat: activeCity.lat,
        lng: activeCity.lng,
        isCurrentLocation: activeCity.isCurrentLocation,
      })
    );
  }, [hydrated, activeCity]);

  useEffect(() => {
    if (!hydrated) return;
    writeCookie('snap_unit', settings.unit);
    writeCookie('snap_scenario', settings.demoScenario);
  }, [hydrated, settings.unit, settings.demoScenario]);

  // 注册 Service Worker 离线缓存
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // 忽略本地预览或非 HTTPS 环境注册失败
    });
  }, []);

  // 动态同步状态栏 theme-color 与天空背景色
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', theme.metaColor);
    });
  }, [theme.metaColor]);

  // 监听滚动实现 iOS 标志性折叠吸顶头部（使用 rAF 节流保证 60fps）
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setScrollY(window.scrollY || document.documentElement.scrollTop || 0);
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const refreshCityWeather = useCallback(
    async (city: CityItem, currentSettings: AppSettings, reason: 'default' | 'resume' = 'default') => {
      setLoading(true);
      try {
        const data = await fetchWeatherForCity(city, {
          customToken: currentSettings.customToken,
          demoScenario: currentSettings.demoScenario,
        });
        // 切回前台时网络可能还在恢复，保留上一次的真实天气和更新时间。
        setCityWeatherMap((prev) => {
          const previous = prev[city.id];
          if (reason === 'resume' && data.source === 'demo' && previous && previous.source !== 'demo') {
            return prev;
          }
          return { ...prev, [city.id]: data };
        });
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const refreshOnResume = useEffectEvent(() => {
    if (!loading) void refreshCityWeather(activeCity, settings, 'resume');
  });

  useEffect(() => {
    if (!hydrated) return;
    return onForeground(window, () => refreshOnResume());
  }, [hydrated]);

  const locateCurrentCity = useCallback(
    async (currentSettings: AppSettings, replaceIfEmpty: boolean) => {
      setLocating(true);
      try {
        const pos = await getBrowserPosition();
        const geoCity = await reverseGeocode(pos.lat, pos.lng);
        setCities((prev) => {
          const withoutOldGeo = prev.filter((c) => !c.isCurrentLocation);
          const next = replaceIfEmpty ? [geoCity] : [geoCity, ...withoutOldGeo];
          saveCities(next);
          return next;
        });
        setActiveCityId(geoCity.id);
        saveSelectedCityId(geoCity.id);
        await refreshCityWeather(geoCity, currentSettings);
      } catch {
        if (replaceIfEmpty) {
          // 定位失败时保留服务端已经加载的城市和天气。
          saveCities([initialCity]);
          if (currentSettings.customToken) {
            await refreshCityWeather(initialCity, currentSettings);
          }
        }
      } finally {
        setLocating(false);
      }
    },
    [initialCity, refreshCityWeather]
  );

  // 初始化：优先保留 SSR 首屏数据零闪烁；再同步 localStorage 城市列表并在无订阅时触发定位
  useEffect(() => {
    const savedSettings = loadSettings();
    const mergedSettings: AppSettings = {
      customToken: savedSettings.customToken,
      unit: savedSettings.unit || initialUnit,
      demoScenario: savedSettings.demoScenario || initialScenario,
    };
    setSettings(mergedSettings);

    const savedCities = loadSavedCities();
    const savedSelected = loadSelectedCityId();
    setHydrated(true);

    if (savedCities.length > 0) {
      setCities(savedCities);
      const preferred =
        savedCities.find((c) => c.id === savedSelected) ?? savedCities[0];
      // 仅当用户本地保存了与 SSR 不同的城市或自定义了 Token 时才重新拉取
      if (preferred.id !== initialCity.id) {
        setActiveCityId(preferred.id);
        void refreshCityWeather(preferred, mergedSettings);
      } else if (mergedSettings.customToken) {
        void refreshCityWeather(preferred, mergedSettings);
      }
      // 轻量预取侧栏其他订阅城市
      savedCities
        .filter((c) => c.id !== initialCity.id && c.id !== preferred.id)
        .slice(0, 6)
        .forEach((c) => {
          void fetchWeatherForCity(c, {
            brief: true,
            customToken: mergedSettings.customToken,
            demoScenario: mergedSettings.demoScenario,
          }).then((data) => {
            setCityWeatherMap((prev) => prev[c.id] ? prev : { ...prev, [c.id]: data });
          });
        });
    } else {
      void locateCurrentCity(mergedSettings, true);
    }
  }, [initialCity.id, initialScenario, initialUnit, refreshCityWeather, locateCurrentCity]);

  const handleSelectCity = (city: CityItem) => {
    setActiveCityId(city.id);
    saveSelectedCityId(city.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void refreshCityWeather(city, settings);
  };

  const handleAddCity = (city: CityItem) => {
    setCities((prev) => {
      if (
        prev.some(
          (c) =>
            c.id === city.id || (c.name === city.name && c.region === city.region)
        )
      ) {
        return prev;
      }
      const next = [...prev, city];
      saveCities(next);
      return next;
    });
    handleSelectCity(city);
  };

  const handleRemoveCity = (id: string) => {
    setCities((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((c) => c.id !== id);
      saveCities(next);
      if (activeCityId === id) {
        setActiveCityId(next[0].id);
        saveSelectedCityId(next[0].id);
        void refreshCityWeather(next[0], settings);
      }
      return next;
    });
  };

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
    if (next.customToken !== settings.customToken || next.demoScenario !== settings.demoScenario) {
      void refreshCityWeather(activeCity, next);
    }
  };

  const handleChangeScenario = (scenarioId: DemoScenarioId) => {
    const next = { ...settings, demoScenario: scenarioId };
    setSettings(next);
    saveSettings(next);
    setCityWeatherMap((prev) => {
      const updated = { ...prev };
      cities.forEach((c) => {
        updated[c.id] = createDemoWeather(c, scenarioId);
      });
      return updated;
    });
  };

  // 计算 iOS 滚动折叠头部动画进度（0 -> 1）
  const collapseProgress = Math.min(1, Math.max(0, (scrollY - 24) / 110));
  const heroOpacity = Math.max(0, 1 - collapseProgress * 1.15);
  const heroScale = 1 - collapseProgress * 0.14;
  const heroTranslateY = -collapseProgress * 18;
  const stickyOpacity = Math.min(1, Math.max(0, (collapseProgress - 0.35) / 0.65));

  const today = activeWeather.daily[0];
  const degrees = Math.round(convertTempValue(activeWeather.realtime.temperature, settings.unit));
  const updatedTime = hydrated ? formatUpdatedTime(activeWeather.updatedAt) : '--:--';
  const summary = activeWeather.summaryKeypoint.trim();
  // 彩云常在摘要开头重复已经单独显示的天气状况。
  const forecastText = summary.replace(new RegExp(`^${theme.label}(?:[，,。]\\s*|$)`), '');
  const isDemo = activeWeather.source === 'demo';
  const provider = activeWeather.source === 'qweather' ? '和风天气（备用）' : '彩云天气';
  const hasNowcast = activeWeather.minutely.source === 'qweather';
  const credits = [...new Set([
    ...(activeWeather.attributions ?? []), ...(activeWeather.minutely.attributions ?? []),
  ])];

  return (
    <div className="relative min-h-[100dvh] w-full text-white">
      {/* 动态天空与气象粒子背景 */}
      <SkyBackground
        gradient={theme.gradient}
        category={theme.category}
        rainIntensity={activeWeather.minutely.peakIntensity ?? activeWeather.realtime.precipitationIntensity}
      />

      <div className="relative z-10 flex min-h-[100dvh] w-full">
        {/* 桌面侧栏 & 手机抽屉城市管理 */}
        <CitySidebar
          cities={cities}
          activeCityId={activeCity.id}
          cityWeatherMap={cityWeatherMap}
          unit={settings.unit}
          demoScenario={settings.demoScenario}
          isDemoMode={isDemo}
          locating={locating}
          openMobile={mobileDrawerOpen}
          onCloseMobile={() => setMobileDrawerOpen(false)}
          onSelectCity={handleSelectCity}
          onAddCity={handleAddCity}
          onRemoveCity={handleRemoveCity}
          onLocate={() => void locateCurrentCity(settings, false)}
          onChangeScenario={handleChangeScenario}
          onOpenSettings={() => {
            setMobileDrawerOpen(false);
            setSettingsOpen(true);
          }}
        />

        {/* 主内容区域 */}
        <main
          ref={mainRef}
          className="min-w-0 flex-1 lg:ml-[var(--city-panel-width)] pb-[max(5rem,calc(var(--safe-bottom)+2.5rem))]"
        >
          {/* iOS 标志性滚动折叠吸顶毛玻璃导航栏 */}
          <header
            className="pt-safe sticky top-0 z-30 transition-colors duration-300"
            style={{
              backgroundColor:
                stickyOpacity > 0.05
                  ? `rgba(12, 22, 40, ${(stickyOpacity * 0.42).toFixed(3)})`
                  : 'transparent',
              backdropFilter:
                stickyOpacity > 0.05 ? `blur(${Math.round(stickyOpacity * 22)}px)` : 'none',
              WebkitBackdropFilter:
                stickyOpacity > 0.05 ? `blur(${Math.round(stickyOpacity * 22)}px)` : 'none',
              borderBottom:
                stickyOpacity > 0.4
                  ? `1px solid rgba(255,255,255,${(stickyOpacity * 0.14).toFixed(3)})`
                  : '1px solid transparent',
            }}
          >
            <div className="mx-auto grid h-14 max-w-6xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4 sm:grid-cols-[1fr_44%_1fr] sm:px-6 lg:px-8">
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(true)}
                  className="rounded-full bg-white/12 p-2 text-white/90 backdrop-blur-md transition hover:bg-white/22 active:scale-95 lg:hidden"
                  aria-label="打开城市列表"
                >
                  <Menu size={18} />
                </button>
              </div>

              {/* 紧凑态吸顶标题：城市 | 当前温度 | 天气 */}
              <div
                className="pointer-events-none flex min-w-0 items-center justify-center gap-1 whitespace-nowrap text-sm font-medium text-white transition-transform sm:gap-2 duration-200"
                style={{
                  opacity: stickyOpacity,
                  transform: `translate3d(0, ${(1 - stickyOpacity) * 8}px, 0)`,
                }}
              >
                <span className="truncate font-semibold">{activeCity.name}</span>
                <span className="text-white/40">|</span>
                <span className="tabular-nums">
                  {formatTemp(activeWeather.realtime.temperature, settings.unit)}
                </span>
                <span className="text-white/40">|</span>
                <span className="text-white/85">{theme.label}</span>
              </div>

              <div className="flex items-center justify-end gap-1.5">
                <span className="hidden whitespace-nowrap text-xs tabular-nums text-white/70 sm:inline">更新于 {updatedTime}</span>
                <button
                  type="button"
                  onClick={() => void refreshCityWeather(activeCity, settings)}
                  disabled={loading}
                  className="rounded-full bg-white/12 p-2 text-white/90 backdrop-blur-md transition hover:bg-white/22 active:scale-95 disabled:opacity-50"
                  title="刷新天气"
                  aria-label="刷新天气"
                >
                  <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="rounded-full bg-white/12 p-2 text-white/90 backdrop-blur-md transition hover:bg-white/22 active:scale-95 lg:hidden"
                  title="设置"
                  aria-label="设置"
                >
                  <Settings size={16} />
                </button>
              </div>
            </div>
          </header>

          {/* 城市切换过渡容器 */}
          <div
            key={`${activeCity.id}-${activeWeather.demoScenario ?? 'live'}`}
            className="animate-city-in mx-auto max-w-6xl space-y-4 px-4 sm:px-6 lg:px-8"
          >
            {/* 顶部 Hero 区域（随滚动平滑缩放淡出） */}
            <section
              aria-labelledby="weather-city"
              className="flex flex-col items-center pb-3 pt-2 text-center sm:pb-4 sm:pt-3"
              style={{
                opacity: heroOpacity,
                transform: `translate3d(0, ${heroTranslateY}px, 0) scale(${heroScale})`,
                transformOrigin: 'top center',
              }}
            >
              <h1
                id="weather-city"
                className="relative max-w-full px-7 text-balance text-[28px] font-medium leading-tight tracking-tight drop-shadow [overflow-wrap:anywhere] sm:text-[32px]"
              >
                {activeCity.isCurrentLocation && (
                  <MapPin size={21} aria-hidden="true" className="absolute left-0 top-1/2 -translate-y-1/2 text-sky-100" />
                )}
                {activeCity.name}
              </h1>
              {/* 只让数字参与居中布局，正负温度共用城市名和卡片的中线。 */}
              <div className="relative mt-1 text-[82px] font-thin leading-none tabular-nums drop-shadow-sm sm:text-[96px]">
                {degrees < 0 && <span className="absolute right-full top-0">−</span>}
                <span data-temperature-digits>{Math.abs(degrees)}</span>
                <span className="absolute left-full top-0">°</span>
              </div>
              <div className="mt-1 text-xl font-medium leading-tight text-white/95 sm:text-[22px]">
                {theme.label}
              </div>
              <div className="mt-1.5 flex flex-wrap justify-center gap-x-4 gap-y-1 whitespace-nowrap text-[15px] font-medium tabular-nums text-white/90">
                <span>最高 {today ? formatTemp(today.maxTemp, settings.unit) : '--'}</span>
                <span>最低 {today ? formatTemp(today.minTemp, settings.unit) : '--'}</span>
                <span>体感 {formatTemp(activeWeather.realtime.apparentTemperature, settings.unit)}</span>
              </div>
              {forecastText && (
                <p className="mt-1.5 max-w-[32em] text-balance text-sm leading-relaxed text-white/80 [overflow-wrap:anywhere]">
                  {forecastText}
                </p>
              )}
              <span className="mt-1 text-xs tabular-nums text-white/65 sm:hidden">更新于 {updatedTime}</span>
            </section>

            {/* 天气预警横幅（有预警时显示） */}
            {activeWeather.alerts.map((alert) => (
              <GlassCard
                key={alert.id}
                tint="rgba(180, 83, 9, 0.34)"
                className="flex items-start gap-3 border-amber-300/35 px-4 py-3.5"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400/25 text-amber-200">
                  <AlertTriangle size={15} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-amber-100">
                      {alert.title}
                    </span>
                    <span className="rounded-full bg-amber-300/20 px-2 py-0.5 text-[10.5px] font-medium text-amber-100">
                      {alert.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-amber-50/85">
                    {alert.source && `${alert.source} · `}{alert.description}
                  </p>
                </div>
              </GlassCard>
            ))}
            {activeWeather.typhoon && (
              <TyphoonCard report={activeWeather.typhoon} city={activeWeather.city.name} tint={theme.cardTint} />
            )}

            {/* 小米天气风格：分钟级降水预测（顶部醒目位置） */}
            <MinutelyChart
              minutely={activeWeather.minutely}
              tint={theme.cardTint}
              isDemo={isDemo}
              onPreviewRain={() => handleChangeScenario('rainy')}
              animationKey={`${activeCity.id}-${activeWeather.demoScenario ?? 'live'}`}
            />

            <div className="forecast-pair">
              <AirQualityCard data={activeWeather} tint={theme.cardTint} />
              {activeWeather.hourly.length > 0 ? (
                <HourlyForecast hourly={activeWeather.hourly} unit={settings.unit}
                  summary={activeWeather.summaryKeypoint} tint={theme.cardTint} />
              ) : <GlassCard className="p-4">逐小时预报暂不可用</GlassCard>}
            </div>

            <div className="forecast-pair" data-long={activeWeather.daily.length > 4}>
              {activeWeather.daily.length > 0 ? (
                <DailyForecast daily={activeWeather.daily} currentTemp={activeWeather.realtime.temperature}
                  unit={settings.unit} tint={theme.cardTint} />
              ) : <GlassCard className="p-4">每日预报暂不可用</GlassCard>}
              {activeWeather.lifeIndex.length > 0 && (
                <LifeIndexGrid weather={activeWeather} unit={settings.unit} tint={theme.cardTint} />
              )}
            </div>

                {isDemo && (
                  <GlassCard
                    tint={theme.cardTint}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-white/75"
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles size={14} className="shrink-0 text-sky-200" />
                      <span>当前为演示数据，请检查天气服务配置或稍后刷新</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(true)}
                      className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 font-medium text-white transition hover:bg-white/25"
                    >
                      配置
                    </button>
                  </GlassCard>
                )}

            {/* 气象细节指标 Bento 网格 */}
            <MetricsBento initialTime={initialTime} data={activeWeather} unit={settings.unit} tint={theme.cardTint} />

            {/* 简洁页脚 */}
            <footer className="pt-2 text-center text-xs leading-relaxed text-white/80">
              {isDemo ? '演示数据 · 不代表实际天气' : `实况与预报 · ${provider}${hasNowcast ? '　短时降水 · 和风天气' : ''}`}
              {credits.map(entry => <div className="break-words" key={entry}>{entry}</div>)}
            </footer>
          </div>
        </main>
      </div>

      {/* 设置弹窗 */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        isDemoMode={isDemo}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />

      {/* PWA 安装提示条 */}
      <InstallBanner />
    </div>
  );
}
