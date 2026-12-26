# 漫游志 CityTrip · 厦门城市环线规划（Web 版）

不去赶路，去城里绕一圈。

选一个起点、定好想走多久、挑几个偏好关键词，CityTrip 会把厦门岛内的落脚点串成一条能回到原点的环线：先按纯移动时间筛选方案，再给你逐段改交通方式、超预算补救、一键带全部途经点去高德的能力。

> 本仓库是原微信小程序 MVP 的响应式 Web 重写版。**线上站点：<https://pastry2005.github.io/citytrip/>**
> 微信小程序版本不再维护；旧小程序、旧高德小程序 Key 的停用清单见文末。

---

## 怎么用

1. 打开线上站点（手机、平板、电脑浏览器均可）。
2. 起点：输入任意地址 / 在常用起点里选 / 用当前位置 / 地图选点（真实地址搜索与选点需要高德服务配置，见下）。
3. 选时间预算（30 / 45 / 60 / 90 / 120 分钟）与偏好标签（6 类），点「生成环线方案」。
4. 在候选页看 2 列方案（第一条为主推跨列卡片），一次加载 5 条，可继续加载更多。
5. 进入方案详情：地图、时间账本、分段交通切换、超预算补救、推荐分拆解、落脚点清单、一键复制全部途经点 / 打开高德。

**时间口径**：预算只算纯移动（步行 / 骑行 / 公交接驳），不含停留；「推荐分」按 5 个公开维度加权：偏好 35%、热度 25%、时间利用 20%、顺路 10%、行程丰富 10%。页内「口径说明」可查看完整公式。

### 两种运行状态

| 状态 | 触发条件 | 表现 |
|---|---|---|
| **演示模式（默认兜底）** | 未配置高德 Key，或代理暂时连不上 | 路线用「直线距离 × 绕行系数 ÷ 均速」估算；地图为自绘示意曲线；页面明确标注「演示模式」 |
| **高德模式** | 代理已配置 `AMAP_WEB_KEY` + `AMAP_JS_KEY` + `AMAP_JSCODE` | 路线 / 输入提示 / 逆地理编码走高德 Web 服务 API；地图用高德 JS API 2.0；JS 安全密钥 `jscode` 只在代理端附加，**不下发到前端** |

无论哪种状态，核心闭环（选起点 → 生成方案 → 详情 → 改交通 → 导出 / 复制）都可用。

---

## 架构

```
GitHub Pages（静态前端：HTML / CSS / ES Modules）
        │  fetch（仅允许来源白名单 + 路径白名单）
        ▼
Cloudflare Worker（高德 API 代理，免费套餐）
  ├─ GET /api/config          告诉前端：服务是否可用、可公开的 JS API Key
  ├─ GET /api/amap/v3/...     Web 服务 API：步行 / 骑行 / 公交 / 输入提示 / 逆地理
  └─ GET /_AMapService/...    高德 JS API 2.0 的 serviceHost 代理，自动附加 jscode
        │
        ▼
restapi.amap.com / webapi.amap.com
```

- 前端仓库与源码里**不写任何高德密钥**；Worker 代码在 `worker/src/index.js`。
- Worker 只放行 5 个高德接口路径：`/v3/direction/walking`、`/v3/direction/riding`、`/v3/direction/transit/integrated`、`/v3/assistant/inputtips`、`/v3/geocode/regeo`。
- Worker 端带来源白名单、按 IP 限流（默认 180 次/分钟）、Cache API 缓存（步行/骑行 30 分钟、公交 10 分钟、输入提示 1 天、逆地理 7 天）。
- 前端不直接访问 `restapi.amap.com`；`js/amap.js` 遇到代理失败或未配置时自动退回演示模式，不会白屏报错。

### 目录

```
index.html                  SPA 壳（hash 路由：#/、#/results、#/detail/<uid>、#/method/score|time）
manifest.webmanifest        PWA manifest
assets/favicon.svg          图标
css/app.css                 暖纸 / 墨绿 / 珊瑚橙响应式样式
js/config.js                cityId、version、workerBase（唯一需要按部署改的配置）
js/constants.js             预算档位、标签、维度权重、交通偏好、功能开关
js/geo.js                   经纬度 / 距离 / 均速公式
js/data/cities/xiamen.js    厦门 33 个落脚点、6 个常用起点、服务边界
js/data/anchors.js          多城市注册表与标签 / 起点汇总
js/engine.js                候选生成、推荐分、时间账本、超预算补救
js/amap.js                  高德代理适配层（配置、队列、超时、缓存、解析）
js/planner.js               方案会话（分批产出、快照恢复、分段改交通、高德 URI）
js/store.js                 草稿 / pending / 方案快照的浏览器本地存储
js/map.js                   高德 JS API 2.0 地图与降级 SVG 示意地图
js/view.js / js/ui.js       ViewModel 与 UI 小工具
js/pages/*.js               首页 / 候选 / 详情 / 口径说明
worker/src/index.js         Cloudflare Worker 代理
worker/wrangler.toml        Worker 配置（名称、来源白名单、限流）
tests/engine.test.mjs       逻辑回归测试（node --test）
tests/serve.mjs             本地预览静态服务器
```

---

## 本地运行

需要 Node.js 18+（开发时使用 Node 22）。

