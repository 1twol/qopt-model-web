# AGENTS.md — Qopt Model Web 开发约束

本文件对本仓库全部文件生效。修改前先读 `README.md` 与 `docs/ARCHITECTURE.md`。

## 1. 项目边界

- 本仓库是**新建网页**，不是旧页面的迁移副本。
- 禁止从父目录 `toy_model` 的 `Qopt_d_model.html`、`Qopt_monte_carlo.html`、`Breakup_model.html` 复制 HTML、CSS、JS、内联字体或图表代码。
- 旧页面的物理内核、参数命名和视觉结构只能作为**参考**；任何复用都必须先在 `docs/CONTENT.md` 记录理由，并重新实现、重新测试。
- `public/` 是唯一部署目录。不要把源数据、论文、PPT、Python 脚本放进 `public/`。
- 本仓库独立于父目录仓库，不要在本仓库内引用父目录的相对路径资源。

## 2. 技术约束

- 默认静态优先：Cloudflare Pages + GitHub 集成，`main` 分支自动生产部署，PR/其他分支生成预览部署。
- 不引入 Worker 入口、数据库或服务端 API；`wrangler.toml` 只放 Pages 项目名与静态输出目录。
- 如确需服务端能力，先写 ADR（`docs/ARCHITECTURE.md` 的“决策记录”），说明为什么静态方案不够，再改部署形态。
- 运行时不依赖外部 CDN。第三方库必须 vendored 到仓库，并在 `docs/ARCHITECTURE.md` 记录来源、版本、许可证。
- `public/_headers` 中的 CSP 默认只允许同源资源。新增外部域名必须同时改 CSP、文档和测试。
- 禁止把密钥、Token、账号 ID、Cookie、会话写入仓库或前端代码。Cloudflare 凭据只通过环境变量或 GitHub Secrets 提供。
- 资源引用使用根路径 `/...`，不要依赖构建期路径重写。
- 禁止内联 `<script>`、`<style>` 和 `on*=` 事件处理器；CSP 不允许。
- 修改 `/scripts` 或 `/styles` 后，同步更新 `index.html` 和 `app.js` 中的 `?v=` 版本号，避免 Pages 继续加载旧缓存模块。

## 3. 科研内容约束

- 网页上出现的任何物理量、图线、实验点或拟合结果，必须能追溯到：数据文件、模型版本（commit）、参数组和生成脚本。
- 明确区分“模型输出”“实验数据”“论文参考值”。不得把模型外推值标成实验值。
- 占位内容必须显式标注“建设中/待接入”，不得用看似完整的假数据填充。
- 新增图表时，同时提供：坐标轴单位、参数说明、适用能量/角度范围、已知限制。

## 4. 质量门槛

提交或推送前必须全部通过：

```sh
npm test
npm run deploy:dry
```

- `npm test` 覆盖：必需文件、HTML 基本结构、本地链接完整性、无外部运行时资源、无内联脚本/样式、无密钥特征、本地 HTTP 200/404 冒烟。
- `npm run deploy:dry` 覆盖：`wrangler.toml`、输出目录、必需文件、文件数量与单文件大小限制。
- 修改页面后，另做人工检查：1440px 桌面、390px 窄屏、浅色/深色、键盘焦点、控制台无报错。
- 不允许为了让测试通过而删除检查项；确需放宽时，在 `docs/TESTING.md` 写明原因和替代验证。

## 5. 文档同步

- 改目录结构 → 更新 `README.md` 和 `docs/ARCHITECTURE.md`。
- 改部署方式/域名/环境变量 → 更新 `docs/DEPLOYMENT.md`。
- 改测试范围 → 更新 `docs/TESTING.md`。
- 任何用户可见变化 → 在 `CHANGELOG.md` 增加条目。
- 内容规划变化 → 更新 `docs/CONTENT.md`。

## 6. Git 约定

- 提交身份使用全局配置（GitHub 账号 `1twol`）。
- 提交信息使用祈使句，建议 `feat:` / `fix:` / `docs:` / `chore:` 前缀。
- 不提交 `node_modules/`、`.cloudflare/`、`.env*`、构建产物或本地缓存。
- 推送到 `main` 会触发 Cloudflare Pages 生产部署；推送前先通过 `npm test` 与 `npm run deploy:dry`。
- 推送前确认 `git status` 只包含本次相关改动。

## 7. 截图产物

- 模型或工具完成截图后，必须立即把图片移动到项目的 `.screenshots/archive/`；不要留在 `/Users/lang`、项目根目录或其他临时位置。
- 历史截图归档在 `.screenshots/archive/`，不提交 Git；`.screenshots/` 已在 `.gitignore` 中排除。

