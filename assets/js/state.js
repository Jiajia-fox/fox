/* ============================================================
   1) state.js —— 单一数据源 + 发布订阅
   ------------------------------------------------------------
   设计要点（给团队看的）：
   - 整个应用只有这一个「真相来源」(single source of truth)。
   - 任何修改都走 store.setState(mutator)，改完统一通知订阅者。
   - 预览区订阅 state，数据一变就自动重渲染，编辑区无需手动同步。
   这种「单向数据流」能避免多处状态不一致的经典 bug。
   ============================================================ */
(function (App) {
  'use strict';

  // 生成唯一 id，用于列表项稳定标识
  function uid() {
    return 'id-' + Math.random().toString(36).slice(2, 9);
  }

  // 初始/重置时的默认状态（内置一个示例，方便立刻看到效果）
  function defaultState() {
    return {
      meta: {
        name: '西红柿炒蛋',
        cover: '',            // 封面图 dataURL，空字符串表示未上传
        duration: '15 分钟',
        difficulty: '简单'
      },
      ingredients: [
        { id: uid(), name: '鸡蛋', amount: '3 颗' },
        { id: uid(), name: '西红柿', amount: '2 个' },
        { id: uid(), name: '盐', amount: '适量' },
        { id: uid(), name: '糖', amount: '少许' }
      ],
      steps: [
        { id: uid(), text: '鸡蛋打散加少许盐；西红柿去蒂切块。', image: '' },
        { id: uid(), text: '热锅下油，倒入蛋液炒至凝固盛出备用。', image: '' },
        { id: uid(), text: '下西红柿炒出红汁，加糖，回锅鸡蛋翻炒均匀即可。', image: '' }
      ],
      template: 'minimal'     // 当前选中的排版模板 id
    };
  }

  const listeners = new Set();      // 订阅者集合
  let state = defaultState();

  // 通知所有订阅者（传入最新 state 副本，避免外部直接改内部对象）
  function notify() {
    listeners.forEach(function (fn) { fn(state); });
  }

  App.store = {
    getState: function () { return state; },

    /**
     * 修改状态的标准入口。
     * @param {Function} mutator 接收当前 state 并就地修改它的函数
     * 例：store.setState(function (s) { s.meta.name = '新名字'; });
     */
    setState: function (mutator) {
      mutator(state);
      notify();
    },

    /** 订阅状态变化，返回取消订阅的函数 */
    subscribe: function (fn) {
      listeners.add(fn);
      return function () { listeners.delete(fn); };
    },

    /** 重置为默认示例 */
    reset: function () {
      state = defaultState();
      notify();
    }
  };

  // 通用工具
  App.util = {
    uid: uid,
    /**
     * HTML 转义：所有「用户文本」渲染进 innerHTML 前必须转义，
     * 防止内容里出现 < > & " ' 破坏结构（也是基础的安全防护）。
     */
    escapeHtml: function (str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
  };
})(window.RecipeApp = window.RecipeApp || {});
