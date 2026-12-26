import test from 'node:test';
import assert from 'node:assert/strict';

// 模拟浏览器在页面加载前已把语言存成英文：所有模块初始化时都应按英文输出
globalThis.localStorage = {
  getItem(key) { return key === 'citytrip:lang' ? 'en' : null; },
  setItem() {}
};

const i18n = await import('../js/i18n.js');
const anchors = await import('../js/data/anchors.js');
const engine = await import('../js/engine.js');
const view = await import('../js/view.js');
const planner = await import('../js/planner.js');
const constants = await import('../js/constants.js');
const city = anchors.CITY;

test('英文模式初始化：i18n 读到 en，标签与主题显示为英文', () => {
  assert.equal(i18n.getLang(), 'en');
  assert.equal(i18n.L('中文', 'English'), 'English');
  assert.equal(anchors.tagLabel('亲水岸线'), 'Waterfront');
  assert.equal(anchors.tagLabel('老城街巷'), 'Old Town Alleys');
  assert.equal(anchors.themeName('lake'), 'Yundang Lakeside');
  assert.equal(anchors.themeScene('lake'), 'Flat lakeside paths with plenty of shade — best light around dusk');
  assert.equal(city.regionLabel, 'Xiamen (citywide)');
  assert.equal(anchors.startLabel(anchors.START_SUGGESTIONS[0]), 'Hubin East Rd');
  assert.equal(anchors.startName(anchors.START_SUGGESTIONS[0]), 'Hubin East Rd (Yundang Lakeside)');
});

test('厦门数据包英文完整性：60 个点、10 个常用起点、6 个标签、8 个主题都有英文', () => {
  assert.equal(anchors.ANCHORS.length, 60);
  assert.equal(anchors.START_SUGGESTIONS.length, 10);
  for (const a of anchors.ANCHORS) {
    assert.ok(a.nameEn && a.nameEn.trim(), `${a.name} 缺少 nameEn`);
    assert.ok(a.descEn && a.descEn.trim(), `${a.name} 缺少 descEn`);
    if (a.full) assert.ok(a.fullEn && a.fullEn.trim(), `${a.name} 有 full 但缺少 fullEn`);
  }
  for (const s of anchors.START_SUGGESTIONS) {
    assert.ok(s.labelEn && s.nameEn, `${s.id} 缺少英文起点名`);
  }
  for (const t of anchors.TAGS) assert.ok(anchors.tagLabel(t) !== t, `${t} 缺少英文标签`);
  for (const key of Object.keys(anchors.THEMES)) {
    assert.ok(anchors.THEMES[key].nameEn && anchors.THEMES[key].sceneEn, `主题 ${key} 缺少英文`);
  }
});

test('英文起点解析与本地搜索', () => {
  const hubin = engine.resolveStart('Hubin East Rd');
  assert.equal(hubin.fallback, false);
  assert.equal(hubin.start.id, 'hubin');
  assert.equal(hubin.start.name, '湖滨东路（筼筜湖畔）');
  assert.equal(anchors.startName(hubin.start), 'Hubin East Rd (Yundang Lakeside)');

  const jimei = engine.resolveStart('Jimei School Village');
  assert.equal(jimei.fallback, false);
  assert.equal(jimei.start.id, 'jimei-start');

  const miss = engine.resolveStart('Somewhere not on the map');
  assert.equal(miss.fallback, true);
  assert.equal(miss.start.nameEn, 'Somewhere not on the map');

  const results = engine.searchLocalPlaces('shapowei');
  assert.ok(results.length > 0);
  assert.ok(results.every(p => p.name && p.nameEn));
  const zhResults = engine.searchLocalPlaces('沙坡尾');
  assert.ok(zhResults.length > 0);
  assert.ok(results.some(p => p.name === '沙坡尾'));
});

test('路线同时生成英文标题与描述，英文界面经 view 取用', async () => {
  const { start } = engine.resolveStart('Hubin East Rd');
  const pool = engine.generatePool(start, 60, ['亲水岸线', '文艺小店'], 'any');
  assert.ok(pool.length >= 5);
  for (const r of pool) {
    assert.ok(r.titleEn && r.descEn, '每条路线都应有英文标题和描述');
    assert.doesNotMatch(r.titleEn, /[\u4e00-\u9fa5]/, `英文标题不应含中文：${r.titleEn}`);
    assert.doesNotMatch(r.descEn, /[\u4e00-\u9fa5]/, `英文描述不应含中文：${r.descEn}`);
    assert.match(r.titleEn, / · /);
    assert.ok(/\.$/.test(r.descEn));
  }
  const session = new planner.PlanSession({ start, startText: start.name, budget: 60, tags: ['亲水岸线'], pref: 'any' });
  await session.next(1);
  const route = session.routes[0];
  assert.equal(planner.sourceLabel(route), 'Demo data (AMap off)');

  const card = view.cardVM(route, 0);
  assert.equal(card.title, route.titleEn);
  assert.equal(card.desc, route.descEn);
  assert.match(card.stopsText, /^\d+ stops?$/);
  assert.match(card.familyShort, /Walk|Ride|Bike|Bus/);
  assert.equal(card.sourceShort, 'Demo mode');
  assert.equal(card.isTop, true);

  const vm = view.detailVM(route, {});
  assert.equal(vm.rankText, 'Top pick');
  assert.equal(vm.budgetText, '60 min');
  assert.equal(vm.startName, 'Hubin East Rd (Yundang Lakeside)');
  assert.equal(vm.markers[0].label, 'S');
  assert.equal(vm.markers[0].title, 'Start / Finish');
  assert.equal(vm.markers[0].name, 'Hubin East Rd (Yundang Lakeside)');
  assert.equal(vm.mapNote.startsWith('AMap is not connected'), true);
  assert.match(vm.durationText || vm.ledger.travelText, /^\d+ (min|h)/);
  assert.match(vm.ledger.budgetText, /^\d+ min$/);
  assert.equal(vm.ledger.sourceLabel, 'Demo data (AMap off)');
  assert.equal(vm.ledger.sourceNote.startsWith('Demo mode:'), true);
  assert.match(vm.stopCountText, /^\d+ points \(incl\. start\/finish\)$/);
  assert.equal(vm.legs[0].options.map(o => o.label).join(','), 'Walk,Bike,Transit');
  assert.match(vm.legs[0].durationText, /^\d+ min$/);
  assert.equal(vm.scoreParts[0].label, 'Preference match');
  assert.equal(vm.scoreParts[1].label, 'Place popularity');
  assert.ok(vm.stops.every(s => s.name && s.desc && s.tags.every(t => /^[\x20-\x7E’'—–-]+$/.test(t.name))));
});

test('英文常量：预算、偏好、时间口径与页脚元信息', () => {
  assert.equal(constants.BUDGET_OPTIONS[0].unit, 'min');
  assert.equal(constants.BUDGET_OPTIONS[0].hint, 'A quick loop nearby');
  assert.equal(constants.PREF_OPTIONS[0].label, 'Recommended');
  assert.equal(constants.TIME_MODES[0].mode, 'Walk');
  assert.equal(constants.TIME_MODES.map(t => t.mode).join(','), 'Walk,Bike,Transit');
  assert.equal(constants.FEATURES[0].title, 'Any-start loop');
  assert.equal(constants.SCORE_DETAILS[0].name, 'Preference match');
  assert.equal(city.eyebrow, 'XIAMEN · CITYTRIP');
  assert.equal(city.placeholder, 'Enter a start, e.g. Hubin East Rd / Shapowei');
});
