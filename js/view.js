/** 视图模型：把路线对象转成页面可直接渲染的字段（按当前语言输出展示文案） */
import {
  TAGS, TAG_COLORS, START_SUGGESTIONS, ANCHORS, FAMILY, MODE_COLOR,
  CITY, tagLabel, anchorName, anchorFull, anchorDesc, startName, startLabel,
  modeLabel, familyShort, themeName
} from './data/anchors.js';
import { DATA_META } from './config.js';
import { SCORE_DIMENSIONS } from './constants.js';
import * as geo from './geo.js';
import * as engine from './engine.js';
import * as planner from './planner.js';
import { L, isEn, plural } from './i18n.js';

function minUnit(n) {
  return L(`${n} 分钟`, `${n} min`);
}
function displayName(p) {
  if (!p) return '';
  return p.full ? anchorFull(p) : startName(p);
}

export function tagChip(name) {
  return { name: tagLabel(name), key: name, color: TAG_COLORS[name] || '#6f776f' };
}

export function tagOptionsVM(selected) {
  return TAGS.map(t => {
    const color = TAG_COLORS[t] || '#6f776f';
    const on = selected.includes(t);
    return {
      name: t,
      label: tagLabel(t),
      color,
      selected: on,
      style: on ? `background:${color};border-color:${color};color:#fffdf8;` : ''
    };
  });
}

export function startOptionsVM() {
  return START_SUGGESTIONS.map(s => ({
    id: s.id,
    label: startLabel(s),
    name: startName(s),
    nameZh: s.name,
    nameEn: s.nameEn || s.name,
    labelZh: s.label || s.name,
    labelEn: s.labelEn || s.nameEn || s.label || s.name,
    lng: s.lng,
    lat: s.lat
  }));
}

/** 全部可选出发点：常用起点 + 没有重复坐标的内置候选点 */
export function startCatalogVM() {
  const keyOf = p => Number(p.lng).toFixed(4) + '|' + Number(p.lat).toFixed(4);
  const seen = new Set();
  const quick = START_SUGGESTIONS.map(s => {
    const k = keyOf(s);
    seen.add(k);
    return {
      key: 'start:' + s.id,
      id: s.id,
      refId: s.id,
      source: 'start',
      name: startName(s),
      nameZh: s.name,
      nameEn: s.nameEn || s.name,
      label: startLabel(s),
      labelZh: s.label || s.name,
      labelEn: s.labelEn || s.nameEn || s.label || s.name,
      meta: L('常用起点', 'Quick start'),
      keys: (s.keys || []).concat(s.label || '', s.name || '', s.labelEn || '', s.nameEn || ''),
      lng: s.lng,
      lat: s.lat
    };
  });
  const anchorItems = ANCHORS.filter(a => !seen.has(keyOf(a))).map(a => ({
    key: 'anchor:' + a.id,
    id: a.id,
    refId: a.id,
    source: 'anchor',
    name: anchorFull(a),
    nameZh: a.full || a.name,
    nameEn: a.fullEn || a.nameEn || a.full || a.name,
    label: anchorName(a),
    labelZh: a.name,
    labelEn: a.nameEn || a.name,
    meta: L('内置候选点 · ' + a.tags.map(tagLabel).join(' / '), 'Built-in stop · ' + a.tags.map(tagLabel).join(' / ')),
    keys: [a.name, a.full || '', a.nameEn || '', a.fullEn || '', ...(a.tags || []), ...(a.tags || []).map(tagLabel)],
    lng: a.lng,
    lat: a.lat
  }));
  return {
    quick,
    anchors: anchorItems,
    all: quick.concat(anchorItems),
    count: quick.length + anchorItems.length
  };
}

export function cityVM() {
  return Object.assign({}, CITY);
}

