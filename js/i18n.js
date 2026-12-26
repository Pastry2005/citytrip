/**
 * 轻量双语模块：默认中文，支持英文；切换语言后整页重新渲染。
 * 内部数据和标签 key 始终用中文规范值，只在展示层按当前语言取文案。
 */
const LANG_KEY = 'citytrip:lang';
const SUPPORTED = ['zh', 'en'];

function readInitialLang() {
  try {
    if (typeof localStorage !== 'undefined') {
      const v = localStorage.getItem(LANG_KEY);
      if (SUPPORTED.includes(v)) return v;
    }
  } catch (e) { /* 隐私模式或 Node 测试环境 */ }
  return 'zh';
}

let lang = readInitialLang();

export function getLang() {
  return lang;
}

export function isEn() {
  return lang === 'en';
}

export function setLang(next) {
  if (!SUPPORTED.includes(next)) return;
  lang = next;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_KEY, next);
  } catch (e) { /* ignore */ }
}

export function L(zh, en) {
  return lang === 'en' ? en : zh;
}

export function applyHtmlLang() {
  try {
    document.documentElement.lang = isEn() ? 'en' : 'zh-CN';
  } catch (e) { /* ignore */ }
}

export function toggleLang() {
  setLang(isEn() ? 'zh' : 'en');
  try { location.reload(); } catch (e) { /* ignore */ }
}

/** 英文可数名词的简单复数 */
export function plural(n, one, many) {
  return `${n} ${Number(n) === 1 ? one : many}`;
}
