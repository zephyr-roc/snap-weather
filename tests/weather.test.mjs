// Exercise the actual vinext API and SSR output without hitting billable providers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { onForeground } from '../lib/foreground.ts';
import { nightSky, solarDay } from '../lib/astronomy.ts';
import { forecastDay, formatUpdatedTime } from '../utils/cityTime.ts';
import { getAqiMeta, usAqiGradient } from '../utils/format.ts';
import { temperatureGradient } from '../utils/temperature.ts';

delete process.env.IQAIR_API_KEY;
process.env.CAIYUN_TOKEN = 'test-caiyun-secret';
process.env.QWEATHER_API_HOST = 'test.xy.qweatherapi.com';
process.env.QWEATHER_API_KEY = 'test-qweather-secret';

const timestamp = '2026-12-23T11:00+08:00';
const caiyun = {
  status: 'ok',
  result: {
    realtime: {
      temperature: 19, skycon: 'CLEAR_DAY',
      air_quality: { aqi: { chn: 54, usa: 75 }, pm25: 22, pm10: 36, o3: 43 },
    },
    daily: { temperature: [{ date: '2026-12-23', min: 14, max: 24 }] },
    hourly: { temperature: [{ datetime: timestamp, value: 19 }] },
  },
};
const conditions = {
  condition: { code: '305', text: '小雨' },
  temperature: { value: 17 },
  humidity: 0.79,
  wind: { speed: { value: 5 }, direction: { degree: 53 } },
  precipitation: { probability: 0.42 },
  visibility: { value: 7800 },
  pressure: { value: 1010 },
};
const rain = () => ({
  code: '200',
  refer: { sources: ['QWeather'] },
  minutely: Array.from({ length: 24 }, (_, i) => ({
    fxTime: new Date(Date.parse(timestamp) + i * 300000).toISOString(),
    precip: i === 3 ? '0.13' : '0',
    type: 'rain',
  })),
});

const calls = [];
let errors = {};
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  calls.push(request);
  const path = url.pathname;
  if (url.hostname === 'deepmind.google.com') {
    if (errors.lab) return errors.lab.clone();
    const stamp = path.match(/OPER_(\d{4})_(\d{2})_(\d{2})T(\d{2})_00_paired.csv$/);
    if (!stamp) throw new Error('unexpected model file');
    const init = Date.parse(stamp.slice(1, 4).join('-') + 'T' + stamp[4] + ':00Z');
    const utc = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
    const rows = ['# BEGIN DATA', 'init_time,track_id,sample,valid_time,lat,lon'];
    for (const [id, lat] of [['WP022026', 30], ['WP012026', 32], ['WP032026', -32], ['AL042026', 30]]) {
      for (let step = 0; step <= 6; step++) {
        rows.push([utc(init), id, -1, utc(init + step * 21600000), lat, 123 - step / 10].join(','));
      }
    }
    return new Response(rows.join('\n'));
  }
  const responses = {
    '/v7/minutely/5m': rain(),
    '/weather/v1/current/': { validTime: timestamp, ...conditions },
    '/weather/v1/hourly/': { hours: [{ forecastTime: timestamp, ...conditions }] },
    '/weather/v1/daily/': {
      days: [
        {
          forecastStartTime: timestamp,
          daytime: conditions,
          temperatureMax: { value: 21 },
          temperatureMin: { value: 10 },
        },
      ],
    },
    '/v7/indices/1d': {
      code: '200',
      daily: [{ type: '3', level: '2', category: '冷', text: '注意保暖' }],
    },
    '/airquality/v1/current/': { indexes: [{ code: 'cn-mee', aqi: 54 }, { code: 'us-epa', aqi: 85 }] },
    '/v2/nearest_city': {
      status: 'success',
      data: { city: 'Shanghai', current: { pollution: {
        ts: new Date().toISOString(), aqius: 116, aqicn: 71, mainus: 'p2',
      } } },
    },
    '/weatheralert/v1/current/': {
      metadata: { zeroResult: true, attributions: ['预警来源'] }, alerts: [],
    },
    '/v2.6/': caiyun,
  };
  const match = Object.keys(responses).find((prefix) => path.startsWith(prefix));
  if (!match) throw new Error('unexpected endpoint');
  const response = await (errors[match] ?? responses[match]);
  if (response instanceof Error) throw response;
  return response instanceof Response ? response.clone() : Response.json(response);
};
const { default: handler } = await import('../dist/server/index.js');
const request = (path, headers) => handler(new Request('https://snap.test' + path, { headers }));
const weather = async (lat, suffix = '') => {
  const response = await request('/api/weather?lat=' + lat + '&lng=121.4737' + suffix);
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.doesNotMatch(body, /test-(caiyun|qweather|iqair)-secret/);
  return JSON.parse(body);
};

test.beforeEach(() => {
  calls.length = 0;
  errors = {};
});

