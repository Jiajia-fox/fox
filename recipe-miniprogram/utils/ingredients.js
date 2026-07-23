// utils/ingredients.js
// 食材分类数据层 —— 单一数据源 + 本地持久化（wx.setStorageSync）
// 预设 + 用户自定义合并进 ingredientData 这一个对象；
// 分类导航、食材方块、下拉框全部从 Object.keys(ingredientData) 动态派生。

// ============ 内置种子（9 大类 91 项，含别名/适用场景） ============
const INGREDIENT_SEED = {
  '蔬菜类': [
    { name: "白菜", alias: "大白菜、结球白菜", scene: "炒菜、炖菜、煲汤、馅料" },
    { name: "上海青", alias: "小青菜、青江菜", scene: "清炒、白灼、做汤" },
    { name: "油麦菜", alias: "莜麦菜、苦菜", scene: "清炒、凉拌、涮火锅" },
    { name: "生菜", alias: "叶用莴苣", scene: "凉拌、沙拉、包饭、涮锅" },
    { name: "菠菜", alias: "菠薐菜、波斯菜", scene: "清炒、做汤、凉拌、馅料" },
    { name: "空心菜", alias: "蕹菜、通心菜", scene: "清炒、蒜蓉炒、凉拌" },
    { name: "芹菜", alias: "旱芹、药芹", scene: "炒菜、凉拌、煲汤、馅料" },
    { name: "韭菜", alias: "起阳草、懒人菜", scene: "炒菜、馅料、凉拌、做汤" },
    { name: "韭黄", alias: "黄芽韭菜", scene: "清炒、煲汤、馅料" },
    { name: "香菜", alias: "芫荽、胡荽", scene: "调味、凉拌、做汤、蘸料" },
    { name: "小葱", alias: "香葱、细葱", scene: "调味、凉拌、点缀、做汤" },
    { name: "香椿", alias: "香椿芽、椿芽", scene: "炒蛋、凉拌、腌制" },
    { name: "西红柿", alias: "番茄、洋柿子", scene: "炒菜、做汤、凉拌、酱料" },
    { name: "茄子", alias: "落苏、矮瓜", scene: "红烧、清蒸、烧烤、凉拌" },
    { name: "青椒", alias: "菜椒、灯笼椒", scene: "炒菜、凉拌、馅料、点缀" },
    { name: "小米辣", alias: "小米椒、朝天小辣椒", scene: "调味、凉拌、炒菜、蘸料" },
    { name: "黄瓜", alias: "胡瓜、青瓜", scene: "凉拌、清炒、做汤、蘸酱" },
    { name: "冬瓜", alias: "白瓜、枕瓜", scene: "煲汤、清炒、红烧、腌制" },
    { name: "南瓜", alias: "倭瓜、番瓜", scene: "煮粥、炒菜、煲汤、烘焙" },
    { name: "土豆", alias: "马铃薯、洋芋", scene: "炒菜、炖菜、油炸、煲汤" },
    { name: "红薯", alias: "地瓜、甘薯", scene: "蒸煮、烤制、煮粥、做馅" },
    { name: "山药", alias: "淮山、薯蓣", scene: "煲汤、清炒、蒸煮、凉拌" },
    { name: "胡萝卜", alias: "红萝卜、黄萝卜", scene: "炒菜、煲汤、凉拌、煮粥" },
    { name: "白萝卜", alias: "莱菔", scene: "炒菜、煲汤、凉拌、腌制" },
    { name: "西兰花", alias: "绿菜花、青花菜", scene: "清炒、白灼、蒜蓉炒、煲汤" },
    { name: "花椰菜", alias: "白花菜、菜花", scene: "清炒、蒜蓉炒、煲汤、凉拌" },
    { name: "茭白", alias: "茭笋、菰笋", scene: "清炒、红烧、煲汤、凉拌" },
    { name: "莲藕", alias: "莲菜、藕段", scene: "清炒、煲汤、凉拌、油炸" },
    { name: "洋葱", alias: "", scene: "" },
    { name: "蒜苗", alias: "", scene: "" }
  ],
  '菌菇藻类': [
    { name: "香菇", alias: "香蕈、冬菇", scene: "炒菜、煲汤、炖菜、卤味" },
    { name: "金针菇", alias: "毛柄小火菇、构菌", scene: "涮锅、凉拌、炒菜、煲汤" },
    { name: "杏鲍菇", alias: "刺芹侧耳、雪茸", scene: "清炒、红烧、烧烤、煲汤" },
    { name: "木耳", alias: "黑木耳、云耳", scene: "炒菜、凉拌、煲汤、馅料" },
    { name: "银耳", alias: "白木耳、雪耳", scene: "煲汤、甜品、凉拌" },
    { name: "海带", alias: "江白菜、昆布", scene: "煲汤、凉拌、炒菜、炖菜" },
    { name: "紫菜", alias: "索菜、紫英", scene: "做汤、凉拌、包饭" }
  ],
  '肉类': [
    { name: "五花肉", alias: "三层肉、方肉", scene: "红烧、炖煮、烧烤、卤味" },
    { name: "里脊肉", alias: "梅肉、猪柳", scene: "炒菜、油炸、做馅、煲汤" },
    { name: "排骨", alias: "猪排、肋排", scene: "红烧、清蒸、煲汤、糖醋" },
    { name: "牛里脊", alias: "菲力", scene: "炒菜、煎制、炖煮" },
    { name: "牛腩", alias: "牛腹肉", scene: "红烧、煲汤、炖煮" },
    { name: "羊排", alias: "羊肋排", scene: "红烧、烧烤、清炖、孜然炒" },
    { name: "鸡胸肉", alias: "鸡脯肉", scene: "炒菜、煎制、煲汤、凉拌" },
    { name: "鸡腿", alias: "鸡大腿", scene: "红烧、烤制、煲汤、卤味" },
    { name: "鸭腿", alias: "鸭大腿", scene: "红烧、烤制、煲汤、卤味" },
    { name: "培根", alias: "", scene: "" }
  ],
  '海鲜水产类': [
    { name: "草鱼", alias: "鲩鱼、草根鱼", scene: "红烧、清蒸、水煮、烤鱼" },
    { name: "鲫鱼", alias: "鲫瓜子、月鲫仔", scene: "煲汤、清蒸、红烧" },
    { name: "带鱼", alias: "刀鱼、牙带鱼", scene: "红烧、油炸、清蒸" },
    { name: "三文鱼", alias: "大马哈鱼、鲑鱼", scene: "刺身、煎制、煲汤" },
    { name: "基围虾", alias: "刀额新对虾", scene: "白灼、清蒸、椒盐、蒜蓉炒" },
    { name: "小龙虾", alias: "克氏原螯虾", scene: "麻辣、蒜蓉、十三香、清蒸" },
    { name: "大闸蟹", alias: "中华绒螯蟹", scene: "清蒸、香辣、醉蟹" },
    { name: "生蚝", alias: "牡蛎、海蛎子", scene: "清蒸、烤制、蒜蓉粉丝蒸" },
    { name: "虾仁", alias: "", scene: "" }
  ],
  '蛋奶类': [
    { name: "鸡蛋", alias: "鸡子、鸡卵", scene: "炒蛋、煮蛋、做汤、烘焙、馅料" },
    { name: "皮蛋", alias: "松花蛋、变蛋", scene: "凉拌、做汤、煮粥" },
    { name: "牛奶", alias: "牛乳", scene: "饮用、烘焙、做甜品、煲汤" },
    { name: "黄油", alias: "牛油", scene: "烘焙、煎制、炒菜" }
  ],
  '水果类': [
    { name: "苹果", alias: "平安果、智慧果", scene: "生食、榨汁、烘焙、做甜品" },
    { name: "桃子", alias: "桃实", scene: "生食、榨汁、做罐头、烘焙" },
    { name: "香蕉", alias: "甘蕉、蕉子", scene: "生食、榨汁、烘焙、做甜品" },
    { name: "芒果", alias: "杧果、檬果", scene: "生食、榨汁、做甜品、凉拌" },
    { name: "橙子", alias: "黄果、柑子", scene: "生食、榨汁、调味、做甜品" },
    { name: "西瓜", alias: "寒瓜、夏瓜", scene: "生食、榨汁、做甜品、凉拌" }
  ],
  '杂粮主食类': [
    { name: "大米", alias: "稻米、粳米", scene: "煮粥、蒸饭、做寿司、煲汤" },
    { name: "小麦面粉", alias: "白面", scene: "包饺子、做面条、烘焙、炒菜" },
    { name: "红豆", alias: "红小豆、赤小豆", scene: "煮粥、做甜品、煲汤、馅料" },
    { name: "绿豆", alias: "青小豆", scene: "煮粥、做甜品、煲汤、解暑饮品" }
  ],
  '豆制品类': [
    { name: "嫩豆腐", alias: "南豆腐、软豆腐", scene: "做汤、凉拌、清蒸、红烧" },
    { name: "老豆腐", alias: "北豆腐、硬豆腐", scene: "炒菜、红烧、炖菜、凉拌" },
    { name: "腐竹", alias: "腐皮、豆筋", scene: "凉拌、炒菜、煲汤、炖菜" },
    { name: "豆干", alias: "香干、豆腐干", scene: "炒菜、凉拌、卤味、烧烤" }
  ],
  '调料类': [
    { name: "食盐", alias: "盐、食用盐", scene: "所有菜品调味、腌制、烘焙" },
    { name: "生抽", alias: "鲜酱油", scene: "炒菜、凉拌、蘸料、腌制" },
    { name: "蚝油", alias: "蚝汁", scene: "炒菜、凉拌、蘸料、煲汤" },
    { name: "陈醋", alias: "老陈醋", scene: "凉拌、炒菜、蘸料、腌制" },
    { name: "白砂糖", alias: "白糖、砂糖", scene: "调味、烘焙、做甜品、腌制" },
    { name: "冰糖", alias: "冰粮", scene: "煲汤、做甜品、红烧、调味" },
    { name: "干辣椒", alias: "干椒、辣角", scene: "炒菜、调味、卤味、火锅" },
    { name: "料酒", alias: "黄酒、烹饪酒", scene: "肉类、水产去腥、增香、调味" },
    { name: "八角", alias: "大料、八角茴香", scene: "卤味、炖菜、炒菜、调味" },
    { name: "桂皮", alias: "肉桂、玉桂", scene: "卤味、炖菜、煲汤、调味" },
    { name: "花生油", alias: "花生食用油", scene: "炒菜、油炸、凉拌、烘焙" },
    { name: "芝麻酱", alias: "麻酱", scene: "凉拌、蘸料、调味、做面食" },
    { name: "老抽", alias: "", scene: "" },
    { name: "胡椒粉", alias: "", scene: "" },
    { name: "蒜", alias: "", scene: "" },
    { name: "姜", alias: "", scene: "" },
    { name: "葱", alias: "", scene: "" }
  ]
};

