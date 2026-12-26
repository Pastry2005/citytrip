/** 口径说明：推荐分口径 + 时间口径 + 数据与安全 */
import { CITY, ANCHORS, START_SUGGESTIONS, inServiceArea } from '../data/anchors.js';
import {
  SCORE_DIMENSIONS, SCORE_DETAILS, TIME_MODES
} from '../constants.js';
import { DATA_META } from '../config.js';
import {
  esc, icon, modeInfo
} from '../ui.js';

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
        <span class="weight-pill">权重 ${esc(d.weight)}</span>
      </div>
      <p><strong>怎么算</strong>${esc(d.how)}</p>
      <p><strong>为什么</strong>${esc(d.why)}</p>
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
          <p class="section-kicker">推荐分</p>
          <h2>5 个维度，权重公开</h2>
        </div>
        <span class="mini-note">用于同一轮候选排序</span>
      </div>
      <div class="weight-chart">${weightBars}</div>
      <div class="formula-line">总分 = 0.35×偏好匹配 + 0.25×地点热度 + 0.20×时间利用 + 0.10×顺路程度 + 0.10×行程丰富</div>
      <p class="method-note">每个分项先取 0–100 的整数，加权后四舍五入取整。推荐分只用于同一轮候选中排序，<strong>不是概率</strong>，也不代表实际游玩质量；同分时按热度、用时、字典序依次比较。</p>
    </section>
    <div class="method-card-grid">${scoreDetails}</div>
    <section class="card method-callout">
      <span class="callout-mark">${icon('info', 20)}</span>
      <div>
        <h3>关于「${esc(DATA_META.heatLabel)}」</h3>
        <p>${esc(DATA_META.disclaimer)} 内置候选点的 4 个信号是编辑维护的 0–100 样本分；高德周边真实地点用高德评分 × 20 换算成热度参与推荐分计算。</p>
      </div>
    </section>`;

  const timeTab = `
    <section class="status-banner status-${mode.kind}">
      <div class="status-main">
        <span class="status-dot"></span>
        <div>
          <strong>当前：${esc(mode.label)}</strong>
          <p>${esc(mode.live
            ? '路线用时取自高德路线规划；遇到网络或额度异常时，个别分段会自动回退到下方演示公式并标注。'
            : '还没配置高德路线服务：当前所有路线用时都按下方演示公式估算；配置好 Worker 与高德 Key 后自动切换为高德算路。')}</p>
        </div>
      </div>
    </section>

    <div class="method-two-col">
      <section class="card method-hero-card">
        <p class="section-kicker">高德模式</p>
        <h2>真实算路怎么走</h2>
        <ol class="step-list">
          <li><span class="step-n">1</span><div><strong>先筛候选</strong><p>先用起点周边的高德真实地点，再按直线距离 × 绕行系数 × 均速筛掉明显超出预算的组合，减少路线规划请求次数。</p></div></li>
          <li><span class="step-n">2</span><div><strong>逐段请高德算路</strong><p>步行用 <code>v3/direction/walking</code>，骑行用 <code>v3/direction/riding</code>，公交用 <code>v3/direction/transit/integrated</code>；请求经 Cloudflare Worker 转发，并附加 Web 服务 Key。</p></div></li>
          <li><span class="step-n">3</span><div><strong>用时与距离取高德返回值</strong><p>每段用时 = <code>duration</code>（秒）÷ 60，四舍五入到分钟；距离取 <code>distance</code>（米）。把各段相加得到纯移动时间。</p></div></li>
          <li><span class="step-n">4</span><div><strong>超预算的候选不展示</strong><p>如果高德实际用时让某条候选超过预算，整条跳过；同批候选按真实用时重新计算推荐分后排序。</p></div></li>
          <li><span class="step-n">5</span><div><strong>失败就退回估算并标注</strong><p>某段请求超时、超限或没有合法路径时，该段用演示公式估算，来源改为「含估算用时」，不会悄悄冒充高德结果。</p></div></li>
        </ol>
      </section>

      <section class="card method-hero-card">
        <p class="section-kicker">演示模式 / 回退公式</p>
        <h2>只算纯移动时间</h2>
        <div class="time-formulas">${timeFormulaRows}</div>
        <ul class="method-bullets">
          <li><strong>绕行系数：</strong>步行 1.26、骑行 1.18、公交 1.28，把直线距离换算成更接近道路的距离。</li>
          <li><strong>均速：</strong>步行 4.5 km/h、骑行 13 km/h、公交 19 km/h（含平均候车与接驳）。</li>
          <li><strong>最短时长：</strong>每段至少 1 分钟；骑行加 1.5 分钟取还车，公交加 7.5 分钟候车接驳。</li>
          <li><strong>预算：</strong>只算纯移动，不含停留；预算减纯移动剩下的时间全归你安排停留。</li>
        </ul>
      </section>
    </div>

    <section class="card method-callout">
      <span class="callout-mark">${icon('info', 20)}</span>
      <div>
        <h3>为什么高德地图 / 高德 App 的用时可能与此处略有差异？</h3>
        <p>这里的高德用时来自路线规划接口返回的当次估算：步行、骑行通常是静态估计，公交会受班次和等车影响；高德 App 导航时还会按实时路况、红绿灯和实时班次重新计算。导入高德后如果顺序或用时变化，以高德 App 的导航结果为准。</p>
      </div>
    </section>

    <section class="card method-hero-card">
      <p class="section-kicker">数据与安全</p>
      <h2>密钥放在哪，数据存在哪</h2>
      <div class="security-grid">
        <div>
          <h3>高德密钥</h3>
          <p>高德 Web 服务 Key 与 JS API 安全密钥 <code>jscode</code> 只保存在 Cloudflare Worker 的环境变量里，不出现在网页源码和公开仓库。高德 JS API Key 由 Worker 在运行时下发给本站，并受高德域名白名单限制；地图服务请求通过 <code>window._AMapSecurityConfig.serviceHost</code> 走 Worker 代理，由代理附加 <code>jscode</code>。</p>
        </div>
        <div>
          <h3>本地进度</h3>
          <p>起点草稿保存在浏览器 <code>localStorage</code>，本轮方案保存在 <code>sessionStorage</code>；没有账号、没有服务端数据库，也不会把位置历史写到服务器。周边搜索与算路请求会经 Cloudflare 代理发送给高德，并做来源白名单、路径白名单与短期缓存。</p>
        </div>
        <div>
          <h3>当前范围</h3>
          <p>${esc(CITY.coverageText)} 正常会以你的起点为中心拉取高德周边真实地点，失败或结果不足时回退到覆盖厦门全市的内置保底点。当前只支持回到起点的环线，起终点单程模式尚未开放。</p>
        </div>
        <div>
          <h3>版本与数据</h3>
          <p>${esc(DATA_META.edition)} · 更新于 ${esc(DATA_META.updatedAt)}；${ANCHORS.length} 个内置保底候选点、${START_SUGGESTIONS.length} 个常用起点。内置点热度为编辑样本分，高德周边点使用高德评分，非实时抓取。</p>
        </div>
      </div>
    </section>`;

  root.innerHTML = `
  <main class="page method-page">
    <nav class="crumbs" aria-label="面包屑">
      <a href="#/" class="crumb-back">${icon('arrowLeft', 16)} 回首页</a>
      <span class="crumb-sep">/</span>
      <span>口径说明</span>
    </nav>

    <header class="page-head method-head">
      <div>
        <p class="section-kicker">03 · 口径说明</p>
        <h1>先把算法说清楚。</h1>
        <p class="page-sub">推荐分怎么排、时间怎么估、哪些是真实算路、哪些还是样本，全部写在下面，不藏着。</p>
      </div>
      <div class="method-tabs" role="tablist" aria-label="口径分类">
        <a class="method-tab${activeTab === 'score' ? ' active' : ''}" href="#/method/score" role="tab" aria-selected="${activeTab === 'score'}">推荐分口径</a>
        <a class="method-tab${activeTab === 'time' ? ' active' : ''}" href="#/method/time" role="tab" aria-selected="${activeTab === 'time'}">时间口径</a>
      </div>
    </header>

    <div class="method-tab-body" role="tabpanel">
      ${activeTab === 'score' ? scoreTab : timeTab}
    </div>

    <footer class="page-foot">
      <span>漫游志 CityTrip · ${esc(DATA_META.edition)}</span>
      <span>口径问题欢迎直接提；后续若接入真实热度或新城市，会在这一页同步更新公式与数据来源。</span>
    </footer>
  </main>`;

  return function cleanup() {};
}
