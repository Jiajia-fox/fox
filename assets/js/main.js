/* ============================================================
   6) main.js —— 启动装配
   ------------------------------------------------------------
   所有模块都挂到 window.RecipeApp 命名空间下，按依赖顺序加载。
   这里只负责「初始化」与「绑定导出按钮」。
   ============================================================ */
(function (App) {
  'use strict';

  function boot() {
    App.form.init();        // 表单与动态行
    App.preview.init();     // 预览订阅 + 首屏渲染
    App.recipeLib.init();   // 我的菜单：抽屉 + 搜索 + 加载/删除

    document.getElementById('export-btn')
      .addEventListener('click', function () { App.exporter.exportPng(); });

    // 保存到我的菜单：封装当前数据 → LocalStorage；容量超限给出友好提示
    document.getElementById('save-btn').addEventListener('click', function () {
      const res = App.recipeLib.saveCurrent();
      if (res.ok) {
        alert('已保存到「我的菜单」：' + (res.recipe.name || '未命名食谱'));
      } else {
        alert('保存失败：浏览器本地存储空间可能已满（封面图较大）。\n建议缩小封面图后重试，或清理「我的菜单」中的旧菜谱。');
      }
    });
  }

  // 等 DOM 就绪再启动，避免拿不到元素
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.RecipeApp = window.RecipeApp || {});
