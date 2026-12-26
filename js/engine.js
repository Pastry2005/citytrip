/**
 * 路线推荐引擎：候选点组合 + 分段交通 + 推荐分排序（纯 JS）
 * 时间与距离先用几何模型生成候选；高德模式由 planner.js 用高德算路结果复核/替换。
 */
import {
  START_SUGGESTIONS, ANCHORS, THEMES, FAMILY, projectPoint, MODE_LABEL, MODE_LABEL_EN, tagLabel
} from './data/anchors.js';
import { L } from './i18n.js';
import {
  clamp, hashStr, straightKm, legKm, legMinutes, modeAllowed
} from './geo.js';

function withXY(p) {
  return projectPoint(p);
}

function relevance(a, tags, start) {
  const hits = a.tags.filter(t => tags.includes(t)).length;
  return (tags.length ? hits * 5 + (hits ? 1.2 : 0) : 0) + a.heat * 0.065 - straightKm(start, a) * 2.0;
}

function* combinations(arr, k, startIdx = 0, cur = []) {
  if (cur.length === k) {
    yield cur.slice();
    return;
  }
  for (let i = startIdx; i <= arr.length - (k - cur.length); i++) {
    cur.push(arr[i]);
    yield* combinations(arr, k, i + 1, cur);
    cur.pop();
  }
}

export function assignModes(legs, family) {
  if (family === 'walk') return legs.map(() => 'walk');
  if (family === 'bike') return legs.map(() => 'bike');
  let idx = 0;
  legs.forEach((l, i) => { if (l.straightKm > legs[idx].straightKm) idx = i; });
  if (family === 'bike-walk') {
    if (legs[idx].straightKm < 0.65) return null;
    return legs.map((_, i) => (i === idx ? 'bike' : 'walk'));
  }
  if (family === 'transit-walk') {
    if (legs[idx].straightKm < 1.22) return null;
    return legs.map((_, i) => (i === idx ? 'transit' : 'walk'));
  }
  return null;
}

export function themeOf(anchors) {
  const count = {};
  const weight = {};
  anchors.forEach(a => {
    count[a.theme] = (count[a.theme] || 0) + 1;
    weight[a.theme] = (weight[a.theme] || 0) + a.heat;
  });
  let best = 'lake';
  let n = -1;
  let w = -1;
  Object.keys(count).forEach(k => {
    if (count[k] > n || (count[k] === n && weight[k] > w)) {
      n = count[k];
      w = weight[k];
      best = k;
    }
  });
  return best;
}

/** 路线综合推荐分（内部排序规则，0–100）：5 个公开维度，权重合计 100% */
export function routeScoreParts(anchors, legs, family, travel, T, tags, matchedTags) {
  let prefScore;
  if (!tags || !tags.length) {
    prefScore = 75;
  } else {
    const coverage = matchedTags.length / tags.length;
    const hits = anchors.reduce((s, a) => s + a.tags.filter(t => tags.includes(t)).length, 0);
    const depth = clamp(hits / (tags.length * 1.6), 0, 1);
    prefScore = Math.round(coverage * 70 + depth * 30);
  }
  const heatScore = Math.round(anchors.reduce((s, a) => s + a.heat, 0) / anchors.length);
  const ratio = T > 0 ? travel / T : 1;
  let timeScore;
  if (ratio < 0.80) timeScore = 55 + (ratio / 0.80) * 45;
  else if (ratio <= 0.95) timeScore = 100;
  else timeScore = Math.max(70, 100 - (ratio - 0.95) / 0.05 * 20);
  timeScore = Math.round(clamp(timeScore, 0, 100));

  const sumStraight = legs.reduce((s, l) => s + l.straightKm, 0) || 1;
  const startPt = legs[0] ? legs[0].from : anchors[0];
  const maxDist = Math.max(...anchors.map(a => straightKm(startPt, a)), 0.01);
  const flowScore = Math.round(clamp(100 * (2 * maxDist) / sumStraight, 0, 100));

  const n = anchors.length;
  const countBase = n === 3 ? 100 : n === 4 ? 95 : n === 2 ? 70 : n >= 5 ? 90 : 60;
  const themeVariety = new Set(anchors.map(a => a.theme)).size / Math.max(1, n);
  const richScore = Math.round(countBase * 0.7 + themeVariety * 100 * 0.3);

  const parts = { pref: prefScore, heat: heatScore, time: timeScore, flow: flowScore, rich: richScore };
  const score = Math.round(0.35 * prefScore + 0.25 * heatScore + 0.15 * timeScore + 0.10 * flowScore + 0.10 * richScore);
  return { score, parts };
}