export function fmtDuration(min) {
  const v = Math.max(0, Math.round(min));
  if (!isEn()) {
    if (v < 60) return v + ' 分钟';
    const h = Math.floor(v / 60);
    const m = v % 60;
    return m ? `${h} 小时 ${m} 分钟` : `${h} 小时`;
  }
  if (v < 60) return v + ' min';
  const h = Math.floor(v / 60);
  const m = v % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function scorePartsVM(route) {
  const parts = route.scoreParts || {};
  return SCORE_DIMENSIONS.map(d => {
    const value = typeof parts[d.key] === 'number' ? parts[d.key] : 0;
    return {
      key: d.key,
      label: d.label,
      weight: d.weight,
      weightText: d.weight + '%',
      desc: d.desc,
      value,
      barWidth: Math.max(3, Math.min(100, value))
    };
  });
}

function sourceNote(route) {
  if (route.dataSource === 'amap') {
    return L(
      '每段用时取自高德路线规划返回的 duration（秒）；步行与公交按高德结果四舍五入，骑行另加 15% 城市通行缓冲和 1.5 分钟取还车时间，再逐段相加；不含停留时间。',
      'Each leg starts from AMap\'s reported duration (in seconds); walking and transit are rounded, while cycling adds a 15% urban buffer and 1.5 min to unlock and dock before summing. Dwell time is not included.'
    );
  }
  if (route.dataSource === 'mock') {
    return L(
      '演示模式：按「直线距离 × 绕行系数 ÷ 均速」估算，未调用高德；地图上的曲线是示意路线，不代表真实路网。',
      'Demo mode: estimated as straight-line distance × detour factor ÷ average speed, without calling AMap. The curves on the map are illustrative, not real roads.'
    );
  }
  return L(
    '部分或全部路段的高德算路未返回，已回退到均速估算；用时以高德页面为准。',
    'AMap routing did not return for some or all legs, so those fell back to the average-speed estimate; rely on AMap for actual times.'
  );
}

export function cardVM(r, indexInAll) {
  const tags = (r.matchedTags || []).map(tagChip);
  const over = r.slack < 0;
  return {
    uid: r.uid,
    rank: r.rank,
    isTop: indexInAll === 0,
    title: L(r.title, r.titleEn || r.title),
    desc: L(r.desc, r.descEn || r.desc),
    score: r.score,
    scoreParts: scorePartsVM(r),
    travelMin: r.travelMin,
    durationText: fmtDuration(r.travelMin),
    kmText: geo.fmtKm(r.totalKm),
    stopsText: L(`${r.anchors.length} 个候选点`, plural(r.anchors.length, 'stop', 'stops')),
    familyShort: familyShort(r.family),
    familyCls: FAMILY[r.family].cls,
    matchedTags: tags,
    hasTags: tags.length > 0,
    over,
    overShort: over ? L('超预算', 'Over budget') : '',
    slackText: over
      ? L(`超出预算 ${-r.slack} 分钟`, `Over budget by ${-r.slack} min`)
      : L(`余 ${r.slack} 分钟可停留`, `${r.slack} min left to linger`),
    adjusted: !!r.adjusted,
    sourceShort: r.dataSource === 'amap' ? L('高德算路', 'AMap routing')
      : r.dataSource === 'mock' ? L('演示模式', 'Demo mode')
        : L('含估算用时', 'Includes estimates'),
    sourceKind: r.dataSource === 'amap' ? 'amap' : r.dataSource === 'mock' ? 'mock' : 'mixed'
  };
}

export function markersOf(route) {
  const start = route.params.start;
  const list = [{
    id: 0,
    lng: start.lng,
    lat: start.lat,
    label: L('起', 'S'),
    title: L('起点 / 终点', 'Start / Finish'),
    name: startName(start),
    desc: L('从这里出发，最后回到这里。', 'Start here and come back to the same spot.')
  }];
  route.anchors.forEach((a, i) => {
    list.push({
      id: i + 1,
      lng: a.lng,
      lat: a.lat,
      label: String(i + 1),
      title: L(`第 ${i + 1} 站`, `Stop ${i + 1}`),
      name: anchorFull(a),
      desc: anchorDesc(a)
    });
  });
  return list;
}

export function mapViewport(route) {
  const pts = [route.params.start, ...route.anchors];
  let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
  pts.forEach(p => {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  });
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    minLat, maxLat, minLng, maxLng
  };
}

export function stopsVM(route) {
  return route.anchors.map((a, i) => ({
    n: i + 1,
    name: anchorFull(a),
    desc: anchorDesc(a),
    heat: a.heat,
    tags: a.tags.map(tagChip)
  }));
}

