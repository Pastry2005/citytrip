/**
 * 地图层：高德 JS API 2.0 底图 + 自定义编号标记/分段折线；
 * 未配置或加载失败时退回一张「示意地图」SVG，功能和配色保持完整，不冒充真实底图。
 */
import * as amap from './amap.js';
import { MODE_COLOR, MODE_COLOR_SOFT } from './data/anchors.js';
import { L } from './i18n.js';

let amapScriptPromise = null;

function escAttr(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ---------- 高德 JS API 加载 ---------- */
export async function loadAmapJs() {
  if (window.AMap && window.AMap.Map) return window.AMap;
  if (!amap.hasAmapMap()) throw new Error('NO_AMAP_JS_KEY');
  if (amapScriptPromise) return amapScriptPromise;
  const key = amap.getAmapJsKey();
  const workerBase = amap.getWorkerBase().replace(/\/+$/, '');
  amapScriptPromise = new Promise((resolve, reject) => {
    // 官方推荐：安全密钥不落前端，通过 serviceHost 指向代理，由代理附加 jscode
    window._AMapSecurityConfig = { serviceHost: workerBase };
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(key)}`;
    script.onload = () => {
      if (window.AMap && window.AMap.Map) resolve(window.AMap);
      else reject(new Error('AMAP_LOAD_EMPTY'));
    };
    script.onerror = () => reject(new Error('AMAP_LOAD_NETWORK'));
    document.head.appendChild(script);
  }).catch(err => {
    amapScriptPromise = null;
    throw err;
  });
  return amapScriptPromise;
}

/* ---------- 示意地图（SVG） ---------- */
function escText(s) {
  return escAttr(s);
}

function createFallbackRouteMap(container, opts, note) {
  let clickBound = false;
  function render(route, vm, ui = {}) {
    const W = 820, H = 480, pad = 54;
    const pts = [];
    const push = (lng, lat) => { if (isFinite(lng) && isFinite(lat)) pts.push([lng, lat]); };
    push(route.params.start.lng, route.params.start.lat);
    route.anchors.forEach(a => push(a.lng, a.lat));
    route.legs.forEach(l => {
      if (l.path && l.path.length >= 2) {
        l.path.forEach(p => push(p.longitude !== undefined ? p.longitude : p.lng, p.latitude !== undefined ? p.latitude : p.lat));
      }
    });
    let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
    pts.forEach(([lng, lat]) => {
      minLng = Math.min(minLng, lng); maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
    });
    if (!isFinite(minLng)) { minLng = 118.08; maxLng = 118.14; minLat = 24.44; maxLat = 24.49; }
    const spanLng = Math.max(maxLng - minLng, 0.008);
    const spanLat = Math.max(maxLat - minLat, 0.006);
    minLng -= spanLng * 0.14; maxLng += spanLng * 0.14;
    minLat -= spanLat * 0.16; maxLat += spanLat * 0.16;
    const xOf = lng => pad + (lng - minLng) / (maxLng - minLng) * (W - pad * 2);
    const yOf = lat => H - pad - (lat - minLat) / (maxLat - minLat) * (H - pad * 2);

    // 底层用很淡的等高线/水系笔触做一点纸面感，不冒充真实路网
    const gridLines = [];
    for (let i = 1; i < 7; i++) {
      const x = (W / 7) * i;
      gridLines.push(`<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${H}" stroke="#d9cfbd" stroke-width="1" opacity=".42"/>`);
    }
    for (let i = 1; i < 4; i++) {
      const y = (H / 4) * i;
      gridLines.push(`<line x1="0" y1="${y.toFixed(1)}" x2="${W}" y2="${y.toFixed(1)}" stroke="#d9cfbd" stroke-width="1" opacity=".42"/>`);
    }

    let lines = '';
    route.legs.forEach((leg, idx) => {
      const raw = (leg.path && leg.path.length >= 2) ? leg.path : [
        { lng: leg.from.lng, lat: leg.from.lat }, { lng: leg.to.lng, lat: leg.to.lat }
      ];
      const pointStr = raw.map(p => {
        const lng = p.longitude !== undefined ? p.longitude : p.lng;
        const lat = p.latitude !== undefined ? p.latitude : p.lat;
        return `${xOf(lng).toFixed(1)},${yOf(lat).toFixed(1)}`;
      }).join(' ');
      const active = ui.expandedIdx === idx;
      const color = active ? MODE_COLOR[leg.mode] : MODE_COLOR_SOFT[leg.mode];
      const width = active ? 7 : 5;
      lines += `<polyline points="${pointStr}" fill="none" stroke="#fffdf8" stroke-width="${width + 5}" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
      lines += `<polyline points="${pointStr}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    });

    let pins = '';
    vm.markers.forEach(m => {
      const x = xOf(m.lng), y = yOf(m.lat);
      const isStart = m.id === 0;
      const active = ui.activeMarkerId === m.id;
      const fill = isStart ? '#2b3a35' : '#df603d';
      pins += `<g class="svg-pin ${active ? 'svg-pin-active' : ''}" data-marker-id="${m.id}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})" role="button" tabindex="0" aria-label="${escAttr(m.title + ' ' + m.name)}">`
        + `<circle r="${active ? 21 : 17}" fill="${active ? '#fffdf8' : 'rgba(255,253,248,.45)'}" opacity="${active ? 1 : 0}"/>`
        + `<circle r="15" fill="${fill}" stroke="#fffdf8" stroke-width="2.5"/>`
        + `<text text-anchor="middle" y="5" fill="#fffdf8" font-size="${isStart ? 13 : 14}" font-weight="700" font-family="system-ui,-apple-system,'Microsoft YaHei',sans-serif">${escText(m.label)}</text>`
        + `</g>`;
    });

    container.innerHTML = `<svg class="svg-map" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${L('路线示意地图', 'Illustrative route map')}">`
      + `<rect width="${W}" height="${H}" fill="#ebe3d4"/>`
      + `<ellipse cx="130" cy="90" rx="190" ry="110" fill="#dfe8df" opacity=".55"/>`
      + `<ellipse cx="690" cy="390" rx="230" ry="140" fill="#dfe8df" opacity=".45"/>`
      + `<path d="M0 365 C160 320 250 430 430 390 S690 330 820 380" fill="none" stroke="#cfdcd8" stroke-width="46" opacity=".45"/>`
      + gridLines.join('')
      + lines + pins
      + `<g transform="translate(18 ${H - 20})"><rect x="0" y="-16" width="224" height="26" rx="13" fill="rgba(255,253,248,.86)"/><text x="12" y="1" font-size="12" fill="#6f776f" font-family="system-ui,-apple-system,'Microsoft YaHei',sans-serif">${L('示意地图', 'Illustrative map')} · ${escText(note || L('未加载高德底图', 'AMap map not loaded'))}</text></g>`
      + `</svg>`;
    container.classList.add('is-fallback');
  }

  if (!clickBound) {
    container.addEventListener('click', e => {
      const hit = e.target.closest('[data-marker-id]');
      if (hit) opts.onMarkerClick(Number(hit.dataset.markerId));
    });
    container.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const hit = e.target.closest('[data-marker-id]');
      if (hit) { e.preventDefault(); opts.onMarkerClick(Number(hit.dataset.markerId)); }
    });
    clickBound = true;
  }
  return {
    mode: 'fallback',
    render,
    destroy() { container.innerHTML = ''; }
  };
}

