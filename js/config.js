/**
 * CityTrip · public web configuration
 *
 * Public values only:
 * - proxyBases: public AMap API proxy entries. The app probes them in parallel and uses the first healthy one.
 *   The Pages entry relays to the Worker entry, so both share the same server-side secrets.
 * - The AMap Web Service key and security code stay in Cloudflare secrets and never reach the frontend
 * - The web (JS API) key is delivered by the active proxy at runtime for map loading
 *   (it is a browser-side key protected by domain allowlist and jscode)
 */
import { L } from './i18n.js';

export const APP_CONFIG = {
  cityId: 'xiamen',
  version: '1.2.2',
  proxyBases: [
    'https://citytrip-amap-proxy.pages.dev',
    'https://citytrip-amap-proxy.pastry2005.workers.dev'
  ],
  // Per-entry config probe timeout (ms); entries are probed in parallel and the app falls back to demo mode only when all fail
  configTimeout: 5500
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