export function generatePool(startInput, T, tags, pref, candidates) {
  const start = Object.assign(withXY(startInput), { name: startInput.name, isStart: true });
  const source = Array.isArray(candidates) && candidates.length ? candidates : ANCHORS;
  const allScored = source.map(raw => {
    const a = withXY(raw);
    const d = straightKm(start, a);
    const hits = a.tags.filter(t => tags.includes(t));
    return Object.assign({}, a, { _d: d, _hits: hits, _rel: relevance(a, tags, start) });
  }).filter(a => a._d > 0.22);

  const maxD = Math.min(10.5, Math.max(2.4, T / 60 * (pref === 'walk' ? 3.2 : 4.2)));
  let near = allScored.filter(a => a._d <= maxD);
  if (near.length < 5) near = allScored.slice().sort((a, b) => a._d - b._d).slice(0, 8);
  near.sort((a, b) => b._rel - a._rel);
  const chosen = near.slice(0, Math.min(13, near.length));

  const families = ['walk', 'bike', 'transit-walk', 'bike-walk'];
  const bestByFamily = {
    walk: new Map(), bike: new Map(), 'transit-walk': new Map(), 'bike-walk': new Map()
  };

  for (let k = 1; k <= Math.min(4, chosen.length); k++) {
    for (const subset of combinations(chosen, k)) {
      const anchorKey = subset.map(a => a.id).sort().join('|');
      const angles = subset.map(a => Math.atan2(a.y - start.y, a.x - start.x));
      const asc = subset.map((_, i) => i).sort((i, j) => angles[i] - angles[j]);
      for (const ord of [asc, asc.slice().reverse()]) {
        const anchors = ord.map(i => subset[i]);
        const points = [start, ...anchors, start];
        const baseLegs = [];
        let bad = false;
        for (let i = 0; i < points.length - 1; i++) {
          const s = straightKm(points[i], points[i + 1]);
          if (s < 0.08) { bad = true; break; }
          baseLegs.push({ from: points[i], to: points[i + 1], straightKm: s });
        }
        if (bad) continue;

        for (const fam of families) {
          const modes = assignModes(baseLegs, fam);
          if (!modes) continue;
          const legs = [];
          let travel = 0;
          let walk = 0;
          let bike = 0;
          let transit = 0;
          let ok = true;
          for (let i = 0; i < baseLegs.length; i++) {
            const m = modes[i];
            if (!modeAllowed(baseLegs[i].straightKm, m)) { ok = false; break; }
            const mins = legMinutes(baseLegs[i].straightKm, m);
            const km = legKm(baseLegs[i].straightKm, m);
            travel += mins;
            if (m === 'walk') walk += mins;
            else if (m === 'bike') bike += mins;
            else transit += mins;
            legs.push(Object.assign({}, baseLegs[i], {
              recMode: m, mode: m, recTime: mins, _min: mins, _km: km
            }));
          }
          if (!ok || travel > T) continue;
          if (travel < Math.min(T * 0.42, 22)) continue;
          if (fam !== 'walk') {
            const allWalk = baseLegs.reduce((s, l) => s + legMinutes(l.straightKm, 'walk'), 0);
            if (travel >= allWalk - 2) continue;
          }
          const totalStraight = baseLegs.reduce((s, l) => s + l.straightKm, 0);
          if (Math.max(...baseLegs.map(l => l.straightKm)) > totalStraight * 0.72) continue;

          const matchedTags = [...new Set(anchors.flatMap(a => a._hits))];
          const heatAvg = anchors.reduce((s, a) => s + a.heat, 0) / anchors.length;
          const totalKm = legs.reduce((s, l) => s + l._km, 0);
          const sp = routeScoreParts(anchors, legs, fam, travel, T, tags, matchedTags);
          const theme = themeOf(anchors);
          const seed = hashStr(anchorKey + '|' + fam);
          const prev = bestByFamily[fam].get(anchorKey);
          if (prev && prev.score >= sp.score) continue;
          bestByFamily[fam].set(anchorKey, {
            family: fam, anchors, legs, seed, anchorKey, theme, matchedTags, heatAvg,
            walkMin: walk, bikeMin: bike, transitMin: transit,
            travelMin: travel, slack: T - travel, totalKm,
            score: sp.score, scoreParts: sp.parts,
            cw: JSON.stringify(ord) === JSON.stringify(asc)
          });
        }
      }
    }
  }

  const queues = {};
  families.forEach(fam => {
    queues[fam] = [...bestByFamily[fam].values()].sort((a, b) =>
      (b.score - a.score) || (b.heatAvg - a.heatAvg) || (a.travelMin - b.travelMin) ||
      (a.anchorKey < b.anchorKey ? -1 : 1));
  });

  const usedKeys = new Set();
  const usedSets = new Set();
  const out = [];

  function takeFrom(fam, needDistinctSet) {
    const q = queues[fam];
    if (!q || !q.length) return false;
    let idx = q.findIndex(r => !usedKeys.has(fam + '|' + r.anchorKey) && (!needDistinctSet || !usedSets.has(r.anchorKey)));
    if (idx < 0 && needDistinctSet) idx = q.findIndex(r => !usedKeys.has(fam + '|' + r.anchorKey));
    if (idx < 0) return false;
    const r = q.splice(idx, 1)[0];
    usedKeys.add(fam + '|' + r.anchorKey);
    usedSets.add(r.anchorKey);
    out.push(r);
    return true;
  }

  // 首批 5 条的方式配额
  const firstQuota = pref === 'walk' ? { walk: 2, 'bike-walk': 1, 'transit-walk': 1 }
    : pref === 'bike' ? { bike: 2, 'bike-walk': 1 }
      : { walk: 1, bike: 1, 'transit-walk': 1, 'bike-walk': 1 };
  families.forEach(fam => {
    const n = firstQuota[fam] || 0;
    for (let i = 0; i < n; i++) takeFrom(fam, true);
  });

  const familyOrder = pref === 'walk' ? ['walk', 'bike-walk', 'transit-walk', 'bike']
    : pref === 'bike' ? ['bike', 'bike-walk', 'walk', 'transit-walk']
      : ['walk', 'bike', 'transit-walk', 'bike-walk'];

  // 配额不足或还差名额：按推荐分补齐
  while (out.length < 5) {
    const rest = [];
    families.forEach(fam => {
      queues[fam].forEach(r => {
        if (!usedKeys.has(fam + '|' + r.anchorKey)) rest.push({ fam, r });
      });
    });
    const famPenalty = fam => (pref === 'walk' ? (fam === 'bike' ? 1 : 0) : pref === 'bike' ? (fam === 'transit-walk' ? 1 : 0) : 0);
    rest.sort((x, y) => (famPenalty(x.fam) - famPenalty(y.fam)) || (y.r.score - x.r.score) ||
      (y.r.heatAvg - x.r.heatAvg) || (x.r.travelMin - y.r.travelMin));
    const pick = rest.find(x => !usedSets.has(x.r.anchorKey)) || rest[0];
    if (!pick) break;
    takeFrom(pick.fam, true);
  }

  out.splice(0, 5, ...out.slice(0, 5).sort((a, b) =>
    (b.score - a.score) || (b.heatAvg - a.heatAvg) || (a.travelMin - b.travelMin) ||
    (a.anchorKey < b.anchorKey ? -1 : 1)));

  let added = true;
  while (out.length < 20 && added) {
    added = false;
    for (const fam of familyOrder) {
      if (out.length >= 20) break;
      if (takeFrom(fam, false)) added = true;
    }
  }
  if (out.length < 10) {
    const extra = [...bestByFamily.walk.values(), ...bestByFamily.bike.values(),
      ...bestByFamily['transit-walk'].values(), ...bestByFamily['bike-walk'].values()]
      .sort((a, b) => b.score - a.score);
    for (const r of extra) {
      if (out.some(x => x.family === r.family && x.anchorKey === r.anchorKey)) continue;
      out.push(r);
      if (out.length >= 14) break;
    }
  }

  // 标题、描述、唯一 id（中文与英文同时生成，展示层按语言取用）
  const usedTitles = new Set();
  const usedTitlesEn = new Set();
  out.forEach((r, i) => {
    r.uid = 'r' + i;
    r.rank = i + 1;
    const themeKeys = Object.keys(THEMES);
    const th = THEMES[r.theme] || (themeKeys.length ? THEMES[themeKeys[0]] : { name: '城市漫游', nameEn: 'City Wander', scene: '按你的偏好串成一条环线', sceneEn: 'A loop strung together around your preferences' });
    const variants = {
      walk: ['慢走', '小环线', '轻松走', '街角漫步'],
      bike: ['环线骑行', '骑行小环线', '骑车绕一圈'],
      'transit-walk': ['公交去，走回来', '走到一半，公交回', '公交接驳环线'],
      'bike-walk': ['骑走结合', '骑车去，走回来', '骑行接驳']
    }[r.family];
    const variantsEn = {
      walk: ['Slow Walk', 'Little Loop', 'Easy Stroll', 'Corner Wander'],
      bike: ['Loop Ride', 'Little Bike Loop', 'Ride Around'],
      'transit-walk': ['Bus There, Walk Back', 'Walk Half, Bus Back', 'Bus-Hop Loop'],
      'bike-walk': ['Bike & Walk Mix', 'Ride There, Walk Back', 'Bike Hop']
    }[r.family];
    const vi = hashStr(r.anchorKey + r.family) % variants.length;
    const thName = th.name;
    const thNameEn = th.nameEn || th.name;
    const firstAnchor = r.anchors[0];
    let title = `${thName} · ${variants[vi]}`;
    if (usedTitles.has(title)) {
      for (const v of variants) {
        if (!usedTitles.has(`${thName} · ${v}`)) { title = `${thName} · ${v}`; break; }
      }
    }
    if (usedTitles.has(title)) title = `${thName} · ${firstAnchor.name}${FAMILY[r.family].short}`;
    usedTitles.add(title);
    r.title = title;

    let titleEn = `${thNameEn} · ${variantsEn[vi]}`;
    if (usedTitlesEn.has(titleEn)) {
      for (const v of variantsEn) {
        if (!usedTitlesEn.has(`${thNameEn} · ${v}`)) { titleEn = `${thNameEn} · ${v}`; break; }
      }
    }
    if (usedTitlesEn.has(titleEn)) titleEn = `${thNameEn} · ${firstAnchor.nameEn || firstAnchor.name} ${FAMILY[r.family].shortEn}`;
    usedTitlesEn.add(titleEn);
    r.titleEn = titleEn;

    const names = r.anchors.slice(0, 2).map(a => a.name).join('、');
    const more = r.anchors.length > 2 ? `等 ${r.anchors.length} 个点` : '';
    const famTxt = r.family === 'walk' ? `全程步行，串联${names}${more}`
      : r.family === 'bike' ? `全程骑行，绕一圈经过${names}${more}`
        : r.family === 'transit-walk' ? `一段公交接驳 + 其余步行，经过${names}${more}`
          : `一段骑行接驳 + 其余步行，经过${names}${more}`;
    r.desc = `${famTxt}。${th.scene}。`;

    const namesEn = r.anchors.slice(0, 2).map(a => a.nameEn || a.name).join(', ');
    const moreEn = r.anchors.length > 2 ? ` and ${r.anchors.length - 2} more` : '';
    const famTxtEn = r.family === 'walk' ? `All walking, linking ${namesEn}${moreEn}`
      : r.family === 'bike' ? `All cycling, looping past ${namesEn}${moreEn}`
        : r.family === 'transit-walk' ? `One bus hop plus walking, via ${namesEn}${moreEn}`
          : `One bike hop plus walking, via ${namesEn}${moreEn}`;
    r.descEn = `${famTxtEn}. ${th.sceneEn || th.scene}.`;
  });

  return out;
}

