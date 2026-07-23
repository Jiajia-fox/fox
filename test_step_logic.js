// 步骤管理逻辑回归测试（验证「按 id 操作 + 不可变更新 + 边界」）
// 这里复刻 form.js 中 addStep / delete 的纯数据算法进行断言。
function uid() { return 'id-' + Math.random().toString(36).slice(2, 9); }

let pass = 0, fail = 0;
function assert(name, cond) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name); }
}

// 初始三步，各自唯一 id
let steps = [
  { id: 'a', text: '打蛋', image: '' },
  { id: 'b', text: '切番茄', image: '' },
  { id: 'c', text: '翻炒', image: '' }
];

// 1) 不可变更新：删除用 filter 生成新数组，原数组引用不应被原地 splice
const before = steps;
steps = steps.filter(function (x) { return x.id !== 'b'; }); // 删中间项
assert('删除生成新数组（非原地 splice）', steps !== before);
assert('删除后剩 2 项', steps.length === 2);
assert('被删项 b 已移除', !steps.some(function (x) { return x.id === 'b'; }));
assert('其余项 a/c 的 id 不变（无错位）', steps[0].id === 'a' && steps[1].id === 'c');

// 2) 按 id 定位（模拟文本/配图编辑）：即使下标变了也能找到正确项
const target = steps.find(function (x) { return x.id === 'c'; });
assert('按下标错位后仍能按 id 找到「翻炒」', target && target.text === '翻炒');

// 3) 继续删到 0（边界）
steps = steps.filter(function (x) { return x.id !== 'a'; });
steps = steps.filter(function (x) { return x.id !== 'c'; });
assert('删光后长度为 0', steps.length === 0);

// 4) 添加步骤：concat 追加新空步骤对象，添加按钮始终可用
const newId = uid();
steps = steps.concat([{ id: newId, text: '', image: '' }]);
assert('删光后添加仍可成功追加 1 个空步骤', steps.length === 1 && steps[0].id === newId);

// 5) 多次交错增删后 id 不重复、无错位
steps = steps.concat([{ id: uid(), text: 'x', image: '' }]);
const delId = steps[0].id;
steps = steps.filter(function (x) { return x.id !== delId; });
assert('交错增删后无重复 id', new Set(steps.map(function (s) { return s.id; })).size === steps.length);

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
