/* ============================================================
   2) templates.js —— 3 套排版模板的渲染器
   ------------------------------------------------------------
   每个渲染器接收 state，返回一个 HTML 字符串。
   约定：
   - 图片使用 dataURL（直接可用，且不会导致 canvas 被「污染」，导出才成功）。
   - 所有用户文本都经 App.util.escapeHtml 处理。
   - 新增模板只需在 renderers 里加一个函数，并在 list 里登记即可。
   ============================================================ */
(function (App) {
  'use strict';
  const esc = App.util.escapeHtml;

  // 元信息行：时长 · 难度
  function metaRow(meta) {
    const parts = [];
    if (meta.duration) parts.push('⏱ ' + esc(meta.duration));
    if (meta.difficulty) parts.push('🔥 ' + esc(meta.difficulty));
    return parts.length ? '<div class="card-meta">' + parts.join(' · ') + '</div>' : '';
  }

  // 封面图（无则空）
  function cover(meta) {
    return meta.cover ? '<img class="card-cover" src="' + meta.cover + '" alt="封面" />' : '';
  }

  // 食材列表（过滤掉全空的行）
  function ingredients(list) {
    const items = list.filter(function (i) { return i.name || i.amount; });
    if (!items.length) return '';
    const lis = items.map(function (i) {
      return '<li><span class="ing-name">' + esc(i.name) +
             '</span><span class="ing-amt">' + esc(i.amount) + '</span></li>';
    }).join('');
    return '<div class="card-section"><h3>🧺 食材清单</h3><ul class="ing-list">' + lis + '</ul></div>';
  }

  // 步骤列表（withImages 决定是否在步骤里显示图片）
  function steps(list, withImages) {
    const items = list.filter(function (s) { return s.text || s.image; });
    if (!items.length) return '';
    const lis = items.map(function (s, idx) {
      const img = (withImages && s.image)
        ? '<img class="step-img" src="' + s.image + '" alt="步骤' + (idx + 1) + '" />'
        : '';
      return '<li><span class="step-no">' + (idx + 1) + '</span>' +
             '<div class="step-body">' + img + '<p>' + esc(s.text) + '</p></div></li>';
    }).join('');
    return '<div class="card-section"><h3>👩‍🍳 制作步骤</h3><ol class="step-list">' + lis + '</ol></div>';
  }

  // ---- 三套模板 ----
  const renderers = {
    // A. 简约排版
    minimal: function (state) {
      const m = state.meta;
      return '<article class="tpl-minimal">' +
        cover(m) +
        '<h2 class="card-title">' + (esc(m.name) || '未命名食谱') + '</h2>' +
        metaRow(m) +
        ingredients(state.ingredients) +
        steps(state.steps, true) +
      '</article>';
    },

    // B. 拍立得风（白边 + 轻微旋转，步骤不插图以保持照片感）
    polaroid: function (state) {
      const m = state.meta;
      const photo = cover(m) || '<div class="ph-placeholder">封面照片</div>';
      return '<article class="tpl-polaroid">' +
        '<div class="polaroid-photo">' + photo + '</div>' +
        '<div class="polaroid-caption">' + (esc(m.name) || '未命名食谱') + '</div>' +
        metaRow(m) +
        ingredients(state.ingredients) +
        steps(state.steps, false) +
      '</article>';
    },

    // C. 图文相间（杂志风，步骤配图左右排列）
    magazine: function (state) {
      const m = state.meta;
      return '<article class="tpl-magazine">' +
        '<header class="mag-head">' +
          cover(m) +
          '<div class="mag-head-text">' +
            '<h2 class="card-title">' + (esc(m.name) || '未命名食谱') + '</h2>' +
            metaRow(m) +
          '</div>' +
        '</header>' +
        ingredients(state.ingredients) +
        steps(state.steps, true) +
      '</article>';
    }
  };

  App.templates = {
    // 模板登记表：新增模板在此登记即可在下拉框出现
    list: [
      { id: 'minimal', name: '简约排版' },
      { id: 'polaroid', name: '拍立得风' },
      { id: 'magazine', name: '图文相间' }
    ],
    render: function (state) {
      const fn = renderers[state.template] || renderers.minimal;
      return fn(state);
    }
  };
})(window.RecipeApp = window.RecipeApp || {});
