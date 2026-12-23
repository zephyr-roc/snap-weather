'use client';

import React, { useEffect, useState } from 'react';
import {
  Search,
  MapPin,
  Plus,
  Trash2,
  Settings,
  X,
  LocateFixed,
  Sparkles,
} from 'lucide-react';
import type { CityItem, DemoScenarioId, TemperatureUnit, WeatherData } from '@/types/weather';
import { DEMO_SCENARIOS } from '@/data/mockWeather';
import { searchCities } from '@/lib/geocoding';
import { formatTemp } from '@/utils/format';
import { getSkyTheme } from '@/utils/skycon';
import { WeatherIcon } from './WeatherIcon';

interface CitySidebarProps {
  cities: CityItem[];
  activeCityId: string;
  cityWeatherMap: Record<string, WeatherData>;
  unit: TemperatureUnit;
  demoScenario: DemoScenarioId;
  isDemoMode: boolean;
  locating: boolean;
  openMobile: boolean;
  onCloseMobile: () => void;
  onSelectCity: (city: CityItem) => void;
  onAddCity: (city: CityItem) => void;
  onRemoveCity: (id: string) => void;
  onLocate: () => void;
  onChangeScenario: (id: DemoScenarioId) => void;
  onOpenSettings: () => void;
}

export function CitySidebar({
  cities,
  activeCityId,
  cityWeatherMap,
  unit,
  demoScenario,
  isDemoMode,
  locating,
  openMobile,
  onCloseMobile,
  onSelectCity,
  onAddCity,
  onRemoveCity,
  onLocate,
  onChangeScenario,
  onOpenSettings,
}: CitySidebarProps) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CityItem[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      const res = await searchCities(trimmed);
      setSearchResults(res);
      setSearching(false);
    }, 240);
    return () => clearTimeout(timer);
  }, [query]);

  const content = (
    <div className="flex h-full flex-col gap-4 p-4">
      {/* 顶部标题与设置按钮 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight text-white">Snap Weather</h2>
          <p className="text-[11px] text-white/55">
            {isDemoMode ? '演示模式 · 本地缓存' : '实时 · 彩云天气 v2.6'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onLocate}
            disabled={locating}
            className="rounded-full bg-white/10 p-2 text-white/85 transition hover:bg-white/20 active:scale-95 disabled:opacity-50"
            title="定位当前城市"
            aria-label="定位当前城市"
          >
            <LocateFixed size={16} className={locating ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-full bg-white/10 p-2 text-white/85 transition hover:bg-white/20 active:scale-95"
            title="设置"
            aria-label="设置"
          >
            <Settings size={16} />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-full bg-white/10 p-2 text-white/85 transition hover:bg-white/20 active:scale-95 lg:hidden"
            aria-label="关闭城市列表"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* 搜索输入框 */}
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/50" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索并添加城市…"
          className="w-full rounded-2xl border border-white/14 bg-white/10 py-2.5 pl-9 pr-8 text-sm text-white placeholder-white/45 outline-none transition focus:border-white/30 focus:bg-white/15"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/50 hover:text-white"
            aria-label="清除搜索"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* 搜索结果或已订阅城市列表 */}
      <div className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto pr-0.5">
        {query.trim() ? (
          <>
            <div className="px-1 text-[11px] font-medium text-white/55">
              {searching ? '正在搜索…' : `搜索结果 (${searchResults.length})`}
            </div>
            {searchResults.map((item) => {
              const exists = cities.some((c) => c.id === item.id || (c.name === item.name && c.region === item.region));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (exists) {
                      const found = cities.find((c) => c.id === item.id || c.name === item.name);
                      if (found) onSelectCity(found);
                    } else {
                      onAddCity(item);
                    }
                    setQuery('');
                    onCloseMobile();
                  }}
                  className="flex w-full items-center justify-between rounded-2xl border border-white/12 bg-white/10 px-3.5 py-2.5 text-left transition hover:bg-white/18 active:scale-[0.98]"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{item.name}</div>
                    <div className="text-[11px] text-white/55">{item.region}</div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] text-white/90">
                    {exists ? '切换' : <><Plus size={12} /> 添加</>}
                  </span>
                </button>
              );
            })}
            {!searching && searchResults.length === 0 && (
              <div className="rounded-2xl bg-white/8 px-3 py-6 text-center text-xs text-white/55">
                未找到匹配城市，请尝试其他关键字
              </div>
            )}
          </>
        ) : (
          cities.map((city) => {
            const isActive = city.id === activeCityId;
            const w = cityWeatherMap[city.id];
            const theme = w ? getSkyTheme(w.realtime.skycon, w.isNight) : null;

            return (
              <div
                key={city.id}
                onClick={() => {
                  onSelectCity(city);
                  onCloseMobile();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    onSelectCity(city);
                    onCloseMobile();
                  }
                }}
                className={`group relative flex cursor-pointer items-center justify-between overflow-hidden rounded-[20px] border p-3.5 transition-all duration-300 active:scale-[0.98] ${
                  isActive
                    ? 'border-white/35 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.4)]'
                    : 'border-white/12 hover:border-white/25'
                }`}
                style={{
                  background: theme
                    ? isActive
                      ? theme.gradient
                      : 'rgba(255,255,255,0.09)'
                    : 'rgba(255,255,255,0.09)',
                }}
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5">
                    {city.isCurrentLocation && <MapPin size={12} className="shrink-0 text-sky-200" />}
                    <span className="truncate text-[16px] font-semibold text-white">
                      {city.name}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11.5px] text-white/70">
                    {w ? `${theme?.label ?? ''} · ${w.city.isCurrentLocation ? '当前定位' : w.minutely.hasRain ? '即将有雨' : w.city.region.split('·').pop()?.trim() || ''}` : city.region}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {w && <WeatherIcon skycon={w.realtime.skycon} size={20} />}
                  <span className="text-[26px] font-light tabular-nums tracking-tight text-white">
                    {w ? formatTemp(w.realtime.temperature, unit) : '--'}
                  </span>
                </div>

                {cities.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveCity(city.id);
                    }}
                    className="absolute right-2 top-2 rounded-full bg-black/35 p-1 text-white/75 opacity-0 backdrop-blur-sm transition hover:bg-rose-500/80 hover:text-white group-hover:opacity-100"
                    title="移除城市"
                    aria-label={`移除 ${city.name}`}
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* 演示场景快速切换器（仅在演示模式下展示） */}
      {isDemoMode && (
        <div className="rounded-2xl border border-white/12 bg-white/8 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-white/65">
            <Sparkles size={12} className="text-sky-200" />
            <span>演示天气场景</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {DEMO_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => onChangeScenario(sc.id)}
                className={`rounded-xl px-2 py-1.5 text-left text-[11px] transition ${
                  demoScenario === sc.id
                    ? 'bg-white/24 font-medium text-white shadow-sm'
                    : 'bg-white/6 text-white/70 hover:bg-white/14 hover:text-white'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* 桌面端固定宽屏毛玻璃侧栏 */}
      <aside className="liquid-glass hidden w-[290px] shrink-0 rounded-none border-y-0 border-l-0 border-r border-white/12 bg-slate-950/24 lg:sticky lg:top-0 lg:block lg:h-[100dvh]">
        {content}
      </aside>

      {/* 手机端弹簧滑入抽屉 */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 lg:hidden ${
          openMobile ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!openMobile}
      >
        <div
          className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
          onClick={onCloseMobile}
        />
        <aside
          className={`liquid-glass pt-safe pb-safe absolute inset-y-0 left-0 w-[84%] max-w-[330px] rounded-r-[28px] border-y-0 border-l-0 bg-slate-950/78 transition-transform duration-500 ${
            openMobile ? 'translate-x-0' : '-translate-x-full'
          }`}
          style={{ transitionTimingFunction: 'var(--spring-ios)' }}
        >
          {content}
        </aside>
      </div>
    </>
  );
}
