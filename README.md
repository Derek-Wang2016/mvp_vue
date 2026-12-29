# mvp_vue — 可视化大屏平台（Vue 3 重构）

本仓库是 React 版 `mvp`（通常与 `../mvp` 本地克隆并存）的 **Vue 3 重构**。业务模型、JSON Schema 契约与后端 API 与 React 版保持兼容。

另有 **HMI 编辑器**（`@mvp-vue/hmi`）：编辑床旁/设备界面，导出设备 JSON，供 LVGL 端按配置生成界面。HMI 需求见 [docs/lvgl_hmi需求.md](docs/lvgl_hmi需求.md)。

## 文档

| 文档 | 说明 |
|------|------|
| [docs/deploy-linux-nginx.md](docs/deploy-linux-nginx.md) | **Linux 部署主文档**（[§0 速查](docs/deploy-linux-nginx.md#0-部署速查内网标准方案)：Nginx 静态 + API `:3002`） |
| [deploy/docker/README.md](deploy/docker/README.md) | **Docker 离线部署**（构建机打包 / 目标机 load、升级、回滚、备份） |
| [docs/docker-deploy-guide.md](docs/docker-deploy-guide.md) | **Docker 部署操作手册**（新机器部署、旧部署迁移、程序升级全流程） |
| [docs/tech-stack.md](docs/tech-stack.md) | 技术选型说明（版本、对比、约束） |
| [docs/dev-plan.md](docs/dev-plan.md) | 分阶段开发计划与进度跟踪 |
| [docs/parity-checklist.md](docs/parity-checklist.md) | 与 React 版功能对等验收清单 |
| [docs/lvgl_hmi需求.md](docs/lvgl_hmi需求.md) | HMI 需求与设备 JSON 约定 |
| [docs/hmi-sample-sync.md](docs/hmi-sample-sync.md) | HMI 内置样例：跨机器同步与排查 |
| [docs/hmi-replace-rules.md](docs/hmi-replace-rules.md) | HMI 数值卡字符替换 |
| [docs/hmi-function-button-params.md](docs/hmi-function-button-params.md) | HMI 功能按钮参数 |
| [docs/hmi-handover-2026-11-15.md](docs/hmi-handover-2026-11-15.md) | HMI 历史交接（截至较早提交，细节以代码为准） |
| [AGENTS.md](AGENTS.md) | Agent / AI 协作约定与项目速览（通用入口） |
| [CLAUDE.md](CLAUDE.md) | 指向 `AGENTS.md` 的兼容入口 |

需求原文见 React 版：`../mvp/doc/需求.md`（本地克隆时）。

## 目标架构

```
Editor (Vue)  →  JSON Schema  →  Server (Fastify)  →  Renderer (Vue)
HMI (Vue)     →  设备 JSON     →  Server /api/hmi/*  →  LVGL 设备读取发布 JSON
```

## HMI

- 用途：编辑设备界面（形状、绝对定位卡片、格子），预览用样例数据；导出的设备 JSON 给 LVGL 使用。
- 包：`packages/hmi`（`@mvp-vue/hmi`）。浏览器入口 `packages/hmi/index.html` → `src/main.ts` → `src/App.vue`。
- 状态与导出：`src/stores/hmiStore.ts`；设备 JSON 由 `src/resolve.ts` 的 `deviceJson` 生成；HTTP 在 `src/api.ts`。
- 与后端：`src/config.ts` 读取 `VITE_API_BASE`，未设置时请求 `http://<当前主机名>:3002`。接口包括 `/api/hmi/screens`、`/api/hmi/publications`、`/api/hmi/sample-sources`、`/api/hmi/files`，对应 `packages/server/src/routes/hmiScreens.ts`、`hmiPublications.ts`、`hmiSampleSources.ts`、`hmiFiles.ts`。
- 开发端口 **5002**（`pnpm dev:hmi`）。单独构建：`pnpm build:hmi`。预览构建产物：`pnpm preview:hmi`（**8082**）。

## 端口

| 服务 | 端口 | 包名 |
|------|------|------|
| 编辑器 | 5000 | `@mvp-vue/editor` |
| 渲染器 | 5001 | `@mvp-vue/renderer` |
| HMI 编辑器 | 5002 | `@mvp-vue/hmi` |
| 后端 | 3002 | `@mvp-vue/server` |

环境变量见根目录 [.env.example](.env.example)（`VITE_API_BASE`，默认 `http://<hostname>:3002`）。

**发布态双表策略**（可选）：编辑器 `VITE_PAGE_POLICY=strict` 与后端 `PAGE_POLICY=strict` 成对启用后，调试表（`/api/draft/pages`）只读，发布表（`/api/publish/pages`）可编辑；Renderer 只读发布表。

## 克隆后启动

```bash
git clone https://github.com/Derek-Wang2016/mvp_vue.git
cd mvp_vue
pnpm install
pnpm -F @mvp-vue/server exec prisma generate   # 首次或 schema 变更后
pnpm dev:server                                  # → http://localhost:3002

# 另开终端
pnpm dev:editor    # http://localhost:5000
pnpm dev:renderer  # http://localhost:5001?id=<发布页ID>
pnpm dev:hmi       # http://localhost:5002
```

构建：

```bash
pnpm build              # editor + renderer + HMI（Vite，含 vue-tsc）
pnpm build:hmi          # 仅构建 HMI

# 后端：首次或 prisma/schema 变更后先生成 Client，再编译
pnpm prisma:generate    # 须先停掉 pnpm dev:server（Windows 否则会 EPERM）
pnpm build:server       # tsc → packages/server/dist/
```

生产启动 API：`pnpm -F @mvp-vue/server start`（需先 `build:server`）。详见 [packages/server/README.md](packages/server/README.md)。

**Linux 内网部署**：按 [docs/deploy-linux-nginx.md §0](docs/deploy-linux-nginx.md#0-部署速查内网标准方案) — 构建时 `VITE_API_BASE=http://<服务器IP>:3002`，Nginx 托管 `8080/8081`，API 用 systemd 跑 `3002`。

试运行（不配 Nginx）见 [§4.4](docs/deploy-linux-nginx.md#44-无-nginx-试运行内网验收)。配置模板：`docs/nginx/mvp-intranet.conf.example`、`docs/systemd/mvp-server.service.example`。

**Docker 部署**：构建机执行 `TAG=<版本> ./deploy/docker/build.sh` 与
`./deploy/docker/package.sh`；目标机按 [deploy/docker/README.md](deploy/docker/README.md)
执行。设计说明见 [docs/docker-deploy-design.md](docs/docker-deploy-design.md)。

## 与 React 版的关系

- 本仓库 **独立 Git 仓库**；`mvp`（React）另仓维护，Schema 与 API 契约保持兼容。
- 后端已迁入 `packages/server`（含 `prisma/dev.db`）；勿与 React 版 `@mvp/server` 同时占用 3002 端口。





随机展位图片：



[https://placehold.co/1024x600/E58B8B/png](https://placehold.co/1024x600/E58B8B/png)