test('only one refresh per foreground return, including Safari history and offline restores', () => {
  const view = new EventTarget();
  view.document = Object.assign(new EventTarget(), { hidden: false });
  view.navigator = { onLine: true };
  const show = () => view.dispatchEvent(new Event('pageshow'));
  const visibility = (hidden) => {
    view.document.hidden = hidden;
    view.document.dispatchEvent(new Event('visibilitychange'));
  };
  let count = 0;
  const stop = onForeground(view, () => count++);
  show();
  visibility(false);
  assert.equal(count, 0);
  visibility(true);
  visibility(false);
  show();
  assert.equal(count, 1);
  view.dispatchEvent(new Event('pagehide'));
  show();
  visibility(false);
  assert.equal(count, 2);

  visibility(true);
  view.navigator.onLine = false;
  visibility(false);
  assert.equal(count, 2);
  view.navigator.onLine = true;
  view.dispatchEvent(new Event('online'));
  view.dispatchEvent(new Event('online'));
  assert.equal(count, 3);
  stop();
  visibility(true);
  visibility(false);
  assert.equal(count, 3);
});

const shanghai = { name: '上海', lat: 31.2304, lng: 121.4737 };
test('Pudong SSR and API keep Shanghai midnight dates and the same 17:56 update time', async () => {
  const days = ['2026-12-29', '2026-12-30', '2026-12-31'];
  errors['/v2.6/'] = {
    status: 'ok', server_time: Date.parse('2026-12-29T09:56:00Z') / 1000,
    result: {
      ...caiyun.result,
      daily: { temperature: days.map(date => ({ date: date + 'T00:00+08:00', min: 1, max: 11 })) },
      hourly: { temperature: [{ datetime: '2026-12-29T17:00+08:00', value: 8 }] },
    },
  };
  const data = await weather(31.24);
  assert.deepEqual(data.daily.map(d => [d.dayLabel, d.dateShort]), [
    ['今天', '12/29'], ['明天', '12/30'], ['周四', '12/31'],
  ]);
  assert.equal(formatUpdatedTime(data), '17:56');
  const html = await (await request('/?lat=31.24&lng=121.4737')).text();
  assert.match(html, />周四<[^>]*><[^>]*>12\/31</);
  assert.match(html, /class="city-tile"[^]*?>17:56<\/span>/);
  assert.match(html, /更新于 (?:<!-- -->)?17:56/);
});

test('city dates survive year boundaries, date-only forecasts and non-hour offsets', () => {
  assert.deepEqual(forecastDay('2027-01-01T00:00:00+14:00', 3), { dayLabel: '周五', dateShort: '1/1' });
  assert.deepEqual(forecastDay('2028-02-29', 2), { dayLabel: '周二', dateShort: '2/29' });
  assert.deepEqual(forecastDay('2026-12-31T22:00:00-08:00', 2), { dayLabel: '周四', dateShort: '12/31' });
  const data = { city: shanghai, hourly: [], daily: [], updatedAt: '2026-12-31T16:01:00Z' };
  assert.equal(formatUpdatedTime({ ...data, source: 'demo' }), '00:01');
  assert.equal(formatUpdatedTime({ ...data, source: 'qweather', updatedAt: '2027-01-01T00:01+05:45' }), '00:01');
  assert.equal(formatUpdatedTime({ ...data, source: 'caiyun', hourly: [{ time: '2026-12-31T08:00-08:00' }] }), '08:01');
});

test('the city clock switches at sunset and uses tomorrow’s sunrise across midnight', () => {
  const data = {
    city: shanghai, source: 'caiyun', hourly: [{ time: timestamp }],
    daily: [
      { date: '2026-12-23', sunrise: '06:49', sunset: '16:56' },
      { date: '2026-12-24', sunrise: '06:50', sunset: '16:57' },
    ],
  };
  const day = utc => solarDay(data, Date.parse(utc));
  assert.equal(day('2026-12-23T08:55:59Z').night, false);
  assert.equal(day('2026-12-23T08:56:00Z').night, true);
  assert.equal(day('2026-12-23T16:00:00Z').clock, '00:00');
  assert.equal(day('2026-12-23T22:49:59Z').night, true);
  assert.equal(day('2026-12-23T22:50:00Z').progress, 0);
  assert.equal(day('2026-12-23T22:50:00Z').night, false);
  const west = { ...data, hourly: [{ time: '2026-12-23T00:00-08:00' }] };
  assert.equal(solarDay(west, Date.parse('2026-12-23T23:00Z')).clock, '15:00');
});

test('missing solar times use coordinates, including polar night and midnight sun', () => {
  const data = { city: shanghai, source: 'qweather', updatedAt: timestamp, daily: [], hourly: [] };
  const winter = Date.parse('2026-12-23T12:00:00Z');
  const sun = solarDay(data, winter);
  assert.equal(sun.night, true);
  assert.match(sun.sunset, /^16:5[5-7]$/);
  const arctic = { ...data, city: { lat: 78.22, lng: 15.65 } };
  assert.equal(solarDay(arctic, winter).night, true);
  assert.equal(solarDay(arctic, Date.parse('2026-06-21T00:00:00Z')).night, false);
});

