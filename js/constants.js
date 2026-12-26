/** 页面共用的静态配置与口径文案（随页面语言加载为中文或英文） */
import { TAGS, tagLabel } from './data/anchors.js';
import { L } from './i18n.js';

export const BUDGET_OPTIONS = [
  { value: 30, label: '30', unit: L('分钟', 'min'), hint: L('附近转一小圈', 'A quick loop nearby') },
  { value: 45, label: '45', unit: L('分钟', 'min'), hint: L('短途刚好', 'Just right for a short spin') },
  { value: 60, label: '60', unit: L('分钟', 'min'), hint: L('最经典的时长', 'The classic length') },
  { value: 90, label: '90', unit: L('分钟', 'min'), hint: L('半天慢游', 'A slow half-day wander') },
  { value: 120, label: '120', unit: L('分钟', 'min'), hint: L('深度走一圈', 'A deep loop') }
];
export const BUDGET_VALUES = BUDGET_OPTIONS.map(b => b.value);

export const PREF_OPTIONS = [
  { value: 'any', label: L('综合推荐', 'Recommended'), hint: L('步行、骑行、公交接驳均衡搭配', 'A balanced mix of walking, cycling and bus hops') },
  { value: 'walk', label: L('偏好步行', 'Prefer walking'), hint: L('多给纯步行和以走路为主的方案', 'More pure-walk and walk-heavy routes') },
  { value: 'bike', label: L('偏好骑行', 'Prefer cycling'), hint: L('多给全程骑行或骑行接驳的方案', 'More full rides and bike-and-walk routes') }
];
export const PREF_VALUES = PREF_OPTIONS.map(p => p.value);

export const SCORE_DIMENSIONS = [
  { key: 'pref', label: L('偏好匹配', 'Preference match'), weight: 35, desc: L('候选点对你所选标签的覆盖与密度', 'How well and how densely the stops match your chosen tags') },
  { key: 'heat', label: L('地点热度', 'Place popularity'), weight: 25, desc: L('候选点热度的平均值（内置点取编辑精选指数，高德周边点取评分×20）', "Average popularity of the stops (built-in: Editor's Picks Index; AMap POIs: rating × 20)") },
  { key: 'time', label: L('时间利用', 'Time use'), weight: 20, desc: L('纯移动时间占预算的比例是否刚好', 'Whether pure travel time sits right against your budget') },
  { key: 'flow', label: L('顺路程度', 'Loop flow'), weight: 10, desc: L('路线是否绕成一圈、不折返', 'Whether the route makes a clean loop without doubling back') },
  { key: 'rich', label: L('行程丰富', 'Trip richness'), weight: 10, desc: L('候选点数量与主题多样性', 'Number of stops and variety of themes') }
];

export const SCORE_DETAILS = [
  {
    key: 'pref',
    name: L('偏好匹配', 'Preference match'),
    weight: '35%',
    formula: L('标签覆盖率 × 70 + 命中密度 × 30', 'Tag coverage × 70 + match density × 30'),
    how: L(
      '覆盖率 = 你选的标签里被路线命中的比例；命中密度 = 所有候选点命中你标签的总次数 ÷（你选的标签数 × 1.6），封顶 1。一个标签都没选时记 75 分，不偏向任何主题。',
      'Coverage = the share of your selected tags that the route hits; density = total tag hits across all stops ÷ (number of selected tags × 1.6), capped at 1. With no tags selected, the score is fixed at 75 so no theme is favoured.'
    ),
    why: L(
      '让「想沿湖走」「想逛老城」这类需求直接影响排序，所以权重最高。',
      'So requests like "walk by the lake" or "wander the old town" directly shape the ranking — hence the highest weight.'
    )
  },
  {
    key: 'heat',
    name: L('地点热度', 'Place popularity'),
    weight: '25%',
    formula: L('候选点热度的平均值', 'Average popularity of the stops'),
    how: L(
      '内置保底点的「编辑精选指数」= 社媒讨论 × 40% + 到访热度 × 30% + 搜索关注 × 20% + 近期趋势 × 10%，是编辑维护的样本分，不是实时抓取。高德周边真实 POI 则用高德评分 × 20 换算成 0–100（无评分按 68），两者都只用于同一轮排序，不代表真实客流。',
      "The Editor's Picks Index for built-in fallback stops = social buzz × 40% + visitor interest × 30% + search interest × 20% + recent trend × 10%. It is an editorially maintained sample score, not live data. Nearby real AMap POIs are converted as AMap rating × 20 to a 0–100 scale (no rating counts as 68). Both are only used to rank within the same round; neither represents real footfall."
    ),
    why: L(
      '把大家愿意去、讨论多的地方排前面；热度不是唯一标准，所以只占 25%。',
      'Places people want to visit and talk about rank higher; popularity is not the only criterion, so it weighs 25%.'
    )
  },
  {
    key: 'time',
    name: L('时间利用', 'Time use'),
    weight: '20%',
    formula: L('纯移动时间 ÷ 预算：0.80–0.95 得 100 分', 'Pure travel time ÷ budget: 100 points for 0.80–0.95'),
    how: L(
      '低于 80%：55 +（比例 ÷ 0.80）× 45，节奏太松会扣分；高于 95%：每超 1 个百分点扣 4 分，最低 70 分，避免排得太赶。',
      'Below 80%: 55 + (ratio ÷ 0.80) × 45, penalising a too-loose pace; above 95%: 4 points off per percentage point over, floor 70, so the plan never gets too rushed.'
    ),
    why: L(
      '鼓励「预算用得差不多、又留一点停留余地」的路线，但不会把纯走路方案一棒子打死。',
      'Favours routes that use most of the budget while leaving some breathing room, without ruling out pure-walking plans.'
    )
  },
  {
    key: 'flow',
    name: L('顺路程度', 'Loop flow'),
    weight: '10%',
    formula: L('2 × 最远候选点直线距离 ÷ 各段直线距离之和 × 100', '2 × farthest stop straight-line distance ÷ sum of leg straight-line distances × 100'),
    how: L(
      '越接近 100，说明路线越接近一个不回头的环；如果绕路、折返，分母变大，分数变低。只用于同一轮候选比较。',
      'Closer to 100 means the route is closer to a loop without backtracking; detours and doubling back enlarge the denominator and lower the score. Only compares candidates within the same round.'
    ),
    why: L(
      '环线的基本修养：少走回头路，把时间留给逛。',
      'The whole point of a loop: less backtracking, more time to wander.'
    )
  },
  {
    key: 'rich',
    name: L('行程丰富', 'Trip richness'),
    weight: '10%',
    formula: L('候选点数量分 × 70% + 主题多样性 × 30%', 'Stop-count score × 70% + theme variety × 30%'),
    how: L(
      '数量分：3 个 = 100，4 个 = 95，5 个及以上 = 90，2 个 = 70，1 个 = 60；主题多样性 = 不同主题数 ÷ 候选点数 × 100。',
      'Count score: 3 stops = 100, 4 = 95, 5 or more = 90, 2 = 70, 1 = 60; theme variety = distinct themes ÷ number of stops × 100.'
    ),
    why: L(
      '避免一条路线只剩一个点，也避免堆太多同质地点。',
      'Avoids a route that ends up with a single stop, or one stuffed with near-identical places.'
    )
  }
];

