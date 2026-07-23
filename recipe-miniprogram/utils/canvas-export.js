// utils/canvas-export.js
// 统一的食谱卡片 Canvas 导出工具
//
// 设计目标（针对“导出一直转圈/卡死”的修复）：
//  1) 图片加载全程 Promise 化：onload / onerror 都处理；失败或路径无效自动降级（resolve(null)），绝不卡死
//  2) 本地临时图片路径：先用 wx.getImageInfo 解析真实绝对路径，再交给 canvas.createImage 绘制
//  3) 顶层 try...catch...finally + 超时保底（默认 5s）：无论成败都在 finally 关闭 Loading
//  4) 所有图片 await 完成并真正绘制完毕后，才调用 wx.canvasToTempFilePath

// 加载单张图片：始终 resolve（成功返回 Image 对象，失败/无效返回 null）
function loadImage(canvas, src) {
  return new Promise(function (resolve) {
    if (!src) { resolve(null); return; }

    // 兜底：4.5s 内若 onload/onerror 都没触发，自动降级为 null，防止整个导出卡死
    let settled = false;
    const guard = setTimeout(function () {
      if (!settled) { settled = true; resolve(null); }
    }, 4500);

    function safe(v) {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      resolve(v);
    }

    // 先用 getImageInfo 把 chooseMedia 的临时路径解析为真实本地路径
    wx.getImageInfo({
      src: src,
      success: function (info) {
        const realPath = (info && info.path) ? info.path : src;
        try {
          const img = canvas.createImage();
          img.onload = function () { safe(img); };
          img.onerror = function () { safe(null); };
          img.src = realPath;
        } catch (e) { safe(null); }
      },
      fail: function () {
        // getImageInfo 失败：再尝试直接 createImage（兜底，仍失败则降级）
        try {
          const img = canvas.createImage();
          img.onload = function () { safe(img); };
          img.onerror = function () { safe(null); };
          img.src = src;
        } catch (e) { safe(null); }
      }
    });
  });
}

// 超时包装：超过 ms 毫秒则 reject
function withTimeout(promise, ms, msg) {
  if (!ms) return promise;
  return new Promise(function (resolve, reject) {
    let done = false;
    const timer = setTimeout(function () {
      if (!done) { done = true; reject(new Error(msg || 'timeout')); }
    }, ms);
    promise.then(function (v) {
      if (!done) { done = true; clearTimeout(timer); resolve(v); }
    }, function (err) {
      if (!done) { done = true; clearTimeout(timer); reject(err); }
    });
  });
}

// canvas → 临时文件（Promise 化）
function toTempFilePath(canvas) {
  return new Promise(function (resolve, reject) {
    wx.canvasToTempFilePath({
      canvas: canvas,
      success: function (res) { resolve((res && res.tempFilePath) || ''); },
      fail: function (err) { reject(err || new Error('canvasToTempFilePath failed')); }
    });
  });
}

