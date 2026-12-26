/**
 * CityTrip · Cloudflare Pages stateless relay
 *
 * The app tries this Pages entry first because pages.dev and workers.dev can be
 * blocked independently on different networks. This function forwards the
 * request to the Worker, which owns the AMap secrets and talks to AMap.
 */
const UPSTREAM = 'https://citytrip-amap-proxy.pastry2005.workers.dev';

export async function onRequest(context) {
  const request = context.request;
  const incoming = new URL(request.url);
  const target = new URL(incoming.pathname + incoming.search, UPSTREAM);
  const headers = new Headers(request.headers);
  headers.delete('host');

  const init = { method: request.method, headers, redirect: 'manual' };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = await request.arrayBuffer();
  }

  let upstream;
  try {
    upstream = await fetch(target.toString(), init);
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: 'PROXY_UPSTREAM_UNREACHABLE' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }

  const outHeaders = new Headers(upstream.headers);
  outHeaders.set('X-CityTrip-Proxy', 'pages');
  return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
}