# Qopt Model Web

Qopt Model 的独立网页仓库，托管在 Cloudflare Pages，通过 GitHub 集成自动部署。

> 当前状态：**已提供图解页与纯蒙卡模拟页**（2026-11-26）。`/` 为“反冲距离”交互式物理图解，`/mc/` 为纯粹 `(b, d)` 相空间蒙卡模拟器。

## 与旧页面的关系

本仓库是**新建的独立网页**，不复制、不继承父目录 `toy_model` 中 `Qopt_d_model.html`、`Qopt_monte_carlo.html`、`Breakup_model.html` 的代码或样式。旧页面继续留在原仓库；新网页的信息架构与交互在 `docs/CONTENT.md` 中单独设计。

本目录是独立 Git 仓库，父目录 `toy_model` 不跟踪它。

## 目录结构

| 路径 | 作用 |
| --- | --- |
| `public/` | 唯一部署目录（Cloudflare Pages） |
| `public/index.html` | 反冲距离交互式图解 |
| `public/mc/index.html` | 纯粹 `(b, d)` 蒙卡模拟与相空间分布 |
| `public/404.html` | 自定义 404 |
| `public/_headers` | 安全响应头（CSP 等） |
| `wrangler.toml` | Pages 项目名称与静态输出目录 |
| `scripts/` | 本地预览与校验脚本（零第三方运行时依赖） |
| `docs/` | 架构、内容、部署、测试文档 |
| `AGENTS.md` | 对后续开发者的硬性约束 |

截图完成后由模型移动到 `.screenshots/archive/`，不进入 Git；不要留在用户目录或项目根目录。

## 当前页面

- `/`：物理图解 01 —— 反冲距离 `d`。提供独立的静态/动画模式：静态保留完整转移几何，动画按接近/分裂/转移/出射分阶段播放并突出 `d`；同时包含真实库仑轨道积分、`b / d` 联动、接触区放大图和按电荷半径参考值统一缩放的核半径。
- `/mc/`：蒙卡模拟 02 —— 纯粹 `(b, d)` 相空间模拟器。覆盖 `⁷Li (α+t)` 与 `⁶Li (α+d, t+³He)` 在 `²⁰⁹Bi`、`²³²Th` 上的 8 条反应道，支持 `b` 的 `2π|b|` 几何截面抽样与纯均匀抽样、`d` 的高斯/均匀抽样与一键“全关仅均匀”，展示二维 `H(θ_lab, E_ej)` 热力图、一维投影谱、抽样输入诊断与 PNG/CSV 导出。
- 参考：Schiffer 1973、Buttle–Goldfarb 1971、Cook 2019；详见页底“依据与延伸阅读”。

## 本地开发

要求 Node.js >= 22。

```sh
npm install
npm run dev        # http://127.0.0.1:8787
npm run dev:pages  # Wrangler 的 Pages 本地模拟
npm test           # 静态检查 + 本地 HTTP 冒烟测试
```

## 部署到 Cloudflare Pages

默认流程是 **GitHub 集成自动部署**：推送到 `main` 后，Cloudflare Pages 自动构建并发布到 `model.langz99.dpdns.org`；推送其他分支或 PR 会生成预览部署。

```sh
npm run deploy:dry   # 本地部署预检
git push origin main # 触发生产部署
```

手动兜底部署（需要 Wrangler 登录或 API Token）：

```sh
npm run deploy
```

详见 `docs/DEPLOYMENT.md`。

## 文档

- `AGENTS.md`：开发约束与验收门槛
- `docs/ARCHITECTURE.md`：托管架构与扩展边界
- `docs/CONTENT.md`：页面内容规划与数值引用约束
- `docs/DEPLOYMENT.md`：Cloudflare 部署与回滚
- `docs/TESTING.md`：测试范围与人工验收清单
- `CHANGELOG.md`：变更记录

