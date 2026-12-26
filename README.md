# 漫游志 CityTrip

厦门全市城市环线规划 Web 应用：选起点、定预算、挑偏好，生成一条能走回原点的小旅行。前端静态托管在 GitHub Pages，高德路线规划与周边地点搜索通过 Cloudflare Worker 代理，密钥不进入前端。

- 线上地址：<https://pastry2005.github.io/citytrip/>
- 当前版本：v1.1.0 · 2026-12-27 数据更新

## 功能

- 任意起点：当前位置、地图选点、地址搜索、10 个常用起点或 62 个快捷出发点（已去重）。
- 5 档时间预算：30 / 45 / 60 / 90 / 120 分钟，只算纯移动时间，停留由用户决定。
- 15 类偏好标签、步行 / 骑行 / 公交接驳混合方案。
- 路线多方案分批加载（每次 5 条），支持逐段改交通方式、重算用时、超预算提醒与补救建议。
- 详情页：高德 JS 地图（经 Worker 代理 `_AMapService`）、时间账本、推荐分拆分、一键复制全部途经点带去高德。
- 口径说明页：推荐分口径、时间口径、数据与安全，全部公开。

## 候选点策略（三层）

1. **高德周边真实 POI（主）**：以起点为中心调用 `/v3/place/around`，`types=110000`（风景名胜/公园类），`sortrule=weight`，取 25 条；名称过滤掉学校、培训、公司、公寓等噪声，转成带标签、主题、热度的候选点。
2. **本地缓存（兜底）**：成功结果按坐标网格缓存到 `localStorage`（12 小时内直接用，7 天内可用，最多 12 条），高德不可用时先回退缓存。
3. **内置保底骨架（兜底）**：高德失败或结果不足时回退到覆盖厦门全市的 60 个内置候选点（岛内 33 + 岛外 27：集美 6、海沧 4、同安 8、翔安 9）。

> 内置点的“编辑精选指数”是编辑维护的 0–100 样本分，不是实时抓取；高德周边点的热度 = 高德评分 × 20（无评分按 68）。全站统一称“候选点”，不再使用旧称“落脚点”。

服务范围：厦门全市，`lng 117.87–118.43`，`lat 24.38–24.92`。

## 目录

```
citytrip-web/
├── index.html
├── manifest.webmanifest
├── css/app.css
├── js/
│   ├── app.js / router.js / ui.js / view.js / constants.js / config.js
│   ├── geo.js / engine.js / planner.js / store.js / amap.js / map.js / places.js
│   ├── data/anchors.js / data/cities/xiamen.js
│   └── pages/home.js / results.js / detail.js / method.js
├── worker/
│   ├── wrangler.toml
│   └── src/index.js
└── tests/
    ├── engine.test.mjs
    └── serve.mjs
```

## 本地开发

```powershell
npm test        # 8 项引擎/候选点/路线测试
npm start       # 本地静态预览 http://127.0.0.1:4173
```

## Cloudflare Worker

- Worker 名称：`citytrip-amap-proxy`，地址 `https://citytrip-amap-proxy.pastry2005.workers.dev`
- 部署：在 `worker/` 目录运行 `npx wrangler deploy`
- 环境变量：`ALLOWED_ORIGINS`（含 `https://pastry2005.github.io,http://localhost:4173,http://127.0.0.1:4173`）、`RATE_LIMIT_PER_MIN=180`
- Secrets（已配置，不要写入仓库或前端）：`AMAP_WEB_KEY`（高德 Web 服务 Key）、`AMAP_JS_KEY`（高德 Web 端 JS API Key）、`AMAP_JSCODE`（JS API 安全密钥）
- `/api/amap/*` 白名单 6 条：`walking`、`riding`、`transit/integrated`、`inputtips`、`regeo`、`place/around`
- `/api/config` 只下发可公开的 JS API Key 与开关状态，不下发 Web 服务 Key 与安全密钥。

### Secrets 配置方式（已完成，供重建时参考）

```powershell
# 在 worker/ 目录执行；secrets.json 用完即删，不要提交
npx wrangler secret bulk secrets.json
```

`secrets.json` 包含三个键：`AMAP_WEB_KEY`、`AMAP_JS_KEY`、`AMAP_JSCODE`。

## 测试覆盖

`tests/engine.test.mjs` 共 8 项：厦门数据完整性（60 个锚点、62 个出发点、10 个常用起点）、路线生成与评分、顺路程度、偏好影响、分段改交通与超预算补救、周边 POI 转换（噪声过滤与标签映射）、动态候选生成、三层来源合并。
