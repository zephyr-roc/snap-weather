export function WeatherLoading({ city }: { city: string }) {
  return (
    <div
      role="status"
      className="weather-loading pt-safe min-h-dvh text-white"
    >
      <div className="fixed inset-y-0 left-0 hidden w-[var(--city-panel-width)] border-r border-white/15 bg-slate-950/20 p-5 lg:block" aria-hidden="true">
        <div className="text-lg font-semibold">Snap Weather</div>
        <div className="mt-6 h-10 rounded-full bg-white/10" />
        <div className="mt-4 h-28 rounded-2xl border border-white/20 bg-white/10" />
      </div>
      <div className="lg:ml-[var(--city-panel-width)]">
        <div className="mx-auto max-w-6xl space-y-4 px-4 text-center sm:px-6 lg:px-8">
          <div className="flex flex-col items-center pb-5 pt-16 sm:pt-[68px]">
            <div className="max-w-full text-[28px] font-medium leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-[32px]">{city}</div>
            <svg className="my-3 h-16 w-24 sm:h-20" viewBox="0 0 96 72" fill="none" aria-hidden="true">
              <circle cx="32" cy="26" r="15" fill="#ffe194" />
              <path d="M26 60a15 15 0 0 1-7-28 17 17 0 0 1 16-10 22 22 0 0 1 41 10 14 14 0 0 1-3 28Z" fill="#eff8ff" fillOpacity=".87" />
            </svg>
            <span className="text-sm text-white/85">正在获取天气…</span>
          </div>
          <div className="motion-safe:animate-pulse space-y-4" aria-hidden="true">
            <div className="h-28 rounded-[22px] border border-white/15 bg-white/10" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-48 rounded-[22px] border border-white/15 bg-white/10" />
              <div className="h-48 rounded-[22px] border border-white/15 bg-white/10" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