test('lunar phases, below-horizon moon and local bright stars follow the observation time', () => {
  const full = nightSky(shanghai, Date.parse('2026-12-24T09:28+08:00'));
  assert.equal(full.phase, '满月');
  assert.ok(full.fraction > 0.99);
  assert.equal(full.moon, null);
  const quarter = nightSky(shanghai, Date.parse('2026-12-17T13:42+08:00'));
  assert.equal(quarter.phase, '上弦月');
  assert.ok(Math.abs(quarter.fraction - 0.5) < 0.01);
  const evening = nightSky(shanghai, Date.parse('2026-12-23T20:00+08:00'));
  assert.equal(evening.moon.direction, '东');
  assert.ok(evening.stars.every(s => s.altitude >= 10));
  const polaris = evening.stars.find(s => s.name === '北极星');
  assert.equal(polaris.direction, '北');
  assert.ok(Math.abs(polaris.altitude - shanghai.lat) < 2);
});

test('SSR swaps the sun card for interactive lunar and star details at the supplied sunset', async t => {
  let now = Date.parse('2026-12-23T16:59:00+08:00');
  t.mock.method(Date, 'now', () => now);
  errors['/v2.6/'] = { ...caiyun, result: { ...caiyun.result,
    daily: { ...caiyun.result.daily, astro: [{ sunrise: { time: '06:49' }, sunset: { time: '17:00' } }] },
  } };
  const path = '/?lat=31.251&lng=121.4737&name=上海';
  const day = await (await request(path)).text();
  assert.match(day, /日出 · 日落/);
  assert.doesNotMatch(day, /月相 · 星象/);
  now += 60_000;
  const night = await (await request(path)).text();
  assert.match(night, /月相 · 星象/);
  assert.match(night, /<dialog[^>]*aria-labelledby="sky-title"/);
  assert.match(night, /北极星/);
  assert.doesNotMatch(night, /日出 · 日落/);
  assert.ok(calls.every(call => /v2\.6|v7\/minutely|weatheralert\/v1/.test(call.url)));
});

test('normal path requests rain and warnings independently and caches both by location', async () => {
  const result = await weather(31.2304);
  assert.equal(result.source, 'caiyun');
  assert.equal(result.daily[0].maxTemp, 24);
  assert.equal(result.minutely.source, 'qweather');
  assert.equal(result.minutely.intervalMinutes, 5);
  assert.equal(result.minutely.firstRainMinute, 15);
  assert.equal(result.minutely.precipitation2h.length, 24);
  assert.equal(result.minutely.peakIntensity, 1.56);
  assert.equal(calls.length, 3);
  assert.equal(result.alertSource, 'qweather');
  assert.deepEqual(result.alerts, []);
  const warning = calls.find(r => r.url.includes('/weatheralert/'));
  assert.equal(new URL(warning.url).pathname, '/weatheralert/v1/current/31.23/121.47');
  assert.equal(warning.headers.get('x-qw-api-key'), process.env.QWEATHER_API_KEY);
  const q = calls.find((r) => r.url.includes('/minutely/'));
  assert.equal(q.headers.get('x-qw-api-key'), process.env.QWEATHER_API_KEY);
  assert.equal(new URL(q.url).searchParams.get('location'), '121.47,31.23');
  await weather(31.2305);
  assert.equal(calls.filter(r => r.url.includes('/weatheralert/')).length, 1);
  assert.equal(calls.filter((r) => r.url.includes('/minutely/')).length, 1);
});

const alertPath = '/weatheralert/v1/current/';
const sampleWarning = { id: '1', headline: '测试预警', senderName: '测试台', messageType: { code: 'alert' } };
const sampleAlerts = { metadata: { attributions: ['预警来源'] }, alerts: [sampleWarning] };

test('Caiyun weather includes QWeather warnings with source, original text and instructions', async () => {
  errors[alertPath] = { ...sampleAlerts, alerts: [{
    ...sampleWarning, headline: '浦东新区气象台发布大风蓝色预警信号',
    description: '预警原文示例', instruction: '防御指南示例', color: { code: 'blue' },
    eventType: { code: '1006', name: '大风' }, issuedTime: timestamp,
  }] };
  const result = await weather(35.21);
  assert.equal(result.source, 'caiyun');
  assert.equal(result.alertSource, 'qweather');
  assert.equal(result.alerts[0].code, '1006');
  const html = await (await request('/?lat=35.21&lng=121.4737')).text();
  assert.match(html, /浦东新区气象台发布大风蓝色预警信号/);
  assert.match(html, /预警原文示例/);
  assert.match(html, /防御指南示例/);
  assert.match(html, /预警来源/);
  assert.doesNotMatch(html, /test-(caiyun|qweather|iqair)-secret/);
  assert.equal(calls.filter(r => r.url.includes(alertPath)).length, 1);
});

