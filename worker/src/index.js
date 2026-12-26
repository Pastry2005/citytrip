/**
 * 漫游志 CityTrip · Cloudflare Worker 高德代理
 *
 * 作用：
 * 1. /api/config               前端读取「服务是否配置」与可公开的 JS API Key（Key 不写进公开仓库）
 * 2. /api/amap/*               路线规划 / 输入提示 / 逆地理编码 / 周边搜索；Worker 附加 Web 服务 Key，只放行白名单路径
 * 3. /_AMapService/*           高德 JS API 2.0 的 serviceHost 代理；Worker 附加安全密钥 jscode
 *
 * 所有高德密钥都保存在 Worker 环境变量（Secret）里：
 *   AMAP_WEB_KEY  Web服务 Key（仅服务端使用）
 *   AMAP_JS_KEY   Web端(JS API) Key（运行时下发给本站，受高德域名白名单限制）
 *   AMAP_JSCODE   JS API 安全密钥 jscode（从不下发给前端）
 */

const AMAP_API = {
  '/v3/direction/walking': { ttl: 1800 },
  '/v3/direction/riding': { ttl: 1800 },
  '/v3/direction/transit/integrated': { ttl: 600 },
  '/v3/assistant/inputtips': { ttl: 86400 },
  '/v3/geocode/regeo': { ttl: 86400 * 7 },
  '/v3/place/around': { ttl: 21600 }
};

const RATE_LIMIT_DEFAULT = 180;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const origin = request.headers.get('Origin');
    const allowedOrigin = getAllowedOrigin(origin, env);

    // 预检
    if (request.method === 'OPTIONS') {
      if (!allowedOrigin) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
    }

    // 健康检查（不含任何密钥信息）
    if (path === '/api/health' && request.method === 'GET') {
      const headers = allowedOrigin ? corsHeaders(allowedOrigin) : {};
      return jsonResponse({
        ok: true,
        serviceConfigured: Boolean(env.AMAP_WEB_KEY),
        mapConfigured: Boolean(env.AMAP_JS_KEY && env.AMAP_JSCODE)
      }, 200, headers);
    }

    // 除健康检查外，一律要求来源在白名单内
    if (!allowedOrigin) {
      return jsonResponse({ error: 'ORIGIN_NOT_ALLOWED' }, 403, {});
    }
    const headers = corsHeaders(allowedOrigin);

    if (path === '/api/config') {
      if (request.method !== 'GET') return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405, headers);
      const jsKey = String(env.AMAP_JS_KEY || '').trim();
      const jsCode = String(env.AMAP_JSCODE || '').trim();
      const webKey = String(env.AMAP_WEB_KEY || '').trim();
      return jsonResponse({
        ok: true,
        amapJsKey: jsKey,
        serviceEnabled: Boolean(webKey),
        mapEnabled: Boolean(jsKey && jsCode),
        version: 'web-1.1.0'
      }, 200, Object.assign(headers, { 'Cache-Control': 'no-store' }));
    }

    if (path.startsWith('/_AMapService/')) {
      return handleAmapService(request, url, env, allowedOrigin, headers);
    }

    if (path.startsWith('/api/amap/')) {
      return handleApiAmap(request, url, env, ctx, allowedOrigin, headers);
    }

    return jsonResponse({ error: 'NOT_FOUND' }, 404, headers);
  }
};

function getAllowedOrigin(origin, env) {
  if (!origin) return '';
  const list = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  return list.includes(origin) ? origin : '';
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, X-Requested-With, Cache-Control',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function jsonResponse(data, status, extraHeaders) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }, extraHeaders || {})
  });
}

/** 轻量按 IP 每分钟限流（Cache API，边缘节点内生效；只防误刷，不追求精确） */
async function isRateLimited(request, env) {
  const limit = Number(env.RATE_LIMIT_PER_MIN || RATE_LIMIT_DEFAULT);
  if (!isFinite(limit) || limit <= 0) return false;
  try {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const minute = Math.floor(Date.now() / 60000);
    const keyUrl = `https://rate.citytrip.internal/${encodeURIComponent(ip)}/${minute}`;
    const key = new Request(keyUrl, { method: 'GET' });
    const cached = await caches.default.match(key);
    let count = 0;
    if (cached) count = Number(await cached.text()) || 0;
    if (count >= limit) return true;
    await caches.default.put(key, new Response(String(count + 1), {
      headers: { 'Cache-Control': 'public, max-age=70' }
    }));
    return false;
  } catch (e) {
    return false;
  }
}

