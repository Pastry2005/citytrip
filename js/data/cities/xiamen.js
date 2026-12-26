/**
 * 城市数据包 · 厦门（当前激活城市）
 *
 * 加新城市：复制本文件为 <城市id>.js → 填真实地点 → 在 ./index.js 注册 → 把 config/index.js 的 CITY_ID 改成新 id。
 * 字段说明与操作步骤见项目根目录 README「新增城市」。本文件只放数据，不放业务逻辑。
 * 坐标为 GCJ-02；heatParts 为 4 类信号的 0–100 样本分；tags 必须出现在 tags 列表里。
 * 双语：name/full/desc 为中文，*En 为英文展示文案；tags/theme 始终用中文规范 key。
 */
export default {
  id: 'xiamen',
  name: '厦门',
  nameEn: 'Xiamen',
  regionLabel: '厦门全市',
  regionLabelEn: 'Xiamen (citywide)',
  // 覆盖厦门全市（思明、湖里、集美、海沧、同安、翔安）；这是内置保底骨架，正常会优先拉取用户周边的真实 POI
  serviceAreaName: '厦门全市',
  serviceAreaNameEn: 'Xiamen',
  serviceBounds: { minLng: 117.87, maxLng: 118.43, minLat: 24.38, maxLat: 24.92 },
  eyebrow: '厦门 · CITYTRIP',
  eyebrowEn: 'XIAMEN · CITYTRIP',
  amapCity: '厦门',
  amapCityCode: '350200',
  pinChar: '闽',
  // 演示模式循环排序用的平面投影参数；换城市时用该城市大致的经纬度原点和缩放即可
  projection: { originLng: 118.07, originLat: 24.56, xScale: 6000, yScale: 6400 },
  defaultTags: ['亲水岸线', '文艺小店'],
  placeholder: '输入起点，比如 湖滨东路 / 沙坡尾',
  placeholderEn: 'Enter a start, e.g. Hubin East Rd / Shapowei',
  tags: ['亲水岸线', '老城街巷', '公园绿地', '文艺小店', '热门打卡', '夜景'],
  tagLabels: {
    '亲水岸线': 'Waterfront',
    '老城街巷': 'Old Town Alleys',
    '公园绿地': 'Parks & Green',
    '文艺小店': 'Indie Spots',
    '热门打卡': 'Must-See',
    '夜景': 'Night Views'
  },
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
    { id: 'hubin', label: '湖滨东路', labelEn: 'Hubin East Rd', name: '湖滨东路（筼筜湖畔）', nameEn: 'Hubin East Rd (Yundang Lakeside)', lng: 118.1107, lat: 24.474, keys: ['湖滨东路', '筼筜湖', 'Hubin', 'Yundang'] },
    { id: 'station', label: '厦门站', labelEn: 'Xiamen Station', name: '厦门火车站', nameEn: 'Xiamen Railway Station', lng: 118.1115, lat: 24.4705, keys: ['厦门站', '火车站', 'Station'] },
    { id: 'zhongshan', label: '中山路', labelEn: 'Zhongshan Rd', name: '中山路步行街', nameEn: 'Zhongshan Road Pedestrian Street', lng: 118.0807, lat: 24.4541, keys: ['中山路', 'Zhongshan'] },
    { id: 'shapowei', label: '沙坡尾', labelEn: 'Shapowei', name: '沙坡尾', nameEn: 'Shapowei', lng: 118.0878, lat: 24.438, keys: ['沙坡尾', 'Shapowei'] },
    { id: 'zengcuoan', label: '曾厝垵', labelEn: "Zengcuo'an", name: '曾厝垵', nameEn: "Zengcuo'an", lng: 118.1236, lat: 24.4259, keys: ['曾厝垵', "Zengcuo'an"] },
    { id: 'wuyuan', label: '五缘湾', labelEn: 'Wuyuan Bay', name: '五缘湾', nameEn: 'Wuyuan Bay', lng: 118.1787, lat: 24.5164, keys: ['五缘湾', 'Wuyuan'] },
    { id: 'jimei-start', label: '集美学村', labelEn: 'Jimei School Village', name: '集美学村', nameEn: 'Jimei School Village', lng: 118.103353, lat: 24.572373, keys: ['集美', '学村', 'Jimei'] },
    { id: 'haicang-start', label: '海沧湾', labelEn: 'Haicang Bay', name: '海沧湾公园', nameEn: 'Haicang Bay Park', lng: 118.054462, lat: 24.48805, keys: ['海沧', 'Haicang'] },
    { id: 'tongan-start', label: '同安孔庙', labelEn: "Tong'an Confucius Temple", name: '同安孔庙', nameEn: "Tong'an Confucius Temple", lng: 118.156424, lat: 24.731112, keys: ['同安', "Tong'an"] },
    { id: 'xiangan-start', label: '翔安香山', labelEn: "Xiang'an Xiangshan", name: '翔安香山', nameEn: "Xiangshan, Xiang'an", lng: 118.318057, lat: 24.609939, keys: ['翔安', '香山', "Xiang'an", 'Xiangshan'] },
  ],

  anchors: [
    { id: 'bailuzhou', name: '白鹭洲', nameEn: 'Bailuzhou', full: '白鹭洲公园', fullEn: 'Bailuzhou Park', lng: 118.097, lat: 24.4745, heatParts: { social: 85, visit: 95, search: 99, trend: 97 }, tags: ['亲水岸线', '公园绿地', '夜景'], theme: 'lake', desc: '湖心绿洲与白鹭女神像，傍晚风最好。', descEn: 'A green islet on the lake with the Egret Goddess statue — breeziest at dusk.' },
    { id: 'nanhu', name: '南湖公园', nameEn: 'Nanhu Park', lng: 118.1066, lat: 24.478, heatParts: { social: 85, visit: 76, search: 78, trend: 75 }, tags: ['公园绿地', '亲水岸线'], theme: 'lake', desc: '筼筜湖南岸的树荫步道，适合慢慢收尾。', descEn: 'Shaded paths on the south shore of Yundang Lake — a gentle way to wrap up.' },
    { id: 'coffee', name: '咖啡街', nameEn: 'Coffee Street', full: '西堤咖啡一条街', fullEn: 'Xidi Coffee Street', lng: 118.082, lat: 24.4746, heatParts: { social: 90, visit: 84, search: 90, trend: 89 }, tags: ['文艺小店', '夜景'], theme: 'lake', desc: '一整排湖边咖啡馆，走累了随时能坐下。', descEn: 'A whole row of lakeside cafés — drop in whenever your legs get tired.' },
    { id: 'gongyuan', name: '中山公园', nameEn: 'Zhongshan Park', lng: 118.0916, lat: 24.4605, heatParts: { social: 79, visit: 84, search: 71, trend: 80 }, tags: ['公园绿地', '老城街巷'], theme: 'oldtown', desc: '百年老公园，榕树、湖水与老城生活气，适合放慢脚步。', descEn: 'A century-old park with banyan trees, a lake and old-town life — made for slowing down.' },
    { id: 'tielu', name: '铁路公园', nameEn: 'Railway Park', full: '铁路文化公园', fullEn: 'Railway Culture Park', lng: 118.0868, lat: 24.4451, heatParts: { social: 88, visit: 84, search: 89, trend: 79 }, tags: ['老城街巷', '公园绿地', '文艺小店'], theme: 'oldtown', desc: '废弃铁路改成的林荫步道，一路穿进老城。', descEn: 'A tree-lined path along a disused railway, cutting straight into the old town.' },
    { id: 'jinbang', name: '金榜公园', nameEn: 'Jinbang Park', lng: 118.1101, lat: 24.4649, heatParts: { social: 82, visit: 68, search: 70, trend: 78 }, tags: ['公园绿地', '老城街巷'], theme: 'oldtown', desc: '本地人晨练的小山包，绿荫很密。', descEn: 'A little hill where locals do their morning exercises, thick with shade.' },
    { id: 'hongshan', name: '鸿山公园', nameEn: 'Hongshan Park', lng: 118.0867, lat: 24.4471, heatParts: { social: 83, visit: 71, search: 69, trend: 79 }, tags: ['公园绿地', '夜景'], theme: 'south', desc: '山顶能看老城与海，台阶略多。', descEn: 'The hilltop looks over the old town and the sea; there are quite a few steps.' },
    { id: 'zhongshan', name: '中山路', nameEn: 'Zhongshan Road', full: '中山路步行街', fullEn: 'Zhongshan Road Pedestrian Street', lng: 118.0807, lat: 24.4541, heatParts: { social: 98, visit: 100, search: 88, trend: 92 }, tags: ['老城街巷', '热门打卡', '夜景'], theme: 'oldtown', desc: '骑楼连廊，老厦门最热闹的一条街。', descEn: "Covered arcades line old Xiamen's liveliest street." },
    { id: 'bashi', name: '八市', nameEn: 'Bashi Market', lng: 118.0818, lat: 24.4572, heatParts: { social: 93, visit: 84, search: 97, trend: 91 }, tags: ['老城街巷', '热门打卡'], theme: 'oldtown', desc: '早市的烟火气拉满，小海鲜和古早味扎堆。', descEn: 'A morning market at full throttle — seafood stalls and old-school snacks everywhere.' },
    { id: 'xian', name: '溪岸路', nameEn: "Xi'an Road", lng: 118.0918, lat: 24.4617, heatParts: { social: 85, visit: 78, search: 80, trend: 85 }, tags: ['老城街巷', '文艺小店'], theme: 'oldtown', desc: '花鸟市场与老骑楼，生活气很足。', descEn: 'A flower-and-bird market and old arcades with plenty of everyday life.' },
    { id: 'hualu', name: '华新路', nameEn: 'Huaxin Road', lng: 118.0935, lat: 24.465, heatParts: { social: 78, visit: 79, search: 83, trend: 85 }, tags: ['老城街巷', '文艺小店'], theme: 'oldtown', desc: '老别墅和独立咖啡馆，很出片。', descEn: 'Old villas and independent cafés — very photogenic.' },
    { id: 'shapowei', name: '沙坡尾', nameEn: 'Shapowei', lng: 118.0878, lat: 24.438, heatParts: { social: 96, visit: 87, search: 100, trend: 86 }, tags: ['文艺小店', '亲水岸线', '热门打卡'], theme: 'south', desc: '避风坞边的旧厂房，年轻人扎堆。', descEn: 'Old factories around a sheltered harbour, popular with young people.' },
    { id: 'maojie', name: '猫街', nameEn: 'Cat Street', full: '顶澳仔猫街', fullEn: "Ding'aozai Cat Street", lng: 118.0916, lat: 24.4399, heatParts: { social: 84, visit: 73, search: 73, trend: 77 }, tags: ['文艺小店', '老城街巷'], theme: 'south', desc: '涂鸦坡道与猫咪小店，顺路逛刚好。', descEn: 'Graffiti slopes and cat-themed shops — an easy add-on to any walk.' },
    { id: 'xmu', name: '厦大', nameEn: 'XMU', full: '厦门大学', fullEn: 'Xiamen University', lng: 118.0975, lat: 24.4381, heatParts: { social: 89, visit: 90, search: 96, trend: 82 }, tags: ['热门打卡', '文艺小店'], theme: 'south', desc: '芙蓉隧道的学生涂鸦，青春气息很浓。', descEn: 'Student murals in Furong Tunnel — full of youthful energy.' },
    { id: 'baicheng', name: '白城沙滩', nameEn: 'Baicheng Beach', lng: 118.1034, lat: 24.4311, heatParts: { social: 88, visit: 82, search: 91, trend: 91 }, tags: ['亲水岸线', '热门打卡'], theme: 'coast', desc: '厦大外的沙滩，傍晚看海的人很多。', descEn: 'The beach just outside Xiamen University — crowded at sunset.' },
    { id: 'zhiwuyuan', name: '植物园', nameEn: 'Botanical Garden', full: '厦门园林植物园', fullEn: 'Xiamen Botanical Garden', lng: 118.1092, lat: 24.448, heatParts: { social: 92, visit: 83, search: 98, trend: 96 }, tags: ['公园绿地', '热门打卡'], theme: 'garden', desc: '雨林喷雾和多肉区，逛半天也不腻。', descEn: 'Rainforest mist and a cactus zone — easily half a day.' },
    { id: 'hulishan', name: '胡里山', nameEn: 'Hulishan', full: '胡里山炮台', fullEn: 'Hulishan Fortress', lng: 118.1064, lat: 24.4295, heatParts: { social: 93, visit: 78, search: 78, trend: 79 }, tags: ['热门打卡', '亲水岸线'], theme: 'coast', desc: '古炮台与海边栈道，视野很开阔。', descEn: 'A historic fortress and seaside boardwalk with wide-open views.' },
    { id: 'zengcuoan', name: '曾厝垵', nameEn: "Zengcuo'an", lng: 118.1236, lat: 24.4259, heatParts: { social: 83, visit: 93, search: 96, trend: 97 }, tags: ['热门打卡', '文艺小店', '老城街巷'], theme: 'coast', desc: '文创村，白天安静、入夜热闹。', descEn: 'A creative village — quiet by day, lively after dark.' },
    { id: 'yinyue', name: '音乐广场', nameEn: 'Music Square', lng: 118.1295, lat: 24.4237, heatParts: { social: 94, visit: 80, search: 83, trend: 88 }, tags: ['亲水岸线', '热门打卡'], theme: 'coast', desc: '海边大草坪与木栈道，看海首选。', descEn: 'A big seaside lawn and wooden boardwalk — a top spot for sea views.' },
    { id: 'huangcuo', name: '黄厝海滩', nameEn: 'Huangcuo Beach', lng: 118.1619, lat: 24.4426, heatParts: { social: 77, visit: 82, search: 85, trend: 87 }, tags: ['亲水岸线', '公园绿地'], theme: 'coast', desc: '人少沙细，可以安静地听一会儿海。', descEn: 'Fewer crowds and fine sand — a quiet place to listen to the sea.' },
    { id: 'huiyi', name: '会展沙滩', nameEn: 'Convention Beach', full: '会展中心沙滩', fullEn: 'Convention Center Beach', lng: 118.1872, lat: 24.4648, heatParts: { social: 77, visit: 81, search: 82, trend: 73 }, tags: ['亲水岸线', '夜景'], theme: 'coast', desc: '环岛路东段，骑行补给方便。', descEn: 'On the eastern stretch of Huandao Road — easy to refuel on a ride.' },
    { id: 'guanyin', name: '观音山', nameEn: 'Guanyinshan', full: '观音山沙滩', fullEn: 'Guanyinshan Beach', lng: 118.1995, lat: 24.4937, heatParts: { social: 84, visit: 81, search: 75, trend: 73 }, tags: ['亲水岸线', '热门打卡'], theme: 'coast', desc: '沙滩与写字楼同框，夜里灯光好看。', descEn: 'Beach and office towers in one frame — pretty lights at night.' },
    { id: 'haiwang', name: '海湾公园', nameEn: 'Haiwan Park', lng: 118.0763, lat: 24.4731, heatParts: { social: 92, visit: 81, search: 76, trend: 76 }, tags: ['亲水岸线', '公园绿地', '夜景'], theme: 'lake', desc: '海边落日与摩天轮，西海岸的松弛感。', descEn: 'Sunset and a Ferris wheel — the easygoing feel of the west coast.' },
    { id: 'dongdu', name: '邮轮中心', nameEn: 'Cruise Center', lng: 118.0752, lat: 24.4826, heatParts: { social: 76, visit: 75, search: 70, trend: 70 }, tags: ['亲水岸线', '热门打卡'], theme: 'lake', desc: '海沧大桥与邮轮码头，海风很大。', descEn: 'Haicang Bridge and the cruise terminal — strong sea breeze.' },
    { id: 'xianyue', name: '仙岳山', nameEn: 'Xianyue Hill', full: '仙岳公园', fullEn: 'Xianyue Park', lng: 118.1042, lat: 24.4979, heatParts: { social: 81, visit: 80, search: 75, trend: 86 }, tags: ['公园绿地', '夜景'], theme: 'garden', desc: '城市里的小山，能俯瞰岛内天际线。', descEn: 'A small urban hill with sweeping views of the island skyline.' },
    { id: 'huli', name: '湖里公园', nameEn: 'Huli Park', lng: 118.1063, lat: 24.5045, heatParts: { social: 68, visit: 72, search: 79, trend: 74 }, tags: ['公园绿地', '老城街巷'], theme: 'north', desc: '湖里老片区的安静公园。', descEn: 'A quiet park in the old Huli district.' },
    { id: 'wanyue', name: '湾悦城', nameEn: 'Wanyue City', full: '建发湾悦城', fullEn: 'C&D Wanyue City', lng: 118.1616, lat: 24.5157, heatParts: { social: 65, visit: 80, search: 83, trend: 82 }, tags: ['文艺小店', '热门打卡'], theme: 'wuyuan', desc: '五缘湾边的新商业街区，歇脚方便。', descEn: 'A new shopping block by Wuyuan Bay — handy for a break.' },
    { id: 'wuyuan', name: '五缘湾', nameEn: 'Wuyuan Bay', full: '五缘湾湿地公园', fullEn: 'Wuyuan Bay Wetland Park', lng: 118.1787, lat: 24.5164, heatParts: { social: 81, visit: 98, search: 98, trend: 97 }, tags: ['亲水岸线', '公园绿地'], theme: 'wuyuan', desc: '栈道、红树林和水鸟，岛内最像郊野的地方。', descEn: 'Boardwalks, mangroves and waterbirds — the most countryside-like spot on the island.' },
    { id: 'fanchuan', name: '帆船港', nameEn: 'Marina', full: '五缘湾游艇帆船港', fullEn: 'Wuyuan Bay Yacht & Sailing Marina', lng: 118.1812, lat: 24.534, heatParts: { social: 82, visit: 93, search: 78, trend: 88 }, tags: ['亲水岸线', '热门打卡'], theme: 'wuyuan', desc: '帆船与游艇码头，傍晚光影很好。', descEn: 'Sailboats and yacht berths — lovely light in the late afternoon.' },
    { id: 'wutong', name: '灯塔公园', nameEn: 'Lighthouse Park', full: '五通灯塔公园', fullEn: 'Wutong Lighthouse Park', lng: 118.193, lat: 24.5238, heatParts: { social: 80, visit: 85, search: 77, trend: 89 }, tags: ['亲水岸线', '热门打卡'], theme: 'wuyuan', desc: '海边灯塔和小山坡，看日落的小众点。', descEn: 'A seaside lighthouse and a small hill — a low-key sunset spot.' },
    { id: 'lianhua', name: '莲花公园', nameEn: 'Lianhua Park', lng: 118.1285, lat: 24.4856, heatParts: { social: 64, visit: 80, search: 77, trend: 80 }, tags: ['公园绿地', '老城街巷'], theme: 'north', desc: '岛内老社区里的一片绿地。', descEn: 'A patch of green in an old island neighbourhood.' },
    { id: 'jiangtou', name: '江头公园', nameEn: 'Jiangtou Park', lng: 118.1307, lat: 24.4958, heatParts: { social: 74, visit: 71, search: 67, trend: 65 }, tags: ['公园绿地', '老城街巷'], theme: 'north', desc: '老街坊下棋遛弯的地方。', descEn: 'Where old neighbours play chess and stretch their legs.' },
    { id: 'wushipu', name: '油画村', nameEn: 'Oil Painting Village', full: '乌石浦油画村', fullEn: 'Wushipu Oil Painting Village', lng: 118.1288, lat: 24.5058, heatParts: { social: 72, visit: 67, search: 60, trend: 72 }, tags: ['文艺小店', '老城街巷'], theme: 'north', desc: '画室和颜料铺扎堆的老村子。', descEn: 'An old village packed with studios and paint-supply shops.' },

    // —— 岛外四区保底骨架（每个街镇至少一个点，覆盖全市；坐标为高德地理编码 GCJ-02） ——
    // 集美区
    { id: 'jimeixuecun', name: '集美学村', nameEn: 'Jimei School Village', full: '集美学村', fullEn: 'Jimei School Village', lng: 118.103353, lat: 24.572373, heatParts: { social: 86, visit: 82, search: 84, trend: 86 }, tags: ['老城街巷', '文艺小店', '热门打卡'], theme: 'oldtown', desc: '嘉庚建筑与龙舟池，闽南侨乡的书卷气很浓。', descEn: 'Tan Kah Kee-style architecture and Dragon Boat Pool — the scholarly charm of a Minnan hometown of overseas Chinese.' },
    { id: 'yuanboyuan', name: '园博苑', nameEn: 'Garden Expo Park', full: '厦门园林博览苑', fullEn: 'Xiamen Garden Expo Park', lng: 118.071399, lat: 24.581082, heatParts: { social: 80, visit: 78, search: 80, trend: 78 }, tags: ['公园绿地', '亲水岸线', '热门打卡'], theme: 'garden', desc: '杏林湾上的园林岛群，走一圈像逛了好多座城。', descEn: 'A cluster of garden islands on Xinglin Bay — one loop feels like strolling through many cities.' },
    { id: 'xinglinwan', name: '杏林湾绿道', nameEn: 'Xinglin Bay Greenway', full: '杏林湾环湾绿道', fullEn: 'Xinglin Bay Loop Greenway', lng: 118.063871, lat: 24.593389, heatParts: { social: 76, visit: 74, search: 70, trend: 78 }, tags: ['亲水岸线', '公园绿地', '夜景'], theme: 'lake', desc: '环湾步道平缓开阔，傍晚适合慢慢走。', descEn: 'A flat, open loop around the bay — perfect for an evening stroll.' },
    { id: 'jimeisquare', name: '市民广场', nameEn: 'Civic Plaza', full: '集美新城市民广场', fullEn: 'Jimei New Town Civic Plaza', lng: 118.106844, lat: 24.587552, heatParts: { social: 72, visit: 74, search: 68, trend: 72 }, tags: ['热门打卡', '夜景', '公园绿地'], theme: 'city', desc: '集美新城的中心广场，周边文化场馆和商圈集中。', descEn: 'The central plaza of Jimei New Town, surrounded by cultural venues and shopping.' },
    { id: 'fengjinghu', name: '风景湖', nameEn: 'Fengjing Lake', full: '灌口风景湖公园', fullEn: 'Guankou Fengjing Lake Park', lng: 117.992026, lat: 24.600306, heatParts: { social: 62, visit: 64, search: 58, trend: 60 }, tags: ['公园绿地', '亲水岸线', '老城街巷'], theme: 'lake', desc: '灌口镇区的湖边公园，适合当作北部旅途的歇脚点。', descEn: 'A lakeside park in Guankou town — a handy rest stop on a northern trip.' },
    { id: 'chengnei', name: '城内里', nameEn: 'Chengneili', full: '后溪城内里', fullEn: 'Houxi Chengneili', lng: 118.042614, lat: 24.629034, heatParts: { social: 58, visit: 58, search: 52, trend: 58 }, tags: ['老城街巷', '公园绿地'], theme: 'oldtown', desc: '后溪老村落的红砖厝与窄巷，节奏很慢。', descEn: 'Red-brick houses and narrow lanes in an old Houxi village — life moves slowly here.' },

    // 海沧区
    { id: 'haicangwan', name: '海沧湾公园', nameEn: 'Haicang Bay Park', full: '海沧湾公园', fullEn: 'Haicang Bay Park', lng: 118.054462, lat: 24.48805, heatParts: { social: 78, visit: 78, search: 74, trend: 76 }, tags: ['亲水岸线', '公园绿地', '夜景'], theme: 'coast', desc: '隔着海看厦门岛天际线，傍晚栈道很舒服。', descEn: "Look across the water to Xiamen Island's skyline — the boardwalk is lovely at dusk." },
    { id: 'songyu', name: '嵩屿码头', nameEn: 'Songyu Ferry Terminal', full: '嵩屿码头', fullEn: 'Songyu Ferry Terminal', lng: 118.043678, lat: 24.453141, heatParts: { social: 70, visit: 72, search: 66, trend: 68 }, tags: ['亲水岸线', '热门打卡', '夜景'], theme: 'coast', desc: '海沧南端的渡口，看船来船往和海沧大桥。', descEn: 'A ferry crossing at the southern tip of Haicang — watch boats come and go beneath Haicang Bridge.' },
    { id: 'maluanwan', name: '马銮湾', nameEn: 'Maluan Bay', full: '马銮湾环湾公园', fullEn: 'Maluan Bay Loop Park', lng: 118.01848, lat: 24.535301, heatParts: { social: 64, visit: 66, search: 60, trend: 68 }, tags: ['亲水岸线', '公园绿地'], theme: 'coast', desc: '新城的环湾绿地，步道宽、人不多。', descEn: 'A bayside green loop in the new town — wide paths, few people.' },
    { id: 'tianzhushan', name: '天竺山', nameEn: 'Tianzhu Mountain', full: '天竺山森林公园', fullEn: 'Tianzhu Mountain Forest Park', lng: 117.936019, lat: 24.580703, heatParts: { social: 76, visit: 72, search: 74, trend: 76 }, tags: ['公园绿地', '热门打卡'], theme: 'garden', desc: '海沧西北的山林氧吧，溪谷和步道都很原生态。', descEn: 'A forest retreat northwest of Haicang — wild streams and trails.' },

    // 同安区
    { id: 'tongankongmiao', name: '同安孔庙', nameEn: "Tong'an Confucius Temple", full: '同安孔庙', fullEn: "Tong'an Confucius Temple", lng: 118.156424, lat: 24.731112, heatParts: { social: 70, visit: 68, search: 66, trend: 68 }, tags: ['老城街巷', '热门打卡'], theme: 'oldtown', desc: '同安老城的文脉中心，红墙古榕很安静。', descEn: "The cultural heart of old Tong'an — red walls and old banyans, very peaceful." },
    { id: 'susong', name: '苏颂公园', nameEn: 'Su Song Park', full: '苏颂公园', fullEn: 'Su Song Park', lng: 118.15857, lat: 24.718902, heatParts: { social: 60, visit: 64, search: 56, trend: 60 }, tags: ['公园绿地', '老城街巷'], theme: 'garden', desc: '纪念北宋科学家苏颂的城市公园，适合散步。', descEn: 'A town park honouring Northern Song scientist Su Song — good for a stroll.' },
    { id: 'yingshicheng', name: '同安影视城', nameEn: "Tong'an Film City", full: '同安影视城', fullEn: "Tong'an Film City", lng: 118.163103, lat: 24.739774, heatParts: { social: 76, visit: 74, search: 72, trend: 72 }, tags: ['热门打卡', '老城街巷'], theme: 'oldtown', desc: '仿古建筑群和影视取景地，拍照很出片。', descEn: 'A faux-ancient complex and film set — very photogenic.' },
    { id: 'fangte', name: '方特梦幻王国', nameEn: 'Fantawild Dreamland', full: '厦门方特梦幻王国', fullEn: 'Xiamen Fantawild Dreamland', lng: 118.177194, lat: 24.681075, heatParts: { social: 82, visit: 82, search: 80, trend: 78 }, tags: ['热门打卡', '亲水岸线'], theme: 'coast', desc: '同安湾畔的大型主题乐园，适合安排一整天。', descEn: "A big theme park on Tong'an Bay — best saved for a full day." },
    { id: 'beichenshan', name: '北辰山', nameEn: 'Beichen Mountain', full: '北辰山', fullEn: 'Beichen Mountain', lng: 118.24202, lat: 24.789936, heatParts: { social: 68, visit: 66, search: 64, trend: 68 }, tags: ['公园绿地', '热门打卡'], theme: 'garden', desc: '同安北部的山岳景区，瀑布和登山步道为主。', descEn: "A mountain scenic area north of Tong'an, with waterfalls and hiking trails." },
    { id: 'tingxi', name: '汀溪水库', nameEn: 'Tingxi Reservoir', full: '汀溪水库', fullEn: 'Tingxi Reservoir', lng: 118.134534, lat: 24.791662, heatParts: { social: 60, visit: 62, search: 56, trend: 64 }, tags: ['亲水岸线', '公园绿地'], theme: 'lake', desc: '同安北部的山间水库，周边是安静的乡野。', descEn: "A reservoir in the hills north of Tong'an, surrounded by quiet countryside." },
    { id: 'lianhuashan', name: '莲花森林公园', nameEn: 'Lianhua Forest Park', full: '莲花国家森林公园', fullEn: 'Lianhua National Forest Park', lng: 118.041779, lat: 24.851258, heatParts: { social: 68, visit: 64, search: 66, trend: 70 }, tags: ['公园绿地', '热门打卡'], theme: 'garden', desc: '厦门北部的山地森林，适合避暑和看云。', descEn: 'Mountain forest in northern Xiamen — great for beating the heat and watching clouds.' },
    { id: 'hongtang', name: '洪塘镇', nameEn: 'Hongtang Town', full: '同安区洪塘镇', fullEn: "Hongtang Town, Tong'an", lng: 118.189028, lat: 24.708949, heatParts: { social: 50, visit: 54, search: 50, trend: 52 }, tags: ['老城街巷', '公园绿地'], theme: 'oldtown', desc: '同安东部的镇区，路线经过时可以补给和歇脚。', descEn: "A town in eastern Tong'an — a place to refuel and rest when your route passes through." },

    // 翔安区
    { id: 'xianganxiangshan', name: '香山', nameEn: 'Xiangshan', full: '翔安香山省级风景名胜区', fullEn: "Xiangshan Provincial Scenic Area, Xiang'an", lng: 118.318057, lat: 24.609939, heatParts: { social: 78, visit: 74, search: 74, trend: 80 }, tags: ['公园绿地', '热门打卡'], theme: 'garden', desc: '翔安的制高点，花海和山景视野都很好。', descEn: "The high point of Xiang'an — flower fields and fine mountain views." },
    { id: 'maxiang', name: '马巷城隍庙', nameEn: 'Maxiang City God Temple', full: '马巷城隍庙', fullEn: 'Maxiang City God Temple', lng: 118.247742, lat: 24.667202, heatParts: { social: 64, visit: 64, search: 60, trend: 60 }, tags: ['老城街巷', '热门打卡'], theme: 'oldtown', desc: '马巷老街的中心，周边小吃和骑楼很有烟火气。', descEn: 'The heart of Maxiang old street — snacks and arcades full of everyday bustle.' },
    { id: 'dadeng', name: '大嶝战地观光园', nameEn: 'Dadeng Battlefield Park', full: '大嶝战地观光园', fullEn: 'Dadeng Battlefield Park', lng: 118.334109, lat: 24.560017, heatParts: { social: 70, visit: 68, search: 66, trend: 64 }, tags: ['热门打卡', '亲水岸线'], theme: 'coast', desc: '大嶝岛上的战地遗址公园，海风很大。', descEn: 'A battlefield heritage park on Dadeng Island — windy and open to the sea.' },
    { id: 'neicuo', name: '内厝镇', nameEn: 'Neicuo Town', full: '翔安区内厝镇', fullEn: "Neicuo Town, Xiang'an", lng: 118.2749, lat: 24.665318, heatParts: { social: 50, visit: 52, search: 48, trend: 52 }, tags: ['老城街巷', '公园绿地'], theme: 'oldtown', desc: '翔安中部的镇区，适合作为环线的中途点。', descEn: "A town in central Xiang'an — a good midpoint for a loop." },
    { id: 'mianqianpu', name: '面前埔村', nameEn: 'Mianqianpu Village', full: '新圩面前埔村', fullEn: 'Mianqianpu Village, Xinxu', lng: 118.249325, lat: 24.749463, heatParts: { social: 58, visit: 58, search: 50, trend: 62 }, tags: ['老城街巷', '公园绿地'], theme: 'oldtown', desc: '新圩的田园村落，周边有果园和乡间步道。', descEn: 'A rural village in Xinxu with orchards and country lanes nearby.' },
    { id: 'aotou', name: '澳头社区', nameEn: 'Aotou Community', full: '翔安澳头渔港小镇', fullEn: "Aotou Fishing Port Town, Xiang'an", lng: 118.233179, lat: 24.538427, heatParts: { social: 78, visit: 72, search: 70, trend: 78 }, tags: ['亲水岸线', '文艺小店', '热门打卡'], theme: 'coast', desc: '渔港边的艺术社区，海风、老屋和咖啡店都有。', descEn: 'An arts community by the fishing port — sea breeze, old houses and cafés.' },
    { id: 'xianganpark', name: '翔安中心公园', nameEn: "Xiang'an Central Park", full: '翔安中心公园', fullEn: "Xiang'an Central Park", lng: 118.243213, lat: 24.587419, heatParts: { social: 64, visit: 66, search: 60, trend: 64 }, tags: ['公园绿地', '夜景'], theme: 'garden', desc: '新店片区的城市公园，适合傍晚绕一圈。', descEn: 'A town park in Xindian — nice for an evening loop.' },
    { id: 'xiatawei', name: '下潭尾红树林', nameEn: 'Xiatianwei Mangroves', full: '下潭尾红树林公园', fullEn: 'Xiatianwei Mangrove Park', lng: 118.202949, lat: 24.642806, heatParts: { social: 82, visit: 78, search: 76, trend: 82 }, tags: ['亲水岸线', '公园绿地', '热门打卡'], theme: 'coast', desc: '海上栈道穿过红树林，退潮时能看到弹涂鱼。', descEn: 'An over-water boardwalk through mangroves — spot mudskippers at low tide.' },
    { id: 'guobo', name: '国际博览中心', nameEn: 'Xiamen International Expo Center', full: '厦门国际博览中心', fullEn: 'Xiamen International Expo Center', lng: 118.212294, lat: 24.552691, heatParts: { social: 72, visit: 76, search: 68, trend: 72 }, tags: ['热门打卡', '夜景', '亲水岸线'], theme: 'city', desc: '翔安滨海的大型会展地标，建筑线条很适合拍照。', descEn: 'A landmark expo complex on the Xiang\'an waterfront — great architectural lines for photos.' },
  ],

  themes: {
    lake: { name: '筼筜湖光', nameEn: 'Yundang Lakeside', scene: '湖畔步道平缓、树荫多，傍晚光线最好', sceneEn: 'Flat lakeside paths with plenty of shade — best light around dusk' },
    oldtown: { name: '老城烟火', nameEn: 'Old Town Buzz', scene: '骑楼、市场和巷子连成一片，边逛边吃刚好', sceneEn: 'Arcades, markets and lanes run together — perfect for grazing as you wander' },
    south: { name: '文艺老城', nameEn: 'Indie Old Town', scene: '小店密度高，适合边逛边歇', sceneEn: 'A dense cluster of small shops — easy to browse and rest as you go' },
    coast: { name: '环岛看海', nameEn: 'Island Coast', scene: '一路有海风，防晒要做好', sceneEn: 'Sea breeze the whole way — bring sun protection' },
    wuyuan: { name: '五缘湾', nameEn: 'Wuyuan Bay', scene: '栈道和水面多，人少安静', sceneEn: 'Boardwalks and open water — quiet and uncrowded' },
    garden: { name: '山野绿意', nameEn: 'Green Hills', scene: '坡道和台阶不少，穿双舒服的鞋', sceneEn: 'Plenty of slopes and steps — wear comfortable shoes' },
    north: { name: '湖里日常', nameEn: 'Huli Local Life', scene: '生活气足、节奏慢，适合随便走走', sceneEn: 'Full of everyday life and slow in pace — easy to wander' },
    city: { name: '城市漫游', nameEn: 'City Wander', scene: '广场、场馆和新城街区，适合看城市天际线', sceneEn: 'Plazas, venues and new-town blocks — great for skyline views' },
  }
};