test('warnings respect updates, cancellation and expiry even on cache hits', async t => {
  let now = Date.parse(timestamp);
  t.mock.method(Date, 'now', () => now);
  errors[alertPath] = { alerts: [
    sampleWarning,
    { ...sampleWarning, id: '2', headline: '更新预警', expireTime: new Date(now + 10000).toISOString(),
      messageType: { code: 'update', supersedes: ['1'] } },
    { ...sampleWarning, id: '3', headline: '历史预警' },
    { ...sampleWarning, id: '4', messageType: { code: 'cancel', supersedes: ['3'] } },
    { ...sampleWarning, id: '5', headline: '过期预警', expireTime: timestamp },
  ] };
  assert.deepEqual((await weather(35.22)).alerts.map(a => a.id), ['2']);
  now += 11_000;
  assert.deepEqual((await weather(35.22)).alerts, []);
  assert.equal(calls.filter(r => r.url.includes(alertPath)).length, 1);
});

test('merge duplicate warnings across providers while keeping distinct districts', async () => {
  warnings({ title: '甲区气象台发布暴雨黄色预警[Ⅲ级/较重]', description: '彩云原文' },
    { title: '乙区气象台发布暴雨黄色预警', description: '乙区原文' },
    { title: '丙区解除暴雨黄色预警' });
  errors[alertPath] = { alerts: [{ ...sampleWarning, headline: '甲区气象台发布暴雨黄色预警信号' }] };
  const result = await weather(35.23);
  assert.equal(result.alertSource, 'both');
  assert.deepEqual(result.alerts.map(a => a.provider), ['qweather', 'caiyun']);
  assert.equal(result.alerts[1].description, '乙区原文');
});

test('a failed alert service is different from an empty result and does not drop Caiyun weather', async () => {
  const empty = await (await request('/?lat=35.24&lng=121.47')).text();
  assert.match(empty, /暂无生效预警/);
  errors[alertPath] = new Response(null, { status: 403 });
  const failed = await (await request('/?lat=35.25&lng=121.47')).text();
  assert.match(failed, /气象预警暂时无法获取/);
  assert.doesNotMatch(failed, /暂无生效预警/);
  warnings(rainAlert);
  const result = await weather(35.26);
  assert.equal(result.source, 'caiyun');
  assert.equal(result.alertSource, 'caiyun');
  assert.equal(result.alerts[0].title, rainAlert.title);
});

test('429 switches to QWeather including hourly, daily, air, indices and warnings, then recovers', async () => {
  errors['/v2.6/'] = new Response(null, { status: 429 });
  errors[alertPath] = sampleAlerts;
  const b = await weather(32);
  assert.equal(b.source, 'qweather');
  assert.equal(b.fallbackReason, 'caiyun_http_429');
  assert.equal(b.minutely.source, 'qweather');
  assert.equal(b.realtime.temperature, 17);
  assert.equal(b.realtime.windSpeed, 18);
  assert.equal(b.realtime.visibility, 7.8);
  assert.equal(b.hourly[0].precipitationProb, 42);
  assert.equal(b.daily[0].minTemp, 10);
  assert.equal(b.airQuality.source, 'qweather');
  assert.equal(b.airQuality.aqi, 85);
  assert.equal(b.lifeIndex[0].key, 'dressing');
  assert.equal(b.alerts[0].source, '测试台');
  assert.ok(b.attributions.includes('预警来源'));
  assert.equal(calls.filter(r => r.url.includes(alertPath)).length, 1);
  assert.equal(calls.filter((r) => r.url.includes('/minutely/')).length, 1);
  errors = {};
  assert.equal((await weather(32)).source, 'caiyun');
});

test('a timeout or broken payload triggers fallback, optional outages preserve working sections', async () => {
  errors['/v2.6/'] = new DOMException('timeout', 'TimeoutError');
  errors['/airquality/v1/current/'] = new Response(null, { status: 503 });
  const b = await weather(33);
  assert.equal(b.source, 'qweather');
  assert.equal(b.airQuality, null);
  assert.equal(b.daily.length, 1);
  errors['/v2.6/'] = { status: 'ok', result: { realtime: { temperature: 12 } } };
  assert.equal((await weather(34)).source, 'qweather');
});

test('a missing interval or QWeather outage is not a dry forecast', async () => {
  const incomplete = rain();
  incomplete.minutely.splice(2, 1);
  errors['/v7/minutely/5m'] = incomplete;
  const a = await weather(35);
  assert.equal(a.source, 'caiyun');
  assert.equal(a.minutely.hasRain, null);
  assert.equal(a.minutely.source, 'unavailable');
  errors['/v7/minutely/5m'] = new Response(null, { status: 403 });
  assert.equal((await weather(36)).minutely.hasRain, null);
  const dry = rain();
  dry.minutely[3].precip = '0';
  errors['/v7/minutely/5m'] = dry;
  assert.equal((await weather(37)).minutely.hasRain, false);
});

test('sidebar skips nowcast, invalid coordinates do not reach providers', async () => {
  await weather(30, '&brief=1');
  assert.equal(calls.length, 1);
  assert.equal((await request('/api/weather?lng=121')).status, 400);
  assert.equal((await request('/api/weather?lat=91&lng=121')).status, 400);
  assert.equal(calls.length, 1);
});

