/**
 * 候选点来源（三层兜底）：
 * 1. 正常：以起点为中心向高德拉取周边真实 POI（主路径）
 * 2. 失败 / 结果太少：回退到覆盖厦门全市的内置保底骨架
 * 3. 有历史成功结果：优先用本地缓存，再退保底骨架
 */
import { ANCHORS, CITY, TAGS, THEMES, projectPoint } from './data/anchors.js';
import * as amap from './amap.js';
import { straightKm, clamp } from './geo.js';
import { L } from './i18n.js';

const CACHE_KEY = 'citytrip:poi-cache:v1';
const FRESH_MS = 12 * 60 * 60 * 1000;
const STALE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 12;

const TYPE_EN = {
  '公园': 'Park', '旅游景点': 'Attraction', '风景名胜': 'Scenic spot', '寺庙': 'Temple',
  '城市广场': 'Plaza', '湖泊': 'Lake', '海滩': 'Beach', '森林公园': 'Forest park',
  '湿地公园': 'Wetland park', '科教文化场所': 'Culture venue', '博物馆': 'Museum',
  '纪念馆': 'Memorial hall', '展览馆': 'Exhibition hall', '图书馆': 'Library',
  '商场': 'Mall', '购物中心': 'Shopping centre', '海滩浴场': 'Beach', '港口': 'Harbour',
  '桥': 'Bridge', '阶梯': 'Steps', '岛': 'Island', '水域': 'Water body',
  '体育场馆': 'Sports venue', '会展中心': 'Convention centre', '宗教场所': 'Religious site'
};

function readCacheMap() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

