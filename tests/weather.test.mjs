// Exercise the actual vinext API and SSR output without hitting billable providers.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.CAIYUN_TOKEN = 'test-caiyun-secret';
process.env.QWEATHER_API_HOST = 'test.xy.qweatherapi.com';
process.env.QWEATHER_API_KEY = 'test-qweather-secret';

const timestamp = '2026-12-23T11:00+08:00';
const caiyun = {
  status: 'ok',
  result: {
    realtime: { temperature: 19, skycon: 'CLEAR_DAY' },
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
    '/airquality/v1/current/': { indexes: [{ code: 'cn-mee', aqi: 54, category: '良' }] },
    '/weatheralert/v1/current/': {
      metadata: { attributions: ['预警来源'] },
      alerts: [{ id: '1', headline: '测试预警', senderName: '测试台', messageType: { code: 'alert' } }],
    },
    '/v2.6/': caiyun,
  };
  const match = Object.keys(responses).find((prefix) => path.startsWith(prefix));
  if (!match) throw new Error('unexpected endpoint');
  const response = errors[match] ?? responses[match];
  if (response instanceof Error) throw response;
  return response instanceof Response ? response.clone() : Response.json(response);
};
const { default: handler } = await import('../dist/server/index.js');
const request = (path, headers) => handler(new Request('https://snap.test' + path, { headers }));
const weather = async (lat, suffix = '') => {
  const response = await request('/api/weather?lat=' + lat + '&lng=121.4737' + suffix);
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.doesNotMatch(body, /test-(caiyun|qweather)-secret/);
  return JSON.parse(body);
};

test.beforeEach(() => {
  calls.length = 0;
  errors = {};
});

test('normal path uses Caiyun plus exactly one QWeather request, and reuses rain for nearby coordinates', async () => {
  const result = await weather(31.2304);
  assert.equal(result.source, 'caiyun');
  assert.equal(result.daily[0].maxTemp, 24);
  assert.equal(result.minutely.source, 'qweather');
  assert.equal(result.minutely.intervalMinutes, 5);
  assert.equal(result.minutely.firstRainMinute, 15);
  assert.equal(result.minutely.precipitation2h.length, 24);
  assert.equal(result.minutely.peakIntensity, 1.56);
  assert.equal(calls.length, 2);
  const q = calls.find((r) => new URL(r.url).hostname === process.env.QWEATHER_API_HOST);
  assert.equal(q.headers.get('x-qw-api-key'), process.env.QWEATHER_API_KEY);
  assert.equal(new URL(q.url).searchParams.get('location'), '121.47,31.23');
  await weather(31.2305);
  assert.equal(calls.filter((r) => r.url.includes('/minutely/')).length, 1);
});

test('429 switches to QWeather including hourly, daily, air, indices and warnings, then recovers', async () => {
  errors['/v2.6/'] = new Response(null, { status: 429 });
  const b = await weather(32);
  assert.equal(b.source, 'qweather');
  assert.equal(b.fallbackReason, 'caiyun_http_429');
  assert.equal(b.minutely.source, 'qweather');
  assert.equal(b.realtime.temperature, 17);
  assert.equal(b.realtime.windSpeed, 18);
  assert.equal(b.realtime.visibility, 7.8);
  assert.equal(b.hourly[0].precipitationProb, 42);
  assert.equal(b.daily[0].minTemp, 10);
  assert.equal(b.airQuality.aqi, 54);
  assert.equal(b.lifeIndex[0].key, 'dressing');
  assert.equal(b.alerts[0].source, '测试台');
  assert.ok(b.attributions.includes('预警来源'));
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
  const response = await request('/?lat=38&lng=121.4737');
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /和风天气/);
  assert.match(html, /测试预警/);
  assert.match(html, /预警来源/);
  assert.doesNotMatch(html, /test-(caiyun|qweather)-secret/);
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