test('server-rendered page discloses the backup and contains no keys', async () => {
  errors['/v2.6/'] = { status: 'failed' };
  errors[alertPath] = sampleAlerts;
  const response = await request('/?lat=38&lng=121.4737');
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /实况与预报 · 和风天气（备用）/);
  assert.match(html, /测试预警/);
  assert.match(html, /预警来源/);
  assert.doesNotMatch(html, /test-(caiyun|qweather|iqair)-secret/);
});

test('both providers down: no live label on demo data', async () => {
  errors['/v2.6/'] = { status: 'failed' };
  errors['/weather/v1/current/'] = new Response(null, { status: 500 });
  const data = await weather(39);
  assert.equal(data.source, 'demo');
  assert.equal(data.minutely.source, 'demo');
});

test('selective configuration: only QWeather, only Caiyun, or no credentials', async () => {
  const env = { ...process.env };
  try {
    delete process.env.CAIYUN_TOKEN;
    delete process.env.NEXT_PUBLIC_CAIYUN_TOKEN;
    assert.equal((await weather(40)).source, 'qweather');
    delete process.env.QWEATHER_API_KEY;
    assert.equal((await weather(41)).source, 'demo');
    process.env.CAIYUN_TOKEN = env.CAIYUN_TOKEN;
    const primary = await weather(42);
    assert.equal(primary.source, 'caiyun');
    assert.equal(primary.minutely.unavailableReason, 'not_configured');
  } finally {
    Object.assign(process.env, env);
  }
});

const typhoon = { title: '台风黄色预警', code: '0102', status: '预警中', description: '台风预警原文' };
const rainAlert = { title: '暴雨黄色预警', code: '0202', description: '受台风影响' };
function warnings(...content) {
  errors['/v2.6/'] = { ...caiyun, result: { ...caiyun.result, alert: { content } } };
}
const labCalls = () => calls.filter(r => r.url.includes('deepmind.google.com'));

test('brief, cancelled or unrelated alerts never trigger Weather Lab', async () => {
  warnings(typhoon);
  assert.equal((await weather(26, '&brief=1')).typhoon, undefined);
  warnings(rainAlert, { ...typhoon, status: '已解除' }, { ...typhoon, title: '解除台风黄色预警' });
  assert.equal((await weather(27)).typhoon, undefined);
  assert.equal(labCalls().length, 0);
});

test('a Weather Lab outage preserves Caiyun weather, warning and link', async t => {
  t.mock.method(Date, 'now', () => Date.parse('2025-10-03T10:00:00Z'));
  warnings({ ...typhoon, code: undefined });
  errors.lab = new Response(null, { status: 503 });
  const data = await weather(28);
  assert.equal(data.typhoon.status, 'unavailable');
  assert.equal(data.source, 'caiyun');
  assert.equal(data.alerts[0].description, typhoon.description);
  assert.equal(data.minutely.source, 'qweather');
  const html = await (await request('/?lat=28&lng=121')).text();
  assert.match(html, /暂时无法获取气旋数据/);
  assert.match(html, /href="https:\/\/deepmind.google.com\/science\/weatherlab\/"/);
});

test('second active warning loads historical WP tracks only, reuses model runs, clears on next weather response', async t => {
  let now = Date.parse('2026-07-21T06:30:00Z');
  t.mock.method(Date, 'now', () => now);
  warnings(rainAlert, typhoon);
  const data = await weather(31);
  assert.equal(data.typhoon.status, 'ready');
  assert.deepEqual(data.typhoon.tracks.map(t => t.id), ['WP022026', 'WP012026']);
  for (const track of data.typhoon.tracks) {
    assert.equal(track.points.length, 5);
    assert.equal(track.points.at(-1).time, Date.parse('2026-07-21T00:00:00Z'));
    assert.ok(track.points.at(-1).modelKm < track.points.at(-1).km);
    assert.ok(track.points.every(p => now - p.time >= 3600000));
  }
  assert.doesNotMatch(JSON.stringify(data.typhoon), /lat|lon|lng|valid_time/);
  assert.equal(labCalls().length, 5);
  for (const call of labCalls()) {
    assert.equal(call.headers.has('x-qw-api-key'), false);
    assert.doesNotMatch(call.url, /121\.47|secret|\?/);
  }
  const html = await (await request('/?lat=31&lng=121')).text();
  assert.match(html, /西北太平洋气旋/);
  assert.match(html, /台风预警原文/);
  assert.match(html, /WP022026/);
  assert.equal((await weather(-80)).typhoon.status, 'no_nearby_track');
  assert.equal(labCalls().length, 5);
  warnings(rainAlert);
  now += 301000; // The shared Caiyun response is cached for five minutes.
  await weather(31); // vinext may serve the previous result once while revalidating.
  assert.equal((await weather(31)).typhoon, undefined);
  assert.equal(labCalls().length, 5);
});

