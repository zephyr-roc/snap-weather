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
  - **2 小时分钟级降水预测**：平滑 SVG 面积曲线、`现在 / 30分 / 1小时 / 1.5小时 / 2小时` 刻度、`小雨 / 中雨 / 大雨` 强度分层线与自然语言摘要。无降水时支持一键预览降水场景。
  - **6 大生活建议指数**：穿衣、感冒、洗车、运动、紫外线、舒适度，支持点击弹出详情建议。
- **全屏响应式 PWA**：
  - 支持 `manifest.webmanifest`、`display: standalone`、`apple-mobile-web-app-capable`、`viewport-fit=cover` 安全区适配、自定义 `sw.js` 离线缓存与 Chromium/iOS Safari 安装引导。
  - 手机端单列纵向卡片流 + 弹簧侧滑抽屉；桌面端固定毛玻璃侧栏 + 多列 bento 网格。

## 本地开发

> 环境要求：**Node.js >= 22**

```bash
npm install
cp .env.example .env.local
# 可选：在 .env.local 中填入 CAIYUN_TOKEN；留空将自动进入内置演示模式（默认展示 18 分钟后小雨场景）
npm run dev
```

访问 `http://localhost:3000`。

## 环境变量说明

| 变量名 | 作用域 | 说明 |
| --- | --- | --- |
| `CAIYUN_TOKEN` | 服务端（推荐） | 彩云天气 API v2.6 Token（在 [彩云天气开放平台](https://dashboard.caiyunapp.com/) 申请），仅服务端使用，不暴露给前端 |
| `NEXT_PUBLIC_CAIYUN_TOKEN` | 可选兜底 | 若平台仅提供公开变量时使用，一般不推荐 |
| `NEXT_PUBLIC_WEATHER_API_URL` | 可选 | 自定义天气代理地址，默认同源 `/api/weather` |

此外，应用右上角「设置」弹窗支持临时在本地 `localStorage` 配置 Token（通过请求头 `x-caiyun-token` 转发给同源 `/api/weather` 代理）。

## 双平台部署

### 1. Cloudflare Workers（默认推荐）

项目已由 `create-vinext-app` 配置好 `cloudflare.config.ts` 与 `@cloudflare/vite-plugin`：

```bash
# 1. 构建
npm run build

# 2. 在 Cloudflare 控制台或命令行设置服务端 Secret（不要提交到 Git）
npx cf workers secret put CAIYUN_TOKEN

# 3. 部署
npm run deploy
```

### 2. 腾讯云 EdgeOne Pages

仓库已内置 `edgeone.json` 与 `build:edgeone` 脚本（通过 `DEPLOY_TARGET=edgeone` 切换为通用 vinext SSR 构建）：

1. 在 EdgeOne Pages 控制台关联 `zephyr-roc/snap-weather` 仓库。
2. Node.js 版本选择 `22.x`。
3. 构建命令填写：`npm run build:edgeone`
4. 环境变量中添加：`CAIYUN_TOKEN`（你的彩云天气 Token）。
5. 触发部署即可同时托管静态资源（`public/sw.js`、`manifest.webmanifest`、图标）与 `/api/weather`、`/` SSR 路由。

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
│   └── weather-server.ts       # SSR 与 API 复用的彩云 v2.6 请求与解析
├── public/
│   ├── icons/                  # SVG / PNG-192 / PNG-512 / apple-touch-icon
│   ├── manifest.webmanifest
│   └── sw.js                   # Service Worker 离线缓存
├── cloudflare.config.ts        # Cloudflare Workers 部署配置
├── edgeone.json                # 腾讯云 EdgeOne Pages 部署配置
└── vite.config.ts              # vinext 双平台构建配置
```