function writeCacheMap(map) {
  try {
    const entries = Object.entries(map)
      .filter(([, v]) => v && Array.isArray(v.candidates))
      .sort((a, b) => (b[1].savedAt || 0) - (a[1].savedAt || 0))
      .slice(0, MAX_ENTRIES);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch (e) { /* 隐私模式或存储满时忽略，不影响当前使用 */ }
}

export function radiusFor(T, pref) {
  return clamp(Math.round(T / 60 * (pref === 'walk' ? 1800 : 3200)), 1200, 10000);
}

function cacheKeyOf(start, radius) {
  const lng = Number(start.lng).toFixed(2);
  const lat = Number(start.lat).toFixed(2);
  return `${CITY.id}|${lng}|${lat}|${Math.round(radius / 500)}`;
}

function saveCache(key, candidates) {
  const map = readCacheMap();
  map[key] = { savedAt: Date.now(), candidates };
  writeCacheMap(map);
}

function readCache(key) {
  const entry = readCacheMap()[key];
  if (!entry || !Array.isArray(entry.candidates) || !entry.candidates.length) return null;
  const age = Date.now() - Number(entry.savedAt || 0);
  if (!(age >= 0 && age <= STALE_MS)) return null;
  return { candidates: entry.candidates, fresh: age <= FRESH_MS, savedAt: Number(entry.savedAt || 0) };
}

export function normalizePoi(poi, index = 0) {
  if (!poi || !poi.name || !poi.location) return null;
  const parts = String(poi.location).split(',');
  const lng = Number(parts[0]);
  const lat = Number(parts[1]);
  if (!isFinite(lng) || !isFinite(lat)) return null;
  const name = String(poi.name).trim();
  if (!name || /停车场|收费站|公厕|卫生间|公交站|地铁站|加油站|充电站|售票处|出入口|培训|幼儿园|学校|公司|公寓|疗养院/.test(name)) return null;
  const type = String(poi.type || '');
  const typeShort = type.split(';').slice(-1)[0] || '周边地点';
  const hay = `${name} ${type}`;
  const tags = [];
  const add = t => { if (TAGS.includes(t) && !tags.includes(t)) tags.push(t); };
  if (/公园|广场|植物|湿地|森林|山|绿地|风景|园林/.test(hay)) add('公园绿地');
  if (/海|湾|湖|溪|河|水库|沙滩|海滩|码头|港|岛|湿地|栈道|红树林|亲水/.test(hay)) add('亲水岸线');
  if (/街|巷|老城|古城|古镇|市场|寺|庙|宫|祠|村|镇|步行街|历史/.test(hay)) add('老城街巷');
  if (/咖啡|书店|文创|艺术|画|工坊|市集|商场|购物|商业|小店|酒吧/.test(hay)) add('文艺小店');
  if (/观景|夜景|灯光|塔|大桥|摩天|会展|广场/.test(hay)) add('夜景');
  const ratingRaw = poi.biz_ext && poi.biz_ext.rating;
  const rating = Number(ratingRaw);
  const hasRating = isFinite(rating) && rating > 0;
  if (!tags.length) add('热门打卡');
  if (tags.length < 2 && hasRating && rating >= 4.5) add('热门打卡');
  let theme = 'city';
  if (tags.includes('亲水岸线')) theme = /海|湾|沙滩|海滩|码头|港|岛/.test(hay) ? 'coast' : 'lake';
  else if (tags.includes('公园绿地')) theme = 'garden';
  else if (tags.includes('老城街巷')) theme = 'oldtown';
  else if (tags.includes('文艺小店')) theme = 'oldtown';
  else if (tags.includes('夜景')) theme = 'city';
  if (!THEMES[theme]) theme = Object.keys(THEMES)[0] || 'lake';
  const heat = hasRating ? Math.round(clamp(rating * 20, 45, 98)) : 68;
  const descParts = ['高德周边', typeShort];
  const descEnParts = ['AMap nearby', TYPE_EN[typeShort] || 'Place of interest'];
  if (hasRating) { descParts.push(`评分 ${rating.toFixed(1)}`); descEnParts.push(`Rating ${rating.toFixed(1)}`); }
  if (poi.address && typeof poi.address === 'string') { descParts.push(poi.address); descEnParts.push(poi.address); }
  return projectPoint({
    id: 'poi-' + String(poi.id || `${index}-${name}`).replace(/[^\w-]/g, '').slice(0, 40),
    name,
    full: name,
    lng,
    lat,
    tags,
    theme,
    heat,
    heatSource: hasRating ? 'amap-rating' : 'default',
    rating: hasRating ? rating : null,
    desc: descParts.join(' · '),
    descEn: descEnParts.join(' · '),
    source: 'amap'
  });
}

/** 合并动态候选与内置保底点：优先保留高德 POI，近距离同名/近邻去重 */
export function mergeCandidates(dynamic) {
  const out = [];
  const list = Array.isArray(dynamic) ? dynamic : [];
  list.forEach(p => out.push(p));
  ANCHORS.forEach(a => {
    const dup = out.some(p =>
      (p.name === a.name || p.full === a.full) ||
      straightKm(p, a) < 0.12
    );
    if (!dup) out.push(projectPoint(a));
  });
  return out;
}

export function clearPoiCache() {
  try { localStorage.removeItem(CACHE_KEY); } catch (e) { /* ignore */ }
}

/**
 * 读取本轮候选点。永不抛错；返回 { candidates, info }。
 * info.source: amap | cache | builtin
 */
export async function loadCandidates(params) {
  const start = params && params.start;
  if (!start || !isFinite(Number(start.lng)) || !isFinite(Number(start.lat))) {
    return { candidates: ANCHORS, info: { source: 'builtin', count: ANCHORS.length } };
  }
  const radius = radiusFor(Number(params.budget) || 60, params.pref || 'any');
  const key = cacheKeyOf(start, radius);
  const cached = readCache(key);

  if (amap.hasAmapService()) {
    try {
      const pois = await amap.searchAround(start.lng, start.lat, { radius });
      const normalized = [];
      const seen = new Set();
      pois.forEach((p, i) => {
        const n = normalizePoi(p, i);
        if (!n) return;
        const k = n.name + '|' + n.lng.toFixed(4) + '|' + n.lat.toFixed(4);
        if (seen.has(k)) return;
        seen.add(k);
        normalized.push(n);
      });
      if (normalized.length >= 3) {
        saveCache(key, normalized);
        return {
          candidates: mergeCandidates(normalized),
          info: { source: 'amap', count: normalized.length, radius, message: L(`已载入周边 ${normalized.length} 个高德真实地点`, `Loaded ${normalized.length} real places nearby from AMap`) }
        };
      }
    } catch (err) {
      console.warn('[citytrip] 高德拉取周边地点失败，改用缓存/内置保底点：', err && err.message);
    }
  }

  if (cached) {
    return {
      candidates: mergeCandidates(cached.candidates),
      info: { source: 'cache', count: cached.candidates.length, radius, savedAt: cached.savedAt, message: L(`高德暂时不可用，已使用本机缓存的 ${cached.candidates.length} 个周边地点`, `AMap is temporarily unavailable — using ${cached.candidates.length} nearby places cached on this device`) }
    };
  }
  return {
    candidates: ANCHORS,
    info: { source: 'builtin', count: ANCHORS.length, radius, message: L(`高德周边暂时不可用，已使用 ${ANCHORS.length} 个覆盖全市的内置保底点`, `Nearby AMap search is temporarily unavailable — using ${ANCHORS.length} built-in fallback points across the city`) }
  };
}

export const __test__ = { normalizePoi, mergeCandidates, radiusFor, cacheKeyOf };
