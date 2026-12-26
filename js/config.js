/**
 * 漫游志 CityTrip · Web 版公开配置
 *
 * 这里只放可以公开的信息：
 * - workerBase：高德 API 代理地址（Cloudflare Worker）
 * - 高德 Web 服务 Key 与安全密钥 jscode 只保存在 Worker 环境变量里，前端不接触
 * - Web 端(JS API) Key 由 Worker 的 /api/config 按需下发，用于加载地图（本身是浏览器端 Key，受域名白名单与 jscode 保护）
 */
import { L } from './i18n.js';

export const APP_CONFIG = {
  cityId: 'xiamen',
  version: '1.2.0',
  workerBase: 'https://citytrip-amap-proxy.pastry2005.workers.dev',
  // 前端配置请求的超时（毫秒）；连不上代理时自动退回演示模式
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
