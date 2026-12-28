# Snap Weather

基于 **vinext**（Vite + React 19 + Next.js App Router）构建的全屏响应式 **PWA 天气应用**，优先 SSR 首屏渲染，1:1 对标 iOS / macOS 系统天气视觉与动效，并融入小米天气标志性的 **2 小时分钟级降水曲线** 与 **生活建议指数**。

## 核心特性

- **SSR 优先架构（vinext App Router）**：
  - 首屏 `app/page.tsx` 为 Server Component，支持通过 URL 参数（`?city=hangzhou` / `?lat=31.23&lng=121.47&name=上海`）或 Cookie（`snap_city` / `snap_unit` / `snap_scenario`）在服务端直出当前城市天气、天空渐变与完整预报 HTML，避免客户端白屏与闪烁。
  - `CAIYUN_TOKEN` 仅在服务端 `/api/weather` 与 SSR loader 读取，保护密钥不暴露给浏览器并规避 CORS。
- **1:1 iOS Weather 背景与彩色图标**：
  - 覆盖彩云天气全部 `skycon` 状态的多层天空渐变色盘（晴昼蔚蓝、晴夜深靛、多云雾蓝、雾霾暖灰、沙尘赭灰、小雨/中雨/大雨/暴雨石板青蓝、雷暴深蓝紫、雪天银白）。
  - 自绘一套对标 Apple SF Symbols 风格的多色渐变 SVG 天气图标（太阳光晕、新月星芒、立体白云、斜落雨滴、金色闪电、雾带、雪花、风带）。
- **对标 iOS 的 60fps 动效**：
  - Canvas 实时气象氛围层：晴天光晕与流云、雨天多层景深斜落雨丝（密度随分钟级降水强度变化）、雪天缓落雪花、雷暴闪电微光脉冲（联动毛玻璃卡片边缘高光 `--lightning-pulse`）。
  - 滚动折叠吸顶头部：大字号温度/城市名随滚动平滑缩放淡出，顶部毛玻璃栏呈现 `城市 | 当前温度 | 天气` 紧凑态。
  - 城市切换淡入微滑、分钟级降水 SVG 路径绘制动画（draw-in）及悬停/拖动光点反馈、生活指数弹窗与抽屉弹簧曲线。
  - 监听 `visibilitychange` 后台自动暂停粒子动画，并完整支持 `prefers-reduced-motion: reduce`。
- **小米天气特色功能**：
  - **2 小时短时降水预测**：和风天气提供每 5 分钟累计降水量，图表按实际预报时段标注，滑动查看累计量和折算强度。
  - **6 大生活建议指数**：穿衣、感冒、洗车、运动、紫外线、舒适度，支持点击弹出详情建议。