// 纯绘制函数：传入已预加载的图片 map；
// isMeasure=true 仅量高（不绘制），false 真正绘制。
// recipe: { name, cover, duration, difficulty, ingredients:[{name,amount}], steps:[{text}] }
// images: { cover: Image|null }
function drawRecipeCard(ctx, W, recipe, images, isMeasure) {
  const pad = 32;
  const lineH = 40;
  const d = recipe || {};
  let y = pad;

  function push(text, x, font, color) {
    if (isMeasure) { y += lineH; }
    else { ctx.font = font; ctx.fillStyle = color; ctx.fillText(text, x, y + 28); y += lineH; }
  }
  function gap(g) { y += g; }
  function wrap(text, x, maxW, font, color) {
    ctx.font = font;
    let line = '';
    for (let i = 0; i < text.length; i++) {
      const test = line + text[i];
      if (ctx.measureText(test).width > maxW && line) {
        if (isMeasure) y += lineH; else { ctx.fillStyle = color; ctx.fillText(line, x, y + 28); }
        y += lineH; line = text[i];
      } else line = test;
    }
    if (line) { if (isMeasure) y += lineH; else { ctx.fillStyle = color; ctx.fillText(line, x, y + 28); } y += lineH; }
  }

  // 标题
  if (isMeasure) ctx.font = 'bold 40px sans-serif';
  wrap(d.name || '未命名食谱', pad, W - pad * 2, 'bold 40px sans-serif', '#2b2b2b');
  gap(6);

  // 元信息（时长 / 难度）
  const metaText = [d.duration ? '⏱ ' + d.duration : '', d.difficulty ? '🔥 ' + d.difficulty : ''].filter(Boolean).join('   ');
  if (metaText) push(metaText, pad, '26px sans-serif', '#8a8a8a');
  gap(10);

  // 封面（已预加载；失败/无效则自动降级跳过，不影响文字与食材绘制）
  if (images && images.cover) {
    const img = images.cover;
    const iw = W - pad * 2;
    const ih = (img && img.height && img.width) ? iw * (img.height / img.width) : iw * 0.66;
    if (!isMeasure) {
      try { ctx.drawImage(img, pad, y, iw, ih); }
      catch (e) { ctx.fillStyle = '#f2f2f2'; ctx.fillRect(pad, y, iw, ih); } // 兜底：绘制异常则用灰块占位
    }
    y += ih + 16;
  }

  // 食材清单
  push('🥬 食材清单', pad, 'bold 30px sans-serif', '#ff7a45');
  gap(2);
  const ings = d.ingredients || [];
  if (ings.length === 0) push('（暂无）', pad, '26px sans-serif', '#8a8a8a');
  ings.forEach(function (it) {
    wrap('· ' + (it.name || '') + (it.amount ? '  ' + it.amount : ''), pad + 8, W - pad * 2 - 8, '26px sans-serif', '#2b2b2b');
  });
  gap(12);

  // 制作步骤
  push('🍳 制作步骤', pad, 'bold 30px sans-serif', '#ff7a45');
  gap(2);
  const steps = d.steps || [];
  steps.forEach(function (st, i) {
    const txt = (st && st.text) || '（未填写）';
    wrap((i + 1) + '. ' + txt, pad + 8, W - pad * 2 - 8, '26px sans-serif', '#2b2b2b');
    gap(4);
  });

  gap(20);
  return y + pad;
}

// 完整导出流程：量高 → 设尺寸 → 真正绘制 → 转临时文件
// 返回 Promise<tempFilePath>
function runCardExport(options) {
  return new Promise(function (resolve, reject) {
    const query = wx.createSelectorQuery();
    query.select(options.selector || '#exportCanvas')
      .fields({ node: true, size: true })
      .exec(function (res) {
        if (!res || !res[0] || !res[0].node) {
          reject(new Error('canvas-not-ready')); return;
        }
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const dpr = (wx.getWindowInfo ? wx.getWindowInfo().pixelRatio
                    : wx.getSystemInfoSync().pixelRatio) || 2;
        const W = 600;

        // 先异步加载封面（失败/无效自动降级为 null，不会卡死）
        loadImage(canvas, (options.recipe && options.recipe.cover) || '')
          .then(function (coverImg) {
            const images = { cover: coverImg };
            // 第一遍：仅量高（measureText 不受 transform 影响，可先量）
            const h = drawRecipeCard(ctx, W, options.recipe, images, true);
            // 设置画布尺寸（会重置上下文，需重新 scale）
            canvas.width = W * dpr;
            canvas.height = h * dpr;
            ctx.scale(dpr, dpr);
            // 第二遍：真正绘制
            drawRecipeCard(ctx, W, options.recipe, images, false);
            // 所有绘制完成后，才转临时文件
            return toTempFilePath(canvas);
          })
          .then(function (tempFilePath) { resolve(tempFilePath); })
          .catch(function (err) { reject(err); });
      });
  });
}

module.exports = {
  loadImage: loadImage,
  withTimeout: withTimeout,
  toTempFilePath: toTempFilePath,
  drawRecipeCard: drawRecipeCard,
  runCardExport: runCardExport
};