export function detailVM(route, ui = {}) {
  const expandedIdx = typeof ui.expandedIdx === 'number' ? ui.expandedIdx : -1;
  const switchingIdx = typeof ui.switchingIdx === 'number' ? ui.switchingIdx : -1;
  const t = engine.calcDetail(route);
  const markers = markersOf(route);
  const activeMarker = ui.activeMarkerId !== undefined && ui.activeMarkerId >= 0
    ? (markers.find(m => m.id === ui.activeMarkerId) || null)
    : null;

  const legs = route.legs.map((l, i) => {
    const options = geo.MODES.map(m => {
      const allowed = geo.modeAllowed(l.straightKm, m);
      const reason = geo.modeReason(l.straightKm, m);
      return {
        mode: m,
        label: modeLabel(m),
        active: m === l.mode,
        disabled: !allowed,
        reason: reason || '',
        color: MODE_COLOR[m]
      };
    });
    return {
      i,
      n: i + 1,
      fromName: displayName(l.from),
      toName: displayName(l.to),
      mode: l.mode,
      modeLabel: modeLabel(l.mode),
      modeColor: MODE_COLOR[l.mode],
      minutes: l._min,
      durationText: minUnit(l._min),
      kmText: geo.fmtKm(l._km),
      straightKm: l.straightKm,
      isRec: l.mode === l.recMode,
      recModeLabel: modeLabel(l.recMode),
      expanded: expandedIdx === i,
      switching: switchingIdx === i,
      options,
      transitText: (l.transitLines && l.transitLines.length)
        ? L('高德公交方案：', 'AMap transit plan: ') + l.transitLines.join(' / ')
        : '',
      sourceLabel: l.source === 'amap'
        ? (l.mode === 'bike'
          ? L('高德算路 + 骑行缓冲', 'AMap routing + bike buffer')
          : L('高德算路', 'AMap routing'))
        : (l.source === 'mock' ? L('演示估算', 'Demo estimate') : L('均速估算', 'Avg-speed estimate'))
    };
  });

  const rows = geo.MODES.map(m => ({
    mode: m,
    label: modeLabel(m),
    color: MODE_COLOR[m],
    minutes: t[m],
    durationText: fmtDuration(t[m]),
    kmText: geo.fmtKm(t[m + 'Km']),
    show: t[m] > 0
  })).filter(r => r.show);

  const remedies = t.over ? engine.getRemedies(route, t).map(x => ({
    key: x.i + '-' + x.mode,
    i: x.i,
    mode: x.mode,
    label: x.label,
    save: x.save,
    saveText: L(
      `预计省 ${x.save} 分钟，总耗时回落到 ${Math.max(0, x.after)} 分钟`,
      `Est. save ${x.save} min, total falls back to ${Math.max(0, x.after)} min`
    )
  })) : [];

  const stopCount = route.anchors.length + 2;

  return {
    uid: route.uid,
    rank: route.rank,
    rankText: route.rank === 1 ? L('当前首选', 'Top pick') : L(`第 ${route.rank} 条方案`, `Option #${route.rank}`),
    title: L(route.title, route.titleEn || route.title),
    desc: L(route.desc, route.descEn || route.desc),
    score: route.score,
    scoreParts: scorePartsVM(route),
    adjusted: !!route.adjusted,
    budget: route.budget,
    budgetText: minUnit(route.budget),
    familyShort: familyShort(route.family),
    startName: startName(route.params.start),
    tags: (route.matchedTags || []).map(tagChip),
    hasTags: (route.matchedTags || []).length > 0,
    mapViewport: mapViewport(route),
    markers,
    activeMarker,
    hasActiveMarker: !!activeMarker,
    sourceKind: route.dataSource === 'amap' ? 'amap' : route.dataSource === 'mock' ? 'mock' : 'mixed',
    sourceBadge: route.dataSource === 'amap' ? L('高德路线规划', 'AMap routing')
      : route.dataSource === 'mock' ? L('演示模式 · 示意路线', 'Demo mode · illustrative routes') : L('含估算用时', 'Includes estimated time'),
    mapNote: route.dataSource === 'amap'
      ? L('折线是高德路线规划返回的每段路线形状；点下方分段可以改交通方式，改完会重新请高德算路。', 'The polylines show each leg\'s shape returned by AMap. Tap a leg below to change its mode and AMap will re-route it.')
      : route.dataSource === 'mock'
        ? L('未接入高德服务：曲线是按每段起终点生成的示意形状，用来读顺序和位置，不是真实路网。', 'AMap is not connected: the curves are illustrative shapes drawn between each leg\'s endpoints to show order and position — not real roads.')
        : L('部分路段的路线形状来自高德，缺失或超时的分段用起终点连线代替并标注。', 'Some legs use AMap shapes; missing or timed-out legs are drawn as straight lines between endpoints and marked as estimates.'),
    ledger: {
      travel: t.travel,
      travelText: fmtDuration(t.travel),
      travelMin: t.travel,
      budgetText: minUnit(route.budget),
      totalKmText: geo.fmtKm(t.totalKm),
      over: t.over,
      slack: t.slack,
      slackText: t.over
        ? L(`超出预算 ${-t.slack} 分钟`, `Over budget by ${-t.slack} min`)
        : L(`预算内还剩 ${t.slack} 分钟`, `${t.slack} min of budget left`),
      slackHint: t.over
        ? L('改慢了导致超预算：看下方补救建议，或回上一页放宽预算。', 'Switching to a slower mode pushed you over budget: try a remedy below, or go back and raise the budget.')
        : L(`预算减去纯移动，剩下的 ${t.slack} 分钟全归你：停多久、在哪停，自己定。`, `Budget minus pure travel leaves ${t.slack} min for you: how long to linger and where is entirely your call.`),
      rows,
      sourceLabel: planner.sourceLabel(route),
      sourceKind: route.dataSource === 'amap' ? 'amap' : route.dataSource === 'mock' ? 'mock' : 'mixed',
      sourceNote: sourceNote(route)
    },
    legs,
    hasRemedies: remedies.length > 0,
    remedies,
    stops: stopsVM(route),
    stopCount,
    stopCountText: L(`${stopCount} 个点（含起终点）`, `${stopCount} points (incl. start/finish)`),
    edition: DATA_META.edition,
    heatLabel: DATA_META.heatLabel
  };
}

export { themeName };
