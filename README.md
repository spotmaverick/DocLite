# DocLite / 小文 Doc Lite

轻量、专注、Word 风格的 Markdown 桌面编辑器。基于 Electron + React + TypeScript + ProseMirror，面向本地 Markdown 文件的编辑、阅读、排版、绘图与导出。

当前版本：`0.3.6`（2026-12-02）

## 主要功能

- **四种视图**：渲染、源码、对照、阅读；支持分页、页面设置、缩放与打印预览。
- **Word 风格功能区**：开始 / 插入 / 视图 / 帮助四个选项卡；右键功能区可设置按钮名、居中、自动折叠、锁定显示、布局方案与分组顺序。
- **可编辑页卡**：渲染模式显示与阅读一致的 A4/A5/Letter 页卡背景与页码；双击页间空白可隐藏或展开。
- **护眼模式**：只改变内容区与纸面色调，菜单、标题栏、功能区和状态栏保持原色。
- **查找与替换**：支持渲染、源码、对照、阅读四种视图；区分大小写、全字匹配、上一个/下一个、替换与全部替换。
- **多种粘贴模式**：保留格式、纯文本、Markdown、图片。
- **Markdown 增强**：Mermaid 11.12.0 图表、KaTeX 公式、上标/下标、表格、列表、引用、代码块。
- **导出**：DOCX、DOC、WPS（RTF 兼容）、PDF、TXT；支持打印与 PDF 输出。
- **桌面集成**：文件打开/保存、未保存保护、窗口状态、应用图标、绿色版便携数据目录。

## 目录结构

```text
app/
  electron/        Electron 主进程与 preload
  src/             React 渲染进程、编辑器、视图与样式
  build/icons/     应用图标与 Windows ICO
  scripts/         本地 CDP 调试与截图脚本
  package.json     Electron / Vite / ProseMirror 依赖与打包配置
docs/              设计说明、P2/P3 实现说明与截图
README.md
```

`app/node_modules`、`app/dist`、`app/release` 与本机验证截图不纳入 Git；安装包和绿色版在本地 `app/release` 目录生成，不提交到仓库。

## 开发

要求：Node.js 22+，Windows / macOS / Linux。

```bash
cd app
npm install
npm run dev
```

`npm run dev` 同时启动 Vite 开发服务器和 Electron 窗口。

## 构建与打包

```bash
cd app
npm run build
npm run dist
```

`npm run dist` 使用 electron-builder 生成 Windows 安装包和绿色版，产物输出到 `app/release/`。在离线或受限网络环境可先准备 Electron 本地目录，再使用 `electron-builder --dir`、`--win nsis`、`--win portable` 分步打包。

## 说明文档

- [P3 绘图、公式、阅读、查找与导出说明](docs/P3-绘图与导出-说明.md)
- [P2 视图与打印说明](docs/P2-视图与打印-说明.md)
- [需求与设计 v0.2](docs/需求与设计-v0.2.md)
- [功能区改版定稿说明](docs/功能区改版-定稿说明.md)

## 许可

项目在 `app/package.json` 中声明为 MIT License；第三方依赖遵循各自许可证。
