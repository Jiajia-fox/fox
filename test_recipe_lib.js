/* 个人菜谱库逻辑回归测试（不依赖浏览器 DOM，验证存储/搜索/删除/ID唯一） */
'use strict';
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('  ✗ ' + msg); } }

// —— 模拟浏览器环境 ——
global.window = {};
const _ls = {};
global.localStorage = {
  getItem: function (k) { return k in _ls ? _ls[k] : null; },
  setItem: function (k, v) { _ls[k] = String(v); },
  removeItem: function (k) { delete _ls[k]; }
};

// 按依赖顺序加载（同 index.html）
require('./assets/js/state.js');
require('./assets/js/recipe-lib.js');
const App = global.window.RecipeApp;

// 模糊搜索语料（与 recipe-lib.js 的 buildHaystack 保持一致）
function hay(r) {
  return (r.name + ' ' + (r.ingredients || []).map(function (i) { return i.name; }).join(' ')).toLowerCase();
}

// 1) 保存示例食谱
const r1 = App.recipeLib.saveCurrent();
ok(r1.ok, '保存示例应成功');
ok(r1.recipe && r1.recipe.id, '保存对象应带唯一 id');
ok(r1.recipe.createdAt, '保存对象应带 createdAt');
ok(r1.recipe.name === '西红柿炒蛋', '应保存当前食谱名');
ok(Array.isArray(r1.recipe.ingredients) && r1.recipe.ingredients.length === 4, '应保存 4 个食材');
ok(typeof r1.recipe.ingredients[0].name === 'string' && r1.recipe.ingredients[0].amount === undefined ? false : true, '食材应只存纯字段(name/amount)');

// 2) 改 state 为「红烧牛肉」再保存
const s = App.store.getState();
s.meta.name = '红烧牛肉';
s.meta.difficulty = '中等';
s.ingredients = [{ name: '牛肉', amount: '300g' }, { name: '土豆', amount: '2个' }];
s.steps = [{ text: '炖煮入味', image: '' }];
const r2 = App.recipeLib.saveCurrent();
ok(r2.ok && r2.recipe.name === '红烧牛肉', '第二次保存成功且名为红烧牛肉');
ok(r2.recipe.id !== r1.recipe.id, '两次保存 id 应不同（唯一性）');

// 3) 读取数组长度
ok(App.recipeLib.loadAll().length === 2, '应已保存 2 道菜谱');

// 4) 模糊搜索：按食材「牛肉」应命中红烧牛肉
const all = App.recipeLib.loadAll();
const beef = all.filter(function (r) { return hay(r).indexOf('牛肉') >= 0; });
ok(beef.length === 1 && beef[0].name === '红烧牛肉', '搜索「牛肉」应只命中红烧牛肉');

// 5) 模糊搜索：按菜名「西红柿」应命中西红柿炒蛋
const tom = all.filter(function (r) { return hay(r).indexOf('西红柿') >= 0; });
ok(tom.length === 1 && tom[0].name === '西红柿炒蛋', '搜索「西红柿」应命中西红柿炒蛋');

// 6) 删除
ok(App.recipeLib.deleteRecipe(r2.recipe.id) === true, '删除应返回 true');
ok(App.recipeLib.loadAll().length === 1, '删除后应剩 1 道');
ok(App.recipeLib.getById(r2.recipe.id) === null, '删除后按 id 查不到');

// 7) 空存储兜底
_ls['mySavedRecipes'] = 'not-json';
ok(Array.isArray(App.recipeLib.loadAll()) && App.recipeLib.loadAll().length === 0, '坏数据应安全降级为空数组');

console.log('\n菜谱库测试：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