export const TIME_MODES = [
  { mode: L('步行', 'Walk'), color: '#df603d', formula: L('直线距离 × 1.26 ÷ 4.5 km/h', 'Straight-line distance × 1.26 ÷ 4.5 km/h'), note: L('每段四舍五入到分钟，至少 1 分钟', 'Each leg is rounded to the nearest minute, minimum 1 min') },
  { mode: L('骑行', 'Bike'), color: '#2c8d87', formula: L('直线距离 × 1.18 ÷ 13 km/h + 1.5 分钟', 'Straight-line distance × 1.18 ÷ 13 km/h + 1.5 min'), note: L('1.5 分钟是取车、还车的平均时间', '1.5 min is the average time to unlock and dock a bike') },
  { mode: L('公交', 'Transit'), color: '#6b63ab', formula: L('直线距离 × 1.28 ÷ 19 km/h + 7.5 分钟', 'Straight-line distance × 1.28 ÷ 19 km/h + 7.5 min'), note: L('7.5 分钟含步行接驳与平均候车', '7.5 min covers walking access and average wait time') }
];

export const FEATURES = [
  { title: L('任意起点环线', 'Any-start loop'), desc: L('用当前位置、地图选点或任意地址出发，绕一圈再回来；不满意就继续加载 5 条', 'Start from your current location, a map pin or any address, loop back, and load 5 more routes if nothing clicks') },
  { title: L('5 档时间预算', '5 time budgets'), desc: L('30–120 分钟，只算纯移动时间，停留全由你定', '30–120 minutes of pure travel time only — how long you linger is up to you') },
  { title: L(`${TAGS.length} 类偏好标签`, `${TAGS.length} preference tags`), desc: L(TAGS.join('、'), TAGS.map(tagLabel).join(', ')) },
  { title: L('分段交通', 'Per-leg transport'), desc: L('每段单独改成步行 / 骑行 / 公交，改完重算时间和推荐分', 'Switch any leg to walk, bike or transit and re-score both time and recommendation') },
  { title: L('超预算补救', 'Over-budget remedies'), desc: L('改慢了会标红，并告诉你改哪一段、能省多少分钟', 'Go over and it turns red, then tells you which leg to change and how many minutes it saves') },
  { title: L('一键带全部途经点去高德', 'One-tap AMap handoff'), desc: L('包含起点、候选点和闭环点，带经纬度一次复制', 'Start, stops and the closing point copied in one go, with coordinates') },
  { title: L('推荐分口径', 'Transparent scoring'), desc: L('5 个维度公开权重，每个分项都能在详情页展开看', '5 weighted dimensions, each expandable on the detail page') },
  { title: L('时间账本', 'Time ledger'), desc: L('每段多久、多远、怎么算的，与高德导航的关系写清楚', 'How long each leg takes, how far it is and how it is worked out, plus how it relates to AMap') }
];
