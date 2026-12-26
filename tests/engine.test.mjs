import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveStart, generatePool, calcDetail } from '../js/engine.js';
import { ANCHORS, START_SUGGESTIONS, CITY } from '../js/data/anchors.js';
import { PlanSession, buildAmapUrl, buildWaypointText } from '../js/planner.js';

test('厦门数据包：33 个落脚点、35 个去重出发点', () => {
  assert.equal(ANCHORS.length, 33);
  assert.equal(CITY.startOptionCount, 35);
  assert.equal(START_SUGGESTIONS.length, 6);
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
  assert.equal(lines.length, route.anchors.length + 2, '起点 + 落脚点 + 闭环点');
  assert.equal(lines[0].replace(/^\d+\.\s*/, ''), lines[lines.length - 1].replace(/^\d+\.\s*/, ''));
});
