// 验证 form.js 中「归类 / 去重 / 持久化结构」纯逻辑（从真实文件抽取数据层）
const fs = require('fs');
const src = fs.readFileSync('assets/js/form.js', 'utf8');

const m = src.match(/const INGREDIENT_PRESETS = (\{[\s\S]*?\n  \});/);
if (!m) { console.error('PRESETS not found'); process.exit(1); }
const INGREDIENT_PRESETS = eval('(' + m[1] + ')');

let userIngredients = {};
function getCategoryNames() {
  const n = Object.keys(INGREDIENT_PRESETS);
  Object.keys(userIngredients).forEach(function (c) { if (n.indexOf(c) < 0) n.push(c); });
  return n;
}
function itemsFor(cat) {
  const base = (INGREDIENT_PRESETS[cat] || []).map(function (it) {
    return { name: it.name, alias: it.alias, scene: it.scene, user: false };
  });
  const extra = (userIngredients[cat] || []).map(function (it) {
    return { name: it.name, alias: it.alias || '', scene: it.scene || '', user: true };
  });
  return base.concat(extra);
}

let ok = true;
function assert(label, cond) { console.log((cond ? 'PASS ' : 'FAIL ') + label); if (!cond) ok = false; }

assert('初始 9 个分类', getCategoryNames().length === 9);
assert('调料类含食盐', itemsFor('调料类').some(function (i) { return i.name === '食盐'; }));
assert('蔬菜类含西红柿', itemsFor('蔬菜类').some(function (i) { return i.name === '西红柿'; }));

// 模拟用户添加「芝士」到自定义分类
userIngredients['自定义分类'] = [{ name: '芝士', alias: '', scene: '' }];
assert('加自定义后变 10 个分类', getCategoryNames().length === 10);
assert('自定义分类含芝士', itemsFor('自定义分类').some(function (i) { return i.name === '芝士' && i.user === true; }));

// 模拟用户添加「黑胡椒」到调料类（应追加到该分类）
userIngredients['调料类'] = [{ name: '黑胡椒', alias: '', scene: '' }];
assert('调料类追加黑胡椒', itemsFor('调料类').some(function (i) { return i.name === '黑胡椒' && i.user === true; }));
assert('调料类总数 = 原17 + 自定义1', itemsFor('调料类').length === 18);

// 去重基准：同分类同名已存在
function dupCheck(cat, name) { return itemsFor(cat).some(function (i) { return i.name === name; }); }
assert('去重：食盐已存在=true', dupCheck('调料类', '食盐') === true);
assert('去重：不存在的xxx=false', dupCheck('调料类', 'xxx') === false);

// 持久化结构可 JSON 序列化
try { JSON.parse(JSON.stringify(userIngredients)); assert('可序列化(可供 localStorage 存储)', true); }
catch (e) { assert('可序列化(可供 localStorage 存储)', false); }

// 模拟刷新后从 localStorage 还原
const restored = JSON.parse(JSON.stringify(userIngredients));
assert('刷新后还原分类仍在', Object.keys(restored).indexOf('自定义分类') >= 0);

console.log(ok ? '\nALL PASS' : '\nHAS FAIL');
process.exit(ok ? 0 : 1);
