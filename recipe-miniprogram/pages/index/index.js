// pages/index/index.js
// 编辑器主页：meta 编辑 / 分类方块点选 / 自定义食材归类 / 步骤动态配图 / 实时预览 / 导出 PNG / 保存菜单
const ing = require('../../utils/ingredients.js');
const storage = require('../../utils/storage.js');
const util = require('../../utils/util.js');
const exporter = require('../../utils/canvas-export.js');

const DIFFICULTIES = ['简单', '普通', '困难'];
const TEMPLATES = [
  { key: 'minimal', label: '简约排版' },
  { key: 'polaroid', label: '拍立得风' },
  { key: 'magazine', label: '图文相间' }
];

Page({
  data: {
    meta: { name: '', cover: '', duration: '', difficulty: '简单' },
    difficulties: DIFFICULTIES,
    difficultyIndex: 0,

    categories: [],
    activeCategory: '',
    catTags: [],            // 当前分类标签（已按搜索过滤），含 selected 标记
    searchQuery: '',

    selected: [],           // 已选食材 [{id, name, amount}]
    quickAmounts: ing.QUICK_AMOUNTS,
    popIndex: -1,           // 当前打开用量弹层的 chip 下标

    showManual: false,
    manualName: '',
    manualCatOptions: [],   // 分类下拉（含“＋ 自定义分类”项）
    manualCatIndex: 0,
    manualCustom: '',

    steps: [],              // [{id, text, image}]
    templates: TEMPLATES,
    templateIndex: 0,
    template: 'minimal',

    preview: { name: '', cover: '', duration: '', difficulty: '简单', ingredients: [], steps: [] },
    previewSummary: ''
  },

  onLoad() {
    this.initData();
  },

  onShow() {
    // 从「我的菜单」回填
    const app = getApp();
    if (app.globalData.pendingBackfill) {
      const recipe = app.globalData.pendingBackfill;
      app.globalData.pendingBackfill = null;
      this.backfill(recipe);
    }
  },

  // 启用微信转发
  onReady() {
    wx.showShareMenu({ menus: ['shareAppMessage'] });
  },

  // 转发给好友：把当前正在编辑的食谱打包进分享路径，好友打开即自动展开
  onShareAppMessage() {
    const d = this.data;
    const title = (d.meta.name || '美食食谱') + ' · 食谱卡片生成器';
    const recipe = {
      name: d.meta.name,
      cover: d.meta.cover,
      duration: d.meta.duration,
      difficulty: d.meta.difficulty,
      ingredients: d.selected.map(function (it) { return { name: it.name, amount: it.amount }; }),
      steps: d.steps.map(function (st) { return { text: st.text, image: st.image }; })
    };
    const payload = encodeURIComponent(JSON.stringify(recipe));
    let path = '/pages/menu/menu';
    if (payload.length <= 900) path += '?recipe=' + payload;
    const share = { title: title, path: path };
    if (d.meta.cover) share.imageUrl = d.meta.cover;
    return share;
  },

  // ============ 初始化 ============
  initData() {
    const data = ing.load();
    const cats = ing.getCategoryNames(data);
    this.setData({
      categories: cats,
      activeCategory: cats[0] || '',
      ingredientData: data
    });
    this.renderCatTags();
    this.refreshManualOptions();
    this.addStep();         // 默认给一个空步骤
    this.syncPreview();
  },

  // 同步预览对象（meta + 已选 + 步骤）
  syncPreview() {
    const d = this.data;
    const ingredients = d.selected.map(function (it) { return { name: it.name, amount: it.amount }; });
    const steps = d.steps.map(function (st) { return { text: st.text, image: st.image }; });
    const summary = ingredients.length
      ? ingredients.slice(0, 3).map(function (it) { return it.name; }).join('、') +
        (ingredients.length > 3 ? ' 等' + ingredients.length + '种' : '')
      : '暂无食材';
    this.setData({
      preview: {
        name: d.meta.name,
        cover: d.meta.cover,
        duration: d.meta.duration,
        difficulty: d.meta.difficulty,
        ingredients: ingredients,
        steps: steps
      },
      previewSummary: summary
    });
  },

  // ============ 食材：分类方块 ============
  renderCatTags() {
    const d = this.data;
    const q = (d.searchQuery || '').trim().toLowerCase();
    const items = ing.itemsFor(d.ingredientData, d.activeCategory);
    const selectedNames = d.selected.map(function (s) { return s.name; });
    const tags = items
      .filter(function (it) {
        if (!q) return true;
        const hay = [it.name, it.alias, it.scene, d.activeCategory].join(' ').toLowerCase();
        return hay.indexOf(q) >= 0;
      })
      .map(function (it) {
        return {
          name: it.name,
          tip: (it.alias ? '别名：' + it.alias : '') + (it.scene ? (it.alias ? ' ｜ ' : '') + '场景：' + it.scene : ''),
          selected: selectedNames.indexOf(it.name) >= 0,
          user: it.user
        };
      });
    this.setData({ catTags: tags });
  },

  onSearchInput(e) {
    this.setData({ searchQuery: e.detail.value }, () => this.renderCatTags());
  },

  switchCategory(e) {
    this.setData({ activeCategory: e.currentTarget.dataset.cat, searchQuery: '' }, () => {
      this.renderCatTags();
    });
  },

  toggleTag(e) {
    const name = e.currentTarget.dataset.name;
    const selected = this.data.selected.slice();
    const idx = selected.findIndex(function (s) { return s.name === name; });
    if (idx >= 0) {
      selected.splice(idx, 1);
    } else {
      selected.push({ id: util.uid(), name: name, amount: '' });
    }
    this.setData({ selected: selected }, () => {
      this.renderCatTags();
      this.syncPreview();
    });
  },

  // ============ 已选 chip 管理 ============
  onAmountInput(e) {
    const i = e.currentTarget.dataset.index;
    this.setData({ ['selected[' + i + '].amount']: e.detail.value }, () => this.syncPreview());
  },

  openPop(e) {
    const i = e.currentTarget.dataset.index;
    this.setData({ popIndex: i === this.data.popIndex ? -1 : i });
  },
  closePop() { this.setData({ popIndex: -1 }); },
  chooseQuick(e) {
    const i = e.currentTarget.dataset.index;
    const val = e.currentTarget.dataset.val;
    this.setData({ ['selected[' + i + '].amount']: val, popIndex: -1 }, () => this.syncPreview());
  },
  removeSelected(e) {
    const i = e.currentTarget.dataset.index;
    const selected = this.data.selected.slice();
    selected.splice(i, 1);
    this.setData({ selected: selected }, () => {
      this.renderCatTags();
      this.syncPreview();
    });
  },

  // ============ 手动添加自定义食材（必选分类，归入对应分类） ============
  toggleManual() {
    this.setData({ showManual: !this.data.showManual });
  },
  refreshManualOptions() {
    const opts = this.data.categories.concat(['＋ 自定义分类…']);
    this.setData({ manualCatOptions: opts });
  },
  onManualName(e) { this.setData({ manualName: e.detail.value }); },
  onManualCatChange(e) {
    const i = +e.detail.value;
    this.setData({
      manualCatIndex: i,
      manualCustom: i === this.data.categories.length ? '' : this.data.manualCustom
    });
  },
  onManualCustom(e) { this.setData({ manualCustom: e.detail.value }); },

  confirmManual() {
    const d = this.data;
    const name = (d.manualName || '').trim();
    let cat = d.manualCatOptions[d.manualCatIndex];
    if (cat === '＋ 自定义分类…') cat = (d.manualCustom || '').trim();
    if (!name) { wx.showToast({ title: '请填写食材名称', icon: 'none' }); return; }
    if (!cat) { wx.showToast({ title: '请选择或填写分类', icon: 'none' }); return; }

    const data = d.ingredientData;
    const res = ing.addCustom(data, name, cat);
    if (!res.ok) { wx.showToast({ title: res.msg, icon: 'none' }); return; }

    // 同步分类导航 + 下拉框 + 当前分类切到新增处，并加入已选
    const cats = ing.getCategoryNames(data);
    this.setData({
      ingredientData: data,
      categories: cats,
      activeCategory: res.cat,
      searchQuery: '',
      showManual: false,
      manualName: '',
      manualCatIndex: 0,
      manualCustom: '',
      selected: d.selected.concat([{ id: util.uid(), name: name, amount: '' }])
    }, () => {
      this.refreshManualOptions();
      this.renderCatTags();
      this.syncPreview();
    });
  },

  // ============ 基本信息 ============
  onNameInput(e) { this.setData({ 'meta.name': e.detail.value }, () => this.syncPreview()); },
  onDurationInput(e) { this.setData({ 'meta.duration': e.detail.value }, () => this.syncPreview()); },
  onDifficultyChange(e) {
    const i = +e.detail.value;
    this.setData({ difficultyIndex: i, 'meta.difficulty': DIFFICULTIES[i] }, () => this.syncPreview());
  },
  chooseCover() {
    const that = this;
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['album', 'camera'],
      success(res) {
        const path = res.tempFiles[0].tempFilePath;
        that.setData({ 'meta.cover': path }, () => that.syncPreview());
      }
    });
  },
  removeCover() { this.setData({ 'meta.cover': '' }, () => this.syncPreview()); },

  // ============ 制作步骤（动态 + 配图） ============
  addStep() {
    const steps = this.data.steps.concat([{ id: util.uid(), text: '', image: '' }]);
    this.setData({ steps: steps }, () => this.syncPreview());
  },
  removeStep(e) {
    const i = e.currentTarget.dataset.index;
    const steps = this.data.steps.slice();
    steps.splice(i, 1);
    if (steps.length === 0) steps.push({ id: util.uid(), text: '', image: '' });
    this.setData({ steps: steps }, () => this.syncPreview());
  },
  onStepText(e) {
    const i = e.currentTarget.dataset.index;
    this.setData({ ['steps[' + i + '].text']: e.detail.value }, () => this.syncPreview());
  },
  chooseStepImage(e) {
    const i = e.currentTarget.dataset.index;
    const that = this;
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['album', 'camera'],
      success(res) {
        const path = res.tempFiles[0].tempFilePath;
        that.setData({ ['steps[' + i + '].image']: path }, () => that.syncPreview());
      }
    });
  },
  removeStepImage(e) {
    const i = e.currentTarget.dataset.index;
    this.setData({ ['steps[' + i + '].image']: '' }, () => this.syncPreview());
  },

  // ============ 模板切换 ============
  onTemplateChange(e) {
    const i = +e.detail.value;
    this.setData({ templateIndex: i, template: TEMPLATES[i].key });
  },

  // ============ 保存到我的菜单 ============
  saveToMenu() {
    const d = this.data;
    if (!d.meta.name && d.selected.length === 0 && d.steps.length === 0) {
      wx.showToast({ title: '请先填写食谱内容', icon: 'none' });
      return;
    }
    const recipe = {
      id: 'r-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      createdAt: new Date().toISOString(),
      name: d.meta.name || '未命名食谱',
      cover: d.meta.cover || '',
      duration: d.meta.duration || '',
      difficulty: d.meta.difficulty || '简单',
      ingredients: d.selected.map(function (it) { return { name: it.name, amount: it.amount }; }),
      steps: d.steps.map(function (st) { return { text: st.text, image: st.image }; }),
      template: d.template
    };
    const res = storage.save(recipe);
    if (res.ok) wx.showToast({ title: '已保存到我的菜单', icon: 'success' });
    else wx.showToast({ title: '保存失败：本地空间不足，请清理旧菜谱', icon: 'none' });
  },

  openMenu() { wx.navigateTo({ url: '/pages/menu/menu' }); },

  // ============ 从菜单回填 ============
  backfill(recipe) {
    const ingredients = (recipe.ingredients || []).map(function (it) {
      return { id: util.uid(), name: it.name, amount: it.amount || '' };
    });
    const steps = (recipe.steps && recipe.steps.length)
      ? recipe.steps.map(function (st) { return { id: util.uid(), text: st.text || '', image: st.image || '' }; })
      : [{ id: util.uid(), text: '', image: '' }];
    const diffIndex = Math.max(0, DIFFICULTIES.indexOf(recipe.difficulty));
    const tplIndex = Math.max(0, TEMPLATES.findIndex(function (t) { return t.key === recipe.template; }));
    this.setData({
      meta: { name: recipe.name || '', cover: recipe.cover || '', duration: recipe.duration || '', difficulty: recipe.difficulty || '简单' },
      difficultyIndex: diffIndex,
      selected: ingredients,
      steps: steps,
      template: recipe.template || 'minimal',
      templateIndex: tplIndex
    }, () => {
      this.renderCatTags();
      this.syncPreview();
      wx.showToast({ title: '已加载：' + (recipe.name || ''), icon: 'none' });
    });
  },

  // ============ 导出为图片（canvas 2d → 保存相册，带超时与完整异常捕获） ============
  async exportPng() {
    const d = this.data;
    if (!d.meta.name && d.selected.length === 0 && d.steps.length === 0) {
      wx.showToast({ title: '请先填写食谱内容', icon: 'none' }); return;
    }
    const recipe = {
      name: d.meta.name || '未命名食谱',
      cover: d.meta.cover || '',
      duration: d.meta.duration || '',
      difficulty: d.meta.difficulty || '简单',
      ingredients: d.selected.map(function (it) { return { name: it.name, amount: it.amount }; }),
      steps: d.steps.map(function (st) { return { text: st.text, image: st.image }; })
    };

    wx.showLoading({ title: '生成中…' });
    try {
      const tempFilePath = await exporter.withTimeout(
        exporter.runCardExport({ selector: '#exportCanvas', recipe: recipe }),
        5000, '导出超时'
      );
      await new Promise(function (resolve, reject) {
        wx.saveImageToPhotosAlbum({
          filePath: tempFilePath,
          success: function () { resolve(); },
          fail: function () { reject(new Error('album-denied')); }
        });
      });
      wx.showToast({ title: '已保存到相册', icon: 'success' });
    } catch (err) {
      if (err && err.message === 'album-denied') {
        wx.showModal({
          title: '需要相册权限',
          content: '请在设置中允许保存到相册后重试',
          confirmText: '去设置',
          success: function (m) { if (m.confirm) wx.openSetting(); }
        });
      } else if (err && err.message === 'canvas-not-ready') {
        wx.showToast({ title: '导出组件未就绪', icon: 'none' });
      } else {
        wx.showToast({ title: '图片导出失败，请重试', icon: 'none' });
      }
    } finally {
      wx.hideLoading();
    }
  }
});
