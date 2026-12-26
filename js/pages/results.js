/** 结果页：分批加载候选路线，展示卡片与推荐分摘要 */
import { CITY, tagLabel, startName } from '../data/anchors.js';
import { PREF_OPTIONS } from '../constants.js';
import * as store from '../store.js';
import * as view from '../view.js';
import * as planner from '../planner.js';
import * as places from '../places.js';
import * as amap from '../amap.js';
import { esc, icon, toast, modeInfo } from '../ui.js';
import { L, isEn, plural } from '../i18n.js';

const SCROLL_KEY = 'citytrip:resultsScroll:v1';

export function renderResults(root) {
  let destroyed = false;
  let session = null;
  let loading = true;
  let loadingMore = false;
  let error = '';
  let startedFresh = false;
  let preparingCandidates = false;
  let savedScroll = 0;

  const pending = store.consumePending();
  if (pending) {
    store.clearPlanSnapshot();
    try { sessionStorage.removeItem(SCROLL_KEY); } catch (e) { /* ignore */ }
    // 先用内置保底点占位；紧接着异步换成高德周边真实 POI（失败时保持内置点）
    session = planner.createPlanSession(pending);
    startedFresh = true;
    preparingCandidates = true;
  } else {
    const snap = store.loadPlanSnapshot();
    if (!snap || !Array.isArray(snap.routes) || !snap.routes.length) {
      toast(L('还没有生成方案，先定一下起点和预算。', 'No routes yet — set a start and budget first.'));
      window.location.hash = '#/';
      return function cleanup() {};
    }
    session = planner.restorePlanSession(snap);
    loading = false;
    try { savedScroll = Number(sessionStorage.getItem(SCROLL_KEY) || '0') || 0; } catch (e) { savedScroll = 0; }
  }

  function minText(n) { return L(`${n} 分钟`, `${n} min`); }

  function prefLabel(value) {
    const p = PREF_OPTIONS.find(x => x.value === value);
    return p ? p.label : L('综合推荐', 'Recommended');
  }

  function liveFailed() {
    return session.live && session.routes.length > 0 && !session.routes.some(r => r.dataSource === 'amap');
  }

  function candidatePillHtml() {
    const ci = session.candidateInfo;
    if (preparingCandidates) return `<span class="summary-pill">${icon('locate', 14)} ${L('周边地点加载中', 'Loading nearby places')}</span>`;
    if (!ci) return '';
    if (ci.source === 'amap') return `<span class="summary-pill">${icon('locate', 14)} ${L(`周边 ${ci.count} 个高德地点`, `${ci.count} AMap places nearby`)}</span>`;
    if (ci.source === 'cache') return `<span class="summary-pill">${icon('locate', 14)} ${L(`缓存 ${ci.count} 个周边地点`, `${ci.count} nearby places from cache`)}</span>`;
    return `<span class="summary-pill">${icon('route', 14)} ${L(`内置保底点 ${ci.count} 个`, `${ci.count} built-in fallback stops`)}</span>`;
  }

  function summaryTagsText() {
    return session.params.tags.length ? session.params.tags.map(tagLabel).join(' · ') : L('不设标签', 'No tags');
  }

  function rankTextOf(v) {
    return v.isTop ? L('当前首选', 'Top pick') : L(`第 ${v.rank} 条方案`, `Option #${v.rank}`);
  }

  function cardHtml(route, index) {
    const v = view.cardVM(route, index);
    return `
    <article class="route-card card${v.isTop ? ' is-top' : ''}" data-uid="${esc(v.uid)}" tabindex="0" role="button" aria-label="${L(`查看${rankTextOf(v)}：${v.title}`, `View ${rankTextOf(v)}: ${v.title}`)}">
      <div class="route-card-top">
        <span class="rank-badge">${v.isTop ? 'NO.1' : 'NO.' + v.rank}</span>
        ${v.isTop ? `<span class="top-flag">${icon('spark', 13)} ${L('综合推荐', 'Top pick')}</span>` : ''}
        ${v.adjusted ? `<span class="adjust-flag">${L('已改交通', 'Mode changed')}</span>` : ''}
        <span class="card-source source-${v.sourceKind}"><i></i>${esc(v.sourceShort)}</span>
      </div>
      <div class="route-card-body">
        <div class="route-card-main">
          <h3>${esc(v.title)}</h3>
          <p class="route-desc">${esc(v.desc)}</p>
          ${v.hasTags ? `<div class="tag-row">${v.matchedTags.map(t => `<span class="tag-pill" style="background:${esc(t.color)}1c;color:${esc(t.color)}">${esc(t.name)}</span>`).join('')}</div>` : ''}
        </div>
        <div class="route-score" aria-label="${L(`推荐分 ${v.score}`, `Score ${v.score}`)}">
          <span class="score-num">${v.score}</span>
          <span class="score-label">${L('推荐分', 'Score')}</span>
        </div>
      </div>
      <div class="route-metrics">
        <div class="metric-cell"><span class="metric-label">${L('纯移动', 'Travel')}</span><strong>${esc(v.durationText)}</strong></div>
        <div class="metric-cell"><span class="metric-label">${L('距离 / 候选点', 'Distance / stops')}</span><strong>${esc(v.kmText)}</strong><span class="metric-sub">${esc(v.stopsText)}</span></div>
        <div class="metric-cell"><span class="metric-label">${L('方式', 'Mode')}</span><strong>${esc(v.familyShort)}</strong><span class="metric-sub${v.over ? ' over' : ''}">${esc(v.slackText)}</span></div>
      </div>
      <div class="route-card-foot">
        <span>${L('看时间账本 · 改分段交通 · 带去高德', 'Time ledger · change a leg · hand off to AMap')}</span>${icon('arrowRight', 16)}
      </div>
    </article>`;
  }

  function statusBannerHtml() {
    const info = modeInfo();
    if (loading) {
      return `<section class="status-banner status-${session.live ? 'live' : 'demo'}" aria-live="polite">
        <div class="status-main"><span class="status-dot"></span><div><strong>${preparingCandidates
          ? L('正在拉取你周边的真实地点…', 'Fetching real places near you…')
          : (session.live ? L('正在用高德逐段算路…', 'Routing leg by leg with AMap…') : L('正在按均速公式生成候选…', 'Building candidates with the average-speed formula…'))}</strong><p>${preparingCandidates
            ? L('先向高德周边搜索取回候选点，再逐段确认路线；如果高德暂时不可用，会自动回退到覆盖全市的内置保底点。', 'First nearby places come from AMap search, then each leg is confirmed. If AMap is temporarily unavailable, it falls back to built-in stops across the city.')
            : (session.live
              ? L('首批 5 条需要逐段向高德确认路线和用时，通常几秒；之后的候选会复用已算过的路段。', 'The first 5 routes need AMap to confirm each leg\'s path and time, usually a few seconds. Later candidates reuse legs already routed.')
              : L('先筛选候选点组合，再算每段用时；首批 5 条马上出来。', 'First stop combinations are filtered, then each leg\'s time is calculated. The first 5 routes are almost here.'))}</p></div></div>
      </section>`;
    }
    if (liveFailed()) {
      return `<section class="status-banner status-warn">
        <div class="status-main"><span class="status-dot"></span><div><strong>${L('这一批没拿到高德结果，已回退为均速估算', 'No AMap results for this batch — fell back to average-speed estimates')}</strong><p>${L('可能是网络、代理或高德额度原因；每张卡片已标「含估算用时」。可以回首页稍后重试，或继续看估算方案。', 'This may be due to the network, the proxy or the AMap quota. Each card is marked "Includes estimates". You can go back and retry later, or keep browsing the estimated routes.')}</p></div></div>
      </section>`;
    }
    if (info.live) {
      const ci = session.candidateInfo;
      const candText = ci && ci.source === 'amap' ? L(`候选点取你周边 ${ci.count} 个高德真实地点。`, `Stops come from ${ci.count} real AMap places nearby. `)
        : ci && ci.source === 'cache' ? L(`高德周边暂时不可用，候选点暂用本机缓存的 ${ci.count} 个地点。`, `Nearby AMap search is unavailable, so ${ci.count} places cached on this device are being used. `)
          : ci && ci.source === 'builtin' ? L('高德周边暂时不可用，候选点暂用覆盖全市的内置保底点。', 'Nearby AMap search is unavailable, so built-in fallback stops across the city are being used. ') : '';
      return `<section class="status-banner status-live">
        <div class="status-main"><span class="status-dot"></span><div><strong>${L('高德算路已开启', 'AMap routing is on')}</strong><p>${candText}${L('每段用时取自高德路线规划返回的 duration；个别分段失败时回退估算，并在卡片和账本里标注「含估算用时」。', 'Each leg\'s time comes from the duration returned by AMap route planning. Any leg that fails falls back to an estimate and is marked "Includes estimates" on the card and in the ledger.')}</p></div></div>
        <a class="status-link" href="#/method/time">${L('看口径', 'How it works')} ${icon('arrowRight', 15)}</a>
      </section>`;
    }
    return `<section class="status-banner status-demo">
      <div class="status-main"><span class="status-dot"></span><div><strong>${L('演示模式', 'Demo mode')}</strong><p>${L('这一轮路线按均速公式估算，候选点使用覆盖厦门全市的内置保底点，地图曲线的路线形状仅为示意；配置好高德服务后会自动切换为真实算路与周边搜索。', 'This round uses the average-speed formula and built-in fallback stops across Xiamen; the curves on the map are illustrative only. Once the AMap service is configured, real routing and nearby search switch on automatically.')}</p></div></div>
      <a class="status-link" href="#/method/time">${L('看口径', 'How it works')} ${icon('arrowRight', 15)}</a>
    </section>`;
  }

  function loadingCardHtml() {
    return `<div class="card loading-card" aria-live="polite">
      <span class="spinner big"></span>
      <div>
        <h3>${L('正在拼出第一圈…', 'Putting the first loop together…')}</h3>
        <p>${preparingCandidates
          ? L('先从高德拉取你周边的真实地点，再逐段确认路线与用时；通常几秒，网络慢时会自动回退内置保底点。', 'First real places nearby are fetched from AMap, then each leg\'s path and time is confirmed. This usually takes seconds; on a slow network it falls back to built-in stops automatically.')
          : (session.live
            ? L('高德正在逐段确认路线与用时，首批 5 条通常几秒；网络慢时最多等十几秒。', 'AMap is confirming each leg\'s path and time. The first 5 routes usually take seconds; on a slow network, allow up to ten-odd seconds.')
            : L('正在筛选附近的候选点组合，首批 5 条马上出来。', 'Filtering nearby stop combinations — the first 5 routes are almost here.'))}</p>
      </div>
    </div>`;
  }

  function emptyCardHtml() {
    return `<div class="card empty-card">
      <span class="empty-mark">${icon('route', 30)}</span>
      <h3>${L('这一轮没有凑出刚好在预算内的环线', 'No loop fit inside the budget this time')}</h3>
      <p>${L('预算只算纯移动时间；预算太短、标签太窄或起点附近候选点不够时，可能会一条都凑不出来。可以试试：', 'The budget only counts pure travel time. A short budget, very narrow tags or too few stops near the start can leave no viable loop. Try:')}</p>
      <ul class="empty-tips">
        <li>${L('把时间预算放宽一档（比如 30 → 45 分钟）', 'Raise the time budget one step (e.g. 30 → 45 min)')}</li>
        <li>${L('少选一两个很窄的标签，或把交通偏好改成「综合推荐」', 'Drop one or two narrow tags, or set the transport preference to "Recommended"')}</li>
        <li>${L('换一个离景点更近的起点，或用地图选点选任意位置', 'Pick a start closer to attractions, or choose any spot with the map picker')}</li>
      </ul>
      <div class="empty-actions">
        <a class="btn btn-primary" href="#/">${icon('arrowLeft', 17)} ${L('调整条件再试', 'Adjust and try again')}</a>
        <a class="btn btn-ghost" href="#/method/score">${L('看推荐分怎么算', 'How routes are scored')}</a>
      </div>
    </div>`;
  }

  function errorCardHtml() {
    return `<div class="card empty-card error-card">
      <span class="empty-mark">${icon('refresh', 28)}</span>
      <h3>${L('生成方案时出了点小问题', 'Something went wrong while generating routes')}</h3>
      <p>${esc(error || L('未知错误', 'Unknown error'))}${L('。可以重试一次；如果一直失败，回首页换个起点或稍后再试。', '. Try once more; if it keeps failing, go back and change the start or try again later.')}</p>
      <div class="empty-actions">
        <button type="button" class="btn btn-primary" id="btn-retry">${icon('refresh', 16)} ${L('重试', 'Retry')}</button>
        <a class="btn btn-ghost" href="#/">${L('回首页改条件', 'Back to home')}</a>
      </div>
    </div>`;
  }

  function pageHtml() {
    const hasRoutes = session.routes.length > 0;
    const exhausted = session.exhausted;
    const startDisplay = startName(session.params.start);
    let body = '';
    if (loading) {
      body = loadingCardHtml();
    } else if (error) {
      body = errorCardHtml();
    } else if (!hasRoutes) {
      body = emptyCardHtml();
    } else {
      body = `<div class="results-grid">${session.routes.map(cardHtml).join('')}</div>`;
      if (!exhausted) {
        const remain = Math.max(0, session.pool.length - session.cursor);
        body += `<div class="load-more-wrap">
          <button type="button" class="btn btn-secondary btn-load-more" id="btn-load-more"${loadingMore ? ' disabled' : ''}>
            ${loadingMore ? `<span class="mini-spinner"></span> ${L('正在核对下一批…', 'Checking the next batch…')}` : `${L('继续加载 5 条', 'Load 5 more')} ${icon('chevronDown', 16)}`}
          </button>
          <p>${loadingMore
            ? (session.live ? L('正在逐段向高德确认下一批路线与用时…', 'Confirming the next batch\'s legs and times with AMap…') : L('正在筛选下一批候选…', 'Filtering the next batch of candidates…'))
            : L(`候选池里还有 ${remain} 个待筛选组合；只有符合预算的才会被列出来。`, `${remain} combinations remain in the candidate pool; only those within budget are listed.`)}</p>
        </div>`;
      } else {
        body += `<div class="exhausted-box card">
          <span class="exhausted-mark">${icon('check', 18)}</span>
          <div><strong>${L('这一轮候选已经全部列完', 'All candidates for this round are listed')}</strong><p>${L(`共 ${session.routes.length} 条符合预算的方案。想换一批组合，可以回首页调整起点、预算或偏好。`, `${plural(session.routes.length, 'route fits', 'routes fit')} within budget. For a different set of combinations, go back and adjust the start, budget or preferences.`)}</p></div>
          <a class="btn btn-ghost btn-small" href="#/">${L('调整条件', 'Adjust settings')}</a>
        </div>`;
      }
    }

    return `
    <main class="page results-page">
      <nav class="crumbs" aria-label="${L('面包屑', 'Breadcrumb')}">
        <a href="#/" class="crumb-back">${icon('arrowLeft', 16)} ${L('修改条件', 'Edit settings')}</a>
        <span class="crumb-sep">/</span>
        <span>${esc(CITY.regionLabel)} · ${minText(session.params.budget)}</span>
      </nav>

      <header class="page-head results-head">
        <div>
          <p class="section-kicker">${L('02 · 这一圈的候选', '02 · Loop candidates')}</p>
          <h1>${loading ? L('正在生成第一批方案…', 'Generating the first routes…') : (hasRoutes
            ? (isEn() ? `${session.routes.length} routes — which one first?` : `这 ${session.routes.length} 条，先看哪一条？`)
            : L('暂时没凑出合适的环线', 'No suitable loop yet'))}</h1>
          <p class="page-sub">${L(
            `从「${startDisplay}」出发 · 想走 ${session.params.budget} 分钟 · ${summaryTagsText()} · ${prefLabel(session.params.pref)}`,
            `From “${startDisplay}” · ${session.params.budget} min · ${summaryTagsText()} · ${prefLabel(session.params.pref)}`
          )}</p>
        </div>
        <a class="head-link" href="#/method/score">${L('推荐分怎么算', 'How routes are scored')} ${icon('arrowRight', 15)}</a>
      </header>

      <div class="summary-pills" aria-label="${L('本轮条件', 'This round\'s settings')}">
        <span class="summary-pill">${icon('pin', 14)} ${esc(startDisplay)}</span>
        <span class="summary-pill">${icon('clock', 14)} ${minText(session.params.budget)}</span>
        <span class="summary-pill">${icon('route', 14)} ${L('回到起点', 'Loop back to start')}</span>
        ${candidatePillHtml()}
        ${session.params.tags.length ? session.params.tags.map(t => `<span class="summary-pill">${esc(tagLabel(t))}</span>`).join('') : `<span class="summary-pill">${L('不设标签', 'No tags')}</span>`}
      </div>

      ${statusBannerHtml()}

      ${body}
    </main>`;
  }

  function bind() {
    root.querySelectorAll('.route-card').forEach(card => {
      const go = () => {
        const uid = card.dataset.uid;
        if (!uid) return;
        try { sessionStorage.setItem(SCROLL_KEY, String(window.scrollY)); } catch (e) { /* ignore */ }
        window.location.hash = '#/detail/' + uid;
      };
      card.addEventListener('click', go);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go();
        }
      });
    });
    const more = root.querySelector('#btn-load-more');
    if (more) more.addEventListener('click', loadMore);
    const retry = root.querySelector('#btn-retry');
    if (retry) {
      retry.addEventListener('click', () => {
        error = '';
        loading = true;
        if (!session || session.routes.length === 0) {
          const p = session ? session.params : store.getDraft();
          preparingCandidates = true;
          session = planner.createPlanSession(p);
          render({ keepScroll: false });
          prepareSession(p);
        } else {
          render({ keepScroll: false });
          loadFirstBatch();
        }
      });
    }
  }

  function render(opts = {}) {
    const keepY = opts.keepScroll ? window.scrollY : 0;
    root.innerHTML = pageHtml();
    bind();
    if (opts.keepScroll) requestAnimationFrame(() => window.scrollTo(0, keepY));
    if (opts.restoreY) {
      const y = opts.restoreY;
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
  }

  async function loadFirstBatch() {
    try {
      const res = await session.next(5);
      if (destroyed) return;
      store.savePlanSnapshot(session.toJSON());
      loading = false;
      error = '';
      if (res.added.length === 0 && session.routes.length === 0 && !session.exhausted) {
        loading = false;
      }
      render({ keepScroll: false });
    } catch (err) {
      if (destroyed) return;
      console.error('[citytrip] 首批方案生成失败', err);
      loading = false;
      error = (err && err.message) || L('生成失败', 'Generation failed');
      render({ keepScroll: false });
    }
  }

  async function loadMore() {
    if (loadingMore || session.exhausted) return;
    loadingMore = true;
    render({ keepScroll: true });
    try {
      const res = await session.next(5);
      if (destroyed) return;
      store.savePlanSnapshot(session.toJSON());
      loadingMore = false;
      if (res.added.length > 0) toast(L(`又加入 ${res.added.length} 条方案`, `Added ${plural(res.added.length, 'more route', 'more routes')}`));
      else if (res.exhausted) toast(L('没有更多符合预算的方案了', 'No more routes within budget'));
      else toast(L('这一批没有符合预算的路线', 'No routes in this batch fit the budget'));
      render({ keepScroll: true });
    } catch (err) {
      if (destroyed) return;
      loadingMore = false;
      toast(L('加载下一批时出了点问题，请再点一次重试', 'Something went wrong loading the next batch — tap again to retry'));
      render({ keepScroll: true });
    }
  }

  async function prepareSession(params) {
    try {
      const loaded = await places.loadCandidates(params);
      if (destroyed) return;
      session = planner.createPlanSession(params, {
        candidates: loaded.candidates,
        candidateInfo: loaded.info
      });
    } catch (err) {
      if (destroyed) return;
      console.warn('[citytrip] 载入候选点失败，回退内置保底点：', err);
      session = planner.createPlanSession(params);
    }
    preparingCandidates = false;
    loading = true;
    render({ keepScroll: false });
    await loadFirstBatch();
  }

  // 首次进入渲染
  if (loading) {
    render({ keepScroll: false });
    if (preparingCandidates) prepareSession(pending);
    else loadFirstBatch();
  } else {
    render({ keepScroll: false, restoreY: savedScroll });
    if (savedScroll) {
      try { sessionStorage.removeItem(SCROLL_KEY); } catch (e) { /* ignore */ }
    }
  }

  return function cleanup() {
    destroyed = true;
  };
}