/**
 * 高德服务适配层（Web 版）
 *
 * 所有高德请求都经 Cloudflare Worker 代理：
 * - /api/config：前端读取「高德服务是否已配置」和可公开的 JS API Key（Key 保存在 Worker 环境变量里，
 *   不写进公开仓库；真正需要保护的安全密钥 jscode 从不下发到前端）
 * - /api/amap/*：路线规划、输入提示、逆地理编码；Worker 自动附加 Web 服务 Key
 * - 地图 JS API 通过 window._AMapSecurityConfig.serviceHost 指向 Worker，由 Worker 附加 jscode
 */
import { APP_CONFIG } from './config.js';
import { L } from './i18n.js';
import { CITY } from './data/anchors.js';

const REQUEST_TIMEOUT = 10000;
const FAIL_COOLDOWN = 30000;
const MAX_CONCURRENT = 2;
const MIN_REQUEST_INTERVAL = 340;
const QPS_RETRY_DELAYS = [600, 1400];

function isQpsError(err) {
  const msg = String((err && err.message) || err || '');
  return /QPS|EXCEEDED_THE_LIMIT|TOO_FREQUENT|DAILY_QUERY_OVER_LIMIT/i.test(msg);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let runtime = {
  loaded: false,
  workerBase: '',
  amapJsKey: '',
  serviceEnabled: false,
  mapEnabled: false,
  error: ''
};
let runtimePromise = null;
const routeCache = new Map();
let routeBlockedUntil = 0;
let tipsBlockedUntil = 0;
let consecutiveRouteFailures = 0;

/* ---------- 并发队列：避免瞬间打满 QPS ---------- */
const queue = [];
let activeCount = 0;
let lastStart = 0;
let pumpTimer = null;

function pump() {
  if (activeCount >= MAX_CONCURRENT || !queue.length) return;
  const wait = lastStart + MIN_REQUEST_INTERVAL - Date.now();
  if (wait > 0) {
    if (!pumpTimer) {
      pumpTimer = setTimeout(() => { pumpTimer = null; pump(); }, wait);
    }
    return;
  }
  const job = queue.shift();
  activeCount += 1;
  lastStart = Date.now();
  Promise.resolve().then(job.task).then(job.resolve, job.reject).finally(() => {
    activeCount -= 1;
    pump();
  });
  pump();
}

function schedule(task) {
  return new Promise((resolve, reject) => {
    queue.push({ task, resolve, reject });
    pump();
  });
}

function withTimeout(promise, ms, timeoutMessage) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(timeoutMessage || 'REQUEST_TIMEOUT')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/* ---------- 前端运行时配置 ---------- */
export async function initAmapRuntime(force = false) {
  if (runtime.loaded && !force) return runtime;
  if (runtimePromise && !force) return runtimePromise;
  runtimePromise = (async () => {
    const base = String(APP_CONFIG.workerBase || '').trim().replace(/\/+$/, '');
    if (!base || base.indexOf('__WORKER_BASE__') !== -1) {
      runtime = { loaded: true, workerBase: '', amapJsKey: '', serviceEnabled: false, mapEnabled: false, error: 'WORKER_NOT_CONFIGURED' };
      return runtime;
    }
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), APP_CONFIG.configTimeout || 4500);
      let res;
      try {
        res = await fetch(`${base}/api/config`, { signal: ctrl.signal, cache: 'no-store' });
      } finally {
        clearTimeout(timer);
      }
      if (!res.ok) throw new Error('CONFIG_HTTP_' + res.status);
      const data = await res.json();
      runtime = {
        loaded: true,
        workerBase: base,
        amapJsKey: String(data.amapJsKey || ''),
        serviceEnabled: !!data.serviceEnabled,
        mapEnabled: !!data.mapEnabled && !!data.amapJsKey,
        error: ''
      };
    } catch (err) {
      console.warn('[citytrip] 读取高德代理配置失败，改用演示模式：', err && err.message);
      runtime = {
        loaded: true,
        workerBase: base,
        amapJsKey: '',
        serviceEnabled: false,
        mapEnabled: false,
        error: (err && err.name === 'AbortError') ? 'CONFIG_TIMEOUT' : (err && err.message) || 'CONFIG_FAILED'
      };
    }
    return runtime;
  })();
  return runtimePromise;
}

