# 漫游志 CityTrip · Xiamen Loop Planner

**中文** ｜ [English below](#english)

厦门全市城市环线规划 Web 应用：选起点、定预算、挑偏好，生成一条能走回原点的小旅行。前端静态托管在 GitHub Pages；高德路线规划与周边地点搜索经 Cloudflare Worker 代理，Web 服务 Key 与安全密钥不进入前端（地图所需的公开 JS API Key 由 Worker 下发）。界面支持**中文 / English** 切换（默认中文）。

- 线上地址：<https://pastry2005.github.io/citytrip/>
- 当前版本：v1.2.3 · 2026-12 数据更新 · 中英双语

## 功能

- **中英双语**：顶栏右侧点 `EN` / `中文` 即可切换；选择记录在本机浏览器中，切换后停留在当前页面。
- 任意起点：当前位置、地图选点或地址搜索；10 个常用起点与 60 个内置保底点去重后共 62 个可直接选的出发点。
- 5 档时间预算：30 / 45 / 60 / 90 / 120 分钟，只算纯移动时间，停留由用户决定。
- 6 类偏好标签（亲水岸线 / 老城街巷 / 公园绿地 / 文艺小店 / 热门打卡 / 夜景）、步行 / 骑行 / 公交接驳混合方案。
- 路线多方案分批加载（每次 5 条），支持逐段改交通方式、重算用时、超预算提醒与补救建议。
- 详情页：高德 JS 地图（经 Worker 代理 `_AMapService`）、时间账本、推荐分拆分、一键复制全部途经点带去高德。
- 口径说明页：推荐分口径、时间口径、数据与安全，全部公开。
- 真实算路口径：步行/公交直接用高德 `duration` 四舍五入；骑行读取 `route.paths[0].rides` 的真实道路折线，并在高德用时上叠加 15% 城市通行缓冲与 1.5 分钟取还车时间，避免把理想骑行速度当成实际耗时。

## 候选点策略（三层）

1. **高德周边真实 POI（主）**：以起点为中心调用 `/v3/place/around`，`types=110000`（风景名胜/公园类），`sortrule=weight`，取 25 条；名称过滤掉学校、培训、公司、公寓等噪声，转成带标签、主题、热度的候选点。
2. **本地缓存（兜底）**：成功结果按坐标网格缓存到 `localStorage`（12 小时内直接用，7 天内可用，最多 12 条），高德不可用时先回退缓存。
3. **内置保底骨架（兜底）**：高德失败或结果不足时回退到覆盖厦门全市的 60 个内置候选点（岛内 33 + 岛外 27：集美 6、海沧 4、同安 8、翔安 9）。英文界面下内置点、标签、主题、界面文案均为英文；高德动态 POI 的专有名词与地址保留高德返回的中文原名。

> 内置点的“编辑精选指数”是编辑维护的 0–100 样本分，不是实时抓取；高德周边点的热度 = 高德评分 × 20（无评分按 68）。全站统一称“候选点”。

服务范围：厦门全市，`lng 117.87–118.43`，`lat 24.38–24.92`。

## 目录

```
citytrip/
├── index.html
├── manifest.webmanifest
├── css/app.css
├── js/
│   ├── app.js / ui.js / view.js / constants.js / config.js / i18n.js
│   ├── geo.js / engine.js / planner.js / store.js / amap.js / map.js / places.js
│   ├── data/anchors.js / data/cities/xiamen.js
│   └── pages/home.js / results.js / detail.js / method.js
├── worker/
│   ├── wrangler.toml
│   └── src/index.js
└── tests/
    ├── engine.test.mjs
    ├── i18n.test.mjs
    └── serve.mjs
```

## 本地开发

```bash
npm test        # 单元测试（引擎 / 候选点 / 双语数据）
npm start       # 本地静态预览 http://127.0.0.1:4173
```

## 双语实现说明

- `js/i18n.js`：默认中文，`localStorage` 键 `citytrip:lang` 记忆语言（`zh` / `en`）；切换后整页重载并保留当前路由。
- 内部逻辑键（标签、主题、交通方式、偏好）始终用中文规范值，只在展示层按语言取文案，因此评分、草稿和方案快照不受语言影响。
- 城市包 `js/data/cities/xiamen.js` 为 60 个内置点、10 个常用起点、6 个标签、8 个主题提供 `*En` 英文字段与 `tagLabels` 映射；新增城市时可照此格式提供英文。
- 路线标题与描述在引擎中同时生成中文 `title`/`desc` 与英文 `titleEn`/`descEn`。
- 本地草稿保留起点的中英文名称，切换语言后输入框会自动显示当前语言的地名（手动输入的文本保持原样）。

## Cloudflare Worker

- Worker 名称：`citytrip-amap-proxy`，地址 `https://citytrip-amap-proxy.pastry2005.workers.dev`
- Pages 中转入口（主）：`https://citytrip-amap-proxy.pages.dev`，只做无状态转发到 Worker，不保存任何密钥
- 高可用策略：前端启动时并行探测 Pages 与 Worker 两个公开入口，采用最先可用的一个；运行中某个入口断开会自动切换，全部不可用时才进入演示模式，并会在网络恢复后自动重试
- Worker 部署：在 `worker/` 目录运行 `npx wrangler deploy`
- Pages 部署：在 `worker/pages/` 目录运行 `npx wrangler pages deploy . --project-name citytrip-amap-proxy --branch main`
- 环境变量：`ALLOWED_ORIGINS`（含 `https://pastry2005.github.io,http://localhost:4173,http://127.0.0.1:4173`）、`RATE_LIMIT_PER_MIN=180`
- Secrets（已配置，不要写入仓库或前端）：`AMAP_WEB_KEY`（高德 Web 服务 Key）、`AMAP_JS_KEY`（高德 Web 端 JS API Key）、`AMAP_JSCODE`（JS API 安全密钥）
- `/api/amap/*` 白名单 6 条：`walking`、`riding`、`transit/integrated`、`inputtips`、`regeo`、`place/around`
- `/api/config` 只下发可公开的 JS API Key 与开关状态，不下发 Web 服务 Key 与安全密钥。

### Secrets 配置方式（已完成，供重建时参考）

```bash
# 在 worker/ 目录执行；secrets.json 用完即删，不要提交
npx wrangler secret bulk secrets.json
```

`secrets.json` 包含三个键：`AMAP_WEB_KEY`、`AMAP_JS_KEY`、`AMAP_JSCODE`。

## 测试覆盖

`tests/engine.test.mjs` 共 8 项：厦门数据完整性（60 个锚点、62 个出发点、10 个常用起点）、路线生成与评分、偏好影响、会话与快照、时间账本、高德 URI 与途经点文本、周边 POI 转换（噪声过滤与标签映射）、动态候选生成。
`tests/i18n.test.mjs` 覆盖中英文数据完整性、英文起点解析与搜索、英文路线标题/描述、英文展示字段与时间格式。

---

<a id="english"></a>
## English

CityTrip is a citywide loop planner for Xiamen: pick a start, set a time budget and preferences, and get a small outing that loops back to where you began. The frontend is static and hosted on GitHub Pages; AMap routing and nearby-place search go through a Cloudflare Worker, so the Web Service key and security secret never reach the frontend (only the public JS API key needed for the map is delivered by the Worker). The interface is **bilingual Chinese / English**, with Chinese as the default.

- Live: <https://pastry2005.github.io/citytrip/>
- Version: v1.2.3 · data updated 2026-12 · Chinese & English

### Features

- **Bilingual UI**: tap `EN` / `中文` on the right of the header to switch. Your choice is stored in this browser, and switching keeps you on the same page.
- **Any start**: current location, a map pin or address search; 62 selectable starting points (10 quick-start chips plus the built-in stops, deduplicated).
- **5 time budgets**: 30 / 45 / 60 / 90 / 120 minutes of pure travel time — dwell time is up to you.
- **6 preference tags** (Waterfront / Old Town Alleys / Parks & Green / Indie Spots / Must-See / Night Views) and a mix of walking, cycling and bus-hop routes.
- **Routes loaded in batches** (5 at a time), with per-leg mode switching, recalculated times, over-budget warnings and remedies.
- **Detail page**: AMap JS map (via the Worker `_AMapService` proxy), time ledger, score breakdown, and one-tap copy of all waypoints into AMap.
- **Method page**: scoring method, time method, data & security — all in the open.
- **Real-routing notes**: walking and transit use AMap `duration` rounded to minutes; cycling reads the real road polylines from `route.paths[0].rides` and adds a 15% urban buffer plus 1.5 min to unlock and dock, so the ideal AMap riding pace does not understate actual travel time.

### Three-layer candidate strategy

1. **Real nearby AMap POIs (primary)**: calls `/v3/place/around` around your start with `types=110000` (scenic spots / parks) and `sortrule=weight`, taking 25 results; filters out noise such as schools, training centres, companies and apartments, then tags each place with theme and popularity.
2. **Local cache (fallback)**: successful results are cached in `localStorage` by coordinate grid (used directly within 12 hours, valid for 7 days, up to 12 entries); when AMap is unavailable the cache is used first.
3. **Built-in fallback skeleton (last resort)**: if AMap fails or returns too few places, the app falls back to 60 built-in stops covering all of Xiamen (33 on the island + 27 off-island: 6 Jimei, 4 Haicang, 8 Tong'an, 9 Xiang'an). In English mode, built-in stops, tags, themes and UI copy are English; dynamic AMap POI proper names and addresses keep the original Chinese returned by AMap.

> The “Editor's Picks Index” for built-in stops is an editorially maintained 0–100 sample score, not live data; popularity for nearby AMap POIs = AMap rating × 20 (68 when no rating). Throughout the app these are called “stops” / “候选点”.

Service area: all of Xiamen, `lng 117.87–118.43`, `lat 24.38–24.92`.

### Bilingual notes

- `js/i18n.js`: Chinese by default; the language (`zh` / `en`) is remembered in `localStorage` under `citytrip:lang`. Switching reloads the page and keeps the current route.
- Internal keys (tags, themes, transport modes, preferences) always stay in their canonical Chinese values; only display text is localized, so scoring, drafts and route snapshots are unaffected by language.
- The city pack `js/data/cities/xiamen.js` provides `*En` fields for all 60 built-in stops, 10 quick starts, 6 tags and 8 themes, plus a `tagLabels` map. New cities can follow the same shape.
- The engine generates both Chinese `title`/`desc` and English `titleEn`/`descEn` for every route.
- Local drafts keep both Chinese and English start names, so after switching language the input shows the place name in the current language (text you typed yourself is left as is).

### Cloudflare Worker

- Worker name: `citytrip-amap-proxy`, URL `https://citytrip-amap-proxy.pastry2005.workers.dev`
- Pages relay entry (primary): `https://citytrip-amap-proxy.pages.dev` — a stateless relay to the Worker that stores no secrets
- High-availability strategy: on startup the app probes the public Pages and Worker entries in parallel and uses the first healthy one; if the active entry fails mid-session it switches automatically, and it only falls back to demo mode when both fail, retrying after network recovery
- Worker deploy: run `npx wrangler deploy` inside `worker/`
- Pages deploy: run `npx wrangler pages deploy . --project-name citytrip-amap-proxy --branch main` inside `worker/pages/`
- Vars: `ALLOWED_ORIGINS` (includes `https://pastry2005.github.io,http://localhost:4173,http://127.0.0.1:4173`), `RATE_LIMIT_PER_MIN=180`
- Secrets (already configured — never commit them or put them in the frontend): `AMAP_WEB_KEY` (AMap Web Service key), `AMAP_JS_KEY` (AMap JS API key), `AMAP_JSCODE` (JS API security key)
- `/api/amap/*` whitelist of 6 routes: `walking`, `riding`, `transit/integrated`, `inputtips`, `regeo`, `place/around`
- `/api/config` only returns the public JS API key and enabled flags — never the Web Service key or security key.

### Tests

`tests/engine.test.mjs` has 8 tests covering Xiamen data integrity (60 anchors, 62 starting points, 10 quick starts), route generation and scoring, preference impact, sessions and snapshots, the time ledger, AMap URI and waypoint text, nearby POI normalisation (noise filtering and tag mapping) and dynamic candidates. `tests/i18n.test.mjs` covers Chinese/English data completeness, English start resolution and search, English route titles/descriptions, English view fields and time formatting.
