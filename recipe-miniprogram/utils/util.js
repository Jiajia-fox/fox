// utils/util.js —— 通用小工具
// 生成唯一 id（时间戳 + 随机串），用于步骤/食材/菜谱的稳定标识
function uid() {
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

// 防抖：用于搜索输入
function debounce(fn, wait) {
  let t = null;
  return function () {
    const ctx = this, args = arguments;
    if (t) clearTimeout(t);
    t = setTimeout(function () { fn.apply(ctx, args); }, wait);
  };
}

module.exports = {
  uid: uid,
  debounce: debounce
};
