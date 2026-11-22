# 架构

## 现状

- 托管：Cloudflare Workers + Workers Static Assets（assets-only）。
- 部署目录：`public/`。
- 配置：`cloudflare.config.ts`，只声明 Worker 名称、兼容日期与静态资源路由行为，不包含 Worker 入口。
- 本地预览：`scripts/lib/static-server.mjs`，模拟静态资源、`_headers` 不公开、未命中返回 `404.html`。
- 无构建步骤、无服务端代码、无第三方运行时依赖。

## 请求流程

1. 请求进入 `qopt-model-web` Worker。
2. Cloudflare 在 `public/` 的文件映射中查找路径。
3. 命中则返回静态文件，并应用 `public/_headers` 中的响应头。
4. 未命中且 `notFoundHandling = "404-page"` 时，返回最近的 `404.html`，状态码 404。
5. `_headers`、`_redirects` 由平台解析，不作为静态文件对外提供。

## 目录契约

| 路径 | 约束 |
| --- | --- |
| `public/` | 只能放可公开的静态资源 |
| `public/_headers` | 安全头与缓存策略；新增外部来源必须同步 CSP |
| `docs/` | 不参与部署 |
| `scripts/` | 本地工具，不参与部署 |
| `cloudflare.config.ts` | 只放部署相关配置，不放业务逻辑 |

## 资源规则

- 使用根绝对路径（`/styles/main.css`），保证静态托管与本地预览一致。
- 不依赖构建期路径重写或环境变量注入。
- 第三方库必须 vendored；记录来源、版本、许可证与升级方式。
- CSP 默认 `default-src 'self'`；新增 `connect-src`、`img-src`、`font-src` 等来源必须说明理由。

## 决策记录

### 2026-11-22：静态优先，目录直传

- 决策：使用 `cf deploy ./public` 直传静态目录，不引入 Vite 或 Worker 入口。
- 理由：当前只需要托管占位页；内容与交互尚未确定，提前引入框架会锁定实现。
- 代价：没有构建期校验、模块打包或 SSR；交互复杂后需要重新评估。
- 触发条件：需要 npm 包打包、服务端 API、多页面模板复用，或 `_headers`/`_redirects` 无法表达的路由规则时，重新评估。

### 2026-11-22：不复制旧页面

- 决策：新网页从零实现，不复用父目录旧页面的代码。
- 理由：旧页面是单文件离线闭环，结构、样式与交互目标不同；直接复制会把历史耦合带入新仓库。
- 代价：需要重新实现物理内核与图表；旧页面继续作为参考和验收基准。

