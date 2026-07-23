// utils/storage.js
// 「我的点菜单」菜谱库存储层（wx.setStorageSync / wx.getStorageSync）
// 与食材库隔离，互不污染。

const KEY = 'mySavedRecipes';

// 读取全部（异常或为空都安全返回 []）
function loadAll() {
  try {
    const list = wx.getStorageSync(KEY);
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

// 追加保存一个菜谱，返回 { ok, error }
function save(recipe) {
  const all = loadAll();
  all.unshift(recipe); // 新菜在最前
  try {
    wx.setStorageSync(KEY, all);
    return { ok: true };
  } catch (e) {
    // 多为单条记录过大（封面 dataURL 超 10MB）或超限
    return { ok: false, error: e };
  }
}

// 按 id 删除
function remove(id) {
  const all = loadAll().filter(function (r) { return r.id !== id; });
  wx.setStorageSync(KEY, all);
}

module.exports = {
  KEY: KEY,
  loadAll: loadAll,
  save: save,
  remove: remove
};
