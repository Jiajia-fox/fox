// app.js —— 小程序入口
// 全局只放「跨页面传递回填数据」这一件事，
// 食材库 / 菜谱库 的存储都收敛到各自 utils 模块，互不污染。
App({
  globalData: {
    // menu 页点「加载」后，把菜谱对象暂存此处；index 页 onShow 时读取并回填
    pendingBackfill: null
  },

  onLaunch() {
    // 触发一次食材库初始化（确保首次打开即有默认数据落盘）
    const ing = require('./utils/ingredients.js');
    ing.ensureSeed();
  }
});
