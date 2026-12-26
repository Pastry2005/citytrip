/**
 * 当前城市的运行时数据门面（业务代码只 import 这里，不直接绑定厦门）
 * 内部逻辑键（tags/theme/family/mode）保持中文规范值；展示名称通过 helper 按语言取。
 */
import { getActiveCityPack } from './cities/index.js';
import { L, isEn } from '../i18n.js';

const city = getActiveCityPack();

/* ---------- 与具体城市无关的交通方式常量 ---------- */
export const FAMILY = {
  walk: { short: '纯步行', shortEn: 'Pure Walk', label: '纯步行', labelEn: 'Pure walking', order: 0, cls: 'walk' },
  bike: { short: '纯骑行', shortEn: 'Pure Ride', label: '纯骑行', labelEn: 'Pure cycling', order: 1, cls: 'bike' },
  'bike-walk': { short: '骑行+步行', shortEn: 'Bike + Walk', label: '骑行接驳 + 步行', labelEn: 'Bike + walk', order: 2, cls: 'mixed' },
  'transit-walk': { short: '公交+步行', shortEn: 'Bus + Walk', label: '公交接驳 + 步行', labelEn: 'Bus + walk', order: 3, cls: 'transit' }
};

export const MODE_LABEL = { walk: '步行', bike: '骑行', transit: '公交' };
export const MODE_LABEL_EN = { walk: 'Walk', bike: 'Bike', transit: 'Transit' };
export function modeLabel(mode) {
  return L(MODE_LABEL[mode] || mode, MODE_LABEL_EN[mode] || mode);
}
export function familyShort(key) {
  const f = FAMILY[key];
  return f ? L(f.short, f.shortEn) : key;
}
export function familyLabel(key) {
  const f = FAMILY[key];
  return f ? L(f.label, f.labelEn) : key;
}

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

/* ---------- 展示层双语 helper ---------- */
export function tagLabel(tag) {
  const map = city.tagLabels || {};
  return L(tag, map[tag] || tag);
}
export function themeName(key) {
  const th = THEMES[key];
  return th ? L(th.name || key, th.nameEn || th.name || key) : key;
}
export function themeScene(key) {
  const th = THEMES[key];
  return th ? L(th.scene || '', th.sceneEn || th.scene || '') : '';
}
export function anchorName(a) {
  if (!a) return '';
  return L(a.name, a.nameEn || a.name);
}
export function anchorFull(a) {
  if (!a) return '';
  return L(a.full || a.name, a.fullEn || a.nameEn || a.full || a.name);
}
export function anchorDesc(a) {
  if (!a) return '';
  return L(a.desc || '', a.descEn || a.desc || '');
}
export function startName(s) {
  if (!s) return '';
  return L(s.name || s.label || '', s.nameEn || s.labelEn || s.name || s.label || '');
}
export function startLabel(s) {
  if (!s) return '';
  return L(s.label || s.name || '', s.labelEn || s.nameEn || s.label || s.name || '');
}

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
export const SERVICE_AREA_NAME_EN = city.serviceAreaNameEn || city.regionLabelEn || city.nameEn || city.name;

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

/* ---------- 供页面直接渲染的城市元信息（语言在页面加载时确定，切换语言会整页重载） ---------- */
const firstStart = START_SUGGESTIONS[0];
const pointKey = p => Number(p.lng).toFixed(4) + '|' + Number(p.lat).toFixed(4);
const startOptionKeys = new Set();
START_SUGGESTIONS.forEach(s => startOptionKeys.add(pointKey(s)));
ANCHORS.forEach(a => startOptionKeys.add(pointKey(a)));
const START_OPTION_COUNT = startOptionKeys.size;
const REGION_ZH = city.regionLabel || city.name;
const REGION_EN = city.regionLabelEn || city.nameEn || city.regionLabel || city.name;
const NAME_ZH = city.name;
const NAME_EN = city.nameEn || city.name;

export const CITY = {
  id: city.id,
  name: L(NAME_ZH, NAME_EN),
  nameZh: NAME_ZH,
  nameEn: NAME_EN,
  regionLabel: L(REGION_ZH, REGION_EN),
  serviceAreaName: L(SERVICE_AREA_NAME, SERVICE_AREA_NAME_EN),
  eyebrow: L(city.eyebrow || `${city.name} · CITYTRIP`, city.eyebrowEn || `${NAME_EN} · CITYTRIP`),
  amapCity: city.amapCity || city.name,
  amapCityCode: city.amapCityCode || '',
  pinChar: city.pinChar || city.name.slice(0, 1),
  placeholder: L(
    city.placeholder || (firstStart ? `输入起点，比如 ${firstStart.label || firstStart.name}` : '输入起点'),
    city.placeholderEn || (firstStart ? `Enter a start, e.g. ${firstStart.labelEn || firstStart.nameEn || firstStart.label}` : 'Enter a start')
  ),
  anchorCount: ANCHORS.length,
  startCount: START_SUGGESTIONS.length,
  startOptionCount: START_OPTION_COUNT,
  tagCount: TAGS.length,
  demoCountHint: L(
    `内测版：${START_OPTION_COUNT} 个快捷地点，也可地图选点`,
    `Beta: ${START_OPTION_COUNT} quick points, or pick on the map`
  ),
  searchEmptyHint: L(
    `演示模式尚未收录这个地址：点「地图选点」可选任意位置，或从 ${START_OPTION_COUNT} 个精选地点里选；高德服务开启后还能按地址联想。`,
    `This address isn't in demo mode yet: use "Pick on map" to choose any spot, or pick one of the ${START_OPTION_COUNT} featured places. With AMap enabled, address suggestions are available too.`
  ),
  coverageText: L(
    `${REGION_ZH} ${ANCHORS.length} 个内置保底候选点，覆盖岛内外六区；正常会优先拉取你周边的真实 POI，接口不可用时才回退到这批保底点。`,
    `${ANCHORS.length} built-in fallback candidates cover all six districts of ${NAME_EN}. Nearby real POIs are fetched first; this list is only used when the API is unavailable.`
  ),
  catalogText: L(`${NAME_ZH}内置候选点`, `${NAME_EN} built-in candidates`)
};

export { isEn };