test('life details distinguish cold weather and unsuitable washing from missing UV data', async () => {
  errors['/v2.6/'] = {
    ...caiyun,
    result: {
      ...caiyun.result,
      daily: {
        ...caiyun.result.daily,
        life_index: {
          dressing: [{ desc: '冷' }],
          comfort: [{ desc: '很冷' }],
          carWashing: [{ desc: '较不适宜' }],
        },
      },
    },
  };
  const dry = rain();
  dry.minutely[3].precip = '0';
  errors['/v7/minutely/5m'] = dry;
  const result = await weather(29);
  const indices = Object.fromEntries(result.lifeIndex.map(i => [i.key, i]));
  assert.match(indices.dressing.advice, /保暖/);
  assert.match(indices.comfort.advice, /冷/);
  assert.match(indices.carWashing.advice, /不太适合/);
  assert.equal(indices.ultraviolet.level, '暂无');
  assert.equal(result.realtime.uvIndex, undefined);
  assert.equal(result.lifeIndex.length, 6);
});

test('SSR streams a styled city shell before the provider responds', { timeout: 5000 }, async () => {
  const provider = Promise.withResolvers();
  errors['/v2.6/'] = provider.promise;
  const response = await request('/?lat=23.11&lng=113.27&name=广州', {
    'user-agent': 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
  });
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let html = '';
  try {
    while (!html.includes('正在获取天气')) {
      const { value, done } = await reader.read();
      assert.ok(!done, 'missing loading state');
      html += value;
    }
    assert.match(html, /role="status"[^>]*>.*广州/s);
    assert.match(html, /<style[^>]*data-vinext-inline-css/);
    const themeTags = html.match(/<meta name="theme-color"[^>]*>/g) ?? [];
    for (const mode of ['light', 'dark']) {
      assert.ok(themeTags.some(tag => tag.includes(`(prefers-color-scheme: ${mode})`)));
    }
    assert.match(html, /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{[^}]*--loading-sky/);
    assert.doesNotMatch(html, /<html[^>]*style="[^"]*background/);
    assert.doesNotMatch(html, /rel="stylesheet"|id="weather-city"/);
  } finally {
    provider.resolve(caiyun);
  }
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    html += value;
  }
  assert.match(html, /id="weather-city"[^>]*>广州/);
  assert.match(html, /data-temperature-digits[^>]*>19<\/span>/);
  assert.doesNotMatch(html, /test-(caiyun|qweather|iqair)-secret/);
});

