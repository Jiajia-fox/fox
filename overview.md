# 食谱卡片生成器 · 项目架构与代码质量概览

> 面向团队技术提升的参考文档。配套可运行代码已生成在 `美食项目/` 下。

## 一、技术选型（为什么这么选）

| 维度 | 选择 | 理由 |
|------|------|------|
| 形态 | 纯前端 SPA | 食谱编辑/导出全在浏览器完成，无需后端、无需数据库 |
| 构建 | 零构建（原生 HTML/CSS/JS） | 双击 `index.html` 即可运行，团队零环境门槛 |
| 模块组织 | 多 `<script>` 顺序加载 + `window.RecipeApp` 命名空间 | 避免 ES Module 在 `file://` 下的 CORS 限制，又能保持文件分离 |
| 图片 | `FileReader` 转 dataURL | 本地处理不上传，隐私安全；且导出时不会污染 canvas |
| 导出 | `html2canvas`（CDN） | 成熟稳定，支持 `scale:2` 高清输出 |

> 备选：若团队后续要做成大型应用，可平滑迁移到 **Vite + React**，把 `state.js` 换成 `useState/useReducer`，模板换成组件——核心「单向数据流」思想完全一致。

## 二、目录结构

```
美食项目/
├── index.html              # 结构：左编辑区 + 右预览区（双栏/单栏响应式）
├── assets/
│   ├── css/styles.css      # 布局 + 3 套模板样式（CSS 变量管理主题）
│   └── js/
│       ├── state.js        # 单一数据源 + 发布订阅（核心）
│       ├── templates.js    # 3 套排版模板渲染器
│       ├── form.js         # 表单绑定、动态增删、图片上传
│       ├── preview.js      # 订阅 state → 实时预览
│       ├── export.js       # 高清 PNG 导出
│       └── main.js         # 启动装配
└── overview.md             # 本文档
```

## 三、核心设计模式：单向数据流

```
用户操作(输入/增删/选模板)
        │
        ▼
   store.setState(mutator)   ← 唯一修改入口
        │
        ▼
    notify() 通知所有订阅者
        │
        ├─▶ preview.js 重渲染卡片（自动、实时）
        └─▶ （表单自身不订阅，避免打字时丢焦点）
```

**收益**：状态只有一份「真相」，编辑和预览永远不会不一致；新增功能只需 `setState` + 订阅，不互相耦合。

## 四、功能覆盖对照

| 需求 | 实现位置 |
|------|----------|
| 基本信息（名称/封面/时长/难度） | `form.js › initMeta` |
| 食材动态增删 + 用量 | `form.js › renderIngredients` |
| 步骤动态增删 + 单步配图 | `form.js › renderSteps` |
| ≥3 套排版模板 | `templates.js`（简约 / 拍立得 / 图文相间） |
| 实时卡片预览 | `preview.js`（订阅 state） |
| 导出高清 PNG | `export.js`（scale:2） |
| 电脑双栏 / 手机单栏 | `styles.css` 的 `@media (max-width: 860px)` |

## 五、代码质量把控要点（团队规范建议）

1. **单一职责**：每个文件只做一件事（状态 / 模板 / 表单 / 预览 / 导出）。
2. **单一数据源**：一切修改走 `store.setState`，禁止散落各处直接改 DOM 状态。
3. **防御式渲染**：所有用户文本渲染进 `innerHTML` 前必须经 `escapeHtml`，防结构破坏与基础 XSS。
4. **焦点友好**：输入框打字只改 store 不重渲染表单；仅增删行才重渲染，避免输入中断。
5. **安全导出文件名**：导出前用正则清洗 `\/:*?"<>|` 等非法字符。
6. **可访问性 & 语义化**：用 `fieldset/legend/label/aria-label`，不滥用 `div`。
7. **可扩展性**：新增模板 = 在 `templates.js` 的 `renderers` 加函数 + `list` 登记一行，下拉框自动出现。
8. **无依赖副作用**：图片不离开浏览器，`html2canvas` 缺失时给出友好提示而非崩溃。

## 六、如何运行

- **最简方式**：双击 `index.html` 用浏览器打开即可（首次需联网加载 html2canvas）。
- **推荐方式**（避免个别浏览器对本地文件的限制）：
  ```bash
  cd 美食项目
  # 任选其一启动静态服务器，然后访问 http://localhost:8080
  npx serve .
  # 或 python
  python -m http.server 8080
  ```
- 打开后：左侧填内容 → 右侧实时预览 → 选模板 → 点「导出为图片」保存 PNG。

## 七、可继续演进的方向（留给团队练手）

- 增加「保存草稿到 localStorage」「一键清空」
- 模板支持自定义主题色（CSS 变量 + 取色器）
- 导出时支持选择清晰度（1x/2x/3x）
- 迁移到 Vite + React，体验现代工程化与组件化
