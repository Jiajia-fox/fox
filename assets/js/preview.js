/* ============================================================
   4) preview.js —— 实时预览（订阅 state）
   ------------------------------------------------------------
   预览区是 store 的「订阅者」：state 一变就重渲染卡片。
   这是单向数据流的好处：编辑区只管改数据，渲染自动发生。
   ============================================================ */
(function (App) {
  'use strict';
  const store = App.store;

  function render() {
    const root = document.getElementById('card-root');
    if (!root) return;
    root.innerHTML = App.templates.render(store.getState());
  }

  App.preview = {
    init: function () {
      const sel = document.getElementById('template-select');

      // 填充模板下拉框（数据驱动，新增模板自动出现）
      App.templates.list.forEach(function (t) {
        const o = document.createElement('option');
        o.value = t.id;
        o.textContent = t.name;
        sel.appendChild(o);
      });
      sel.value = store.getState().template;

      sel.addEventListener('change', function (e) {
        store.setState(function (s) { s.template = e.target.value; });
      });

      // 订阅状态 → 数据变化即重渲染
      store.subscribe(render);
      render(); // 首屏渲染
    }
  };
})(window.RecipeApp = window.RecipeApp || {});
