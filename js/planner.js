/**
 * 路线规划会话：把「引擎候选」变成「可展示的路线」
 * - 演示模式：几何 + 均速估算，路径为示意曲线
 * - 高德模式：逐段调用高德路线规划，用时取高德 duration；超预算的候选直接跳过
 */
import * as engine from './engine.js';
import * as geo from './geo.js';
import * as amap from './amap.js';
import { L } from './i18n.js';

export const SOURCE_LABEL = {
  amap: '高德路线规划',
  mock: '演示数据（未接高德）',
  estimate: '均速估算',
  mixed: '混合（部分分段为估算）'
};
export const SOURCE_LABEL_EN = {
  amap: 'AMap routing',
  mock: 'Demo data (AMap off)',
  estimate: 'Average-speed estimate',
  mixed: 'Mixed (some legs estimated)'
};

// v2: parse AMap riding polylines from `rides` and add the transparent bike buffer.
// Routes stored before this version are lazily refreshed when a live detail page opens.
export const PLAN_VERSION = 2;

export function isLive() {
  return amap.hasAmapService();
}

function sourceOf(legs) {
  const set = new Set(legs.map(l => l.source));
  if (set.size === 1) return [...set][0];
  return set.has('amap') ? 'mixed' : 'estimate';
}

export function sourceLabel(route) {
  const key = (route && route.dataSource && SOURCE_LABEL[route.dataSource]) ? route.dataSource : 'mock';
  return L(SOURCE_LABEL[key], SOURCE_LABEL_EN[key]);
}

function heuristicPlan(leg, mode, source) {
  return {
    minutes: Math.max(1, geo.legMinutes(leg.straightKm, mode)),
    distanceKm: geo.legKm(leg.straightKm, mode),
    path: null,
    source: source || 'estimate'
  };
}

/** 演示模式：用二次贝塞尔生成一条平滑示意曲线，仅用于让地图可读，不代表真实路网 */
export function mockPath(leg, mode) {
  const a = { latitude: leg.from.lat, longitude: leg.from.lng };
  const b = { latitude: leg.to.lat, longitude: leg.to.lng };
  const seed = geo.hashStr(`${leg.from.lng.toFixed(4)}|${leg.to.lng.toFixed(4)}|${mode}`);
  const sign = seed % 2 ? 1 : -1;
  const k = 0.12 * sign;
  const dLat = b.latitude - a.latitude;
  const dLng = b.longitude - a.longitude;
  const ctrl = {
    latitude: (a.latitude + b.latitude) / 2 - dLng * k,
    longitude: (a.longitude + b.longitude) / 2 + dLat * k
  };
  const pts = [];
  const N = 10;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    pts.push({
      latitude: u * u * a.latitude + 2 * u * t * ctrl.latitude + t * t * b.latitude,
      longitude: u * u * a.longitude + 2 * u * t * ctrl.longitude + t * t * b.longitude
    });
  }
  return pts;
}

/** 解析一段路：高德模式优先走高德，失败时回退到估算并显式标注来源 */
async function resolveLeg(leg, mode) {
  if (amap.hasAmapService()) {
    try {
      return await amap.getAmapLegRoute(leg, mode);
    } catch (err) {
      console.warn(`[amap] ${leg.from.name}→${leg.to.name} ${mode} 算路失败，回退估算：`, err && err.message);
      return heuristicPlan(leg, mode, 'estimate');
    }
  }
  return Object.assign(heuristicPlan(leg, mode, 'mock'), { path: mockPath(leg, mode) });
}

async function materializeRoute(candidate, params, uid) {
  const plans = await Promise.all(candidate.legs.map(l => resolveLeg(l, l.recMode)));
  const legs = candidate.legs.map((l, i) => {
    const plan = plans[i];
    return Object.assign({}, l, {
      recMin: plan.minutes,
      min: plan.minutes,
      recKm: plan.distanceKm,
      km: plan.distanceKm,
      recPath: plan.path || null,
      path: plan.path || null,
      recSource: plan.source,
      source: plan.source,
      recTransitLines: plan.transitLines || null,
      transitLines: plan.transitLines || null
    });
  });
  const route = Object.assign({}, candidate, {
    uid,
    planVersion: PLAN_VERSION,
    legs,
    budget: params.budget,
    params: {
      start: params.start,
      budget: params.budget,
      tags: params.tags.slice(),
      pref: params.pref
    }
  });
  route.dataSource = sourceOf(legs);
  engine.recomputeRouteScore(route, route.params);
  route.adjusted = false;
  return route;
}

/**
 * 一轮规划会话；next(5) 逐批产出可行路线。
 * 支持 toJSON / 从快照恢复：刷新页面或从详情页返回时不用重新算已生成的部分。
 */
export class PlanSession {
  constructor(params, snapshot = null, candidates = null) {
    this.params = {
      start: Object.assign({}, params.start),
      startText: params.startText || params.start.name,
      budget: params.budget,
      tags: (params.tags || []).slice(),
      pref: params.pref
    };
    if (snapshot) {
      this.live = snapshot.live;
      this.pool = snapshot.pool || [];
      this.cursor = snapshot.cursor || 0;
      this.routes = snapshot.routes || [];
      this.candidateInfo = snapshot.candidateInfo || null;
      this.exhausted = snapshot.exhausted !== undefined ? !!snapshot.exhausted : this.cursor >= this.pool.length;
    } else {
      this.live = isLive();
      this.candidateInfo = null;
      this.pool = engine.generatePool(this.params.start, this.params.budget, this.params.tags, this.params.pref, candidates);
      this.cursor = 0;
      this.routes = [];
      this.exhausted = this.pool.length === 0;
    }
  }

