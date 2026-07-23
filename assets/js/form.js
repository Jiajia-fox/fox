/* ============================================================
   3) form.js —— 表单绑定 & 动态行增删 & 图片上传
   ------------------------------------------------------------
   本文件负责「左栏编辑区」与 state 的交互。
   关键设计：
   - 输入框「打字」时只更新 store，不重渲染表单本身 → 不会丢焦点。
   - 「点选/增/删」才重渲染对应部分（用户主动操作，丢焦点可接受）。
   - 预览区通过订阅 store 自行刷新，这里完全不用管它。

   ★ 食材清单（分类标签点选 + 手动补充 + 已选管理 + 搜索 + 用量快捷）★
   - 分类预设食材以「标签」展示，点击即加入已选（再次点击取消）。
   - 顶部搜索框按名称/分类过滤标签（仅刷新分类区，不丢搜索框焦点）。
   - 已选食材以「可编辑 chip」展示，可单独改用量 / ⚡ 快捷填用量 / 一键删除。
   - 保留「手动添加」入口，预设里没有的食材可自由补充。
   - 所有改动走 store.setState → 右侧预览实时同步。
   ============================================================ */
(function (App) {
  'use strict';
  const store = App.store;
  const esc = App.util.escapeHtml;

  // FileReader 把本地图片读成 dataURL（纯前端，不上传服务器）
  function fileToDataURL(file) {
    return new Promise(function (resolve, reject) {
      const r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  // ---- 基本信息 ----
  function initMeta() {
    const nameEl = document.getElementById('f-name');
    const durationEl = document.getElementById('f-duration');
    const diffEl = document.getElementById('f-difficulty');
    const coverEl = document.getElementById('f-cover');
    const coverThumb = document.getElementById('cover-thumb');

    nameEl.addEventListener('input', function (e) {
      store.setState(function (s) { s.meta.name = e.target.value; });
    });
    durationEl.addEventListener('input', function (e) {
      store.setState(function (s) { s.meta.duration = e.target.value; });
    });
    diffEl.addEventListener('change', function (e) {
      store.setState(function (s) { s.meta.difficulty = e.target.value; });
    });

    coverEl.addEventListener('change', async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      const url = await fileToDataURL(file);
      store.setState(function (s) { s.meta.cover = url; });
      // 在表单里显示缩略图与「移除」按钮
      coverThumb.innerHTML = '<img src="' + url + '" alt="封面预览" />' +
        '<button type="button" id="cover-remove">移除</button>';
      bindCoverRemove(coverEl, coverThumb);
    });
  }

  // 绑定封面「移除」按钮（回填时缩略图是动态生成的，需重新绑事件，故抽成函数复用）
  function bindCoverRemove(coverEl, coverThumb) {
    const btn = document.getElementById('cover-remove');
    if (!btn) return;
    btn.addEventListener('click', function () {
      store.setState(function (s) { s.meta.cover = ''; });
      if (coverEl) coverEl.value = '';
      coverThumb.innerHTML = '';
    });
  }

  // 把当前 state 同步到「表单输入框」（首屏填充 + 加载菜谱回填 共用）
  // 注意：file input 无法预填文件，封面只恢复缩略图展示；其余字段回填值。
  function fillFormFromState() {
    const s = store.getState();
    const nameEl = document.getElementById('f-name');
    const durationEl = document.getElementById('f-duration');
    const diffEl = document.getElementById('f-difficulty');
    const coverThumb = document.getElementById('cover-thumb');
    const coverEl = document.getElementById('f-cover');

    if (nameEl) nameEl.value = s.meta.name || '';
    if (durationEl) durationEl.value = s.meta.duration || '';
    if (diffEl) diffEl.value = s.meta.difficulty || '简单';

    if (coverThumb) {
      if (s.meta.cover) {
        coverThumb.innerHTML = '<img src="' + s.meta.cover + '" alt="封面预览" />' +
          '<button type="button" id="cover-remove">移除</button>';
        bindCoverRemove(coverEl, coverThumb);
      } else {
        coverThumb.innerHTML = '';
      }
    }
  }

  // 一键加载菜谱（从「我的菜单」回填到编辑表单）
  // 深拷贝 + 重新生成唯一 id（避免与当前列表项 id 冲突），预览因 state 变化自动更新
  function loadRecipe(recipe) {
    const ingredients = (recipe.ingredients || []).map(function (it) {
      return { id: App.util.uid(), name: it.name, amount: it.amount || '' };
    });
    const steps = (recipe.steps || []).map(function (st) {
      return { id: App.util.uid(), text: st.text || '', image: st.image || '' };
    });
    const template = recipe.template || 'minimal';

    store.setState(function (s) {
      s.meta.name = recipe.name || '';
      s.meta.cover = recipe.cover || '';
      s.meta.duration = recipe.duration || '';
      s.meta.difficulty = recipe.difficulty || '简单';
      s.ingredients = ingredients;   // 不可变更新（替换数组引用）
      s.steps = steps;
      s.template = template;
    });

    fillFormFromState();             // 回填输入框（含封面缩略图）
    const tplSel = document.getElementById('template-select');
    if (tplSel) tplSel.value = template;
    renderIngredients();             // 重渲染食材区块（含已选 chip）
    renderSteps();                   // 重渲染步骤区块
    // 预览区已通过 store 订阅自动刷新，无需手动处理
  }

  // ============================================================
  // 食材清单（升级版）
  // ============================================================
  // 预设分类与常用食材（已导入「食谱网页数据库食材调料清单.md」，覆盖 9 大类）。
  // 新增分类直接在此对象加一项即可；UI 按此对象动态渲染分类标签。
  const INGREDIENT_PRESETS = {
    '蔬菜类': [
      { name: "白菜", alias: "大白菜、结球白菜", scene: "炒菜、炖菜、煲汤、馅料" },
      { name: "上海青", alias: "小青菜、青江菜", scene: "清炒、白灼、做汤" },
      { name: "油麦菜", alias: "莜麦菜、苦菜", scene: "清炒、凉拌、涮火锅" },
      { name: "生菜", alias: "叶用莴苣", scene: "凉拌、沙拉、包饭、涮锅" },
      { name: "菠菜", alias: "菠薐菜、波斯菜", scene: "清炒、做汤、凉拌、馅料" },
      { name: "空心菜", alias: "蕹菜、通心菜", scene: "清炒、蒜蓉炒、凉拌" },
      { name: "芹菜", alias: "旱芹、药芹", scene: "炒菜、凉拌、煲汤、馅料" },
      { name: "韭菜", alias: "起阳草、懒人菜", scene: "炒菜、馅料、凉拌、做汤" },
      { name: "韭黄", alias: "黄芽韭菜", scene: "清炒、煲汤、馅料" },
      { name: "香菜", alias: "芫荽、胡荽", scene: "调味、凉拌、做汤、蘸料" },
      { name: "小葱", alias: "香葱、细葱", scene: "调味、凉拌、点缀、做汤" },
      { name: "香椿", alias: "香椿芽、椿芽", scene: "炒蛋、凉拌、腌制" },
      { name: "西红柿", alias: "番茄、洋柿子", scene: "炒菜、做汤、凉拌、酱料" },
      { name: "茄子", alias: "落苏、矮瓜", scene: "红烧、清蒸、烧烤、凉拌" },
      { name: "青椒", alias: "菜椒、灯笼椒", scene: "炒菜、凉拌、馅料、点缀" },
      { name: "小米辣", alias: "小米椒、朝天小辣椒", scene: "调味、凉拌、炒菜、蘸料" },
      { name: "黄瓜", alias: "胡瓜、青瓜", scene: "凉拌、清炒、做汤、蘸酱" },
      { name: "冬瓜", alias: "白瓜、枕瓜", scene: "煲汤、清炒、红烧、腌制" },
      { name: "南瓜", alias: "倭瓜、番瓜", scene: "煮粥、炒菜、煲汤、烘焙" },
      { name: "土豆", alias: "马铃薯、洋芋", scene: "炒菜、炖菜、油炸、煲汤" },
      { name: "红薯", alias: "地瓜、甘薯", scene: "蒸煮、烤制、煮粥、做馅" },
      { name: "山药", alias: "淮山、薯蓣", scene: "煲汤、清炒、蒸煮、凉拌" },
      { name: "胡萝卜", alias: "红萝卜、黄萝卜", scene: "炒菜、煲汤、凉拌、煮粥" },
      { name: "白萝卜", alias: "莱菔", scene: "炒菜、煲汤、凉拌、腌制" },
      { name: "西兰花", alias: "绿菜花、青花菜", scene: "清炒、白灼、蒜蓉炒、煲汤" },
      { name: "花椰菜", alias: "白花菜、菜花", scene: "清炒、蒜蓉炒、煲汤、凉拌" },
      { name: "茭白", alias: "茭笋、菰笋", scene: "清炒、红烧、煲汤、凉拌" },
      { name: "莲藕", alias: "莲菜、藕段", scene: "清炒、煲汤、凉拌、油炸" },
      { name: "洋葱", alias: "", scene: "" },
      { name: "蒜苗", alias: "", scene: "" }
    ],
    '菌菇藻类': [
      { name: "香菇", alias: "香蕈、冬菇", scene: "炒菜、煲汤、炖菜、卤味" },
      { name: "金针菇", alias: "毛柄小火菇、构菌", scene: "涮锅、凉拌、炒菜、煲汤" },
      { name: "杏鲍菇", alias: "刺芹侧耳、雪茸", scene: "清炒、红烧、烧烤、煲汤" },
      { name: "木耳", alias: "黑木耳、云耳", scene: "炒菜、凉拌、煲汤、馅料" },
      { name: "银耳", alias: "白木耳、雪耳", scene: "煲汤、甜品、凉拌" },
      { name: "海带", alias: "江白菜、昆布", scene: "煲汤、凉拌、炒菜、炖菜" },
      { name: "紫菜", alias: "索菜、紫英", scene: "做汤、凉拌、包饭" }
    ],
    '肉类': [
      { name: "五花肉", alias: "三层肉、方肉", scene: "红烧、炖煮、烧烤、卤味" },
      { name: "里脊肉", alias: "梅肉、猪柳", scene: "炒菜、油炸、做馅、煲汤" },
      { name: "排骨", alias: "猪排、肋排", scene: "红烧、清蒸、煲汤、糖醋" },
      { name: "牛里脊", alias: "菲力", scene: "炒菜、煎制、炖煮" },
      { name: "牛腩", alias: "牛腹肉", scene: "红烧、煲汤、炖煮" },
      { name: "羊排", alias: "羊肋排", scene: "红烧、烧烤、清炖、孜然炒" },
      { name: "鸡胸肉", alias: "鸡脯肉", scene: "炒菜、煎制、煲汤、凉拌" },
      { name: "鸡腿", alias: "鸡大腿", scene: "红烧、烤制、煲汤、卤味" },
      { name: "鸭腿", alias: "鸭大腿", scene: "红烧、烤制、煲汤、卤味" },
      { name: "培根", alias: "", scene: "" }
    ],
    '海鲜水产类': [
      { name: "草鱼", alias: "鲩鱼、草根鱼", scene: "红烧、清蒸、水煮、烤鱼" },
      { name: "鲫鱼", alias: "鲫瓜子、月鲫仔", scene: "煲汤、清蒸、红烧" },
      { name: "带鱼", alias: "刀鱼、牙带鱼", scene: "红烧、油炸、清蒸" },
      { name: "三文鱼", alias: "大马哈鱼、鲑鱼", scene: "刺身、煎制、煲汤" },
      { name: "基围虾", alias: "刀额新对虾", scene: "白灼、清蒸、椒盐、蒜蓉炒" },
      { name: "小龙虾", alias: "克氏原螯虾", scene: "麻辣、蒜蓉、十三香、清蒸" },
      { name: "大闸蟹", alias: "中华绒螯蟹", scene: "清蒸、香辣、醉蟹" },
      { name: "生蚝", alias: "牡蛎、海蛎子", scene: "清蒸、烤制、蒜蓉粉丝蒸" },
      { name: "虾仁", alias: "", scene: "" }
    ],
    '蛋奶类': [
      { name: "鸡蛋", alias: "鸡子、鸡卵", scene: "炒蛋、煮蛋、做汤、烘焙、馅料" },
      { name: "皮蛋", alias: "松花蛋、变蛋", scene: "凉拌、做汤、煮粥" },
      { name: "牛奶", alias: "牛乳", scene: "饮用、烘焙、做甜品、煲汤" },
      { name: "黄油", alias: "牛油", scene: "烘焙、煎制、炒菜" }
    ],
    '水果类': [
      { name: "苹果", alias: "平安果、智慧果", scene: "生食、榨汁、烘焙、做甜品" },
      { name: "桃子", alias: "桃实", scene: "生食、榨汁、做罐头、烘焙" },
      { name: "香蕉", alias: "甘蕉、蕉子", scene: "生食、榨汁、烘焙、做甜品" },
      { name: "芒果", alias: "杧果、檬果", scene: "生食、榨汁、做甜品、凉拌" },
      { name: "橙子", alias: "黄果、柑子", scene: "生食、榨汁、调味、做甜品" },
      { name: "西瓜", alias: "寒瓜、夏瓜", scene: "生食、榨汁、做甜品、凉拌" }
    ],
    '杂粮主食类': [
      { name: "大米", alias: "稻米、粳米", scene: "煮粥、蒸饭、做寿司、煲汤" },
      { name: "小麦面粉", alias: "白面", scene: "包饺子、做面条、烘焙、炒菜" },
      { name: "红豆", alias: "红小豆、赤小豆", scene: "煮粥、做甜品、煲汤、馅料" },
      { name: "绿豆", alias: "青小豆", scene: "煮粥、做甜品、煲汤、解暑饮品" }
    ],
    '豆制品类': [
      { name: "嫩豆腐", alias: "南豆腐、软豆腐", scene: "做汤、凉拌、清蒸、红烧" },
      { name: "老豆腐", alias: "北豆腐、硬豆腐", scene: "炒菜、红烧、炖菜、凉拌" },
      { name: "腐竹", alias: "腐皮、豆筋", scene: "凉拌、炒菜、煲汤、炖菜" },
      { name: "豆干", alias: "香干、豆腐干", scene: "炒菜、凉拌、卤味、烧烤" }
    ],
    '调料类': [
      { name: "食盐", alias: "盐、食用盐", scene: "所有菜品调味、腌制、烘焙" },
      { name: "生抽", alias: "鲜酱油", scene: "炒菜、凉拌、蘸料、腌制" },
      { name: "蚝油", alias: "蚝汁", scene: "炒菜、凉拌、蘸料、煲汤" },
      { name: "陈醋", alias: "老陈醋", scene: "凉拌、炒菜、蘸料、腌制" },
      { name: "白砂糖", alias: "白糖、砂糖", scene: "调味、烘焙、做甜品、腌制" },
      { name: "冰糖", alias: "冰粮", scene: "煲汤、做甜品、红烧、调味" },
      { name: "干辣椒", alias: "干椒、辣角", scene: "炒菜、调味、卤味、火锅" },
      { name: "料酒", alias: "黄酒、烹饪酒", scene: "肉类、水产去腥、增香、调味" },
      { name: "八角", alias: "大料、八角茴香", scene: "卤味、炖菜、炒菜、调味" },
      { name: "桂皮", alias: "肉桂、玉桂", scene: "卤味、炖菜、煲汤、调味" },
      { name: "花生油", alias: "花生食用油", scene: "炒菜、油炸、凉拌、烘焙" },
      { name: "芝麻酱", alias: "麻酱", scene: "凉拌、蘸料、调味、做面食" },
      { name: "老抽", alias: "", scene: "" },
      { name: "胡椒粉", alias: "", scene: "" },
      { name: "蒜", alias: "", scene: "" },
      { name: "姜", alias: "", scene: "" },
      { name: "葱", alias: "", scene: "" }
    ],
  };

  // 用量快捷选项（点击 ⚡ 弹出，点一下直接填入）
  const QUICK_AMOUNTS = ['适量', '少许', '1勺', '1汤匙', '5克', '10克', '按口味'];

  let searchQuery = '';   // 搜索关键词（仅用于过滤分类标签）
  let openPopEl = null;   // 当前打开的用量快捷弹层

  // —— 统一数据源 + 本地持久化 ——
  // 单一数据源：预设 + 用户自定义，全部合并进 ingredientData 这一个对象。
  // 分类导航(Tabs)、食材方块、下拉框都从它动态派生（Object.keys 取分类），
  // 新增分类/菜品后只需改动它并落盘，导航栏自动多出对应 Tab。
  const LS_KEY = 'recipe_ingredients_v2';
  const LS_VERSION = 2;
  let ingredientData = loadIngredients();   // 运行期唯一数据来源
  let activeCategory = null;                // 当前选中的分类 Tab（null=取首个）

  // 从本地存储读取「完整映射（预设+自定义）」；无/版本不符则用代码内置种子并落盘
  function loadIngredients() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && obj.__v === LS_VERSION && obj.data && typeof obj.data === 'object') {
          return obj.data; // 优先用本地存储（含预设+自定义）
        }
      }
    } catch (e) { /* file:// 或隐私模式下 localStorage 可能不可达 */ }
    const seed = JSON.parse(JSON.stringify(INGREDIENT_PRESETS)); // 深拷贝，避免改到种子
    saveIngredients(seed);
    return seed;
  }
  function saveIngredients(data) {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ __v: LS_VERSION, data: data })); }
    catch (e) { /* 不可达则仅内存态 */ }
  }

  // 分类名 = 动态取自统一数据源的键（新增分类自动多出一个 Tab）
  function getCategoryNames() {
    return Object.keys(ingredientData);
  }
  // 某分类下的全部食材（来自统一数据源，标注是否用户自定义）
  function itemsFor(cat) {
    return (ingredientData[cat] || []).map(function (it) {
      return { name: it.name, alias: it.alias || '', scene: it.scene || '', user: !!it.user };
    });
  }

  function getIngredients() { return store.getState().ingredients; }
  function isSelected(name) {
    return getIngredients().some(function (it) { return it.name === name; });
  }

  // 点击预设标签：已选则移除，未选则加入（用量默认空，待用户在 chip 里填）
  function togglePreset(name) {
    if (isSelected(name)) {
      store.setState(function (s) {
        s.ingredients = s.ingredients.filter(function (it) { return it.name !== name; });
      });
    } else {
      store.setState(function (s) {
        s.ingredients.push({ id: App.util.uid(), name: name, amount: '' });
      });
    }
    renderIngredients(); // 刷新标签选中态 + 已选列表
  }

  // 确保某食材在已选列表（不在则加入，已存在则不重复）
  function ensureSelected(name) {
    if (!isSelected(name)) {
      store.setState(function (s) {
        s.ingredients.push({ id: App.util.uid(), name: name, amount: '' });
      });
    }
  }

  // 重置「手动添加」表单（提取为函数，多处复用）
  function resetManualForm() {
    const nameEl = document.getElementById('manual-name');
    const catSel = document.getElementById('manual-cat');
    const catNewEl = document.getElementById('manual-cat-new');
    if (nameEl) nameEl.value = '';
    if (catSel) catSel.selectedIndex = 0;
    if (catNewEl) { catNewEl.value = ''; catNewEl.style.display = 'none'; }
  }

  // 下拉框选项：动态取自统一数据源（含用户自定义分类）+ 「＋ 自定义分类」项
  function populateCatSelect() {
    const catSel = document.getElementById('manual-cat');
    if (!catSel) return;
    catSel.innerHTML = '<option value="">请选择分类</option>';
    getCategoryNames().forEach(function (c) {
      const o = document.createElement('option');
      o.value = c; o.textContent = c;
      catSel.appendChild(o);
    });
    const customOpt = document.createElement('option');
    customOpt.value = '__custom__'; customOpt.textContent = '＋ 自定义分类…';
    catSel.appendChild(customOpt);
  }

  // 手动补充：必填「名称」+「分类」；自定义食材归入对应分类并持久化到统一数据源
  function addManual() {
    const nameEl = document.getElementById('manual-name');
    const catSel = document.getElementById('manual-cat');
    const catNewEl = document.getElementById('manual-cat-new');
    const name = (nameEl.value || '').trim();
    let cat = catSel.value;
    if (cat === '__custom__') cat = (catNewEl.value || '').trim(); // 选了自定义则取新分类名

    if (!name) { nameEl.focus(); return; }                  // 名称必填
    if (!cat) { (catSel.value === '__custom__' ? catNewEl : catSel).focus(); return; } // 分类必填

    // 去重：同分类同名已存在则不再重复添加
    if ((ingredientData[cat] || []).some(function (it) { return it.name === name; })) {
      resetManualForm();
      nameEl.focus();
      return;
    }

    // 归类到统一数据源（与预设一致的小方块样式），写入 LocalStorage 持久化
    if (!ingredientData[cat]) ingredientData[cat] = [];
    ingredientData[cat].push({ name: name, alias: '', scene: '', user: true });
    saveIngredients(ingredientData);   // 持久化「完整映射：预设+自定义」

    resetManualForm();
    activeCategory = cat;              // 同步分类导航：切到该分类，新菜品立刻可见
    populateCatSelect();               // 同步下拉框（新增的分类也出现可选）
    renderIngredients();               // 刷新 Tabs + 方块 + 已选
    ensureSelected(name);              // 自动加入已选，右侧预览即时可见
  }

  // 直接设置某食材用量（用于快捷选项）：更新 store + 同步输入框值，不重渲染
  function setAmount(id, val) {
    store.setState(function (s) {
      const it = s.ingredients.find(function (x) { return x.id === id; });
      if (it) it.amount = val;
    });
    const input = document.querySelector('[data-amt="' + id + '"]');
    if (input) input.value = val;
  }

  // 用量快捷弹层开关
  function closePop() {
    if (openPopEl) { openPopEl.classList.remove('open'); openPopEl = null; }
  }
  function togglePop(popEl) {
    if (openPopEl === popEl) { closePop(); return; }
    closePop();
    popEl.classList.add('open');
    openPopEl = popEl;
  }

  // 分类导航 Tabs：动态取自统一数据源（Object.keys），新增分类自动多出一个 Tab
  function renderCategoryTabs() {
    const tabsWrap = document.getElementById('ing-tabs');
    if (!tabsWrap) return;
    const cats = getCategoryNames();
    if (!cats.length) { tabsWrap.innerHTML = ''; return; }
    // 保证 activeCategory 始终有效（新增/删除/重置分类后兜底）
    if (activeCategory === null || cats.indexOf(activeCategory) < 0) {
      activeCategory = cats[0];
    }
    tabsWrap.innerHTML = cats.map(function (cat) {
      const active = cat === activeCategory ? ' active' : '';
      return '<button type="button" class="ing-tab' + active + '" data-cat="' + esc(cat) + '">' + esc(cat) + '</button>';
    }).join('');

    tabsWrap.querySelectorAll('.ing-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeCategory = btn.dataset.cat;  // 同步分类导航状态
        renderCategoryTabs();              // 更新高亮
        renderCategories();                // 切换显示对应分类的方块
      });
    });
  }

  // 食材方块区：非搜索时显示「当前选中 Tab」分类；搜索时全局匹配（显示有命中的分类块）
  function renderCategories() {
    const wrap = document.getElementById('ing-categories');
    const q = (searchQuery || '').trim().toLowerCase();

    const blocks = getCategoryNames().map(function (cat) {
      const tags = itemsFor(cat)
        .filter(function (it) {
          if (!q) return true;
          // 搜索命中：名称 / 别名 / 适用场景 / 分类
          const hay = [it.name, it.alias, it.scene, cat].join(' ').toLowerCase();
          return hay.indexOf(q) >= 0;
        })
        .map(function (it) {
          const sel = isSelected(it.name) ? ' selected' : '';
          // hover 提示：别名 + 适用场景；自定义食材额外标注已本地保存
          let tip = '';
          if (it.alias) tip += '别名：' + it.alias;
          if (it.scene) tip += (it.alias ? ' ｜ ' : '') + '场景：' + it.scene;
          if (it.user) tip += (tip ? ' ｜ ' : '') + '我的自定义食材（已本地保存）';
          const tipAttr = tip ? ' title="' + esc(tip) + '"' : '';
          return '<button type="button" class="ing-tag' + sel + '" data-name="' + esc(it.name) + '"' + tipAttr + '>' + esc(it.name) + '</button>';
        }).join('');

      if (q) {
        // 搜索模式：仅保留有匹配的分类块（全局搜索）
        return tags ? '<div class="ing-cat"><div class="ing-cat-title">' + esc(cat) + '</div><div class="ing-cat-tags">' + tags + '</div></div>' : '';
      }
      // 非搜索：仅显示当前选中 Tab 的分类
      if (cat !== activeCategory) return '';
      return '<div class="ing-cat-tags">' + (tags || '<span class="ing-cat-empty">该分类暂无食材</span>') + '</div>';
    }).join('');

    wrap.innerHTML = blocks || '<p class="ing-empty">未找到匹配食材</p>';

    wrap.querySelectorAll('.ing-tag').forEach(function (btn) {
      btn.addEventListener('click', function () { togglePreset(btn.dataset.name); });
    });
  }

  // 渲染已选食材（可编辑 chip + 用量快捷 + 删除）
  function renderSelected() {
    const wrap = document.getElementById('ingredient-list');
    const items = getIngredients();

    if (!items.length) {
      wrap.innerHTML = '<p class="ing-empty">尚未选择食材，点击上方分类标签或手动添加 ↓</p>';
      return;
    }

    wrap.innerHTML = items.map(function (it) {
      const popBtns = QUICK_AMOUNTS.map(function (a) {
        return '<button type="button" data-set="' + esc(a) + '">' + esc(a) + '</button>';
      }).join('');
      return '<div class="ing-chip" data-id="' + it.id + '">' +
        '<span class="ing-chip-name">' + esc(it.name) + '</span>' +
        '<input class="ing-chip-amt" type="text" value="' + esc(it.amount) +
          '" placeholder="用量" data-amt="' + it.id + '" />' +
        '<button type="button" class="ing-amt-quick" title="常用用量">⚡</button>' +
        '<div class="amt-pop">' + popBtns + '</div>' +
        '<button type="button" class="ing-chip-del" data-del="' + it.id + '" title="删除">✕</button>' +
      '</div>';
    }).join('');

    // 用量手动编辑：只更新 store，不重渲染本列表（保焦点），预览自动同步
    wrap.querySelectorAll('[data-amt]').forEach(function (el) {
      el.addEventListener('input', function (e) {
        const id = e.currentTarget.dataset.amt;
        const v = e.target.value;
        store.setState(function (s) {
          const it = s.ingredients.find(function (x) { return x.id === id; });
          if (it) it.amount = v;
        });
      });
    });

    // ⚡ 打开/关闭用量快捷弹层（阻止冒泡，避免触发全局关闭）
    wrap.querySelectorAll('.ing-amt-quick').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        togglePop(btn.parentElement.querySelector('.amt-pop'));
      });
    });

    // 选一个快捷用量：填入并关闭弹层
    wrap.querySelectorAll('[data-set]').forEach(function (opt) {
      opt.addEventListener('click', function (e) {
        e.stopPropagation();
        const val = e.currentTarget.dataset.set;
        const id = e.currentTarget.closest('.ing-chip').dataset.id;
        setAmount(id, val);
        closePop();
      });
    });

    // 删除单条
    wrap.querySelectorAll('[data-del]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const id = e.currentTarget.dataset.del;
        store.setState(function (s) {
          s.ingredients = s.ingredients.filter(function (x) { return x.id !== id; });
        });
        renderIngredients();
      });
    });
  }

  // 食材区总渲染：刷新分类 Tabs + 方块 + 已选 chip 列表（三者均派生自统一数据源）
  function renderIngredients() {
    renderCategoryTabs();
    renderCategories();
    renderSelected();
  }

  // ============================================================
  // 制作步骤（动态，可配图）—— 修复版
  // ------------------------------------------------------------
  // 本次修复要点（给团队看的）：
  // 1) 每个步骤用「稳定唯一 id」作 key，绝不用数组下标 i 当 key
  //    —— 删除任一项后，其余项的 id 与绑定事件都不会错位。
  // 2) 状态更新采用「不可变更新」：
  //    —— 新增用 s.steps.concat([...])，删除用 s.steps.filter(...)，
  //      都不在原数组上 splice，避免破坏引用、订阅者误判。
  // 3) 边界条件：允许删到 0 步；「添加步骤」始终可用，可随时追加新的空步骤对象。
  // ============================================================

  // 新增一个空步骤（不可变更新：concat 生成新数组）
  function addStep() {
    store.setState(function (s) {
      s.steps = s.steps.concat([{ id: App.util.uid(), text: '', image: '' }]);
    });
    renderSteps();
  }

  function renderSteps() {
    const wrap = document.getElementById('step-list');
    const items = store.getState().steps;

    // 边界：0 步时给出引导，不渲染任何 step-row
    if (!items.length) {
      wrap.innerHTML = '<p class="step-empty">还没有步骤，点击下方「＋ 添加步骤」开始吧。</p>';
      return;
    }

    // 渲染时：下标 idx 仅用于「步骤 N」的展示文案，绝不作为事件 key；
    // 真正的标识用 st.id，写进 data-id / data-del-step / data-step-img。
    wrap.innerHTML = items.map(function (st, idx) {
      const thumb = st.image ? '<img class="step-thumb" src="' + st.image + '" alt="步骤图" />' : '';
      return '<div class="step-row" data-id="' + esc(st.id) + '">' +
        '<div class="step-head">' +
          '<span class="step-index">步骤 ' + (idx + 1) + '</span>' +
          '<button type="button" class="row-del" data-del-step="' + esc(st.id) + '">✕</button>' +
        '</div>' +
        '<textarea class="step-text" placeholder="描述这一步的操作...">' + esc(st.text) + '</textarea>' +
        '<input type="file" accept="image/*" class="step-img-input" data-step-img="' + esc(st.id) + '" />' +
        thumb +
      '</div>';
    }).join('');

    // 步骤文本：按 id 定位，只更新 store，不重渲染本列表（保焦点），预览自动同步
    wrap.querySelectorAll('.step-text').forEach(function (el) {
      el.addEventListener('input', function (e) {
        const id = e.currentTarget.closest('.step-row').dataset.id;
        const v = e.target.value;
        store.setState(function (s) {
          const it = s.steps.find(function (x) { return x.id === id; });
          if (it) it.text = v;
        });
      });
    });

    // 单步配图：按 id 定位，上传后重渲染以显示缩略图
    wrap.querySelectorAll('[data-step-img]').forEach(function (inp) {
      inp.addEventListener('change', async function (e) {
        const id = e.currentTarget.dataset.stepImg;
        const file = e.target.files[0];
        if (!file) return;
        const url = await fileToDataURL(file);
        store.setState(function (s) {
          const it = s.steps.find(function (x) { return x.id === id; });
          if (it) it.image = url;
        });
        renderSteps();
      });
    });

    // 删除单步：按 id 过滤掉（不可变更新：filter 生成新数组），不再 splice 原数组
    wrap.querySelectorAll('[data-del-step]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const id = e.currentTarget.dataset.delStep;
        store.setState(function (s) {
          s.steps = s.steps.filter(function (x) { return x.id !== id; });
        });
        renderSteps(); // 删到 0 步会显示空引导，添加按钮仍可继续追加
      });
    });
  }

  App.form = {
    init: function () {
      initMeta();
      renderIngredients();
      renderSteps();
      // 「添加步骤」按钮：绑定一次即可（按钮在 #step-list 之外，重渲染不会被销毁）。
      // 这是此前「点击无反应」的真正根因——该监听器被遗漏了。
      document.getElementById('add-step').addEventListener('click', addStep);

      // 动态填充「选择分类」下拉（取自统一数据源，含自定义分类）
      populateCatSelect();
      const catSel = document.getElementById('manual-cat');

      // 选「自定义分类」时显示新分类名输入框
      const catNewEl = document.getElementById('manual-cat-new');
      catSel.addEventListener('change', function () {
        catNewEl.style.display = catSel.value === '__custom__' ? 'inline-block' : 'none';
        if (catSel.value !== '__custom__') catNewEl.value = '';
      });

      // 手动添加（按钮 + 回车均可）
      document.getElementById('manual-add').addEventListener('click', addManual);
      document.getElementById('manual-name').addEventListener('keydown', function (e) {
        if (e.key === 'Enter') addManual();
      });
      catNewEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') addManual();
      });

      // 恢复默认食材库（清空自定义分类/菜品，回到代码内置种子并落盘）
      const resetBtn = document.getElementById('reset-ing');
      if (resetBtn) resetBtn.addEventListener('click', function () {
        if (!confirm('确定恢复为默认食材库吗？你自定义的食材/分类将被清空（不可撤销）。')) return;
        ingredientData = JSON.parse(JSON.stringify(INGREDIENT_PRESETS));
        saveIngredients(ingredientData);
        activeCategory = getCategoryNames()[0] || null;
        populateCatSelect();
        renderIngredients();
      });

      // 搜索框：仅刷新分类区，不重建搜索框本身（保焦点）
      document.getElementById('ing-search').addEventListener('input', function (e) {
        searchQuery = e.target.value;
        renderCategories();
      });

      // 点击空白处关闭用量快捷弹层
      document.addEventListener('click', function () { closePop(); });

      // 首屏把 state 回填进输入框（让输入框与预览一致；加载菜谱时也复用该逻辑）
      fillFormFromState();
    },
    // 供「我的菜单」调用：把保存的菜谱回填到编辑表单
    loadRecipe: loadRecipe
  };
})(window.RecipeApp = window.RecipeApp || {});