export function getRuntime() {
  return runtime;
}

export function hasAmapService() {
  return !!(runtime.serviceEnabled && runtime.workerBase);
}

export function hasAmapMap() {
  return !!(runtime.mapEnabled && runtime.amapJsKey && runtime.workerBase);
}

export function getAmapJsKey() {
  return runtime.amapJsKey;
}

export function getWorkerBase() {
  return runtime.workerBase;
}

/* ---------- 请求封装 ---------- */
function buildUrl(path, params) {
  const url = new URL(runtime.workerBase + '/api/amap' + path);
  Object.keys(params || {}).forEach(k => {
    const v = params[k];
    if (v === undefined || v === null || v === '') return;
    url.searchParams.set(k, String(v));
  });
  return url.toString();
}

async function callApi(path, params, timeout = REQUEST_TIMEOUT) {
  if (!hasAmapService()) throw new Error('NO_AMAP_SERVICE');
  return schedule(async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(buildUrl(path, params), {
        method: 'GET',
        signal: ctrl.signal,
        headers: { Accept: 'application/json' }
      });
      let data = null;
      try { data = await res.json(); } catch (e) { /* 非 JSON 响应 */ }
      if (!res.ok) {
        const code = (data && (data.error || data.infocode)) || ('AMAP_HTTP_' + res.status);
        const msg = (data && data.info) ? `${code}: ${data.info}` : String(code);
        const err = new Error(msg);
        err.code = code;
        err.status = res.status;
        throw err;
      }
      if (!data) throw new Error('AMAP_BAD_RESPONSE');
      return data;
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('AMAP_TIMEOUT');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  });
}

/** 输入提示（起点搜索） */
export async function searchTips(keyword) {
  if (!hasAmapService()) throw new Error('NO_AMAP_SERVICE');
  if (Date.now() < tipsBlockedUntil) throw new Error('AMAP_COOLDOWN');
  let data;
  try {
    data = await callApi('/v3/assistant/inputtips', {
      keywords: String(keyword || '').trim(),
      city: CITY.amapCity,
      citylimit: true
    }, 7000);
  } catch (err) {
    if (err.message === 'AMAP_TIMEOUT' || err.status >= 500 || err.status === 429) {
      tipsBlockedUntil = Date.now() + FAIL_COOLDOWN;
    }
    throw err;
  }
  const tips = (data && data.tips) || [];
  return tips.filter(t => t && t.name && t.location && String(t.location).includes(','))
    .map((t, i) => {
      const parts = String(t.location).split(',');
      return {
        id: 'tip-' + i + '-' + t.name,
        name: t.name,
        full: t.name,
        sub: t.district || t.address || '',
        lng: Number(parts[0]),
        lat: Number(parts[1]),
        kind: 'tip'
      };
    })
    .filter(t => isFinite(t.lng) && isFinite(t.lat) && t.lng > 117 && t.lng < 119 && t.lat > 24 && t.lat < 25.5)
    .slice(0, 6);
}

/** 逆地理编码：地图选点或当前位置转成可读名称 */
export async function reverseGeocode(lng, lat) {
  const data = await callApi('/v3/geocode/regeo', {
    location: `${Number(lng).toFixed(6)},${Number(lat).toFixed(6)}`,
    extensions: 'base'
  }, 7000);
  const rg = data && data.regeocode;
  if (!rg) throw new Error('AMAP_EMPTY_REGEO');
  const comp = rg.addressComponent || {};
  const street = comp.streetNumber && comp.streetNumber.street ? comp.streetNumber.street : '';
  const township = comp.township || '';
  let name = '';
  try {
    const pois = rg.pois;
    if (Array.isArray(pois) && pois.length && pois[0].name) name = pois[0].name;
  } catch (e) { /* extensions=base 不一定有 pois */ }
  if (!name) name = street || township || rg.formatted_address || L('地图选点', 'Map pin');
  return {
    name: String(name).trim(),
    address: String(rg.formatted_address || '').trim()
  };
}

