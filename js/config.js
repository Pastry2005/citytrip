/**
 * CityTrip · public web configuration
 *
 * Public values only:
 * - workerBase: AMap API proxy (Cloudflare Worker)
 * - The AMap Web Service key and security code stay in Worker secrets and never reach the frontend
 * - The web (JS API) key is delivered by Worker /api/config at runtime for map loading
 *   (it is a browser-side key protected by domain allowlist and jscode)
 */
import { L } from './i18n.js';

export const APP_CONFIG = {
  cityId: 'xiamen',
  version: '1.2.1',
  workerBase: 'https://citytrip-amap-proxy.pastry2005.workers.dev',
  // Frontend config request timeout (ms); fall back to demo mode when the proxy is unreachable
  configTimeout: 4500
};

export const DATA_META = {
  edition: L('Web 内测版', 'Web Beta'),
  updatedAt: '2026-12',
  heatLabel: L('编辑精选指数', "Editor's Picks Index"),
  heatShort: L('精选指数', 'Picks Index'),
  disclaimer: L(
    '内测版的热度为编辑维护的样本分，不是实时抓取，也不代表真实客流；正式上线前需接入真实数据并标注样本量与更新时间。',
    "In this beta, popularity is an editorially maintained sample score — not live data, and not real footfall. Before a formal launch it should be backed by real data with sample size and update time stated."
  )
};
