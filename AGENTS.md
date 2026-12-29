# AGENTS.md — mvp_vue

新会话第一步：阅读本文件。若存在 `docs/handoff/CURRENT.md`，再读交接单；然后执行 `git status --short --branch`，核对分支与未提交改动，确认交接单仍有效。交接单与代码或 Git 不一致时，以仓库现实为准并告知用户。用户要求继续时按交接推进；用户给出新任务时做新任务，不擅自续做旧任务。

## 目的

轻量级 Web 可视化平台。核心理念是**编辑 JSON，不是编辑页面**：大屏 Editor 产出 PageSchema，Renderer 消费。HMI（`packages/hmi`）编辑设备界面并导出设备 JSON，供 LVGL 端使用。Schema 与 API 契约需保持稳定。工作目录是本仓库根。本机检出路径 `C:\HOME\VUE\prj\mvp_vue` **仅适用于这台电脑**。

## 技术栈

- Node `>=20.12.0`，pnpm `>=9`，pnpm workspace（`packages/*`）
- Vue `^3.5`，Vite `^5.4`，TypeScript `^5.5`（`tsconfig.base.json`：`strict: true`）
- TailwindCSS `^3.4`，Pinia `^2.2`，ECharts `^5.5`，`@vueuse/core` `^11`
- 后端：Fastify 4 + Prisma 5 + SQLite，`packages/server`，端口 **3002**
- 端口：编辑器 **5000**，渲染器 **5001**，HMI **5002**，API **3002**

## 结构与典型路径

| 包 | 入口 | 要点 |
|---|---|---|
| `packages/schema` | `src/index.ts` | `@mvp-vue/schema`。`main`/`exports` 指向 `dist/` |
| `packages/editor` | `src/main.ts` → `src/App.vue` | `src/stores/editorStore.ts`；`src/components/registry/registry.ts` |
| `packages/renderer` | `src/main.ts` → `src/App.vue` | `src/components/componentMap.ts` |
| `packages/hmi` | `index.html` → `src/main.ts` → `src/App.vue` | `src/stores/hmiStore.ts`；`src/resolve.ts` 的 `deviceJson`；`src/api.ts`、`src/config.ts` |
| `packages/server` | `src/index.ts` → `src/app.ts` | 例：`src/routes/hmiScreens.ts`、`hmiPublications.ts` |

editor / renderer / hmi / server 都依赖 `@mvp-vue/schema`。editor 与 renderer 的 Vite 将该包 alias 到源码；hmi 的 `vite.config.ts` 没有该 alias，hmi 与 `build:server` 依赖 `packages/schema/dist`。

1. 大屏新组件：schema 类型 → `editor/.../registry/<type>/` → `registry.ts` → renderer `componentMap.ts` → `ComponentPanel.vue`
2. 大屏运行：Editor 保存 Schema → server `/api/*`（`:3002`）→ Renderer 按 id 拉取并渲染
3. HMI：改界面模型 `packages/hmi/src/types.ts` / `hmiStore` → `resolve.ts` 的 `deviceJson` 导出设备 JSON → `api.ts` 经 `getApiBase()` 调 `:3002` 的 `/api/hmi/screens`、`/publications`、`/sample-sources`、`/files` → `packages/server/src/routes/hmiScreens.ts` 等。

Editor 画布预览不等于 Renderer 真渲染；二者只共享 Schema。

## 参考工程

- React 仓 `mvp` 是**只读验收基线**。相对路径 `../mvp`。本机绝对路径 `C:\HOME\VUE\prj\mvp`（**仅这台电脑**）；需求原文在该仓的 `doc/需求.md`。
- 查阅 `mvp` 时只读，未经用户同意不要修改。
- **冲突时以本仓已落地的实现为准**，不要用 React 仓覆盖本仓。
- 旧文档中的 `~/prj/mvp`、`~/prj/mvp_vue`、`~/nova-admin` 在本机不存在。

## 命令

本机终端：Windows PowerShell。在仓库根执行。

```powershell
pnpm install
pnpm -F @mvp-vue/server exec prisma generate
pnpm build:schema
pnpm -F @mvp-vue/schema test
pnpm -F @mvp-vue/server test
pnpm build
pnpm build:hmi
pnpm prisma:generate
pnpm build:server
```

开发服务由**用户**启动。Agent **不要**拉起长驻 `pnpm dev:*` 或 `tsx --watch`：`pnpm dev:server`（`:3002`）、`pnpm dev:editor`（`:5000`）、`pnpm dev:renderer`（`:5001`）、`pnpm dev:hmi`（`:5002`）。HMI 构建产物预览是 `pnpm preview:hmi`（`:8082`）。验证 API 只用一次性请求。`:3002` 单实例，勿与 React `@mvp/server` 同时占用。`VITE_API_BASE` 未设置时前端回退 `http://<当前主机名>:3002`。`VITE_PAGE_POLICY=strict` 须与后端 `PAGE_POLICY=strict` 成对。Windows 上 `prisma generate` 前先停 `dev:server`，否则可能 EPERM。`@mvp-vue/hmi` 没有 `test` 脚本；未跟踪的 `packages/hmi/test/` 使用 `node:test`。改 `packages/schema/src/**` 后先 `pnpm build:schema`，否则 HMI / `build:server` 仍读旧的 `dist/`。

## 不要随意改动

- Schema 字段名与语义；无任务要求时不要改 `pnpm-lock.yaml`
- `packages/server/prisma/dev.db`、本地 `.env`、密钥与口令（不要写入任何文档）
- 参考仓 `mvp` 只读；保留用户已有未提交改动；Agent 不要提交或推送，除非用户明确要求
- 可滚动区域加 `editor-scrollbar`（`packages/editor/src/style.css`、`packages/hmi/src/style.css`）
- 禁止 `window.confirm` / `alert` / `prompt`。不可逆操作用 `packages/editor/src/components/ConfirmDialog.vue`；嵌套弹窗确认框传 `overlay-class="z-[80]"`

## 文档

项目文档只放在 **`docs/`**。

| 何时读 | 路径 |
|---|---|
| 启动、端口、部署入口 | `README.md` |
| 文档索引 | `docs/README.md` |
| 选型 / 早期计划 / 对等清单（部分过时） | `docs/tech-stack.md`、`docs/dev-plan.md`、`docs/parity-checklist.md` |
| HMI 需求与专题 | `docs/lvgl_hmi需求.md`；`docs/hmi-sample-sync.md`、`docs/hmi-replace-rules.md`、`docs/hmi-function-button-params.md`、`docs/hmi-handover-2026-11-15.md`（历史交接） |
| 部署与后端 | `docs/deploy-linux-nginx.md`、`docs/docker-deploy-guide.md`、`deploy/docker/README.md`、`packages/server/README.md` |

排错记录放到 `docs/debug/`（有内容再创建）。交接单：`docs/handoff/CURRENT.md`（默认 gitignore）。部分旧文档仍写后端在 `../mvp`，以本文件、`README.md` 和代码为准。

## 仓内技能

不会自动加载技能的 Agent 请直接打开：`.agents/skills/handoff/SKILL.md` — 覆盖更新本地交接单。

## 交接

在以下时机**覆盖**写入 `docs/handoff/CURRENT.md`：用户说「交接」；用户结束会话、开始新会话或更换 Agent；一个阶段完成但仍有后续。按 `.agents/skills/handoff/SKILL.md` 执行。

## 未核实

- 本机 `:3002` 与前端端口当前是否已有进程在听（本次未探测、未启动服务）
