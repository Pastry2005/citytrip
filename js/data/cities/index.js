/**
 * 城市注册表（多城市唯一入口）
 *
 * 加一座城市：
 *   1) 复制 js/data/cities/xiamen.js 为 js/data/cities/<城市id>.js，填真实地点数据；
 *   2) 在下面 PACKS 里加一行：<城市id>: <导入的变量>；
 *   3) 把 js/config.js 的 cityId 改成新 id。
 * 不需要改引擎、视图或页面逻辑。
 */
import xiamen from './xiamen.js';
import { APP_CONFIG } from '../../config.js';

const PACKS = {
  xiamen
};

const DEFAULT_CITY_ID = 'xiamen';

/** 已注册城市列表，给以后的城市选择页/调试用 */
export function listCities() {
  return Object.keys(PACKS).map(id => {
    const p = PACKS[id];
    return { id: p.id, name: p.name, regionLabel: p.regionLabel || p.name };
  });
}

export function getCityPack(id) {
  return PACKS[id] || null;
}

export function getActiveCityPack() {
  const id = APP_CONFIG.cityId || DEFAULT_CITY_ID;
  const pack = PACKS[id];
  if (!pack) {
    throw new Error(`CITY_PACK_NOT_FOUND: 未在 js/data/cities/index.js 注册城市 "${id}"`);
  }
  return pack;
}

export { DEFAULT_CITY_ID };