```powershell
cd citytrip-web
npm start          # 打开 http://localhost:4173/
npm test           # 6 项逻辑回归测试
```

在 `js/config.js` 里把 `workerBase` 设为 `http://localhost:8787` 可在本地联调 Worker：

```powershell
cd worker
npx wrangler@latest dev --local
```

---

## 部署与配置

### 1）GitHub Pages（前端）

仓库 `Pastry2005/citytrip` → Settings → Pages → Source 选 `main` 分支根目录（`/`）。
发布后访问：<https://pastry2005.github.io/citytrip/>。

### 2）Cloudflare Worker（高德代理）

已部署的 Worker：`https://citytrip-amap-proxy.pastry2005.workers.dev`（`worker/wrangler.toml` 的 `ALLOWED_ORIGINS` 已包含 `https://pastry2005.github.io`）。

```powershell
cd worker
npx wrangler@latest deploy
```

在高德开放平台创建 3 个凭据（缺一不可，全部放 Worker Secret，不要提交到仓库）：

| Secret 名 | 高德平台类型 | 用途 | 高德控制台配置 |
|---|---|---|---|
| `AMAP_WEB_KEY` | **Web 服务** Key | Worker 调用路线 / 输入提示 / 逆地理 | 可设 IP 白名单（不设也能用，只在服务端） |
| `AMAP_JS_KEY` | **Web 端（JS API）** Key | 浏览器加载高德地图 JS API | **必须配置域名白名单**：`pastry2005.github.io` |
| `AMAP_JSCODE` | 与 `AMAP_JS_KEY` 配套的**安全密钥 jscode** | Worker 走 `/_AMapService/*` 时自动附加 | 与 JS API Key 同应用 |

写入 Secret：

```powershell
cd worker
npx wrangler@latest secret put AMAP_WEB_KEY
npx wrangler@latest secret put AMAP_JS_KEY
npx wrangler@latest secret put AMAP_JSCODE
```

验证：

```powershell
# 应返回 serviceConfigured/mapConfigured 均为 true（不带任何密钥）
curl -H "Origin: https://pastry2005.github.io" https://citytrip-amap-proxy.pastry2005.workers.dev/api/config
```

> **中国大陆访问提醒**：`*.workers.dev` 默认域名在部分大陆网络下会被污染 / TLS 握手失败，此时前端会自动退回演示模式。要稳定使用高德模式，建议给 Worker 绑定一个自有域名：把域名接入 Cloudflare（免费套餐即可），在 `wrangler.toml` 增加 `routes = [{ pattern = "api.你的域名", custom_domain = true }]` 并重新部署，然后同步修改 `js/config.js` 的 `workerBase` 和 Worker 的 `ALLOWED_ORIGINS`（若前端仍走 GitHub Pages，origin 不变）。前端是纯静态页面，绑定域名后只需改这两处、不需要备案。

### 3）更新城市数据

- 改厦门数据：`js/data/cities/xiamen.js`（`anchors` 为落脚点，`startSuggestions` 为常用起点，`serviceBounds` 为岛内边界）。
- 新增城市：复制 `xiamen.js` 结构，在 `js/data/cities/index.js` 注册，并修改 `js/config.js` 的 `cityId`。

---

## 与原微信小程序 MVP 的差异

| 模块 | 小程序 MVP | Web 版 |
|---|---|---|
| 运行环境 | 微信小程序 + `amap-wx` | 任意现代浏览器（响应式，同一份代码适配手机与电脑） |
| 地图 | 小程序 `<map>` 组件 | 高德 JS API 2.0；无 Key 时降级为 SVG 示意地图 |
| 接口调用 | 小程序 `wx.request` | `fetch` → Cloudflare Worker 代理（密钥不进前端） |
| 本地存储 | `wx.setStorageSync` | `localStorage` / `sessionStorage`（草稿、pending、方案快照） |
| 路线引擎 | `utils/engine.js`、`planner.js`、`geo.js` | 逐行移植为 ES Modules，口径、权重、演示公式保持一致 |
| 页面 | index / results / detail / method | hash 路由 SPA：`#/`、`#/results`、`#/detail/<uid>`、`#/method/score|time` |

原小程序工程仍保留在上一级目录 `漫游志小程序-MVP-v0.4.1` 只读备查；本仓库仅包含 Web 版与 Worker。

---

## 上线后可以停用 / 注销的旧资源（仅提醒，不代为操作）

不再维护小程序后，以下旧资源可按需自行处理：

- 高德开放平台里的**旧微信小程序 Key**（旧小程序用的是仅微信小程序服务的 Key；Web 版不复用，待确认 Web 版稳定后可在高德控制台删除/禁用）。
- 微信公众平台里的 `wx.chooseLocation` 接口申请（审核中/已通过都可撤回或不再使用）。
- 微信小程序**备案**流程（若尚未完成核验，可停止后续步骤）。
- 微信小程序账号 `漫游志 CityTrip` 与认证流程（若彻底不做小程序了，可按平台流程注销；注销前确认没有需要保留的代码/数据）。
- Cloudflare：仅使用 Workers Free 免费套餐，无付款方式、无自动扣费；如将来完全不用 Worker，可在 Cloudflare 控制台删除 `citytrip-amap-proxy`。
