/** 视图模型：把路线对象转成页面可直接渲染的字段 */
import {
  TAGS, TAG_COLORS, START_SUGGESTIONS, ANCHORS, FAMILY, MODE_LABEL, MODE_COLOR,
  CITY
} from './data/anchors.js';
import { DATA_META } from './config.js';
import { SCORE_DIMENSIONS } from './constants.js';
import * as geo from './geo.js';
import * as engine from './engine.js';
import * as planner from './planner.js';

export function tagChip(name) {
  return { name, color: TAG_COLORS[name] || '#6f776f' };
}

export function tagOptionsVM(selected) {
  return TAGS.map(t => {
    const color = TAG_COLORS[t] || '#6f776f';
    const on = selected.includes(t);
    return {
      name: t,
      color,
      selected: on,
      style: on ? `background:${color};border-color:${color};color:#fffdf8;` : ''
    };
  });
}

export function startOptionsVM() {
  return START_SUGGESTIONS.map(s => ({
    id: s.id, label: s.label, name: s.name, lng: s.lng, lat: s.lat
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
      name: s.name,
      label: s.label,
      meta: '常用起点',
      keys: (s.keys || []).concat(s.label, s.name),
      lng: s.lng,
      lat: s.lat
    };
  });
  const anchorItems = ANCHORS.filter(a => !seen.has(keyOf(a))).map(a => ({
    key: 'anchor:' + a.id,
    id: a.id,
    refId: a.id,
    source: 'anchor',
    name: a.full || a.name,
    label: a.name,
    meta: '内置候选点 · ' + a.tags.join(' / '),
    keys: [a.name, a.full || '', ...(a.tags || [])],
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
  if (v < 60) return v + ' 分钟';
  const h = Math.floor(v / 60);
  const m = v % 60;
  return m ? `${h} 小时 ${m} 分钟` : `${h} 小时`;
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
    return '每段用时取自高德路线规划返回的 duration（秒），四舍五入后逐段相加；不含停留时间。';
  }
  if (route.dataSource === 'mock') {
    return '演示模式：按「直线距离 × 绕行系数 ÷ 均速」估算，未调用高德；地图上的曲线是示意路线，不代表真实路网。';
  }
  return '部分或全部路段的高德算路未返回，已回退到均速估算；用时以高德页面为准。';
}

export function cardVM(r, indexInAll) {
  const tags = (r.matchedTags || []).map(tagChip);
  const over = r.slack < 0;
  return {
    uid: r.uid,
    rank: r.rank,
    isTop: indexInAll === 0,
    title: r.title,
    desc: r.desc,
    score: r.score,
    scoreParts: scorePartsVM(r),
    travelMin: r.travelMin,
    durationText: fmtDuration(r.travelMin),
    kmText: geo.fmtKm(r.totalKm),
    stopsText: `${r.anchors.length} 个候选点`,
    familyShort: FAMILY[r.family].short,
    familyCls: FAMILY[r.family].cls,
    matchedTags: tags,
    hasTags: tags.length > 0,
    over,
    overShort: over ? '超预算' : '',
    slackText: over ? `超出预算 ${-r.slack} 分钟` : `余 ${r.slack} 分钟可停留`,
    adjusted: !!r.adjusted,
    sourceShort: r.dataSource === 'amap' ? '高德算路'
      : r.dataSource === 'mock' ? '演示模式'
        : '含估算用时',
    sourceKind: r.dataSource === 'amap' ? 'amap' : r.dataSource === 'mock' ? 'mock' : 'mixed'
  };
}

export function markersOf(route) {
  const start = route.params.start;
  const list = [{
    id: 0,
    lng: start.lng,
    lat: start.lat,
    label: '起',
    title: '起点 / 终点',
    name: start.name,
    desc: '从这里出发，最后回到这里。'
  }];
  route.anchors.forEach((a, i) => {
    list.push({
      id: i + 1,
      lng: a.lng,
      lat: a.lat,
      label: String(i + 1),
      title: `第 ${i + 1} 站`,
      name: a.full || a.name,
      desc: a.desc || ''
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
    name: a.full || a.name,
    desc: a.desc || '',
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
        label: MODE_LABEL[m],
        active: m === l.mode,
        disabled: !allowed,
        reason: reason || '',
        color: MODE_COLOR[m]
      };
    });
    return {
      i,
      n: i + 1,
      fromName: l.from.full || l.from.name,
      toName: l.to.full || l.to.name,
      mode: l.mode,
      modeLabel: MODE_LABEL[l.mode],
      modeColor: MODE_COLOR[l.mode],
      minutes: l._min,
      durationText: l._min + ' 分钟',
      kmText: geo.fmtKm(l._km),
      straightKm: l.straightKm,
      isRec: l.mode === l.recMode,
      recModeLabel: MODE_LABEL[l.recMode],
      expanded: expandedIdx === i,
      switching: switchingIdx === i,
      options,
      transitText: (l.transitLines && l.transitLines.length) ? '高德公交方案：' + l.transitLines.join(' / ') : '',
      sourceLabel: l.source === 'amap' ? '高德算路' : (l.source === 'mock' ? '演示估算' : '均速估算')
    };
  });

  const rows = geo.MODES.map(m => ({
    mode: m,
    label: MODE_LABEL[m],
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
    saveText: `预计省 ${x.save} 分钟，总耗时回落到 ${Math.max(0, x.after)} 分钟`
  })) : [];

  const stopCount = route.anchors.length + 2;

  return {
    uid: route.uid,
    rank: route.rank,
    rankText: route.rank === 1 ? '当前首选' : `第 ${route.rank} 条方案`,
    title: route.title,
    desc: route.desc,
    score: route.score,
    scoreParts: scorePartsVM(route),
    adjusted: !!route.adjusted,
    budget: route.budget,
    budgetText: `${route.budget} 分钟`,
    familyShort: FAMILY[route.family].short,
    startName: route.params.start.name,
    tags: (route.matchedTags || []).map(tagChip),
    hasTags: (route.matchedTags || []).length > 0,
    mapViewport: mapViewport(route),
    markers,
    activeMarker,
    hasActiveMarker: !!activeMarker,
    sourceKind: route.dataSource === 'amap' ? 'amap' : route.dataSource === 'mock' ? 'mock' : 'mixed',
    sourceBadge: route.dataSource === 'amap' ? '高德路线规划'
      : route.dataSource === 'mock' ? '演示模式 · 示意路线' : '含估算用时',
    mapNote: route.dataSource === 'amap'
      ? '折线是高德路线规划返回的每段路线形状；点下方分段可以改交通方式，改完会重新请高德算路。'
      : route.dataSource === 'mock'
        ? '未接入高德服务：曲线是按每段起终点生成的示意形状，用来读顺序和位置，不是真实路网。'
        : '部分路段的路线形状来自高德，缺失或超时的分段用起终点连线代替并标注。',
    ledger: {
      travel: t.travel,
      travelText: fmtDuration(t.travel),
      travelMin: t.travel,
      budgetText: `${route.budget} 分钟`,
      totalKmText: geo.fmtKm(t.totalKm),
      over: t.over,
      slack: t.slack,
      slackText: t.over
        ? `超出预算 ${-t.slack} 分钟`
        : `预算内还剩 ${t.slack} 分钟`,
      slackHint: t.over
        ? '改慢了导致超预算：看下方补救建议，或回上一页放宽预算。'
        : `预算减去纯移动，剩下的 ${t.slack} 分钟全归你：停多久、在哪停，自己定。`,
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
    stopCountText: `${stopCount} 个点（含起终点）`,
    edition: DATA_META.edition,
    heatLabel: DATA_META.heatLabel
  };
}
