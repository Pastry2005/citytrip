import test from 'node:test';
import assert from 'node:assert/strict';

const amap = await import('../js/amap.js');
const { APP_CONFIG } = await import('../js/config.js');

const PAGES = 'https://citytrip-amap-proxy.pages.dev';
const WORKER = 'https://citytrip-amap-proxy.pastry2005.workers.dev';

function configResponse() {
  return new Response(JSON.stringify({
    ok: true,
    amapJsKey: 'test-js-key',
    serviceEnabled: true,
    mapEnabled: true
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

function tipsResponse() {
  return new Response(JSON.stringify({
    status: '1',
    tips: [{ name: '厦门大学', location: '118.098,24.438', district: '思明区' }]
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

test('配置探测：Pages 不可达时自动选择 Worker', async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    if (String(url).startsWith(PAGES)) throw new TypeError('pages blocked');
    if (String(url).startsWith(WORKER)) return configResponse();
    throw new Error('unexpected URL ' + url);
  };
  try {
    const rt = await amap.initAmapRuntime(true);
    assert.equal(rt.workerBase, WORKER);
    assert.equal(rt.serviceEnabled, true);
    assert.equal(rt.mapEnabled, true);
    assert.equal(rt.error, '');
    assert.ok(rt.attempts.some(a => a.base === PAGES && a.error === 'pages blocked'));
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test('配置探测：优先采用最先返回的 Pages，并中止另一入口的慢请求', async () => {
  const oldFetch = globalThis.fetch;
  let aborted = false;
  globalThis.fetch = (url, init) => {
    const u = String(url);
    if (u.startsWith(PAGES)) {
      return new Promise(resolve => setTimeout(() => resolve(configResponse()), 5));
    }
    if (u.startsWith(WORKER)) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new TypeError('worker timeout')), 5000);
        init.signal.addEventListener('abort', () => {
          aborted = true;
          clearTimeout(timer);
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        }, { once: true });
      });
    }
    return Promise.reject(new Error('unexpected URL ' + u));
  };
  try {
    const rt = await amap.initAmapRuntime(true);
    assert.equal(rt.workerBase, PAGES);
    assert.equal(aborted, true);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test('配置探测：两个入口都不可达时才进入演示模式', async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError('network blocked'); };
  try {
    const rt = await amap.initAmapRuntime(true);
    assert.equal(rt.serviceEnabled, false);
    assert.equal(rt.mapEnabled, false);
    assert.equal(rt.workerBase, '');
    assert.equal(rt.error, 'ALL_PROXIES_UNREACHABLE');
    assert.equal(rt.attempts.length, 2);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test('运行中自动切换：当前入口断线后，路线请求无缝改走另一入口', async () => {
  const oldFetch = globalThis.fetch;
  let mode = 'init';
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (mode === 'init') {
      if (u.startsWith(PAGES)) return configResponse();
      throw new TypeError('worker blocked');
    }
    if (u.startsWith(PAGES)) throw new TypeError('pages disconnected');
    if (u.endsWith('/api/config')) return configResponse();
    if (u.includes('/api/amap/v3/assistant/inputtips')) return tipsResponse();
    throw new Error('unexpected URL ' + u);
  };
  try {
    const rt = await amap.initAmapRuntime(true);
    assert.equal(rt.workerBase, PAGES);
    mode = 'failover';
    const tips = await amap.searchTips('厦门大学');
    assert.equal(tips.length, 1);
    assert.equal(tips[0].name, '厦门大学');
    assert.equal(amap.getRuntime().workerBase, WORKER);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test('公开配置包含 Pages 与 Worker 两个入口，且版本已更新', () => {
  assert.deepEqual(APP_CONFIG.proxyBases, [PAGES, WORKER]);
  assert.equal(APP_CONFIG.version, '1.2.3');
});

test('骑行路径解析：读取 rides 里的真实道路折线，并叠加骑行时间缓冲', () => {
  const data = {
    route: {
      paths: [{
        distance: '6328',
        duration: '1519',
        // AMap's riding API returns `rides`, not `steps`.
        rides: [
          { distance: '86', duration: '21', polyline: '118.110703,24.473984;118.111532,24.474175' },
          { distance: '6242', duration: '1498', polyline: '118.111532,24.474175;118.111888,24.473607;118.109200,24.448000' }
        ]
      }]
    }
  };
  const plan = amap.parsePathResult(data, 'bike');
  assert.equal(plan.distanceKm, 6.328);
  assert.equal(plan.rawDuration, 1519);
  // 1519s × 1.15 ÷ 60 + 1.5 min unlock/dock = 30.61 → 31 min.
  assert.equal(plan.minutes, 31);
  assert.equal(plan.path.length, 4);
  assert.deepEqual(plan.path[0], { latitude: 24.473984, longitude: 118.110703 });
  assert.deepEqual(plan.path[3], { latitude: 24.448, longitude: 118.1092 });
});

test('步行路径解析：继续读取 steps 折线，不套用骑行缓冲', () => {
  const data = {
    route: {
      paths: [{
        distance: '1820',
        duration: '1440',
        steps: [
          { distance: '1440', duration: '1440', polyline: '118.110700,24.474000;118.100000,24.474000;118.097000,24.474500' }
        ]
      }]
    }
  };
  const plan = amap.parsePathResult(data, 'walk');
  assert.equal(plan.minutes, 24);
  assert.equal(plan.path.length, 3);
});