/* ============================================================
   5) export.js —— 导出高清 PNG
   ------------------------------------------------------------
   用 html2canvas 把 #card-root（卡片本身）画成 canvas，
   再以 PNG 触发下载。scale:2 保证高清（手机上看也清晰）。
   ============================================================ */
(function (App) {
  'use strict';

  App.exporter = {
    exportPng: async function () {
      const node = document.getElementById('card-root');
      if (typeof html2canvas !== 'function') {
        alert('截图组件未加载，请联网后刷新页面再试（html2canvas 需首次联网加载）。');
        return;
      }

      const raw = (App.store.getState().meta.name || '食谱卡片').trim();
      const safe = raw.replace(/[\\/:*?"<>|]/g, '_') || '食谱卡片'; // 清理文件名非法字符

      const btn = document.getElementById('export-btn');
      const oldText = btn.textContent;
      btn.textContent = '导出中…';
      btn.disabled = true;

      try {
        const canvas = await html2canvas(node, {
          scale: 2,                 // 2 倍像素，高清
          backgroundColor: '#ffffff',
          useCORS: true,            // 允许跨域图片（本工具图片是 dataURL，无此问题）
          logging: false
        });
        const link = document.createElement('a');
        link.download = safe + '.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
      } catch (err) {
        console.error(err);
        alert('导出失败：' + err.message);
      } finally {
        btn.textContent = oldText;
        btn.disabled = false;
      }
    }
  };
})(window.RecipeApp = window.RecipeApp || {});
