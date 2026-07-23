const fs = require('fs');
const s = fs.readFileSync('C:/Users/fox/WorkBuddy/美食项目/assets/js/form.js', 'utf8');
const m = s.match(/const INGREDIENT_PRESETS = (\{[\s\S]*?\});/);
if (!m) { console.error('未找到 INGREDIENT_PRESETS'); process.exit(1); }
const obj = eval('(' + m[1] + ')');

function search(q) {
  q = q.trim().toLowerCase();
  const res = [];
  for (const cat of Object.keys(obj)) {
    for (const it of obj[cat]) {
      const hay = [it.name, it.alias, it.scene, cat].join(' ').toLowerCase();
      if (hay.indexOf(q) >= 0) res.push(cat + '/' + it.name);
    }
  }
  return res;
}

const t1 = search('番茄');
const t2 = search('凉拌');
const t3 = search('菌菇');
const t4 = search('红烧');
const t5 = search('西红柿');
console.log('搜「番茄」(别名)   ->', t1, t1.length ? '✓命中' : '✗未命中');
console.log('搜「凉拌」(场景)   -> 命中', t2.length, '项, 示例:', t2.slice(0, 6));
console.log('搜「菌菇」(分类)   ->', t3);
console.log('搜「红烧」(场景)   -> 命中', t4.length, '项, 示例:', t4.slice(0, 6));
console.log('搜「西红柿」(主名) ->', t5, t5.length ? '✓命中' : '✗未命中');
console.log('总条目:', Object.values(obj).reduce((a, b) => a + b.length, 0));
