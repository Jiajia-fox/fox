/* ============================================================
   7) recipe-lib.js —— 个人专属菜谱库（点菜单）
   ------------------------------------------------------------
   职责：
   - 把当前编辑中的食谱「封装 + 持久化」到 LocalStorage（mySavedRecipes）。
   - 提供「我的菜单」抽屉：卡片网格展示 + 实时模糊搜索（菜名 + 食材）。
   - 一键加载回填（调用 App.form.loadRecipe）+ 删除。
   设计原则：
   - 与现有单向数据流解耦：本模块只读写 LocalStorage 与 UI，
     加载时统一交给 App.form.loadRecipe 回填，不自己碰表单 DOM。
   - 所有 LocalStorage 访问都包 try-catch：file:// 或隐私模式下不可达时不崩页。
   ============================================================ */
(function (App) {
  'use strict';
  const LS_KEY = 'mySavedRecipes';     // 与食材库(recipe_ingredients_v2)区分，独立键
  const esc = App.util.escapeHtml;

  // —— 读取：返回数组，异常/空时返回 [] ——
  function loadAll() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  // —— 保存当前编辑中的食谱：封装完整对象 + 唯一ID + 创建时间 ——
  // 返回 { ok, recipe } 或 { ok:false, error }（多为容量超限）
  function saveCurrent() {
    const s = App.store.getState();

    // 深拷贝只取「纯字段」，不带入内部 id（回填时由 form 重新生成 id）
    const recipe = {
      id: 'r-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      createdAt: new Date().toISOString(),
      name: s.meta.name || '',
      cover: s.meta.cover || '',
      duration: s.meta.duration || '',
      difficulty: s.meta.difficulty || '简单',
      ingredients: (s.ingredients || []).map(function (it) {
        return { name: it.name, amount: it.amount };
      }),
      steps: (s.steps || []).map(function (st) {
        return { text: st.text, image: st.image };
      }),
      template: s.template || 'minimal'
    };

    try {
      const all = loadAll();
      all.push(recipe);
      localStorage.setItem(LS_KEY, JSON.stringify(all));
      return { ok: true, recipe: recipe };
    } catch (e) {
      return { ok: false, error: e };
    }
  }

  // —— 删除指定菜谱 ——
  function deleteRecipe(id) {
    const all = loadAll().filter(function (r) { return r.id !== id; });
    try { localStorage.setItem(LS_KEY, JSON.stringify(all)); return true; }
    catch (e) { return false; }
  }

  function getById(id) {
    return loadAll().find(function (r) { return r.id === id; }) || null;
  }

  // 模糊搜索语料：菜名 + 全部食材名（小写拼接）
  function buildHaystack(r) {
    const names = (r.ingredients || []).map(function (it) { return it.name; }).join(' ');
    return (r.name + ' ' + names).toLowerCase();
  }

  // —— 抽屉列表渲染（含实时过滤）——
  function renderList(filterText) {
    const wrap = document.getElementById('lib-list');
    if (!wrap) return;

    const q = (filterText || '').trim().toLowerCase();
    const all = loadAll();
    const list = q
      ? all.filter(function (r) { return buildHaystack(r).indexOf(q) >= 0; })
      : all.slice();

    // 倒序：最新保存的排在最前
    list.reverse();

    if (!list.length) {
      wrap.innerHTML = '<p class="lib-empty">' +
        (q ? '没有匹配的菜谱' : '还没有保存的菜谱，填好左边后点「保存到我的菜单」试试吧。') +
        '</p>';
      return;
    }

    wrap.innerHTML = list.map(function (r) {
      const ings = (r.ingredients || []).map(function (it) { return it.name; });
      const summary = ings.length
        ? ings.slice(0, 4).join('、') + (ings.length > 4 ? ' 等' + ings.length + '种' : '')
        : '暂无食材';

      const thumb = r.cover
        ? '<img src="' + r.cover + '" alt="' + esc(r.name) + '" />'
        : '<div class="lib-thumb-ph">🍽️</div>';

      return '<div class="lib-card" data-id="' + esc(r.id) + '">' +
        '<div class="lib-thumb">' + thumb + '</div>' +
        '<div class="lib-info">' +
          '<div class="lib-name">' + esc(r.name || '未命名食谱') + '</div>' +
          '<div class="lib-summary">' + esc(summary) + '</div>' +
          '<div class="lib-date">' + esc(formatDate(r.createdAt)) + ' · ' + esc(r.difficulty || '') + '</div>' +
        '</div>' +
        '<div class="lib-actions">' +
          '<button type="button" class="lib-load" data-load="' + esc(r.id) + '">加载</button>' +
          '<button type="button" class="lib-del" data-del="' + esc(r.id) + '" title="删除">✕</button>' +
        '</div>' +
      '</div>';
    }).join('');

    // 加载（按钮 & 整卡点击都触发；先确认避免误覆盖）
    wrap.querySelectorAll('[data-load]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        doLoad(btn.dataset.load);
      });
    });
    wrap.querySelectorAll('.lib-card').forEach(function (card) {
      card.addEventListener('click', function () {
        doLoad(card.dataset.id);
      });
    });
    // 删除（带确认）
    wrap.querySelectorAll('[data-del]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const id = btn.dataset.del;
        if (!confirm('确定删除这道食谱吗？（不可撤销）')) return;
        deleteRecipe(id);
        renderList(getSearchValue());
      });
    });
  }

  function doLoad(id) {
    const r = getById(id);
    if (!r) return;
    if (!confirm('是否加载该食谱？当前编辑内容会被覆盖。')) return;
    closeDrawer();
    App.form.loadRecipe(r);   // 回填交给 form 模块统一处理
  }

  function getSearchValue() {
    const inp = document.getElementById('lib-search');
    return inp ? inp.value : '';
  }

  function formatDate(iso) {
    try {
      const d = new Date(iso);
      const p = function (n) { return n < 10 ? '0' + n : '' + n; };
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
        ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    } catch (e) { return ''; }
  }

  // —— 抽屉开关 ——
  function openDrawer() {
    renderList('');
    const d = document.getElementById('recipe-drawer');
    d.classList.add('open');
    d.setAttribute('aria-hidden', 'false');
    const inp = document.getElementById('lib-search');
    if (inp) { inp.value = ''; setTimeout(function () { inp.focus(); }, 60); }
  }
  function closeDrawer() {
    const d = document.getElementById('recipe-drawer');
    if (!d) return;
    d.classList.remove('open');
    d.setAttribute('aria-hidden', 'true');
  }

  App.recipeLib = {
    init: function () {
      const openBtn = document.getElementById('open-lib');
      if (openBtn) openBtn.addEventListener('click', openDrawer);

      const drawer = document.getElementById('recipe-drawer');
      if (drawer) {
        drawer.querySelectorAll('[data-close]').forEach(function (el) {
          el.addEventListener('click', closeDrawer);
        });
      }
      const libSearch = document.getElementById('lib-search');
      if (libSearch) {
        libSearch.addEventListener('input', function (e) { renderList(e.target.value); });
      }
      // 保存按钮在 main.js 绑定（走 App.recipeLib.saveCurrent）
    },
    // 对外暴露，供 main.js / 测试使用
    saveCurrent: saveCurrent,
    loadAll: loadAll,
    getById: getById,
    deleteRecipe: deleteRecipe,
    renderList: renderList,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer
  };
})(window.RecipeApp = window.RecipeApp || {});
