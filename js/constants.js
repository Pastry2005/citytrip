/** 页面共用的静态配置与口径文案 */
import { TAGS } from './data/anchors.js';

export const BUDGET_OPTIONS = [
  { value: 30, label: '30', unit: '分钟', hint: '附近转一小圈' },
  { value: 45, label: '45', unit: '分钟', hint: '短途刚好' },
  { value: 60, label: '60', unit: '分钟', hint: '最经典的时长' },
  { value: 90, label: '90', unit: '分钟', hint: '半天慢游' },
  { value: 120, label: '120', unit: '分钟', hint: '深度走一圈' }
];
export const BUDGET_VALUES = BUDGET_OPTIONS.map(b => b.value);

export const PREF_OPTIONS = [
  { value: 'any', label: '综合推荐', hint: '步行、骑行、公交接驳均衡搭配' },
  { value: 'walk', label: '偏好步行', hint: '多给纯步行和以走路为主的方案' },
  { value: 'bike', label: '偏好骑行', hint: '多给全程骑行或骑行接驳的方案' }
];
export const PREF_VALUES = PREF_OPTIONS.map(p => p.value);

export const SCORE_DIMENSIONS = [
  { key: 'pref', label: '偏好匹配', weight: 35, desc: '候选点对你所选标签的覆盖与密度' },
  { key: 'heat', label: '地点热度', weight: 25, desc: '候选点热度的平均值（内置点取编辑精选指数，高德周边点取评分×20）' },
  { key: 'time', label: '时间利用', weight: 20, desc: '纯移动时间占预算的比例是否刚好' },
  { key: 'flow', label: '顺路程度', weight: 10, desc: '路线是否绕成一圈、不折返' },
  { key: 'rich', label: '行程丰富', weight: 10, desc: '候选点数量与主题多样性' }
];

export const SCORE_DETAILS = [
  {
    key: 'pref',
    name: '偏好匹配',
    weight: '35%',
    formula: '标签覆盖率 × 70 + 命中密度 × 30',
    how: '覆盖率 = 你选的标签里被路线命中的比例；命中密度 = 所有候选点命中你标签的总次数 ÷（你选的标签数 × 1.6），封顶 1。一个标签都没选时记 75 分，不偏向任何主题。',
    why: '让「想沿湖走」「想逛老城」这类需求直接影响排序，所以权重最高。'
  },
  {
    key: 'heat',
    name: '地点热度',
    weight: '25%',
    formula: '候选点热度的平均值',
    how: '内置保底点的「编辑精选指数」= 社媒讨论 × 40% + 到访热度 × 30% + 搜索关注 × 20% + 近期趋势 × 10%，是编辑维护的样本分，不是实时抓取。高德周边真实 POI 则用高德评分 × 20 换算成 0–100（无评分按 68），两者都只用于同一轮排序，不代表真实客流。',
    why: '把大家愿意去、讨论多的地方排前面；热度不是唯一标准，所以只占 25%。'
  },
  {
    key: 'time',
    name: '时间利用',
    weight: '20%',
    formula: '纯移动时间 ÷ 预算：0.80–0.95 得 100 分',
    how: '低于 80%：55 +（比例 ÷ 0.80）× 45，节奏太松会扣分；高于 95%：每超 1 个百分点扣 4 分，最低 70 分，避免排得太赶。',
    why: '鼓励「预算用得差不多、又留一点停留余地」的路线，但不会把纯走路方案一棒子打死。'
  },
  {
    key: 'flow',
    name: '顺路程度',
    weight: '10%',
    formula: '2 × 最远候选点直线距离 ÷ 各段直线距离之和 × 100',
    how: '越接近 100，说明路线越接近一个不回头的环；如果绕路、折返，分母变大，分数变低。只用于同一轮候选比较。',
    why: '环线的基本修养：少走回头路，把时间留给逛。'
  },
  {
    key: 'rich',
    name: '行程丰富',
    weight: '10%',
    formula: '候选点数量分 × 70% + 主题多样性 × 30%',
    how: '数量分：3 个 = 100，4 个 = 95，5 个及以上 = 90，2 个 = 70，1 个 = 60；主题多样性 = 不同主题数 ÷ 候选点数 × 100。',
    why: '避免一条路线只剩一个点，也避免堆太多同质地点。'
  }
];

export const TIME_MODES = [
  { mode: '步行', color: '#df603d', formula: '直线距离 × 1.26 ÷ 4.5 km/h', note: '每段四舍五入到分钟，至少 1 分钟' },
  { mode: '骑行', color: '#2c8d87', formula: '直线距离 × 1.18 ÷ 13 km/h + 1.5 分钟', note: '1.5 分钟是取车、还车的平均时间' },
  { mode: '公交', color: '#6b63ab', formula: '直线距离 × 1.28 ÷ 19 km/h + 7.5 分钟', note: '7.5 分钟含步行接驳与平均候车' }
];

export const FEATURES = [
  { title: '任意起点环线', desc: '用当前位置、地图选点或任意地址出发，绕一圈再回来；不满意就继续加载 5 条' },
  { title: '5 档时间预算', desc: '30–120 分钟，只算纯移动时间，停留全由你定' },
  { title: `${TAGS.length} 类偏好标签`, desc: TAGS.join('、') },
  { title: '分段交通', desc: '每段单独改成步行 / 骑行 / 公交，改完重算时间和推荐分' },
  { title: '超预算补救', desc: '改慢了会标红，并告诉你改哪一段、能省多少分钟' },
  { title: '一键带全部途经点去高德', desc: '包含起点、候选点和闭环点，带经纬度一次复制' },
  { title: '推荐分口径', desc: '5 个维度公开权重，每个分项都能在详情页展开看' },
  { title: '时间账本', desc: '每段多久、多远、怎么算的，与高德导航的关系写清楚' }
];
