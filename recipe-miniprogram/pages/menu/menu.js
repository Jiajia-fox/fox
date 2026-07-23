// pages/menu/menu.js
// 我的点菜单：列表展示 + 实时模糊搜索（菜名+食材）+ 食谱详情/教程展开 + 原地导出图片 + 区分浏览/编辑
const storage = require('../../utils/storage.js');
const exporter = require('../../utils/canvas-export.js');

Page({
  data: {
    keyword: '',
    list: [],              // 展示用（含 summary / ingredientText / _raw）
    total: 0,
    detail: null,          // 当前展开的完整菜谱（含 ingredients / steps）
    detailVisible: false
  },

  onLoad(options) {
    // 来自好友转发的分享链接：携带 recipe 参数，进入后自动展开该食谱
    if (options && options.recipe) {
      try {
        this._sharedRecipe = JSON.parse(decodeURIComponent(options.recipe));
      } catch (e) {
        this._sharedRecipe = null;
      }
    }
  },

  onShow() {
    this.reload();
    // 若是好友分享进入，自动展开食谱详情
    if (this._sharedRecipe) {
      const r = this._sharedRecipe;
      this._sharedRecipe = null;
      this.setData({ detail: r, detailVisible: true });
    }
  },

  reload() {
    const raw = storage.loadAll();
    const list = raw.map(function (r) {
      const ings = r.ingredients || [];
      const ingredientText = ings.map(function (it) { return it.name; }).join(' ');
      const summary = ings.length
        ? ings.slice(0, 3).map(function (it) { return it.name; }).join('、') + (ings.length > 3 ? ' 等' + ings.length + '种' : '')
        : '暂无食材';
      return {
        id: r.id,
        name: r.name || '未命名食谱',
        cover: r.cover || '',
        difficulty: r.difficulty || '',
        duration: r.duration || '',
        createdAt: (r.createdAt || '').slice(0, 10),
        summary: summary,
        ingredientText: ingredientText,
        _raw: r
      };
    });
    this.setData({ list: list, total: list.length });
  },

  onSearchInput(e) {
    const kw = (e.detail.value || '').trim().toLowerCase();
    if (!kw) { this.reload(); return; }
    const all = storage.loadAll();
    const filtered = all
      .filter(function (r) {
        const hay = (r.name || '') + ' ' + (r.ingredients || []).map(function (it) { return it.name; }).join(' ');
        return hay.toLowerCase().indexOf(kw) >= 0;
      })
      .map(function (r) {
        const ings = r.ingredients || [];
        return {
          id: r.id,
          name: r.name || '未命名食谱',
          cover: r.cover || '',
          difficulty: r.difficulty || '',
          duration: r.duration || '',
          createdAt: (r.createdAt || '').slice(0, 10),
          summary: ings.length ? ings.slice(0, 3).map(function (it) { return it.name; }).join('、') + (ings.length > 3 ? ' 等' + ings.length + '种' : '') : '暂无食材',
          _raw: r
        };
      });
    this.setData({ list: filtered, keyword: kw });
  },

  // ============ 浏览模式：展开食谱详情（不跳回编辑页） ============
  openDetail(e) {
    const recipe = e.currentTarget.dataset.recipe;
    this.setData({ detail: recipe, detailVisible: true });
  },
  closeDetail() {
    this.setData({ detailVisible: false });
  },
  // 阻止冒泡，避免点击详情内部误关抽屉
  noop() {},

  // 启用微信转发（胶囊「…」菜单 + 页面内 open-type="share" 按钮）
  onReady() {
    wx.showShareMenu({ menus: ['shareAppMessage'] });
  },

  // 转发给好友：把当前展开的食谱打包进分享路径，好友打开即自动展开
  onShareAppMessage() {
    const r = this.data.detail || {};
    const title = (r.name || '美食食谱') + ' · 一起来做菜';
    const payload = encodeURIComponent(JSON.stringify(r));
    let path = '/pages/menu/menu';
    if (payload.length <= 900) path += '?recipe=' + payload;
    const share = { title: title, path: path };
    if (r.cover) share.imageUrl = r.cover;
    return share;
  },

  // ============ 编辑模式：回填并跳回主页 ============
  onEdit(e) {
    const recipe = e.currentTarget.dataset.recipe;
    getApp().globalData.pendingBackfill = recipe;
    wx.navigateBack();
  },

  // ============ 原地导出为图片（直接保存相册，不跳回编辑页；带超时与完整异常捕获） ============
  async exportImage(e) {
    const recipe = e.currentTarget.dataset.recipe;
    if (!recipe) { wx.showToast({ title: '食谱数据缺失', icon: 'none' }); return; }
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
  },

  // ============ 删除 ============
  onDelete(e) {
    const id = e.currentTarget.dataset.id;
    const name = e.currentTarget.dataset.name;
    const that = this;
    wx.showModal({
      title: '删除该食谱？',
      content: name,
      confirmColor: '#ff5a5a',
      success(res) {
        if (!res.confirm) return;
        storage.remove(id);
        wx.showToast({ title: '已删除', icon: 'none' });
        that.reload();
      }
    });
  }
});
