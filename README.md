# Session Docs (`agy-session-docs`)

轻量级 **Google Antigravity App（2.x）** 右侧辅助栏插件（`SIDECAR_UI_ENTRYPOINT_AUX_PANE`）：自动追踪当前对话 session 中涉及和生成的所有文件，**默认只筛选 Markdown**，支持一键切换 **HTML / MD + HTML / 自定义扩展名 / 全部文件**，并按 **Git 已提交 / 未提交** 与 **来源（新建 / 修改 / 产物 / 读取）** 精准过滤。

> **Zero dependencies · 100% Local · Non-invasive**: 纯 Node.js（>= 20）+ 原生 `sidecar_sdk`，零第三方 npm 依赖，不修改 Antigravity 客户端文件，只读解析当前会话的 `transcript.jsonl` 与 `brain/<conversationId>` 产物目录。

---

## 解决什么问题？

在多轮长对话中，Agent 往往会修改几十个代码文件，同时穿插生成若干 Markdown 设计稿、分析报告或 HTML 预览页。原生 Review 面板会混入大量代码改动，翻找之前生成的文档非常耗时。

**Session Docs** 专注于把「当前会话的文档资产」从海量代码变更中剥离出来：

- **默认聚焦 Markdown + 模型生成/修改**：打开默认仅显示模型新建或修改的 `.md` / `.mdx` / `.markdown`（纯读取文件默认隐藏，可一键切回「全部涉及」或在设置中调整）；支持一键切换 `HTML`、`MD + HTML`、`自定义扩展名` 或 `全部文件`。
- **可配置的高级元文件排除**：默认开启一键开关「排除元文件」，自动过滤 `README*`、`CONTRIBUTING*`、`CONTRIBUTOR*`、`CHANGELOG*`、`LICENSE*`、`SECURITY*`、`CODE_OF_CONDUCT*`、`PULL_REQUEST_TEMPLATE*`、`ISSUE_TEMPLATE*` 以及 `SKILL.md`、`AGENTS.md`、`CLAUDE.md`、`GEMINI.md`、`CODEX.md`、`CURSOR.md`、`COPILOT.md`、`.github/*` 等仓库/Agent 规则文件；侧栏实时显示隐藏数量，可在设置中自由增删通配符规则或一键关闭。
- **Git 提交状态筛选**：一键过滤 **未提交**（含未跟踪 / 已修改 / 已暂存）、**已提交**（已入库且工作区干净）、**非 Git / 会话产物**，并支持中文文件名与多仓库路径。
- **会话内星标置顶 + 左侧边栏全局星标入口**：
  - 在右侧辅助栏中，每行提供 `☆ / ★` 星标按钮，加星文档在当前会话永远置顶排在最上方（有收藏时工具栏自动出现 `★ 收藏` 快捷过滤）。
  - 同时注册了左侧边栏原生入口（`SIDECAR_UI_ENTRYPOINT_SIDEBAR`）：点击左侧 **Session Docs** 仅秒开全局星标文档（不扫描任何 `transcript.jsonl`），按原会话分组展示，支持右侧双栏实时预览与一键跳转回原会话。
  - 若原文件被删除，星标会自动失效并清理。
- **来源与轮次追踪**：识别并标注模型 `新建`、`修改`、`产物`、`读取`、`提及` 动作与对应对话轮次，无 40 条数量上限。
- **原生联动 + 默认应用打开 + 一键转飞书文档**：
  - 点击列表行直接调用 `window.sidecar.ui.toggleAuxPane({ tabType: 'fileView', uri })` 在 Antigravity 原生标签页打开。
  - 点击 **「打开」** 用系统默认应用打开该文档（如系统默认 Markdown 编辑器 / 浏览器；内置可执行脚本拦截保护）。
  - 点击 **「预览」** 可在侧边栏内快速渲染查看 Markdown / 沙箱预览 HTML 或切换源码；**「访达」** / **「路径」** 一键定位与复制。
  - 点击 **「转飞书」** 自动拉起一个新的 Agy 会话（可继承原会话项目）并执行你配置的转换提示词，将当前文档转为格式规范的飞书云文档；提示词模板（支持 `{path}` / `{name}` / `{dir}`）、按钮名称、模型与自动跳转均可在设置中自定义。
- **可持久化筛选设置**：支持在面板设置里修改默认文件类型、自定义扩展名列表、默认 Git/来源筛选与中英文界面。

---

## 安装方式

### 方式一：通过 `agy` CLI 安装

```bash
agy plugin install https://github.com/LiangsLi/agy-session-docs
```

### 方式二：克隆到全局插件目录

```bash
git clone https://github.com/LiangsLi/agy-session-docs.git ~/.gemini/config/plugins/agy-session-docs
```

### 方式三：本地开发软链

```bash
git clone https://github.com/LiangsLi/agy-session-docs.git ~/codes/agy-session-docs
ln -s ~/codes/agy-session-docs ~/.gemini/config/plugins/agy-session-docs
```

安装完成后：
1. 在 Antigravity App 中打开 **Customizations → Installed**，确认 **Session Docs** 已启用；
2. 点击右侧辅助栏顶部的 **`+`** 按钮，选择 **Session Docs** 即可打开。

---

## 本地调试与测试

运行单元测试与集成测试（需要 Node.js >= 20）：

```bash
node --test test/session-docs.test.mjs
```

独立启动 Web 界面用于浏览器调试：

```bash
node sidecars/session-docs/main.mjs --standalone-port=49210
# 浏览器访问 http://127.0.0.1:49210/?conversationId=<your-conversation-id>
```

---

## 项目结构

```text
agy-session-docs/
├── plugin.json                             # Antigravity 插件清单
├── assets/logo.svg                         # 插件图标
├── sidecars/session-docs/
│   ├── sidecar.json                        # AUX_PANE Sidecar 配置
│   ├── package.json                        # ES Module 定义（零外部依赖）
│   ├── main.mjs                            # Sidecar 服务入口（支持 sidecar_sdk 与独立模式）
│   ├── lib/
│   │   ├── session-scanner.mjs             # transcript.jsonl 与 brain 产物扫描器
│   │   ├── git-status.mjs                  # 批量 Git 状态检测（已提交 / 未提交 / 忽略 / 非Git）
│   │   └── prefs.mjs                       # 用户筛选偏好持久化
│   └── public/
│       ├── index.html                      # 侧边栏主界面
│       ├── styles.css                      # 跟随宿主亮/暗主题的紧凑样式
│       └── app.js                          # 筛选交互、原生打开与轻量预览
└── test/session-docs.test.mjs              # Node 原生测试套件
```

## License

[MIT](./LICENSE)