/** 根据起点文本匹配本地精选地点（中英文均可）；未命中时返回 fallback 标记 */
export function resolveStart(raw) {
  const norm = s => String(s || '').toLowerCase().replace(/[\s'’`·,，、.。()（）\-]+/g, '');
  const r = norm(raw);
  if (!r) return null;
  const makeStart = (id, name, nameEn, s, label, labelEn) => {
    const out = { id, name, nameEn: nameEn || name, lng: s.lng, lat: s.lat };
    if (label) out.label = label;
    if (labelEn) out.labelEn = labelEn;
    return withXY(out);
  };
  for (const s of START_SUGGESTIONS) {
    if (norm(s.name) === r || norm(s.label) === r || norm(s.nameEn) === r || norm(s.labelEn) === r ||
      (s.keys || []).some(k => r.includes(norm(k)))) {
      return { start: makeStart(s.id, s.name, s.nameEn || s.name, s, s.label, s.labelEn), fallback: false };
    }
  }
  const anchorMatches = ANCHORS.filter(a => {
    const names = [a.name, a.full, a.nameEn, a.fullEn].filter(Boolean).map(norm);
    return names.some(n => n === r || r.includes(n));
  });
  if (anchorMatches.length) {
    anchorMatches.sort((a, b) => Math.max((b.full || b.name).length, (b.fullEn || b.nameEn || '').length) - Math.max((a.full || a.name).length, (a.fullEn || a.nameEn || '').length));
    const a = anchorMatches[0];
    return {
      start: withXY({
        id: a.id, name: a.full || a.name, nameEn: a.fullEn || a.nameEn || a.name,
        label: a.name, labelEn: a.nameEn, lng: a.lng, lat: a.lat
      }),
      fallback: false
    };
  }
  for (const s of START_SUGGESTIONS) {
    if (norm(s.name).includes(r) || r.includes(norm(s.name)) || norm(s.nameEn).includes(r) || r.includes(norm(s.nameEn))) {
      return { start: makeStart(s.id, s.name, s.nameEn || s.name, s, s.label, s.labelEn), fallback: false };
    }
  }
  const base = START_SUGGESTIONS[0];
  const rawText = String(raw).trim();
  return {
    start: withXY({ id: 'custom', name: rawText, nameEn: rawText, lng: base.lng, lat: base.lat }),
    fallback: true
  };
}

/** 演示模式下的本地搜索：只返回常用起点与内置候选点（中英文均可搜） */
export function searchLocalPlaces(keyword, limit = 6) {
  const q = String(keyword || '').toLowerCase().replace(/\s+/g, '');
  if (!q) return [];
  const pool = [];
  START_SUGGESTIONS.forEach(s => {
    pool.push({
      id: 'start-' + s.id, refId: s.id, name: s.label, nameEn: s.labelEn || s.label,
      full: s.name, fullEn: s.nameEn || s.name, kind: 'start', lng: s.lng, lat: s.lat
    });
  });
  ANCHORS.forEach(a => {
    pool.push({
      id: 'anchor-' + a.id, refId: a.id, name: a.name, nameEn: a.nameEn || a.name,
      full: a.full || a.name, fullEn: a.fullEn || a.nameEn || a.full || a.name, kind: 'anchor', lng: a.lng, lat: a.lat
    });
  });
  const seen = new Set();
  return pool.filter(p => {
    const hay = `${p.name} ${p.full} ${p.nameEn} ${p.fullEn}`.toLowerCase();
    if (!hay.includes(q)) return false;
    const key = p.name + '|' + p.lng.toFixed(4);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, limit);
}

/** 汇总当前路线的纯交通耗时（已解析的 leg.min / leg.km 优先，否则用估算公式） */
export function calcDetail(d) {
  let walk = 0, bike = 0, transit = 0;
  let walkKm = 0, bikeKm = 0, transitKm = 0;
  d.legs.forEach(l => {
    const resolved = typeof l.min === 'number' && typeof l.km === 'number';
    l._min = resolved ? l.min : legMinutes(l.straightKm, l.mode);
    l._km = resolved ? l.km : legKm(l.straightKm, l.mode);
    if (l.mode === 'walk') { walk += l._min; walkKm += l._km; }
    else if (l.mode === 'bike') { bike += l._min; bikeKm += l._km; }
    else { transit += l._min; transitKm += l._km; }
  });
  const travel = walk + bike + transit;
  return {
    walk, bike, transit, walkKm, bikeKm, transitKm, travel,
    slack: d.budget - travel, over: d.budget - travel < 0,
    totalKm: walkKm + bikeKm + transitKm
  };
}

export function recTravel(d) {
  return d.legs.reduce((s, l) => s + (
    typeof l.recMin === 'number' ? l.recMin : legMinutes(l.straightKm, l.recMode)
  ), 0);
}

/** 超预算时可点的补救建议（按估算节省排序，实际切换后以最新结果为准） */
export function getRemedies(d, t) {
  const out = [];
  d.legs.forEach((l, i) => {
    const cur = l._min;
    ['walk', 'bike', 'transit'].forEach(m => {
      if (m === l.mode) return;
      if (!modeAllowed(l.straightKm, m)) return;
      const target = (m === l.recMode && typeof l.recMin === 'number')
        ? l.recMin : legMinutes(l.straightKm, m);
      const save = cur - target;
      if (save > 0) {
        out.push({
          i, mode: m, save, after: t.travel - save, isRec: m === l.recMode,
          label: ''
        });
      }
    });
  });
  out.forEach(o => {
    o.label = L(
      `第 ${o.i + 1} 段${o.isRec ? '改回' : '改成'}${MODE_LABEL[o.mode]}`,
      `Leg ${o.i + 1}: ${o.isRec ? 'back to' : 'switch to'} ${MODE_LABEL_EN[o.mode]}`
    );
  });
  out.sort((a, b) => (Number(b.after <= d.budget) - Number(a.after <= d.budget)) ||
    (Number(b.isRec) - Number(a.isRec)) || (b.save - a.save));
  const seen = new Set();
  const res = [];
  for (const s of out) {
    const k = s.i + '|' + s.mode;
    if (seen.has(k)) continue;
    seen.add(k);
    res.push(s);
    if (res.length >= 3) break;
  }
  return res;
}

export function applyLegPlan(leg, mode, plan) {
  leg.mode = mode;
  leg.min = plan.minutes;
  leg.km = plan.distanceKm;
  leg.path = plan.path || null;
  leg.source = plan.source;
  leg.transitLines = plan.transitLines || null;
}

export function restoreRecommended(d) {
  d.legs.forEach(l => {
    l.mode = l.recMode;
    l.min = l.recMin;
    l.km = l.recKm;
    l.path = l.recPath || null;
    l.source = l.recSource;
    l.transitLines = l.recTransitLines || null;
  });
}

export function recomputeRouteScore(d, params) {
  const t = calcDetail(d);
  d.travelMin = t.travel;
  d.slack = t.slack;
  d.totalKm = t.totalKm;
  d.walkMin = t.walk;
  d.bikeMin = t.bike;
  d.transitMin = t.transit;
  const sp = routeScoreParts(d.anchors, d.legs, d.family, t.travel, d.budget, params.tags, d.matchedTags);
  d.score = sp.score;
  d.scoreParts = sp.parts;
  d.adjusted = d.legs.some(l => l.mode !== r_legModeRec(l));
  return { t, sp };
}

function r_legModeRec(l) { return l.recMode; }
