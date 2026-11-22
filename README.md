# Qopt Model Web

Qopt Model 的独立网页仓库，目标是托管到 Cloudflare。

> 当前状态：**脚手架**（2026-11-22）。只包含占位页、文档规范和本地校验流程，尚未接入任何模型页面内容。

## 与旧页面的关系

本仓库是**新建的独立网页**，不复制、不继承父目录 `toy_model` 中 `Qopt_d_model.html`、`Qopt_monte_carlo.html`、`Breakup_model.html` 的代码或样式。旧页面继续留在原仓库；新网页的信息架构与交互在 `docs/CONTENT.md` 中单独设计。

本目录是独立 Git 仓库，父目录 `toy_model` 不跟踪它。

## 目录结构

| 路径 | 作用 |
| --- | --- |
| `public/` | 唯一部署目录（Cloudflare Workers 静态资源） |
| `public/index.html` | 占位首页 |
| `public/404.html` | 自定义 404 |
| `public/_headers` | 安全响应头（CSP 等） |
| `cloudflare.config.ts` | Worker 名称、兼容日期与静态资源路由行为 |
| `scripts/` | 本地预览与校验脚本（零第三方运行时依赖） |
| `docs/` | 架构、内容、部署、测试文档 |
| `AGENTS.md` | 对后续开发者的硬性约束 |

## 本地开发

要求 Node.js >= 22。

```sh
npm install
npm run dev        # http://127.0.0.1:8787
npm test           # 静态检查 + 本地 HTTP 冒烟测试
```

## 部署到 Cloudflare

```sh
npx cf auth login          # 首次
npm run deploy:dry         # 不访问 API 的部署预检
npm run deploy             # 发布到 Workers（assets-only）
```

详见 `docs/DEPLOYMENT.md`。

## 文档

- `AGENTS.md`：开发约束与验收门槛
- `docs/ARCHITECTURE.md`：托管架构与扩展边界
- `docs/CONTENT.md`：页面内容规划（待定）
- `docs/DEPLOYMENT.md`：Cloudflare 部署与回滚
- `docs/TESTING.md`：测试范围与人工验收清单
- `CHANGELOG.md`：变更记录