/** 周边搜索：以起点为中心拉取真实 POI（由 Worker 代理并缓存） */
export async function searchAround(lng, lat, opts = {}) {
  if (!hasAmapService()) throw new Error('NO_AMAP_SERVICE');
  const radius = Math.max(500, Math.min(10000, Math.round(Number(opts.radius) || 3000)));
  const data = await callApi('/v3/place/around', {
    location: `${Number(lng).toFixed(6)},${Number(lat).toFixed(6)}`,
    types: opts.types || '110000',
    radius,
    offset: 25,
    page: 1,
    extensions: 'all',
    sortrule: 'weight'
  }, 8000);
  return Array.isArray(data && data.pois) ? data.pois : [];
}

/* ---------- 路线解析 ---------- */
function appendPolyline(out, str) {
  if (!str) return out;
  String(str).split(';').forEach(seg => {
    const p = seg.split(',');
    if (p.length < 2) return;
    const lng = Number(p[0]);
    const lat = Number(p[1]);
    if (!isFinite(lng) || !isFinite(lat)) return;
    const prev = out[out.length - 1];
    if (prev && prev.latitude === lat && prev.longitude === lng) return;
    out.push({ latitude: lat, longitude: lng });
  });
  return out;
}

function straightPath(from, to) {
  return [
    { latitude: from.lat, longitude: from.lng },
    { latitude: (from.lat + to.lat) / 2, longitude: (from.lng + to.lng) / 2 },
    { latitude: to.lat, longitude: to.lng }
  ];
}

export function parsePathResult(data) {
  const path = (data && data.route && data.route.paths && data.route.paths[0]) ||
    (data && data.paths && data.paths[0]);
  if (!path) throw new Error('AMAP_EMPTY_PATH');
  let distanceKm = Number(path.distance) / 1000;
  let seconds = Number(path.duration);
  if (!isFinite(distanceKm) || distanceKm <= 0) {
    const meters = (path.steps || []).reduce((sum, st) => sum + (Number(st.distance) || 0), 0);
    distanceKm = meters / 1000;
  }
  if (!isFinite(seconds) || seconds <= 0) {
    seconds = (path.steps || []).reduce((sum, st) => sum + (Number(st.duration) || 0), 0);
  }
  if (!isFinite(distanceKm) || distanceKm <= 0 || !isFinite(seconds) || seconds <= 0) {
    throw new Error('AMAP_BAD_PATH');
  }
  const points = [];
  (path.steps || []).forEach(step => appendPolyline(points, step.polyline));
  return {
    minutes: Math.max(1, Math.round(seconds / 60)),
    distanceKm,
    path: points.length >= 2 ? points : null,
    source: 'amap',
    rawDuration: seconds
  };
}

export function parseTransitResult(data, leg) {
  const route = (data && data.route) || data || {};
  const transits = route.transits || (data && data.transits);
  if (!transits || !transits.length) throw new Error('AMAP_EMPTY_TRANSIT');
  let best = transits[0];
  let bestSec = Infinity;
  transits.forEach(tr => {
    const sec = Number(tr.duration);
    if (isFinite(sec) && sec > 0 && sec < bestSec) {
      bestSec = sec;
      best = tr;
    }
  });
  let seconds = Number(best.duration);
  if (!isFinite(seconds) || seconds <= 0) {
    seconds = 0;
    (best.segments || []).forEach(seg => {
      if (seg.walking && Number(seg.walking.duration) > 0) seconds += Number(seg.walking.duration);
      const busline = seg.bus && seg.bus.buslines && seg.bus.buslines[0];
      if (busline && Number(busline.duration) > 0) seconds += Number(busline.duration);
    });
  }
  const totalMeters = Number(route.distance || data.distance || data.route_distance || 0);
  if (!isFinite(seconds) || seconds <= 0) throw new Error('AMAP_BAD_TRANSIT');
  const points = [];
  const lines = [];
  (best.segments || []).forEach(seg => {
    const walking = seg && seg.walking;
    if (walking && walking.steps) {
      walking.steps.forEach(st => appendPolyline(points, st.polyline));
    }
    const bus = seg && seg.bus;
    const busline = bus && bus.buslines && bus.buslines[0];
    if (busline) {
      if (busline.name) lines.push(String(busline.name).split('(')[0]);
      appendPolyline(points, busline.polyline);
    }
  });
  let distanceKm = totalMeters / 1000;
  if (!isFinite(distanceKm) || distanceKm <= 0) {
    let kmSum = 0;
    (best.segments || []).forEach(seg => {
      if (seg.walking) kmSum += Number(seg.walking.distance || 0) / 1000;
      const bl = seg.bus && seg.bus.buslines && seg.bus.buslines[0];
      if (bl) kmSum += Number(bl.distance || 0) / 1000;
    });
    distanceKm = kmSum;
  }
  let path = points.length >= 2 ? points : null;
  if (!path) path = straightPath(leg.from, leg.to);
  return {
    minutes: Math.max(1, Math.round(seconds / 60)),
    distanceKm: distanceKm > 0 ? distanceKm : 0,
    path,
    source: 'amap',
    rawDuration: seconds,
    transitLines: [...new Set(lines)].slice(0, 3)
  };
}