  async next(count = 5) {
    if (this.exhausted) return { added: [], exhausted: true, remaining: 0, loaded: this.routes.length };
    const added = [];
    while (this.cursor < this.pool.length && added.length < count) {
      const idx = this.cursor;
      this.cursor += 1;
      const candidate = this.pool[idx];
      const route = await materializeRoute(candidate, this.params, 'r' + idx);
      if (route.travelMin <= this.params.budget) {
        added.push(route);
      }
    }
    added.sort((a, b) => (b.score - a.score) || (b.heatAvg - a.heatAvg) ||
      (a.travelMin - b.travelMin) || (a.anchorKey < b.anchorKey ? -1 : 1));
    added.forEach(r => {
      r.rank = this.routes.length + 1;
      this.routes.push(r);
    });
    this.exhausted = this.cursor >= this.pool.length;
    return {
      added,
      exhausted: this.exhausted,
      remaining: this.pool.length - this.cursor,
      loaded: this.routes.length
    };
  }

  toJSON() {
    return {
      params: this.params,
      live: this.live,
      pool: this.pool,
      cursor: this.cursor,
      routes: this.routes,
      candidateInfo: this.candidateInfo,
      exhausted: this.exhausted
    };
  }
}

export function createPlanSession(params, opts = {}) {
  const session = new PlanSession(params, null, opts.candidates || null);
  session.candidateInfo = opts.candidateInfo || null;
  return session;
}

export function restorePlanSession(snapshot) {
  return new PlanSession(snapshot.params, snapshot);
}

/** Old snapshots may hold straight-line bike legs and pre-buffer timings. */
export function needsPlanRefresh(route) {
  return !!(route && route.planVersion !== PLAN_VERSION && amap.hasAmapService());
}

/**
 * Re-fetch old route legs from AMap so a cached detail view gets real riding
 * polylines and the current bike time model without forcing the user to replan.
 */
export async function refreshRoutePlans(route) {
  if (!route || !amap.hasAmapService()) return false;
  let changed = false;
  let failed = false;
  for (const leg of route.legs) {
    const modes = [...new Set([leg.recMode, leg.mode])];
    for (const mode of modes) {
      const isRec = mode === leg.recMode;
      const pathMissing = isRec ? !leg.recPath : !leg.path;
      const needsTiming = mode === 'bike';
      if (!pathMissing && !needsTiming) continue;
      let plan;
      try {
        plan = await amap.getAmapLegRoute(leg, mode);
      } catch (err) {
        console.warn('[citytrip] 刷新旧方案分段失败：', mode, err && err.message);
        failed = true;
        continue;
      }
      if (!plan || plan.source !== 'amap') continue;
      if (isRec) {
        leg.recMin = plan.minutes;
        leg.recKm = plan.distanceKm;
        leg.recPath = plan.path || null;
        leg.recSource = plan.source;
        leg.recTransitLines = plan.transitLines || null;
      }
      if (mode === leg.mode) {
        leg.min = plan.minutes;
        leg.km = plan.distanceKm;
        leg.path = plan.path || null;
        leg.source = plan.source;
        leg.transitLines = plan.transitLines || null;
      }
      changed = true;
    }
  }
  if (changed) {
    route.dataSource = sourceOf(route.legs);
    engine.recomputeRouteScore(route, route.params);
  }
  if (!failed) route.planVersion = PLAN_VERSION;
  return changed;
}

/** 切换某一段交通方式：按新模式重新取路线与用时，并重算总分 */
export async function switchLegMode(route, legIndex, mode) {
  const leg = route.legs[legIndex];
  if (!leg || leg.mode === mode) return route;
  if (!geo.modeAllowed(leg.straightKm, mode)) return route;
  const plan = await resolveLeg(leg, mode);
  engine.applyLegPlan(leg, mode, plan);
  route.dataSource = sourceOf(route.legs);
  engine.recomputeRouteScore(route, route.params);
  return route;
}

export function restoreRecommended(route) {
  engine.restoreRecommended(route);
  route.dataSource = sourceOf(route.legs);
  engine.recomputeRouteScore(route, route.params);
  return route;
}

/** 生成高德导航 URI（按单段方式） */
export function buildAmapUrl(leg) {
  const mode = leg.mode === 'bike' ? 'ride' : leg.mode === 'transit' ? 'bus' : 'walk';
  const from = leg.from;
  const to = leg.to;
  return `https://uri.amap.com/navigation?from=${Number(from.lng).toFixed(6)},${Number(from.lat).toFixed(6)},${encodeURIComponent(from.name)}&to=${Number(to.lng).toFixed(6)},${Number(to.lat).toFixed(6)},${encodeURIComponent(to.name)}&mode=${mode}&coordinate=gaode&callnative=1&src=citytrip`;
}

/** 一键复制全部途经点（名称 + 经纬度，闭环时首尾同点） */
export function buildWaypointText(route, startName) {
  const pts = [
    { name: startName, lng: route.params.start.lng, lat: route.params.start.lat },
    ...route.anchors.map(a => ({ name: a.full || a.name, lng: a.lng, lat: a.lat })),
    { name: startName, lng: route.params.start.lng, lat: route.params.start.lat }
  ];
  const lines = pts.map((p, i) => `${i + 1}. ${p.name} ${Number(p.lng).toFixed(6)}, ${Number(p.lat).toFixed(6)}`);
  return `【漫游志 · CityTrip】${route.title}\n${startName} 出发 · 回到起点\n\n${lines.join('\n')}`;
}
