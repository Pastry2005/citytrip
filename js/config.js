/**
 * 漫游志 CityTrip · Web 版公开配置
 *
 * 这里只放可以公开的信息：
 * - workerBase：高德 API 代理地址（Cloudflare Worker），前端不保存任何高德密钥
 * - 高德 Web服务 Key / Web端(JS API) Key / 安全密钥 jscode 都保存在代理环境变量里
 */
export const APP_CONFIG = {
  cityId: 'xiamen',
  version: '1.0.0',
  workerBase: 'https://citytrip-amap-proxy.pastry2005.workers.dev',
  // 前端配置请求的超时（毫秒）；连不上代理时自动退回演示模式
  configTimeout: 4500
};

export const DATA_META = {
  edition: 'Web 内测版',
  updatedAt: '2026-12',
  heatLabel: '编辑精选指数',
  heatShort: '精选指数',
  disclaimer: '内测版的热度为编辑维护的样本分，不是实时抓取，也不代表真实客流；正式上线前需接入真实数据并标注样本量与更新时间。'
};