const LS_KEY = 'recipe_ingredients_v2';
const LS_VERSION = 2;

// 深拷贝种子，避免运行期修改污染源代码对象
function cloneSeed() {
  return JSON.parse(JSON.stringify(INGREDIENT_SEED));
}

// 首次启动确保种子落盘
function ensureSeed() {
  const stored = wx.getStorageSync(LS_KEY);
  if (!stored || stored.__v !== LS_VERSION) {
    wx.setStorageSync(LS_KEY, { __v: LS_VERSION, data: cloneSeed() });
  }
}

// 读取合并后的完整数据（预设 + 自定义）
function load() {
  const stored = wx.getStorageSync(LS_KEY);
  if (stored && stored.__v === LS_VERSION && stored.data) return stored.data;
  const seed = cloneSeed();
  wx.setStorageSync(LS_KEY, { __v: LS_VERSION, data: seed });
  return seed;
}

function save(data) {
  wx.setStorageSync(LS_KEY, { __v: LS_VERSION, data: data });
}

// 分类名 = 动态取自数据源的键（新增分类自动多出一个 Tab）
function getCategoryNames(data) {
  return Object.keys(data);
}

// 某分类下的标签（含 user 标记，区分自定义食材）
function itemsFor(data, cat) {
  return (data[cat] || []).map(function (it) {
    return {
      name: it.name,
      alias: it.alias || '',
      scene: it.scene || '',
      user: !!it.user
    };
  });
}

// 添加自定义食材：归入对应分类，并持久化
function addCustom(data, name, cat) {
  name = (name || '').trim();
  cat = (cat || '').trim();
  if (!name || !cat) return { ok: false, msg: '名称和分类必填' };
  if (!(data[cat] || []).some(function (it) { return it.name === name; })) {
    if (!data[cat]) data[cat] = [];
    data[cat].push({ name: name, alias: '', scene: '', user: true });
    save(data);
  }
  return { ok: true, cat: cat, name: name };
}

module.exports = {
  ensureSeed: ensureSeed,
  load: load,
  save: save,
  getCategoryNames: getCategoryNames,
  itemsFor: itemsFor,
  addCustom: addCustom,
  QUICK_AMOUNTS: ['适量', '少许', '1勺', '1汤匙', '5克', '10克', '按口味']
};
