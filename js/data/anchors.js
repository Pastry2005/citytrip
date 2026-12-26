/**
 * 当前城市的运行时数据门面（业务代码只 import 这里，不直接绑定厦门）
 */
import { getActiveCityPack } from './cities/index.js';

const city = getActiveCityPack();

/* ---------- 与具体城市无关的交通方式常量 ---------- */
export const FAMILY = {
  walk: { short: '纯步行', label: '纯步行', order: 0, cls: 'walk' },
  bike: { short: '纯骑行', label: '纯骑行', order: 1, cls: 'bike' },
  'bike-walk': { short: '骑行+步行', label: '骑行接驳 + 步行', order: 2, cls: 'mixed' },
  'transit-walk': { short: '公交+步行', label: '公交接驳 + 步行', order: 3, cls: 'transit' }
};

export const MODE_LABEL = { walk: '步行', bike: '骑行', transit: '公交' };
export const MODE_COLOR = { walk: '#df603d', bike: '#2c8d87', transit: '#6b63ab' };
export const MODE_COLOR_SOFT = { walk: '#f0a58f', bike: '#8cc8c3', transit: '#b5aed8' };

/* ---------- 城市包 → 运行时数据（拷贝一份，避免多次引用互相污染） ---------- */
export const TAGS = (city.tags || []).slice();
export const TAG_COLORS = Object.assign({}, city.tagColors || {});
export const START_SUGGESTIONS = (city.startSuggestions || []).map(s => Object.assign({}, s));
export const ANCHORS = (city.anchors || []).map(a => Object.assign({}, a));
export const HEAT_WEIGHTS = Object.assign({ social: 0.40, visit: 0.30, search: 0.20, trend: 0.10 }, city.heatWeights || {});
export const THEMES = Object.assign({}, city.themes || {});
export const DEFAULT_TAGS = (city.defaultTags && city.defaultTags.length ? city.defaultTags : TAGS.slice(0, Math.min(2, TAGS.length)))
  .filter(t => TAGS.includes(t));

const projection = Object.assign(
  { originLng: 0, originLat: 0, xScale: 6000, yScale: 6400 },
  city.projection || {}
);

/** 把经纬度投到以城市为原点的平面坐标（只用于环线角度的粗略排序） */
export function projectPoint(p) {
  return Object.assign({}, p, {
    x: typeof p.x === 'number' ? p.x : (p.lng - projection.originLng) * projection.xScale,
    y: typeof p.y === 'number' ? p.y : (projection.originLat - p.lat) * projection.yScale
  });
}

START_SUGGESTIONS.forEach(s => {
  const p = projectPoint(s);
  s.x = p.x;
  s.y = p.y;
});

ANCHORS.forEach(a => {
  a.heat = Math.round(
    a.heatParts.social * HEAT_WEIGHTS.social +
    a.heatParts.visit * HEAT_WEIGHTS.visit +
    a.heatParts.search * HEAT_WEIGHTS.search +
    a.heatParts.trend * HEAT_WEIGHTS.trend
  );
  const p = projectPoint(a);
  a.x = p.x;
  a.y = p.y;
});

export const SERVICE_BOUNDS = city.serviceBounds ? Object.assign({}, city.serviceBounds) : null;
export const SERVICE_AREA_NAME = city.serviceAreaName || city.regionLabel || city.name;

/** 当前城市路线库的覆盖范围；城市包未配置边界时不拦 */
export function inServiceArea(p) {
  if (!SERVICE_BOUNDS) return true;
  const lng = Number(p && p.lng);
  const lat = Number(p && p.lat);
  if (!isFinite(lng) || !isFinite(lat)) return false;
  return lng >= SERVICE_BOUNDS.minLng && lng <= SERVICE_BOUNDS.maxLng &&
    lat >= SERVICE_BOUNDS.minLat && lat <= SERVICE_BOUNDS.maxLat;
}

export function findAnchor(id) {
  return ANCHORS.find(a => a.id === id) || null;
}

/* ---------- 供页面直接渲染的城市元信息 ---------- */
const firstStart = START_SUGGESTIONS[0];
const pointKey = p => Number(p.lng).toFixed(4) + '|' + Number(p.lat).toFixed(4);
const startOptionKeys = new Set();
START_SUGGESTIONS.forEach(s => startOptionKeys.add(pointKey(s)));
ANCHORS.forEach(a => startOptionKeys.add(pointKey(a)));
const START_OPTION_COUNT = startOptionKeys.size;

export const CITY = {
  id: city.id,
  name: city.name,
  regionLabel: city.regionLabel || city.name,
  serviceAreaName: SERVICE_AREA_NAME,
  eyebrow: city.eyebrow || `${city.name} · CITYTRIP`,
  amapCity: city.amapCity || city.name,
  amapCityCode: city.amapCityCode || '',
  pinChar: city.pinChar || city.name.slice(0, 1),
  placeholder: city.placeholder || (firstStart ? `输入起点，比如 ${firstStart.label || firstStart.name}` : '输入起点'),
  anchorCount: ANCHORS.length,
  startCount: START_SUGGESTIONS.length,
  startOptionCount: START_OPTION_COUNT,
  tagCount: TAGS.length,
  demoCountHint: `内测版：${START_OPTION_COUNT} 个快捷地点，也可地图选点`,
  searchEmptyHint: `演示模式尚未收录这个地址：点「地图选点」可选任意位置，或从 ${START_OPTION_COUNT} 个精选地点里选；高德服务开启后还能按地址联想。`,
  coverageText: `${city.regionLabel || city.name} ${ANCHORS.length} 个编辑精选落脚点，全部可当起点；另有 ${START_SUGGESTIONS.length} 个常用起点；起终点单程模式尚未开放。`,
  catalogText: `${city.name}精选地点`
};
