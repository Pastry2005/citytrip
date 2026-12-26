/** 口径说明：推荐分口径 + 时间口径 + 数据与安全 */
import { CITY, ANCHORS, START_SUGGESTIONS, inServiceArea } from '../data/anchors.js';
import {
  SCORE_DIMENSIONS, SCORE_DETAILS, TIME_MODES
} from '../constants.js';
import { DATA_META } from '../config.js';
import {
  esc, icon, modeInfo
} from '../ui.js';
import { L, isEn, plural } from '../i18n.js';

export function renderMethod(root, tab) {
  const activeTab = tab === 'time' ? 'time' : 'score';
  const mode = modeInfo();

  const weightBars = SCORE_DIMENSIONS.map(d => `
    <div class="weight-row">
      <span class="weight-label">${esc(d.label)}</span>
      <span class="weight-track"><i style="width:${d.weight * 2.4}%"></i></span>
      <strong>${d.weight}%</strong>
    </div>`).join('');

  const scoreDetails = SCORE_DETAILS.map(d => `
    <article class="card method-detail-card">
      <div class="method-detail-head">
        <div>
          <span class="method-index">${esc(d.name)}</span>
          <h2>${esc(d.formula)}</h2>
        </div>
        <span class="weight-pill">${L('权重', 'Weight')} ${esc(d.weight)}</span>
      </div>
      <p><strong>${L('怎么算', 'How it works')}</strong>${esc(d.how)}</p>
      <p><strong>${L('为什么', 'Why')}</strong>${esc(d.why)}</p>
    </article>`).join('');

  const timeFormulaRows = TIME_MODES.map(t => `
    <div class="time-formula-row">
      <span class="mode-pill" style="border-color:${esc(t.color)};color:${esc(t.color)}">${esc(t.mode)}</span>
      <div><strong>${esc(t.formula)}</strong><small>${esc(t.note)}</small></div>
    </div>`).join('');

  const scoreTab = `
    <section class="card method-hero-card">
      <div class="card-head-row">
        <div>
          <p class="section-kicker">${L('推荐分', 'Score')}</p>
          <h2>${L('5 个维度，权重公开', '5 dimensions, weights in the open')}</h2>
        </div>
        <span class="mini-note">${L('用于同一轮候选排序', 'Used to rank candidates in the same round')}</span>
      </div>
      <div class="weight-chart">${weightBars}</div>
      <div class="formula-line">${L(
        '总分 = 0.35×偏好匹配 + 0.25×地点热度 + 0.20×时间利用 + 0.10×顺路程度 + 0.10×行程丰富',
        'Total = 0.35×Preference match + 0.25×Place popularity + 0.20×Time use + 0.10×Loop flow + 0.10×Trip richness'
      )}</div>
      <p class="method-note">${L(
        '每个分项先取 0–100 的整数，加权后四舍五入取整。推荐分只用于同一轮候选中排序，<strong>不是概率</strong>，也不代表实际游玩质量；同分时按热度、用时、字典序依次比较。',
        'Each sub-score is first taken as an integer from 0–100; the weighted total is rounded to the nearest integer. The score is only used to rank candidates within the same round — <strong>it is not a probability</strong>, nor does it represent actual trip quality. Ties are broken by popularity, travel time, then alphabetical order.'
      )}</p>
    </section>
    <div class="method-card-grid">${scoreDetails}</div>
    <section class="card method-callout">
      <span class="callout-mark">${icon('info', 20)}</span>
      <div>
        <h3>${L(`关于「${esc(DATA_META.heatLabel)}」`, `About the “${esc(DATA_META.heatLabel)}”`)}</h3>
        <p>${esc(DATA_META.disclaimer)} ${L('内置候选点的 4 个信号是编辑维护的 0–100 样本分；高德周边真实地点用高德评分 × 20 换算成热度参与推荐分计算。', 'For built-in stops, the 4 signals are editorially maintained 0–100 sample scores. Nearby real AMap places use AMap rating × 20 as their popularity in the score.')}</p>
      </div>
    </section>`;

  const timeTab = `
    <section class="status-banner status-${mode.kind}">
      <div class="status-main">
        <span class="status-dot"></span>
        <div>
          <strong>${L(`当前：${esc(mode.label)}`, `Current: ${esc(mode.label)}`)}</strong>
          <p>${esc(mode.live
            ? L('路线用时取自高德路线规划；遇到网络或额度异常时，个别分段会自动回退到下方演示公式并标注。', 'Leg times come from AMap route planning. If the network or quota misbehaves, individual legs fall back to the demo formula below and are marked as estimates.')
            : L('当前网络无法连接任一高德代理入口，或高德路线服务尚未配置：所有路线用时暂按下方演示公式估算。恢复网络或配置好代理与高德 Key 后会自动切换为高德算路。', 'The network cannot reach any AMap proxy entry, or the AMap routing service is not configured yet: all leg times currently use the demo formula below. Once the network is available or the proxy and AMap keys are set up, it switches to AMap routing automatically.'))}</p>
        </div>
      </div>
    </section>

    <div class="method-two-col">
      <section class="card method-hero-card">
        <p class="section-kicker">${L('高德模式', 'AMap mode')}</p>
        <h2>${L('真实算路怎么走', 'How real routing works')}</h2>
        <ol class="step-list">
          <li><span class="step-n">1</span><div><strong>${L('先筛候选', 'Filter candidates first')}</strong><p>${L('先用起点周边的高德真实地点，再按直线距离 × 绕行系数 × 均速筛掉明显超出预算的组合，减少路线规划请求次数。', 'Start with real AMap places near your start, then use straight-line distance × detour factor × average speed to drop combinations clearly over budget — cutting the number of routing requests.')}</p></div></li>
          <li><span class="step-n">2</span><div><strong>${L('逐段请高德算路', 'Route each leg with AMap')}</strong><p>${L('步行用 <code>v3/direction/walking</code>，骑行用 <code>v3/direction/riding</code>，公交用 <code>v3/direction/transit/integrated</code>；前端并行探测 Pages 主入口与 Worker 备用入口，自动选最先可用的一个并由代理附加 Web 服务 Key。', 'Walking uses <code>v3/direction/walking</code>, cycling uses <code>v3/direction/riding</code>, transit uses <code>v3/direction/transit/integrated</code>. The app probes the Pages primary entry and Worker backup entry in parallel, uses the first healthy one, and the proxy attaches the Web Service key.')}</p></div></li>
          <li><span class="step-n">3</span><div><strong>${L('用时与距离取高德返回值', 'Take time and distance from AMap')}</strong><p>${L('每段先取高德 <code>duration</code>（秒）：步行/公交四舍五入到分钟；骑行先乘 1.15 的城市通行缓冲，再加 1.5 分钟取还车。距离取高德 <code>distance</code>（米），各段相加得到纯移动时间。', 'Each leg starts from AMap <code>duration</code> (seconds): walking and transit are rounded to minutes; cycling is first multiplied by a 1.15 urban buffer, then 1.5 min is added for unlocking and docking. Distance comes from AMap <code>distance</code> (metres); summing all legs gives the pure travel time.')}</p></div></li>
          <li><span class="step-n">4</span><div><strong>${L('超预算的候选不展示', 'Over-budget candidates are hidden')}</strong><p>${L('如果高德实际用时让某条候选超过预算，整条跳过；同批候选按真实用时重新计算推荐分后排序。', 'If real AMap times push a candidate over budget, the whole route is skipped. The batch is re-scored with real travel times and sorted again.')}</p></div></li>
          <li><span class="step-n">5</span><div><strong>${L('失败就退回估算并标注', 'Failures fall back and are labelled')}</strong><p>${L('某段请求超时、超限或没有合法路径时，该段用演示公式估算，来源改为「含估算用时」，不会悄悄冒充高德结果。', 'If a leg times out, hits a limit or has no valid path, it is estimated with the demo formula and the source is marked "Includes estimates" — it never quietly poses as AMap data.')}</p></div></li>
        </ol>
      </section>

      <section class="card method-hero-card">
        <p class="section-kicker">${L('演示模式 / 回退公式', 'Demo mode / fallback formula')}</p>
        <h2>${L('只算纯移动时间', 'Pure travel time only')}</h2>
        <div class="time-formulas">${timeFormulaRows}</div>
        <ul class="method-bullets">
          <li><strong>${L('绕行系数：', 'Detour factor: ')}</strong>${L('步行 1.26、骑行 1.18、公交 1.28，把直线距离换算成更接近道路的距离。', 'walk 1.26, bike 1.18, transit 1.28 — turns straight-line distance into something closer to road distance.')}</li>
          <li><strong>${L('均速：', 'Average speed: ')}</strong>${L('步行 4.5 km/h、骑行 13 km/h、公交 19 km/h（含平均候车与接驳）。', 'walk 4.5 km/h, bike 13 km/h, transit 19 km/h (including average wait and access).')}</li>
          <li><strong>${L('最短时长：', 'Minimum time: ')}</strong>${L('每段至少 1 分钟；骑行加 1.5 分钟取还车，公交加 7.5 分钟候车接驳。', 'At least 1 min per leg; cycling adds 1.5 min to unlock and dock, transit adds 7.5 min for wait and access.')}</li>
          <li><strong>${L('预算：', 'Budget: ')}</strong>${L('只算纯移动，不含停留；预算减纯移动剩下的时间全归你安排停留。', 'Pure travel only, no stops. Whatever is left after subtracting travel from the budget is yours to spend lingering.')}</li>
        </ul>
      </section>
    </div>

    <section class="card method-callout">
      <span class="callout-mark">${icon('info', 20)}</span>
      <div>
        <h3>${L('为什么高德地图 / 高德 App 的用时可能与此处略有差异？', 'Why might AMap or the AMap app show slightly different times?')}</h3>
        <p>${L('这里的高德用时来自路线规划接口返回的当次估算：步行、骑行通常是静态估计，公交会受班次和等车影响；高德 App 导航时还会按实时路况、红绿灯和实时班次重新计算。导入高德后如果顺序或用时变化，以高德 App 的导航结果为准。', 'AMap times here come from the estimate returned by the routing API for that call: walking and cycling are usually static estimates, and transit depends on schedules and waiting. The AMap app also recalculates for live traffic, lights and real-time schedules. If the order or times change after importing into AMap, trust the navigation result in the AMap app.')}</p>
      </div>
    </section>

    <section class="card method-hero-card">
      <p class="section-kicker">${L('数据与安全', 'Data & security')}</p>
      <h2>${L('密钥放在哪，数据存在哪', 'Where keys and data live')}</h2>
      <div class="security-grid">
        <div>
          <h3>${L('高德密钥', 'AMap keys')}</h3>
          <p>${L('高德 Web 服务 Key 与 JS API 安全密钥 <code>jscode</code> 只保存在 Cloudflare Worker 的环境变量里，不出现在网页源码和公开仓库。前端并行探测 Pages 主入口和 Worker 备用入口；Pages 只做无状态转发，不保存密钥。高德 JS API Key 由代理在运行时下发给本站，并受高德域名白名单限制；地图服务请求通过 <code>window._AMapSecurityConfig.serviceHost</code> 走当前代理，由代理附加 <code>jscode</code>。', 'The AMap Web Service key and the JS API security key <code>jscode</code> live only in Cloudflare Worker environment variables — never in the page source or the public repo. The app probes a Pages primary entry and a Worker backup entry in parallel; Pages is a stateless relay with no secrets. The AMap JS API key is delivered to this site by the active proxy at runtime and is restricted by AMap\'s domain whitelist. Map service requests go through the active proxy via <code>window._AMapSecurityConfig.serviceHost</code>, which attaches <code>jscode</code>.')}</p>
        </div>
        <div>
          <h3>${L('本地进度', 'Local data')}</h3>
          <p>${L('起点草稿保存在浏览器 <code>localStorage</code>，本轮方案保存在 <code>sessionStorage</code>；没有账号、没有服务端数据库，也不会把位置历史写到服务器。周边搜索与算路请求会经当前可用的 Cloudflare 代理入口发送给高德，并做来源白名单、路径白名单与短期缓存。', 'Your start draft lives in the browser\'s <code>localStorage</code> and the current round\'s routes in <code>sessionStorage</code>. There is no account and no server database, and location history is never written to a server. Nearby search and routing requests go to AMap through the active Cloudflare proxy entry, with origin whitelisting, path whitelisting and short-lived caching.')}</p>
        </div>
        <div>
          <h3>${L('当前范围', 'Current coverage')}</h3>
          <p>${esc(CITY.coverageText)} ${L('正常会以你的起点为中心拉取高德周边真实地点，失败或结果不足时回退到覆盖厦门全市的内置保底点。当前只支持回到起点的环线，起终点单程模式尚未开放。', 'Nearby real places are normally fetched around your start; if that fails or returns too few, it falls back to built-in stops across Xiamen. Only loops returning to the start are supported — one-way trips are not open yet.')}</p>
        </div>
        <div>
          <h3>${L('版本与数据', 'Version & data')}</h3>
          <p>${L(
            `${esc(DATA_META.edition)} · 更新于 ${esc(DATA_META.updatedAt)}；${ANCHORS.length} 个内置保底候选点、${START_SUGGESTIONS.length} 个常用起点。内置点热度为编辑样本分，高德周边点使用高德评分，非实时抓取。`,
            `${esc(DATA_META.edition)} · Updated ${esc(DATA_META.updatedAt)}; ${plural(ANCHORS.length, 'built-in fallback stop', 'built-in fallback stops')} and ${plural(START_SUGGESTIONS.length, 'quick start', 'quick starts')}. Built-in popularity is an editorial sample score; nearby AMap POIs use AMap ratings. Not live data.`
          )}</p>
        </div>
      </div>
    </section>`;

  root.innerHTML = `
  <main class="page method-page">
    <nav class="crumbs" aria-label="${L('面包屑', 'Breadcrumb')}">
      <a href="#/" class="crumb-back">${icon('arrowLeft', 16)} ${L('回首页', 'Back to home')}</a>
      <span class="crumb-sep">/</span>
      <span>${L('口径说明', 'How it works')}</span>
    </nav>

    <header class="page-head method-head">
      <div>
        <p class="section-kicker">${L('03 · 口径说明', '03 · How it works')}</p>
        <h1>${L('先把算法说清楚。', 'The method, spelled out.')}</h1>
        <p class="page-sub">${L('推荐分怎么排、时间怎么估、哪些是真实算路、哪些还是样本，全部写在下面，不藏着。', 'How routes are ranked, how time is estimated, what is real routing and what is still a sample — all written out below, nothing hidden.')}</p>
      </div>
      <div class="method-tabs" role="tablist" aria-label="${L('口径分类', 'Method sections')}">
        <a class="method-tab${activeTab === 'score' ? ' active' : ''}" href="#/method/score" role="tab" aria-selected="${activeTab === 'score'}">${L('推荐分口径', 'Scoring method')}</a>
        <a class="method-tab${activeTab === 'time' ? ' active' : ''}" href="#/method/time" role="tab" aria-selected="${activeTab === 'time'}">${L('时间口径', 'Time method')}</a>
      </div>
    </header>

    <div class="method-tab-body" role="tabpanel">
      ${activeTab === 'score' ? scoreTab : timeTab}
    </div>

    <footer class="page-foot">
      <span>${isEn() ? `CityTrip · ${esc(DATA_META.edition)}` : `漫游志 CityTrip · ${esc(DATA_META.edition)}`}</span>
      <span>${L('口径问题欢迎直接提；后续若接入真实热度或新城市，会在这一页同步更新公式与数据来源。', 'Questions about the method are welcome. If real popularity data or new cities are added later, the formulas and data sources on this page will be updated with them.')}</span>
    </footer>
  </main>`;

  return function cleanup() {};
}
