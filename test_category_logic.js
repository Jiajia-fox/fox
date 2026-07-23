// 分类与食材数据管理回归测试（验证「单一数据源 + Tabs 派生 + 持久化」）
// 复刻 form.js 中 ingredientData / getCategoryNames / itemsFor / addManual 的纯数据算法。
const LS_VERSION = 2;
const INGREDIENT_PRESETS = {
  '蔬菜类': [{ name: '西红柿', alias: '番茄', scene: '炒菜', user: false }],
  '调料类': [{ name: '盐', alias: '', scene: '', user: false }]
};

let pass = 0, fail = 0;
function assert(name, cond) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name); }
}

// 模拟 localStorage
const store = {};
function saveIngredients(data) { store[LS_KEY] = JSON.stringify({ __v: LS_VERSION, data: data }); }
const LS_KEY = 'recipe_ingredients_v2';
function loadIngredients() {
  try {
    const raw = store[LS_KEY];
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && obj.__v === LS_VERSION && obj.data && typeof obj.data === 'object') return obj.data;
    }
  } catch (e) {}
  const seed = JSON.parse(JSON.stringify(INGREDIENT_PRESETS));
  saveIngredients(seed);
  return seed;
}

let ingredientData = loadIngredients();
function getCategoryNames() { return Object.keys(ingredientData); }
function itemsFor(cat) {
  return (ingredientData[cat] || []).map(function (it) {
    return { name: it.name, alias: it.alias || '', scene: it.scene || '', user: !!it.user };
  });
}

// 1) 初始化：优先从"本地存储"读取完整映射（这里模拟首次已落盘）
assert('首次即落盘：store 有 v2 数据', !!store[LS_KEY]);
assert('分类来自 Object.keys(单一数据源)', getCategoryNames().length === 2);

// 2) 新增一个"已有分类"里的新菜品
function addManual(name, cat) {
  if ((ingredientData[cat] || []).some(function (it) { return it.name === name; })) return;
  if (!ingredientData[cat]) ingredientData[cat] = [];
  ingredientData[cat].push({ name: name, alias: '', scene: '', user: true });
  saveIngredients(ingredientData);
}
addManual('芝士', '蔬菜类');
assert('已有分类加菜品：蔬菜类多了芝士', itemsFor('蔬菜类').some(function (i) { return i.name === '芝士'; }));
assert('加菜品后分类数不变（仍为2）', getCategoryNames().length === 2);

// 3) 新增一个"全新分类" → 分类导航 Tabs 自动多一个
addManual('牛油果', '进口水果');
assert('全新分类被创建', !!ingredientData['进口水果']);
assert('Tabs 自动多出一个分类（3个）', getCategoryNames().length === 3);
assert('新分类出现在分类名列表末尾', getCategoryNames().indexOf('进口水果') === 2);

// 4) 持久化：落盘数据含预设+自定义
const saved = JSON.parse(store[LS_KEY]).data;
assert('持久化含预设 蔬菜类', !!saved['蔬菜类']);
assert('持久化含自定义新分类 进口水果', !!saved['进口水果']);
assert('自定义菜品标记 user:true', saved['进口水果'][0].user === true);

// 5) 模拟"下次打开"：从本地存储加载 → 新分类仍在导航里
const reloaded = loadIngredients();
assert('重载后新分类 进口水果 仍在（导航同步）', !!reloaded['进口水果']);
assert('重载后分类数仍为 3（导航不丢）', Object.keys(reloaded).length === 3);

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
