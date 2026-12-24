import type { WeatherAlert } from '@/types/weather';

export function hasTyphoonAlert(alert: WeatherAlert): boolean {
  if (alert.status !== '预警中' || /解除|取消|撤销|失效|终止/.test(alert.title)) return false;
  if (!alert.code) return /台风(?:白色|蓝色|黄色|橙色|红色)?预警/.test(alert.title);
  // 1001 is a typhoon only in QWeather's event catalogue.
  return alert.provider === 'qweather' ? alert.code === '1001' : /^010[0-4]$/.test(alert.code);
}

export function mergeAlerts(primary: WeatherAlert[], extra: WeatherAlert[]) {
  const alerts: WeatherAlert[] = [];
  const ids = new Set<string>();
  const titles = new Map<string, WeatherAlert>();
  for (const alert of [...primary, ...extra]) {
    const title = alert.title.replace(/\s+/g, '').replace(/\[[^\]]+\]$/, '').replace('预警信号', '预警');
    // Preserve separate districts even when the hazard and warning colour match.
    const issuer = title.match(/^.*?(?:气象台|气象局|预警中心)/)?.[0] ?? alert.source ?? '';
    const key = issuer + ':' + title.replace(issuer, '').replace(/^(继续)?发布/, '');
    const duplicate = titles.get(key);
    if (duplicate) {
      if (!duplicate.description) duplicate.description = alert.description;
      continue;
    }
    if (ids.has(alert.id)) continue;
    ids.add(alert.id);
    titles.set(key, alert);
    alerts.push(alert);
  }
  return alerts;
}
