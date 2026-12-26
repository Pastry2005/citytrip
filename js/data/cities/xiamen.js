/**
 * 城市数据包 · 厦门（当前激活城市）
 *
 * 加新城市：复制本文件为 <城市id>.js → 填真实地点 → 在 ./index.js 注册 → 把 config/index.js 的 CITY_ID 改成新 id。
 * 字段说明与操作步骤见项目根目录 README「新增城市」。本文件只放数据，不放业务逻辑。
 * 坐标为 GCJ-02；heatParts 为 4 类信号的 0–100 样本分；tags 必须出现在 tags 列表里。
 */
export default {
  id: 'xiamen',
  name: '厦门',
  regionLabel: '厦门岛内',
  // 当前路线库只覆盖岛内（思明 / 湖里）；地图选点超出范围时首页会明显提示
  serviceAreaName: '厦门岛内',
  serviceBounds: { minLng: 118.04, maxLng: 118.23, minLat: 24.39, maxLat: 24.56 },
  eyebrow: '厦门 · CITYTRIP',
  amapCity: '厦门',
  amapCityCode: '350200',
  pinChar: '闽',
  // 演示模式循环排序用的平面投影参数；换城市时用该城市大致的经纬度原点和缩放即可
  projection: { originLng: 118.07, originLat: 24.56, xScale: 6000, yScale: 6400 },
  defaultTags: ['亲水岸线', '文艺小店'],
  placeholder: '输入起点，比如 湖滨东路 / 沙坡尾',
  tags: ['亲水岸线', '老城街巷', '公园绿地', '文艺小店', '热门打卡', '夜景'],
  tagColors: {
    '亲水岸线': '#2f8f9e',
    '老城街巷': '#c26a36',
    '公园绿地': '#4c8a52',
    '文艺小店': '#ae7f2e',
    '热门打卡': '#cb5871',
    '夜景': '#5d63a8',
  },
  heatWeights: { social: 0.40, visit: 0.30, search: 0.20, trend: 0.10 },

  startSuggestions: [
    { id: 'hubin', label: '湖滨东路', name: '湖滨东路（筼筜湖畔）', lng: 118.1107, lat: 24.474, keys: ['湖滨东路', '筼筜湖'] },
    { id: 'station', label: '厦门站', name: '厦门火车站', lng: 118.1115, lat: 24.4705, keys: ['厦门站', '火车站'] },
    { id: 'zhongshan', label: '中山路', name: '中山路步行街', lng: 118.0807, lat: 24.4541, keys: ['中山路'] },
    { id: 'shapowei', label: '沙坡尾', name: '沙坡尾', lng: 118.0878, lat: 24.438, keys: ['沙坡尾'] },
    { id: 'zengcuoan', label: '曾厝垵', name: '曾厝垵', lng: 118.1236, lat: 24.4259, keys: ['曾厝垵'] },
    { id: 'wuyuan', label: '五缘湾', name: '五缘湾', lng: 118.1787, lat: 24.5164, keys: ['五缘湾'] },
  ],

  anchors: [
    { id: 'bailuzhou', name: '白鹭洲', full: '白鹭洲公园', lng: 118.097, lat: 24.4745, heatParts: { social: 85, visit: 95, search: 99, trend: 97 }, tags: ['亲水岸线', '公园绿地', '夜景'], theme: 'lake', desc: '湖心绿洲与白鹭女神像，傍晚风最好。' },
    { id: 'nanhu', name: '南湖公园', lng: 118.1066, lat: 24.478, heatParts: { social: 85, visit: 76, search: 78, trend: 75 }, tags: ['公园绿地', '亲水岸线'], theme: 'lake', desc: '筼筜湖南岸的树荫步道，适合慢慢收尾。' },
    { id: 'coffee', name: '咖啡街', full: '西堤咖啡一条街', lng: 118.082, lat: 24.4746, heatParts: { social: 90, visit: 84, search: 90, trend: 89 }, tags: ['文艺小店', '夜景'], theme: 'lake', desc: '一整排湖边咖啡馆，走累了随时能坐下。' },
    { id: 'gongyuan', name: '中山公园', lng: 118.0916, lat: 24.4605, heatParts: { social: 79, visit: 84, search: 71, trend: 80 }, tags: ['公园绿地', '老城街巷'], theme: 'oldtown', desc: '百年老公园，榕树、湖水与老城生活气，适合放慢脚步。' },
    { id: 'tielu', name: '铁路公园', full: '铁路文化公园', lng: 118.0868, lat: 24.4451, heatParts: { social: 88, visit: 84, search: 89, trend: 79 }, tags: ['老城街巷', '公园绿地', '文艺小店'], theme: 'oldtown', desc: '废弃铁路改成的林荫步道，一路穿进老城。' },
    { id: 'jinbang', name: '金榜公园', lng: 118.1101, lat: 24.4649, heatParts: { social: 82, visit: 68, search: 70, trend: 78 }, tags: ['公园绿地', '老城街巷'], theme: 'oldtown', desc: '本地人晨练的小山包，绿荫很密。' },
    { id: 'hongshan', name: '鸿山公园', lng: 118.0867, lat: 24.4471, heatParts: { social: 83, visit: 71, search: 69, trend: 79 }, tags: ['公园绿地', '夜景'], theme: 'south', desc: '山顶能看老城与海，台阶略多。' },
    { id: 'zhongshan', name: '中山路', full: '中山路步行街', lng: 118.0807, lat: 24.4541, heatParts: { social: 98, visit: 100, search: 88, trend: 92 }, tags: ['老城街巷', '热门打卡', '夜景'], theme: 'oldtown', desc: '骑楼连廊，老厦门最热闹的一条街。' },
    { id: 'bashi', name: '八市', lng: 118.0818, lat: 24.4572, heatParts: { social: 93, visit: 84, search: 97, trend: 91 }, tags: ['老城街巷', '热门打卡'], theme: 'oldtown', desc: '早市的烟火气拉满，小海鲜和古早味扎堆。' },
    { id: 'xian', name: '溪岸路', lng: 118.0918, lat: 24.4617, heatParts: { social: 85, visit: 78, search: 80, trend: 85 }, tags: ['老城街巷', '文艺小店'], theme: 'oldtown', desc: '花鸟市场与老骑楼，生活气很足。' },
    { id: 'hualu', name: '华新路', lng: 118.0935, lat: 24.465, heatParts: { social: 78, visit: 79, search: 83, trend: 85 }, tags: ['老城街巷', '文艺小店'], theme: 'oldtown', desc: '老别墅和独立咖啡馆，很出片。' },
    { id: 'shapowei', name: '沙坡尾', lng: 118.0878, lat: 24.438, heatParts: { social: 96, visit: 87, search: 100, trend: 86 }, tags: ['文艺小店', '亲水岸线', '热门打卡'], theme: 'south', desc: '避风坞边的旧厂房，年轻人扎堆。' },
    { id: 'maojie', name: '猫街', full: '顶澳仔猫街', lng: 118.0916, lat: 24.4399, heatParts: { social: 84, visit: 73, search: 73, trend: 77 }, tags: ['文艺小店', '老城街巷'], theme: 'south', desc: '涂鸦坡道与猫咪小店，顺路逛刚好。' },
    { id: 'xmu', name: '厦大', full: '厦门大学', lng: 118.0975, lat: 24.4381, heatParts: { social: 89, visit: 90, search: 96, trend: 82 }, tags: ['热门打卡', '文艺小店'], theme: 'south', desc: '芙蓉隧道的学生涂鸦，青春气息很浓。' },
    { id: 'baicheng', name: '白城沙滩', lng: 118.1034, lat: 24.4311, heatParts: { social: 88, visit: 82, search: 91, trend: 91 }, tags: ['亲水岸线', '热门打卡'], theme: 'coast', desc: '厦大外的沙滩，傍晚看海的人很多。' },
    { id: 'zhiwuyuan', name: '植物园', full: '厦门园林植物园', lng: 118.1092, lat: 24.448, heatParts: { social: 92, visit: 83, search: 98, trend: 96 }, tags: ['公园绿地', '热门打卡'], theme: 'garden', desc: '雨林喷雾和多肉区，逛半天也不腻。' },
    { id: 'hulishan', name: '胡里山', full: '胡里山炮台', lng: 118.1064, lat: 24.4295, heatParts: { social: 93, visit: 78, search: 78, trend: 79 }, tags: ['热门打卡', '亲水岸线'], theme: 'coast', desc: '古炮台与海边栈道，视野很开阔。' },
    { id: 'zengcuoan', name: '曾厝垵', lng: 118.1236, lat: 24.4259, heatParts: { social: 83, visit: 93, search: 96, trend: 97 }, tags: ['热门打卡', '文艺小店', '老城街巷'], theme: 'coast', desc: '文创村，白天安静、入夜热闹。' },
    { id: 'yinyue', name: '音乐广场', lng: 118.1295, lat: 24.4237, heatParts: { social: 94, visit: 80, search: 83, trend: 88 }, tags: ['亲水岸线', '热门打卡'], theme: 'coast', desc: '海边大草坪与木栈道，看海首选。' },
    { id: 'huangcuo', name: '黄厝海滩', lng: 118.1619, lat: 24.4426, heatParts: { social: 77, visit: 82, search: 85, trend: 87 }, tags: ['亲水岸线', '公园绿地'], theme: 'coast', desc: '人少沙细，可以安静地听一会儿海。' },
    { id: 'huiyi', name: '会展沙滩', full: '会展中心沙滩', lng: 118.1872, lat: 24.4648, heatParts: { social: 77, visit: 81, search: 82, trend: 73 }, tags: ['亲水岸线', '夜景'], theme: 'coast', desc: '环岛路东段，骑行补给方便。' },
    { id: 'guanyin', name: '观音山', full: '观音山沙滩', lng: 118.1995, lat: 24.4937, heatParts: { social: 84, visit: 81, search: 75, trend: 73 }, tags: ['亲水岸线', '热门打卡'], theme: 'coast', desc: '沙滩与写字楼同框，夜里灯光好看。' },
    { id: 'haiwang', name: '海湾公园', lng: 118.0763, lat: 24.4731, heatParts: { social: 92, visit: 81, search: 76, trend: 76 }, tags: ['亲水岸线', '公园绿地', '夜景'], theme: 'lake', desc: '海边落日与摩天轮，西海岸的松弛感。' },
    { id: 'dongdu', name: '邮轮中心', lng: 118.0752, lat: 24.4826, heatParts: { social: 76, visit: 75, search: 70, trend: 70 }, tags: ['亲水岸线', '热门打卡'], theme: 'lake', desc: '海沧大桥与邮轮码头，海风很大。' },
    { id: 'xianyue', name: '仙岳山', full: '仙岳公园', lng: 118.1042, lat: 24.4979, heatParts: { social: 81, visit: 80, search: 75, trend: 86 }, tags: ['公园绿地', '夜景'], theme: 'garden', desc: '城市里的小山，能俯瞰岛内天际线。' },
    { id: 'huli', name: '湖里公园', lng: 118.1063, lat: 24.5045, heatParts: { social: 68, visit: 72, search: 79, trend: 74 }, tags: ['公园绿地', '老城街巷'], theme: 'north', desc: '湖里老片区的安静公园。' },
    { id: 'wanyue', name: '湾悦城', full: '建发湾悦城', lng: 118.1616, lat: 24.5157, heatParts: { social: 65, visit: 80, search: 83, trend: 82 }, tags: ['文艺小店', '热门打卡'], theme: 'wuyuan', desc: '五缘湾边的新商业街区，歇脚方便。' },
    { id: 'wuyuan', name: '五缘湾', full: '五缘湾湿地公园', lng: 118.1787, lat: 24.5164, heatParts: { social: 81, visit: 98, search: 98, trend: 97 }, tags: ['亲水岸线', '公园绿地'], theme: 'wuyuan', desc: '栈道、红树林和水鸟，岛内最像郊野的地方。' },
    { id: 'fanchuan', name: '帆船港', full: '五缘湾游艇帆船港', lng: 118.1812, lat: 24.534, heatParts: { social: 82, visit: 93, search: 78, trend: 88 }, tags: ['亲水岸线', '热门打卡'], theme: 'wuyuan', desc: '帆船与游艇码头，傍晚光影很好。' },
    { id: 'wutong', name: '灯塔公园', full: '五通灯塔公园', lng: 118.193, lat: 24.5238, heatParts: { social: 80, visit: 85, search: 77, trend: 89 }, tags: ['亲水岸线', '热门打卡'], theme: 'wuyuan', desc: '海边灯塔和小山坡，看日落的小众点。' },
    { id: 'lianhua', name: '莲花公园', lng: 118.1285, lat: 24.4856, heatParts: { social: 64, visit: 80, search: 77, trend: 80 }, tags: ['公园绿地', '老城街巷'], theme: 'north', desc: '岛内老社区里的一片绿地。' },
    { id: 'jiangtou', name: '江头公园', lng: 118.1307, lat: 24.4958, heatParts: { social: 74, visit: 71, search: 67, trend: 65 }, tags: ['公园绿地', '老城街巷'], theme: 'north', desc: '老街坊下棋遛弯的地方。' },
    { id: 'wushipu', name: '油画村', full: '乌石浦油画村', lng: 118.1288, lat: 24.5058, heatParts: { social: 72, visit: 67, search: 60, trend: 72 }, tags: ['文艺小店', '老城街巷'], theme: 'north', desc: '画室和颜料铺扎堆的老村子。' },
  ],

  themes: {
    lake: { name: '筼筜湖光', scene: '湖畔步道平缓、树荫多，傍晚光线最好' },
    oldtown: { name: '老城烟火', scene: '骑楼、市场和巷子连成一片，边逛边吃刚好' },
    south: { name: '文艺老城', scene: '小店密度高，适合边逛边歇' },
    coast: { name: '环岛看海', scene: '一路有海风，防晒要做好' },
    wuyuan: { name: '五缘湾', scene: '栈道和水面多，人少安静' },
    garden: { name: '山野绿意', scene: '坡道和台阶不少，穿双舒服的鞋' },
    north: { name: '湖里日常', scene: '生活气足、节奏慢，适合随便走走' },
  }
};
