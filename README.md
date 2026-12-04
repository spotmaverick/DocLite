# DocLite / 小文 Doc Lite

**中文** | [English](README.en.md) · [文档中心](docs/index.html)

轻量、专注、Word 风格的 Markdown 桌面编辑器。基于 Electron + React + TypeScript + ProseMirror，面向本地 Markdown 文件的编辑、阅读、排版、绘图与导出。

当前版本：`0.4.5`（2026-12-04）

## 主要功能

- **多文件页签**：WPS 风格页签栏支持一键新建、打开、切换、关闭与溢出滚动；`文件 > 打开` 可一次选择多个文件，新文件追加到页签而不关闭当前文档；显示未保存标记，保留各页签的撤销历史与光标位置，支持 `Ctrl+Tab` 循环切换。
- **四种视图**：渲染、源码、对照、阅读；支持分页、页面设置、缩放与打印预览。
- **Word 风格功能区**：WPS 风格三横线“文件”入口，开始 / 插入 / 视图 / 帮助，以及进入表格时自动出现的“表格工具”上下文标签；右键功能区可设置按钮名、功能分组名、居中、自动折叠、锁定显示、布局方案与分组顺序。
- **可编辑页卡**：渲染模式显示与阅读一致的 A4/A5/Letter 页卡背景；每页内容区四角显示页边距角标；页码默认位于页脚居中；双击页间空白可隐藏，隐藏时精确保留上下各 3mm 呼吸区，并在呼吸带中央显示 3px 粗分页线。
- **同一文件双栏编辑**：渲染、源码、阅读三种视图可垂直或水平分屏，同一文件在两个窗格显示不同位置并独立滚动；渲染与源码分屏的左右两栏都可编辑，共享文档、选区与撤销历史，阅读分屏保持只读预览。
- **多文件对照**：对照模式左右栏都可选择任意已打开文档；差异高亮和滚动同步均为可选项，差异视图按块标红/标绿并显示差异数量，关闭后左栏恢复源码编辑。
- **护眼与深色模式**：护眼模式只改变工作区与纸张背景；正文、表格、代码块、链接与图表的前台配色不变。深色模式同时把工作区、纸张、菜单与全部滚动条切换为深色。
- **表格工具标签**：光标进入表格后自动出现 WPS 风格“表格工具”标签，按表格、行和列、对齐方式、数据、选择、表格样式分组；离开表格自动隐藏并恢复原标签。支持 8×10 网格或 1–50 自定义行列创建、上下插行、左右插列、删行删列、列对齐、按列排序、选择行/列/表格；网格、三线、斑马、紧凑四种样式与表格宽度、水平位置可保存到 Markdown 元数据。
- **公式与 Mermaid 就地编辑**：渲染模式点击公式或图形，右侧浮出语法编辑框并实时预览；语法错误时节点处显示红框红字“点击修正”，修正后自动恢复。
- **中英双语**：默认跟随系统语言——大中华区（中文系统，或中国内地、香港、澳门、台湾区域）使用简体中文，其他地区使用英文；中文界面或跟随系统解析为中文时，语言按钮显示“Languange”，英文界面显示“语言”。菜单提供中文、English 与跟随系统，选择会记住。文档中心同样按系统语言自动选择中英文。
- **查找与替换**：支持渲染、源码、对照、阅读四种视图；区分大小写、全字匹配、上一个/下一个、替换与全部替换。
- **多种粘贴模式**：保留格式、纯文本、Markdown、图片。
- **Markdown 增强**：Mermaid 11.12.0 图表、KaTeX 公式、上标/下标、表格、列表、引用、代码块。
- **导出**：DOCX、DOC、WPS（RTF 兼容）、PDF、独立 HTML 网页、TXT；支持打印与 PDF 输出。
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

`npm run dist` 使用 electron-builder 生成 Windows 安装包和绿色版，产物输出到 `app/release/`。在离线或受限网络环境可先准备 Electron 本地目录，再使用 `electron-builder --dir`、`--win nsis`、`--win portable` 分步打包。打包只收集主进程运行时依赖；渲染层依赖由 Vite 打进 `dist`，继续留在 `devDependencies` 可避免重复进入 `app.asar`。

若 electron-builder 在写入 exe 元数据时报 `Fatal error: Unable to commit changes`，通常是新生成的 exe 被安全软件短暂占用。可先用 `--config.win.signAndEditExecutable=false` 生成 `win-unpacked`，再用 `rcedit` 写入版本号和图标，最后以 `--prepackaged release\win-unpacked` 生成 NSIS 与 Portable。

## 说明文档

[docs/index.html](docs/index.html) 是双语文档中心：按系统语言自动选择中文或英文，也可手动切换并记住选择。每篇文档顶部也有“中文 / English”互链。

> GitHub 网页只渲染 Markdown、不执行 HTML；文档中心的自动语言选择需在本地打开 `docs/index.html`。

- [P8 0.4.5 多文件打开与差异对照](docs/P8-多文件打开与差异对照-0.4.5.md)
- [P7 0.4.4 双栏编辑与交互修正](docs/P7-双栏编辑-0.4.4.md)
- [P6 0.4.3 界面统一与 HTML 导出](docs/P6-界面统一-0.4.3.md)
- [P5 0.4.2 表格工具标签](docs/P5-表格工具标签-0.4.2.md)
- [P5 0.4.1 表格菜单](docs/P5-表格菜单-0.4.1.md)
- [P4 0.4.0 多文件页签与独立分屏](docs/P4-多文件页签与独立分屏-0.4.0.md)
- [P3 0.3.9 分页边距与安装包瘦身](docs/P3-分页边距与瘦身-0.3.9.md)
- [P3 0.3.8 系统语言适配说明](docs/P3-系统语言适配-0.3.8.md)
- [P3 0.3.7 体验改造说明](docs/P3-体验改造-0.3.7.md)
- [P3 绘图、公式、阅读、查找与导出说明](docs/P3-绘图与导出-说明.md)
- [P2 视图与打印说明](docs/P2-视图与打印-说明.md)
- [需求与设计 v0.2](docs/需求与设计-v0.2.md)
- [功能区改版定稿说明](docs/功能区改版-定稿说明.md)

## 许可

项目在 `app/package.json` 中声明为 MIT License；第三方依赖遵循各自许可证。
