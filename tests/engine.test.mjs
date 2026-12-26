import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveStart, generatePool, calcDetail } from '../js/engine.js';
import { ANCHORS, START_SUGGESTIONS, CITY } from '../js/data/anchors.js';
import { PlanSession, buildAmapUrl, buildWaypointText } from '../js/planner.js';
import { normalizePoi } from '../js/places.js';

test('厦门数据包：60 个覆盖全市的内置保底点、62 个去重出发点', () => {
  assert.equal(ANCHORS.length, 60);
  assert.equal(CITY.startOptionCount, 62);
  assert.equal(START_SUGGESTIONS.length, 10);
  for (const a of ANCHORS) {
    assert.ok(Number.isFinite(a.lng) && Number.isFinite(a.lat), `${a.name} 坐标应为数字`);
    assert.ok(a.tags.length > 0, `${a.name} 至少有一个标签`);
  }
});

test('起点解析：命中常用起点、未知地点回退', () => {
  const hit = resolveStart('湖滨东路');
  assert.equal(hit.fallback, false);
  assert.match(hit.start.name, /湖滨东路/);
  const miss = resolveStart('一个地图上没有的地点');
  assert.equal(miss.fallback, true);
  assert.equal(miss.start.name, '一个地图上没有的地点');
});

test('路线池：偏好标签生效、不超预算、分数降序', () => {
  const { start } = resolveStart('湖滨东路');
  const pool = generatePool(start, 60, ['亲水岸线', '文艺小店'], 'any');
  assert.ok(pool.length >= 5, '60 分钟应至少生成 5 条候选');
  for (const r of pool) {
    assert.ok(r.travelMin <= 60, `${r.title} 纯移动 ${r.travelMin} 不应超 60`);
    assert.ok(r.anchors.length >= 1 && r.anchors.length <= 4);
    const sum = r.legs.reduce((s, l) => s + l.recTime, 0);
    assert.equal(sum, r.travelMin, '各段推荐用时之和应等于纯移动');
  }
  const topScore = Math.max(...pool.map(r => r.score));
  assert.ok(pool[0].score >= 80, '命中偏好标签的头部方案应有较高分');
  assert.equal(topScore, pool[0].score, '第一条应是全场最高分');
});

test('方案会话：首批 5 条、分页加载、快照恢复', async () => {
  const { start } = resolveStart('湖滨东路');
  const params = { start, startText: start.name, budget: 60, tags: ['亲水岸线', '文艺小店'], pref: 'any' };
  const session = new PlanSession(params);
  const first = await session.next(5);
  assert.equal(first.added.length, 5);
  assert.equal(first.loaded, 5);
  assert.equal(first.added[0].uid, 'r0');
  assert.equal(first.added[0].dataSource, 'mock');
  assert.equal(first.added[0].rank, 1);
  const snapshot = JSON.parse(JSON.stringify(session.toJSON()));
  const restored = new PlanSession(snapshot.params, snapshot);
  assert.equal(restored.routes.length, 5);
  const second = await restored.next(5);
  assert.ok(second.added.length >= 1, '第二批应继续产出方案');
  assert.ok(!first.added.some(r => r.uid === second.added[0].uid), '第二批不应重复第一批');
  assert.equal(restored.routes.length, 5 + second.added.length);
  assert.equal(restored.routes[restored.routes.length - 1].rank, restored.routes.length);
});

test('时间账本：逐段求和并保留预算余量', async () => {
  const { start } = resolveStart('湖滨东路');
  const session = new PlanSession({ start, startText: start.name, budget: 90, tags: ['亲水岸线'], pref: 'any' });
  await session.next(3);
  const route = session.routes[0];
  const detail = calcDetail(route);
  assert.equal(detail.travel, route.travelMin);
  assert.equal(detail.over, detail.travel > 90);
  assert.ok(detail.walk + detail.bike + detail.transit === detail.travel);
});

test('高德 URI 与途经点文本包含完整坐标和闭环起终点', async () => {
  const { start } = resolveStart('湖滨东路');
  const session = new PlanSession({ start, startText: start.name, budget: 60, tags: ['亲水岸线'], pref: 'any' });
  await session.next(1);
  const route = session.routes[0];
  const url = buildAmapUrl(route.legs[0]);
  assert.match(url, /^https:\/\/uri\.amap\.com\/navigation\?/);
  assert.match(url, /mode=(walk|ride|bus)/);
  assert.match(url, /coordinate=gaode/);
  const text = buildWaypointText(route, route.params.start.name);
  assert.match(text, /漫游志 · CityTrip/);
  const lines = text.split('\n').filter(l => /^\d+\./.test(l));
  assert.equal(lines.length, route.anchors.length + 2, '起点 + 候选点 + 闭环点');
  assert.equal(lines[0].replace(/^\d+\.\s*/, ''), lines[lines.length - 1].replace(/^\d+\.\s*/, ''));
});

test('高德周边 POI：转成带标签、主题与热度的候选点', () => {
  const p = normalizePoi({
    id: 'B001',
    name: '南湖公园',
    location: '118.1066,24.478',
    type: '风景名胜;公园广场;公园',
    address: '思明区湖滨南路',
    biz_ext: { rating: '4.6' }
  }, 0);
  assert.ok(p);
  assert.equal(p.id, 'poi-B001');
  assert.ok(p.tags.includes('公园绿地'));
  assert.equal(p.heat, 92);
  assert.equal(p.source, 'amap');
  assert.ok(p.x !== undefined && p.y !== undefined);
  assert.equal(normalizePoi({ name: '某停车场', location: '118.1,24.5' }, 1), null);
  assert.equal(normalizePoi({ name: '无坐标点', location: '' }, 2), null);
});

test('动态候选点可以进入路线池，内置点不再是唯一来源', () => {
  const { start } = resolveStart('集美学村');
  const raw = [
    { id: 'J001', name: '龙舟池', location: '118.1000,24.5680', type: '风景名胜;景点', biz_ext: { rating: '4.7' } },
    { id: 'J002', name: '嘉庚公园', location: '118.1080,24.5680', type: '风景名胜;公园', biz_ext: { rating: '4.5' } },
    { id: 'J003', name: '集美大社', location: '118.1000,24.5780', type: '风景名胜;景点', biz_ext: { rating: '4.4' } }
  ];
  const dynamic = raw.map((p, i) => normalizePoi(p, i)).filter(Boolean);
  const pool = generatePool(start, 60, ['亲水岸线', '老城街巷'], 'walk', dynamic);
  assert.ok(pool.length >= 1, '只有动态候选点时也能生成路线');
  assert.ok(pool[0].anchors.every(a => a.source === 'amap'));
});