/* ---------- 高德 JS API 地图 ---------- */
function createLiveRouteMap(container, AMap, opts) {
  container.innerHTML = '';
  container.classList.remove('is-fallback');
  const map = new AMap.Map(container, {
    viewMode: '2D',
    zoom: 13,
    center: [118.105, 24.465],
    resizeEnable: true,
    mapStyle: 'amap://styles/normal'
  });
  let overlays = [];
  let destroyed = false;

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (!destroyed && map && typeof map.resize === 'function') {
        try { map.resize(); } catch (e) { /* ignore */ }
      }
    });
    resizeObserver.observe(container);
  }

  function render(route, vm, ui = {}) {
    if (destroyed) return;
    try {
      if (overlays.length) map.remove(overlays);
    } catch (e) { /* ignore */ }
    overlays = [];

    route.legs.forEach((leg, idx) => {
      const raw = (leg.path && leg.path.length >= 2) ? leg.path : [
        { longitude: leg.from.lng, latitude: leg.from.lat },
        { longitude: leg.to.lng, latitude: leg.to.lat }
      ];
      const path = raw.map(p => {
        const lng = p.longitude !== undefined ? p.longitude : p.lng;
        const lat = p.latitude !== undefined ? p.latitude : p.lat;
        return [Number(lng), Number(lat)];
      });
      const active = ui.expandedIdx === idx;
      const line = new AMap.Polyline({
        path,
        strokeColor: active ? MODE_COLOR[leg.mode] : MODE_COLOR_SOFT[leg.mode],
        strokeWeight: active ? 7 : 5,
        strokeOpacity: 0.95,
        isOutline: true,
        outlineColor: '#fffdf8',
        borderWeight: 2,
        lineJoin: 'round',
        lineCap: 'round',
        zIndex: active ? 30 : 20
      });
      map.add(line);
      overlays.push(line);
    });

    vm.markers.forEach(m => {
      const isStart = m.id === 0;
      const active = ui.activeMarkerId === m.id;
      const html = `<button type="button" class="map-pin ${isStart ? 'map-pin-start' : ''} ${active ? 'map-pin-active' : ''}" aria-label="${escAttr(m.title + ' ' + m.name)}">${escText(m.label)}</button>`;
      const marker = new AMap.Marker({
        position: [Number(m.lng), Number(m.lat)],
        content: html,
        offset: new AMap.Pixel(-18, -18),
        zIndex: active ? 120 : (isStart ? 110 : 100),
        title: `${m.title} · ${m.name}`
      });
      marker.on('click', () => opts.onMarkerClick(m.id));
      map.add(marker);
      overlays.push(marker);
    });

    if (ui.fit && overlays.length) {
      try {
        map.setFitView(overlays, false, [56, 56, 56, 56]);
      } catch (e) {
        const vp = vm.mapViewport;
        if (vp) map.setZoomAndCenter(13, [vp.longitude, vp.latitude]);
      }
    }
  }

  return {
    mode: 'live',
    render,
    destroy() {
      destroyed = true;
      if (resizeObserver) resizeObserver.disconnect();
      try { map.destroy(); } catch (e) { /* ignore */ }
    }
  };
}