- **日出日落与夜空**
  - 日落后自动显示月相、月面亮面比例和当地亮星。点开卡片可查看月亮方位，点选亮星可在仰视星图中定位。次日日出时恢复太阳轨迹。
  - 优先使用天气预报的当地日出日落时间。缺失时使用 [SunCalc](https://github.com/mourner/suncalc) 按经纬度估算，月相和亮星位置也在本地计算，无需额外 API。星图仅展示部分亮星，未考虑云层、遮挡或光污染。
- **全屏响应式 PWA**：
  - 支持 `manifest.webmanifest`、`display: standalone`、`apple-mobile-web-app-capable`、`viewport-fit=cover` 安全区适配、自定义 `sw.js` 离线缓存与 Chromium/iOS Safari 安装引导。
  - 手机端单列纵向卡片流 + 弹簧侧滑抽屉；桌面端固定毛玻璃侧栏 + 多列 bento 网格。

## 本地开发

> 环境要求：**Node.js 22.12+ 或 24.x**

```bash
npm install
cp .env.example .env.local
# 在 .env.local 中配置下方服务端变量，不配置时使用演示数据
npm run dev
```

访问 `http://localhost:3000`。

## 环境变量说明

| 变量名 | 作用域 | 说明 |
| --- | --- | --- |
| `CAIYUN_TOKEN` | 服务端（推荐） | 彩云天气 API v2.6 Token（在 [彩云天气开放平台](https://dashboard.caiyunapp.com/) 申请），仅服务端使用，不暴露给前端 |
| `QWEATHER_API_HOST` | 服务端 | [和风控制台](https://console.qweather.com/) → 设置 → API Host，形如 `xxxxxxxx.xy.qweatherapi.com` |
| `QWEATHER_API_KEY` | 服务端 | 和风项目下创建的 API KEY（通过 `X-QW-Api-Key` 请求头发送） |
| `IQAIR_API_KEY` | 服务端（可选） | 在 [IQAir 控制台](https://dashboard.iqair.com/) 的 Air Quality API 中创建 Community 密钥，仅填密钥值 |
| `NEXT_PUBLIC_WEATHER_API_URL` | 可选 | 默认使用同源 `/api/weather` |

### 数据源与故障切换

- 正常时采用彩云 v2.6 综合接口的实况、逐小时、每日、预警和生活指数。预报天数随套餐而定。和风并行请求实时预警和[未来两小时降水](https://dev.qweather.com/docs/api/minutely/minutely-precipitation/)，其中降水覆盖中国，24 段，每段 5 分钟。图表中的 mm/h 为 5 分钟累计毫米数 × 12。
- 空气质量优先从 [IQAir](https://www.iqair.com/air-quality-monitors/api) 的 `/v2/nearest_city` 读取最近有数据城市的 `aqius`，并显示返回的城市、观测时间（北京时间）和首要污染物。只有主视图会查询，坐标保留两位小数，单实例成功缓存最多 30 分钟，失败缓存 1 分钟。超过 6 小时的观测不使用。
- 未配置密钥、限流或 IQAir 无有效数据时，使用彩云 `aqi.usa` 或和风 `us-epa`。可通过 `airQuality.source` 核对实际来源。没有美标指数时隐藏卡片，演示模式会标明演示数据。PM2.5、PM10 和臭氧浓度另取自彩云或和风，来源与指数不同时单独标注。
- 色条按 [US AQI](https://www.airnow.gov/aqi/aqi-basics/) 的 0–500 刻度定位。0–50 优，51–100 中等，101–150 对敏感人群不健康，151–200 不健康，201–300 非常不健康，301 及以上危险。超过 500 仍显示实际指数。
- 主页面按城市坐标请求[和风实时天气预警](https://dev.qweather.com/docs/api/warning/weather-alert/)，与[彩云预警](https://docs.caiyunapp.com/weather-api/v2/v2.6/5-alert.html)合并去重。彩云缺少预警权限时仍可使用和风。若设置过和风 API 限制，需允许 `/weatheralert/v1/current/{latitude}/{longitude}`。
- 预警横幅显示来源、发布时间、预警正文和上游提供的防御指南。接口的 `alertSource` 可为 `qweather`、`caiyun`、`both` 或 `unavailable`。未获取到有效响应时不会标记为暂无预警。数据随主页面加载、手动刷新、返回前台更新，可能存在延迟，请以当地气象台发布为准。
- 彩云未配置、超时、HTTP 失败、返回异常或缺少关键预报时，自动改用和风实况、小时、每日、生活指数及预警。后续请求仍优先尝试彩云。单项和风数据失败时保留其余可用数据，常规天气两端都不可用时明确标出「演示模式」。
- 检查 `/api/weather?lat=31.23&lng=121.47` 的 `source`（`caiyun` / `qweather` / `demo`）和 `minutely.source`（`qweather` / `unavailable` / `demo`）。降水接口失败或缺少时间点时 `hasRain` 为 `null`，不代表无雨。
- 和风按项目实际用量计费，参见[官方价格](https://dev.qweather.com/docs/finance/pricing/)。常规主视图冷请求调用 2 次和风（缺少美标指数时可额外查询一次空气质量），全面切换时最多 7 次。降水和预警按两位小数经纬度在单实例内分别缓存 5 分钟，侧栏预取不请求这两项。建议为公开站点配置限流和用量提醒。请勿把密钥放在 `NEXT_PUBLIC_*`。
- 运行 `npm ci && npm test` 会先生成 vinext 构建产物，再用模拟上游测试 SSR 与 API 路由，不使用真实密钥。

此外，应用右上角「设置」弹窗支持临时在本地 `localStorage` 配置 Token（通过请求头 `x-caiyun-token` 转发给同源 `/api/weather` 代理）。

### 台风预警与 Weather Lab

当前城市的彩云或和风响应含生效中的台风预警时，主视图自动显示气旋卡片。按彩云预警代码 0100–0104 或和风事件代码 1001 识别，缺少代码时才匹配预警标题。下次天气数据更新且预警消失后，卡片随之移除。侧栏预取和演示模式不会查询 Google。无需额外密钥。

- 服务端在 2.4 秒限时内并行读取 [Google DeepMind Weather Lab](https://developers.google.com/weathernext/guides/weatherlab) 最近五个符合条件的 OPER 集合平均路径文件，不向 Google 传送城市坐标或密钥。实例内按 6 小时周期缓存，文件缺失时 5 分钟后可重试。
- 仅使用有效时刻已过去至少 1 小时的历史点（© Google LLC，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。按 WP 编号展示最新起报位置距城市 2,000 公里内的气旋，计算各次起报距离，并与最早一次模型对同一时刻的估计对比。距离变化不代表预警对象身份、当前实况或未来风险。
- 未来预测通过 Weather Lab 原站查看，可能需要登录 Google。数据不可用时保留预警原文和原站入口。请以当地气象台预警为准。参见 [Google 数据条款](https://storage.googleapis.com/weathernext-public/terms-of-use.pdf)。


## 双平台部署

### 1. Cloudflare Workers（默认推荐）

项目已由 `create-vinext-app` 配置好 `cloudflare.config.ts` 与 `@cloudflare/vite-plugin`：

```bash
# 1. 构建
npm run build

# 2. 在 Cloudflare 控制台或命令行设置服务端 Secret（不要提交到 Git）
npx cf workers secret put CAIYUN_TOKEN
npx cf workers secret put QWEATHER_API_HOST
npx cf workers secret put QWEATHER_API_KEY
# 可选
npx cf workers secret put IQAIR_API_KEY

# 3. 部署
npm run deploy
```

### 2. 腾讯云 EdgeOne Pages

仓库已内置 `edgeone.json` 与 `build:edgeone` 脚本（通过 `DEPLOY_TARGET=edgeone` 切换为通用 vinext SSR 构建）：

1. 在 EdgeOne Pages 控制台关联 `zephyr-roc/snap-weather` 仓库。
2. Node.js 版本建议选择 `22.21.1`。
3. 构建命令填写：`npm run build:edgeone`
4. 配置三个服务端变量 `CAIYUN_TOKEN`、`QWEATHER_API_HOST` 和 `QWEATHER_API_KEY`。如需启用 IQAir，在生产环境添加服务端变量 `IQAIR_API_KEY` 并重新部署。
5. 这是通用 vinext 构建，需由运行环境托管 `dist/client` 和 `dist/server`，仅上传静态目录无法运行 SSR 和 API。发布后请检查首页及 `/api/weather` 返回值。

## 目录结构

```text
snap-weather/
├── app/
│   ├── api/
│   │   ├── geocode/route.ts    # 城市搜索与逆地理编码代理
│   │   └── weather/route.ts    # 彩云天气 v2.6 服务端代理接口
│   ├── globals.css             # Liquid Glass 材质、弹簧动画、安全区适配
│   ├── layout.tsx              # PWA metadata 与 viewport-fit=cover
│   └── page.tsx                # SSR 首屏 Server Component
├── components/
│   ├── CitySidebar.tsx         # 桌面侧栏 / 手机弹簧抽屉
│   ├── DailyForecast.tsx       # 7 日预报与温度区间渐变条
│   ├── GlassCard.tsx           # 毛玻璃卡片（联动闪电光边）
│   ├── HourlyForecast.tsx      # 24–48h 横向吸附滚动预报
│   ├── InstallBanner.tsx       # PWA 安装引导条
│   ├── LifeIndexGrid.tsx       # 6 大生活建议指数 + 详情弹窗
│   ├── MetricsBento.tsx        # AQI、日出日落弧线、风向罗盘等 bento 卡片
│   ├── MinutelyChart.tsx       # 小米风格 2 小时分钟级降水 SVG 曲线
│   ├── SettingsModal.tsx       # Token、温度单位、演示场景与缓存清理
│   ├── SkyBackground.tsx       # Canvas 实时气象粒子与天空渐变
│   ├── WeatherApp.tsx          # 客户端交互容器与滚动折叠吸顶头部
│   └── WeatherIcon.tsx         # 1:1 iOS SF Symbols 风格彩色 SVG 图标
├── data/
│   ├── cities.ts               # 内置常用城市列表
│   └── mockWeather.ts          # 降水/晴朗/雷暴/飘雪 4 套演示场景
├── hooks/
│   └── useInstallPrompt.ts     # Chromium & iOS Safari 安装检测
├── lib/
│   ├── caiyun.ts               # 客户端请求封装（走同源 /api/weather）
│   ├── geocoding.ts            # 浏览器定位与搜索
│   ├── storage.ts              # localStorage 读写
│   ├── qweather.ts             # 和风短时降水及备用天气服务
│   └── weather-server.ts       # SSR 与 API 复用的彩云 v2.6 请求与解析
├── public/
│   ├── icons/                  # SVG / PNG-192 / PNG-512 / apple-touch-icon
│   ├── manifest.webmanifest
│   └── sw.js                   # Service Worker 离线缓存
├── cloudflare.config.ts        # Cloudflare Workers 部署配置
├── edgeone.json                # 腾讯云 EdgeOne Pages 部署配置
└── vite.config.ts              # vinext 双平台构建配置
```
