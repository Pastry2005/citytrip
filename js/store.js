/**
 * 本地状态：草稿保存在 localStorage；本轮规划与会话保存在 sessionStorage
 * 这样刷新页面或从详情页返回时，已有方案不会丢，也不会泄露到服务器。
 */
import { START_SUGGESTIONS, DEFAULT_TAGS, TAGS, inServiceArea, startName } from './data/anchors.js';
import { BUDGET_VALUES, PREF_VALUES } from './constants.js';

const DRAFT_KEY = 'citytrip:draft:v1';
const PENDING_KEY = 'citytrip:pending:v1';
const PLAN_KEY = 'citytrip:plan:v1';

function cloneStart(s) {
  const out = { id: s.id, name: s.name, lng: Number(s.lng), lat: Number(s.lat) };
  if (s.nameEn) out.nameEn = String(s.nameEn);
  if (s.label) out.label = String(s.label);
  if (s.labelEn) out.labelEn = String(s.labelEn);
  return out;
}

function defaultDraft() {
  const s = START_SUGGESTIONS[0];
  return {
    start: cloneStart(s),
    startText: startName(s),
    budget: 60,
    tags: DEFAULT_TAGS.slice(),
    pref: 'any'
  };
}

function sanitizeStart(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const lng = Number(raw.lng);
  const lat = Number(raw.lat);
  const name = String(raw.name || '').trim();
  if (!name || !isFinite(lng) || !isFinite(lat)) return null;
  const out = { id: String(raw.id || 'custom'), name, lng, lat };
  if (raw.nameEn) out.nameEn = String(raw.nameEn).trim();
  if (raw.label) out.label = String(raw.label).trim();
  if (raw.labelEn) out.labelEn = String(raw.labelEn).trim();
  return out;
}

function sanitizeDraft(raw) {
  const base = defaultDraft();
  if (!raw || typeof raw !== 'object') return base;
  const start = sanitizeStart(raw.start);
  if (start && inServiceArea(start)) {
    base.start = start;
    const rawText = String(raw.startText || '');
    const rawStart = raw.start && typeof raw.start === 'object' ? raw.start : {};
    const known = [raw.name, raw.nameEn, raw.label, raw.labelEn, rawStart.name, rawStart.nameEn, rawStart.label, rawStart.labelEn, start.name, start.nameEn]
      .filter(Boolean).map(String);
    // 起点没被手动改过时，随界面语言显示本地化名称；手动输入的文本保持原样
    base.startText = (!rawText || known.includes(rawText)) ? startName(start) : rawText;
  }
  if (BUDGET_VALUES.includes(Number(raw.budget))) base.budget = Number(raw.budget);
  if (Array.isArray(raw.tags)) base.tags = raw.tags.filter(t => TAGS.includes(t)).slice(0, TAGS.length);
  if (PREF_VALUES.includes(raw.pref)) base.pref = raw.pref;
  return base;
}

function readJson(storage, key) {
  try {
    const txt = storage.getItem(key);
    return txt ? JSON.parse(txt) : null;
  } catch (e) {
    return null;
  }
}

function writeJson(storage, key, value) {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch (e) { /* 隐私模式或存储满时忽略，不影响当前页面使用 */ }
}

const state = {
  draft: sanitizeDraft(readJson(localStorage, DRAFT_KEY)),
  pending: readJson(sessionStorage, PENDING_KEY)
};

export function getDraft() {
  return {
    start: cloneStart(state.draft.start),
    startText: state.draft.startText,
    budget: state.draft.budget,
    tags: state.draft.tags.slice(),
    pref: state.draft.pref
  };
}

export function saveDraft(patch) {
  const next = Object.assign({}, state.draft, patch || {});
  if (patch && patch.start) next.start = cloneStart(patch.start);
  if (patch && patch.tags) next.tags = patch.tags.slice();
  state.draft = sanitizeDraft(next);
  writeJson(localStorage, DRAFT_KEY, state.draft);
}

export function setPending(params) {
  state.pending = {
    start: cloneStart(params.start),
    startText: params.startText || params.start.name,
    budget: params.budget,
    tags: params.tags.slice(),
    pref: params.pref
  };
  writeJson(sessionStorage, PENDING_KEY, state.pending);
}

export function consumePending() {
  const p = state.pending;
  state.pending = null;
  try { sessionStorage.removeItem(PENDING_KEY); } catch (e) { /* ignore */ }
  return p;
}

export function savePlanSnapshot(snapshot) {
  writeJson(sessionStorage, PLAN_KEY, snapshot);
}

export function loadPlanSnapshot() {
  const snap = readJson(sessionStorage, PLAN_KEY);
  if (!snap || !snap.params || !Array.isArray(snap.params.tags)) return null;
  return snap;
}

export function clearPlanSnapshot() {
  try { sessionStorage.removeItem(PLAN_KEY); } catch (e) { /* ignore */ }
}