function legCacheKey(leg, mode) {
  return [
    Number(leg.from.lng).toFixed(6), Number(leg.from.lat).toFixed(6),
    Number(leg.to.lng).toFixed(6), Number(leg.to.lat).toFixed(6), mode
  ].join('|');
}

/** 高德单段算路 */
export function getAmapLegRoute(leg, mode) {
  const cacheKey = legCacheKey(leg, mode);
  if (routeCache.has(cacheKey)) return routeCache.get(cacheKey);
  if (!hasAmapService()) return Promise.reject(new Error('NO_AMAP_SERVICE'));
  if (Date.now() < routeBlockedUntil) return Promise.reject(new Error('AMAP_COOLDOWN'));

  const origin = `${Number(leg.from.lng).toFixed(6)},${Number(leg.from.lat).toFixed(6)}`;
  const destination = `${Number(leg.to.lng).toFixed(6)},${Number(leg.to.lat).toFixed(6)}`;
  let requestOnce;
  if (mode === 'walk') {
    requestOnce = () => callApi('/v3/direction/walking', { origin, destination }).then(parsePathResult);
  } else if (mode === 'bike') {
    requestOnce = () => callApi('/v3/direction/riding', { origin, destination }).then(parsePathResult);
  } else {
    requestOnce = () => callApi('/v3/direction/transit/integrated', {
      origin, destination, city: CITY.amapCity, cityd: CITY.amapCity, strategy: 0
    }).then(data => parseTransitResult(data, leg));
  }

  let attempt = 0;
  const run = () => Promise.resolve().then(requestOnce).catch(err => {
    // 高德个人 Key 的 QPS / 并发配额很紧：遇到超频不立刻回退估算，让出间隔后重试
    if (isQpsError(err) && attempt < QPS_RETRY_DELAYS.length) {
      const delay = QPS_RETRY_DELAYS[attempt];
      attempt += 1;
      return sleep(delay).then(run);
    }
    throw err;
  });

  const guarded = run().then(res => {
    consecutiveRouteFailures = 0;
    return res;
  }).catch(err => {
    routeCache.delete(cacheKey);
    if (!isQpsError(err)) {
      consecutiveRouteFailures += 1;
      if (consecutiveRouteFailures >= 2 || err.message === 'AMAP_TIMEOUT') {
        routeBlockedUntil = Date.now() + FAIL_COOLDOWN;
      }
    }
    throw err;
  });
  routeCache.set(cacheKey, guarded);
  return guarded;
}

/* ---------- 测试辅助 ---------- */
export const __test__ = {
  parsePathResult,
  parseTransitResult,
  legCacheKey,
  decodePolyline: str => appendPolyline([], str),
  clearCache() {
    routeCache.clear();
    routeBlockedUntil = 0;
    tipsBlockedUntil = 0;
    consecutiveRouteFailures = 0;
  }
};