test('the sky covers the large viewport while weather controls retain their safe area', async () => {
  for (const [lat, skycon] of [[28.14, 'LIGHT_RAIN'], [28.15, 'CLEAR_NIGHT']]) {
    errors['/v2.6/'] = {
      ...caiyun, result: { ...caiyun.result, realtime: { temperature: 19, skycon } },
    };
    const html = await (await request('/?lat=' + lat + '&lng=121')).text();
    assert.match(html, /<meta name="viewport"[^>]*viewport-fit=cover/);
    const rules = html.match(/\.weather-sky\s*\{([^}]*)\}/)?.[1] ?? '';
    assert.match(rules, /100lvh/);
    assert.match(rules, /position:\s*fixed/);
    const sky = html.match(/<div class="weather-sky [\s\S]*?<canvas[^>]*>/)?.[0];
    assert.ok(sky);
    const horizon = sky.match(/(#[a-f0-9]{6}) 100%\)/i)?.[1];
    assert.ok(horizon && sky.includes('--sky-horizon:' + horizon));
    assert.match(sky, /<canvas class="[^"]*h-full w-full/);
    assert.match(html, /<main[^>]*var\(--safe-bottom\)/);
  }
});

test('SSR offers an operable all-details button and individually accessible suggestions', async () => {
  const html = await (await request('/?lat=25&lng=121')).text();
  assert.match(html, /<button[^>]*aria-haspopup="dialog"[^>]*>查看全部详情/);
  assert.match(html, /<dialog[^>]*aria-labelledby="life-detail-title"/);
  assert.doesNotMatch(html, /preserveAspectRatio="none"[^>]*aria-label="未来 2 小时短时降水预报曲线"/);
});

test('weather header keeps the condition separate from the summary without repeating it', async () => {
  errors['/v2.6/'] = {
    ...caiyun,
    result: {
      ...caiyun.result,
      realtime: { temperature: 10, skycon: 'CLOUDY' },
      forecast_keypoint: '阴，今天傍晚转小雨，其后晴',
    },
  };
  const html = await (await request('/?lat=30.68&lng=121&name=上海')).text();
  const hero = html.match(/<section[^>]+aria-labelledby="weather-city"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(hero);
  assert.match(hero, /data-temperature-digits[^>]*>10<\/span><span class="absolute left-full top-0">°<\/span>/);
  const content = hero.replace(/<[^>]+>/g, '').replace(/\s+/g, '');
  assert.match(content, /上海10°阴最高.*最低.*体感.*今天傍晚转小雨，其后晴/);
  assert.doesNotMatch(content, /阴，今天/);
});

test('only the digits occupy the centered temperature column, including frost and Fahrenheit', async () => {
  errors['/v2.6/'] = {
    ...caiyun, result: { ...caiyun.result, realtime: { temperature: -12 } },
  };
  const path = '/?lat=30.65&lng=121';
  const cold = await (await request(path)).text();
  assert.match(cold, /<span class="absolute right-full top-0">−<\/span><span data-temperature-digits[^>]*>12<\/span>/);
  const fahrenheit = await (await request(path, { cookie: 'snap_unit=F' })).text();
  assert.match(fahrenheit, /data-temperature-digits[^>]*>10<\/span>/);
  assert.doesNotMatch(fahrenheit, /<span class="absolute right-full top-0">−<\/span>/);
});

test('the main toolbar keeps its controls without a provider badge', async () => {
  const html = await (await request('/?lat=31.2&lng=121')).text();
  const toolbar = html.match(/<main[^>]*>\s*<header[^>]*>([\s\S]*?)<\/header>/)?.[1];
  assert.ok(toolbar);
  assert.match(toolbar, /打开城市列表/);
  assert.match(toolbar, /刷新天气/);
  assert.doesNotMatch(toolbar, /彩云天气|和风天气|bg-emerald-300/);
  assert.match(html, /实况与预报 · 彩云天气/);
});

test('US AQI labels and track use the same six EPA ranges', () => {
  for (const [min, max, label, color] of [
    [0, 50, '优', '#00e400'], [51, 100, '中等', '#ffff00'],
    [101, 150, '对敏感人群不健康', '#ff7e00'], [151, 200, '不健康', '#ff0000'],
    [201, 300, '非常不健康', '#8f3f97'], [301, 500, '危险', '#7e0023'],
  ]) {
    for (const aqi of [min, max]) {
      assert.deepEqual(getAqiMeta(aqi), { color, label, barPct: aqi / 5 });
      assert.ok(usAqiGradient.includes(color + ' ' + aqi / 5 + '%'));
    }
  }
  assert.equal(getAqiMeta(555).label, '危险');
});

test('IQAir takes priority for the main view, keeping local concentrations separate', async t => {
  process.env.IQAIR_API_KEY = 'test-iqair-secret';
  t.after(() => { delete process.env.IQAIR_API_KEY; });
  const iqCalls = () => calls.filter(r => r.url.includes('api.airvisual.com'));
  await weather(33.21, '&brief=1');
  assert.equal(iqCalls().length, 0);
  const { airQuality: air } = await weather(33.212);
  assert.equal(air.source, 'iqair');
  assert.equal(air.standard, 'us-epa');
  assert.equal(air.aqi, 116);
  assert.equal(air.description, '对敏感人群不健康');
  assert.equal(air.city, 'Shanghai');
  assert.equal(air.mainPollutant, 'PM2.5');
  assert.equal(air.pm25, 22);
  assert.equal(air.concentrationSource, 'caiyun');
  const url = new URL(iqCalls()[0].url);
  assert.equal(url.origin + url.pathname, 'https://api.airvisual.com/v2/nearest_city');
  assert.deepEqual(Object.fromEntries(url.searchParams), { lat: '33.21', lon: '121.47', key: process.env.IQAIR_API_KEY });
  const html = await (await request('/?lat=33.21&lng=121.4737')).text();
  assert.equal(iqCalls().length, 1);
  assert.match(html, /空气质量 · US AQI/);
  assert.match(html, />IQAir</);
  assert.match(html, /对敏感人群不健康/);
  assert.match(html, /首要污染物/);
  assert.doesNotMatch(html, /test-iqair-secret|api\.airvisual\.com/);
  errors['/v2.6/'] = new Response(null, { status: 429 });
  const backup = await weather(33.22);
  assert.equal(backup.source, 'qweather');
  assert.equal(backup.airQuality.source, 'iqair');
});

test('IQAir failures and stale or CN-only readings never masquerade as live US AQI', async t => {
  process.env.IQAIR_API_KEY = 'test-iqair-secret';
  t.after(() => { delete process.env.IQAIR_API_KEY; });
  const reading = pollution => ({ status: 'success', data: { current: { pollution } } });
  let lat = 40;
  for (const response of [
    new Response(null, { status: 429 }), new Error('timeout'), { status: 'fail' },
    reading({ aqius: 43, ts: '2020-01-01T00:00:00Z' }),
    reading({ aqicn: 98, ts: new Date().toISOString() }),
    reading({ aqius: -1, ts: new Date().toISOString() }),
  ]) {
    errors['/v2/nearest_city'] = response;
    const { airQuality } = await weather(++lat);
    assert.equal(airQuality.source, 'caiyun');
    assert.equal(airQuality.aqi, 75);
    assert.equal(airQuality.description, '中等');
  }
  errors['/v2.6/'] = {
    ...caiyun,
    result: { ...caiyun.result, realtime: { ...caiyun.result.realtime, air_quality: { aqi: { chn: 32 } } } },
  };
  assert.equal((await weather(++lat)).airQuality.source, 'qweather');
  errors['/airquality/v1/current/'] = { indexes: [{ code: 'cn-mee', aqi: 35 }] };
  assert.equal((await weather(++lat)).airQuality, null);
});

test('the AQI dot stays round and unclipped at 96 and both ends of the scale', async () => {
  for (const [aqi, percent] of [[0, 0], [96, 19.2], [300, 60], [420, 84], [500, 100], [515, 100]]) {
    errors['/v2.6/'] = {
      ...caiyun,
      result: { ...caiyun.result, realtime: { ...caiyun.result.realtime, air_quality: { aqi: { chn: 22, usa: aqi } } } },
    };
    const html = await (await request('/?lat=31.81&lng=' + (120 + aqi / 100))).text();
    const track = html.match(/<div [^>]*class="([^"]*h-1\.5 [^"]*)" style="background:linear-gradient\(90deg, #00e400[^>]*><span class="([^"]*)" style="left:([\d.]+)%"/);
    assert.ok(track);
    assert.match(track[1], /\boverflow-visible\b/);
    assert.match(track[2], /top-1\/2 size-3 -translate-x-1\/2 -translate-y-1\/2 rounded-full/);
    assert.equal(Number(track[3]), percent);
  }
});

test('daily colours share the same Celsius scale and preserve intermediate stops', () => {
  const cool = temperatureGradient(6, 11);
  assert.match(cool, /rgb\(68, 211, 232\) 0%.*rgb\(68, 220, 224\) 40%.*rgb\(96, 220, 186\) 100%/);
  assert.ok(temperatureGradient(11, 18).includes(temperatureGradient(11, 11) + ' 0%'));
  assert.ok(temperatureGradient(-5, 25).includes(temperatureGradient(15, 15)));
  assert.equal(temperatureGradient(-35, -35), temperatureGradient(-20, -20));
  assert.equal(temperatureGradient(45, 45), temperatureGradient(40, 40));
});

test('forecast positions share the week range while colours stay fixed across temperature units', async () => {
  const ranges = [[6, 11], [10, 11], [12, 12], [0, 25]];
  errors['/v2.6/'] = { ...caiyun, result: { ...caiyun.result, daily: {
    temperature: ranges.map(([min, max], i) => ({ date: '2026-12-' + (23 + i), min, max })),
  } } };
  for (const unit of ['C', 'F']) {
    const html = await (await request('/?lat=31.91&lng=121.41', { cookie: 'snap_unit=' + unit })).text();
    const bars = [...html.matchAll(/<div class="absolute inset-y-0 rounded-full" style="([^"]+)"/g)].map(m => m[1]);
    assert.equal(bars.length, ranges.length);
    assert.match(bars[0], /left:24%;width:20%/);
    assert.match(bars[1], /left:40%;width:4%/);
    assert.match(bars[2], /left:48%;width:0.375rem;transform:translateX\(-50%\)/);
    ranges.forEach(([low, high], i) => assert.ok(bars[i].includes(temperatureGradient(low, high))));
  }
});

test('today’s marker can extend outside the temperature track at either endpoint', async () => {
  for (const [temperature, percent] of [[14, 0], [19, 50], [24, 100]]) {
    errors['/v2.6/'] = {
      ...caiyun,
      result: { ...caiyun.result, realtime: { temperature, skycon: 'CLEAR_DAY' } },
    };
    const html = await (await request('/?lat=' + temperature + '.53&lng=121')).text();
    const track = html.match(/<div class="([^"]*h-1\.5 [^"]*)"><div [^>]*linear-gradient[^>]*><\/div><span [^>]*style="left:([\d.]+)%"/);
    assert.ok(track);
    assert.match(track[1], /\boverflow-visible\b/);
    assert.equal(Number(track[2]), percent);
  }
});

test('a QWeather typhoon activates Weather Lab without a Caiyun alert block', async t => {
  t.mock.method(Date, 'now', () => Date.parse('2026-09-22T06:30Z'));
  errors[alertPath] = { alerts: [{ ...sampleWarning, eventType: { code: '1001', name: '台风' } }] };
  const data = await weather(29.68);
  assert.equal(data.source, 'caiyun');
  assert.equal(data.typhoon.status, 'ready');
  assert.equal(data.lifeIndex.find(item => item.key === 'outdoor').level, '不宜');
  assert.equal(labCalls().length, 5);
  warnings({ ...typhoon, code: '1001', title: '冰雹蓝色预警' });
  errors[alertPath] = { metadata: { zeroResult: true } };
  assert.equal((await weather(29.69)).typhoon, undefined);
});

test('live alerts survive a total forecast outage and replace simulated warnings', async () => {
  errors['/v2.6/'] = { status: 'failed' };
  errors['/weather/v1/current/'] = new Response(null, { status: 503 });
  errors[alertPath] = sampleAlerts;
  const result = await weather(29.7, '&scenario=thunder');
  assert.equal(result.source, 'demo');
  assert.equal(result.alertSource, 'qweather');
  assert.deepEqual(result.alerts.map(alert => alert.title), ['测试预警']);
  assert.equal(labCalls().length, 0);
});