/**
 * 创建路线地图控制器
 * @returns {Promise<{mode:'live'|'fallback', render:Function, destroy:Function}>}
 */
export async function createRouteMap(container, opts) {
  if (!amap.hasAmapMap()) {
    return createFallbackRouteMap(container, opts, L('演示模式', 'Demo mode'));
  }
  try {
    const AMap = await loadAmapJs();
    return createLiveRouteMap(container, AMap, opts);
  } catch (err) {
    console.warn('[citytrip] 高德底图加载失败，改用示意地图：', err && err.message);
    return createFallbackRouteMap(container, opts, L('底图未加载', 'Map layer not loaded'));
  }
}

/* ---------- 地图选点 ---------- */
export async function createPickerMap(container, initial) {
  const AMap = await loadAmapJs();
  container.innerHTML = '';
  const center = initial && isFinite(initial.lng) ? [Number(initial.lng), Number(initial.lat)] : [118.105, 24.465];
  const map = new AMap.Map(container, {
    viewMode: '2D',
    zoom: 14,
    center,
    resizeEnable: true
  });
  let marker = null;
  function setPoint(lng, lat, pan = false) {
    if (!marker) {
      marker = new AMap.Marker({
        position: [Number(lng), Number(lat)],
        content: `<div class="map-pin map-pin-start map-pin-picker">${L('起', 'S')}</div>`,
        offset: new AMap.Pixel(-18, -18),
        zIndex: 120
      });
      map.add(marker);
    } else {
      marker.setPosition([Number(lng), Number(lat)]);
    }
    if (pan) map.panTo([Number(lng), Number(lat)]);
  }
  if (initial && isFinite(initial.lng)) setPoint(initial.lng, initial.lat, false);
  const onClick = e => {
    if (!e || !e.lnglat) return;
    const lng = Number(e.lnglat.getLng());
    const lat = Number(e.lnglat.getLat());
    setPoint(lng, lat, false);
    optsSafe(e);
  };
  function optsSafe() { /* placeholder to keep closure shape stable */ }
  return {
    map,
    setPoint,
    onClick,
    destroy() {
      try { map.destroy(); } catch (e) { /* ignore */ }
    }
  };
}