/* ---------- 前端自定义接口：/api/amap/* → restapi.amap.com ---------- */
async function handleApiAmap(request, url, env, ctx, origin, headers) {
  if (request.method !== 'GET') return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405, headers);

  const relPath = url.pathname.slice('/api/amap'.length);
  const rule = AMAP_API[relPath];
  if (!rule) return jsonResponse({ error: 'PATH_NOT_ALLOWED' }, 404, headers);

  if (!env.AMAP_WEB_KEY) {
    return jsonResponse({ error: 'AMAP_WEB_KEY_NOT_CONFIGURED' }, 503, headers);
  }
  if (await isRateLimited(request, env)) {
    return jsonResponse({ error: 'RATE_LIMITED' }, 429, Object.assign(headers, { 'Retry-After': '30' }));
  }

  // 只保留普通参数，去掉 key / jscode 等敏感或无关字段；按参数名排序后作为缓存键
  const params = [];
  for (const [k, v] of url.searchParams) {
    if (k === 'key' || k === 'jscode' || k === '_' || k === 'callback') continue;
    if (String(v).length > 220) continue;
    params.push([k, String(v)]);
    if (params.length >= 24) break;
  }
  params.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  const cacheKeyUrl = `https://cache.citytrip.internal${relPath}?${new URLSearchParams(params).toString()}`;
  const cacheKey = new Request(cacheKeyUrl, { method: 'GET' });

  let cached = null;
  try { cached = await caches.default.match(cacheKey); } catch (e) { /* ignore */ }
  if (cached) {
    const body = await cached.text();
    return new Response(body, {
      status: 200,
      headers: Object.assign({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${rule.ttl}`,
        'X-CityTrip-Cache': 'HIT'
      }, headers)
    });
  }

  const target = new URL('https://restapi.amap.com' + relPath);
  params.forEach(([k, v]) => target.searchParams.set(k, v));
  target.searchParams.set('key', env.AMAP_WEB_KEY);

  let upstream;
  try {
    upstream = await fetch(target.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' }
    });
  } catch (e) {
    return jsonResponse({ error: 'UPSTREAM_NETWORK' }, 502, headers);
  }

  const text = await upstream.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) {
    return jsonResponse({ error: 'UPSTREAM_BAD_RESPONSE', status: upstream.status }, 502, headers);
  }

  if (!upstream.ok || String(data.status) !== '1') {
    return jsonResponse({
      error: 'AMAP_UPSTREAM_ERROR',
      info: data.info || 'unknown',
      infocode: data.infocode || 'unknown',
      upstreamStatus: upstream.status
    }, 502, headers);
  }

  const cacheable = new Response(text, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${rule.ttl}`
    }
  });
  try { ctx.waitUntil(caches.default.put(cacheKey, cacheable)); } catch (e) { /* ignore */ }

  return new Response(text, {
    status: 200,
    headers: Object.assign({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${rule.ttl}`,
      'X-CityTrip-Cache': 'MISS'
    }, headers)
  });
}

/* ---------- 高德 JS API serviceHost 代理：/_AMapService/* ---------- */
async function handleAmapService(request, url, env, origin, headers) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405, headers);
  }
  if (await isRateLimited(request, env)) {
    return jsonResponse({ error: 'RATE_LIMITED' }, 429, Object.assign(headers, { 'Retry-After': '30' }));
  }

  const restPath = url.pathname.slice('/_AMapService'.length) || '/';
  let targetBase = 'https://restapi.amap.com';
  if (restPath === '/v4/map/styles' || restPath.startsWith('/v4/map/styles/')) {
    targetBase = 'https://webapi.amap.com';
  }

  const target = new URL(targetBase + restPath + url.search);
  target.searchParams.set('jscode', env.AMAP_JSCODE || '');
  if (env.AMAP_JS_KEY) target.searchParams.set('key', env.AMAP_JS_KEY);

  const init = {
    method: request.method,
    headers: { Accept: request.headers.get('Accept') || 'application/json' }
  };
  if (request.method === 'POST') {
    const ct = request.headers.get('Content-Type');
    if (ct) init.headers['Content-Type'] = ct;
    init.body = await request.text();
  }

  let upstream;
  try {
    upstream = await fetch(target.toString(), init);
  } catch (e) {
    return jsonResponse({ error: 'UPSTREAM_NETWORK' }, 502, headers);
  }

  const outHeaders = new Headers(headers);
  const upCt = upstream.headers.get('Content-Type');
  if (upCt) outHeaders.set('Content-Type', upCt);
  return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
}
