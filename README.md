# Qopt Model Web

Qopt Model 的独立网页仓库，托管在 Cloudflare Pages，通过 GitHub 集成自动部署。

图解转移反应，模拟出射粒子的能量与角度，并与论文实验图对照。[研究总览](https://model.langz99.dpdns.org/research/)从锂核内部位置与运动讲起，再对照铌靶实验的谱宽和重心。

## 与旧页面的关系

本仓库是**新建的独立网页**，不复制、不继承父目录 `toy_model` 中 `Qopt_d_model.html`、`Qopt_monte_carlo.html`、`Breakup_model.html` 的代码或样式。旧页面继续留在原仓库；新网页的信息架构与交互在 `docs/CONTENT.md` 中单独设计。

本目录是独立 Git 仓库，父目录 `toy_model` 不跟踪它。

## 目录结构

| 路径 | 作用 |
| --- | --- |
| `public/` | 唯一部署目录（Cloudflare Pages） |
| `public/index.html` | 反冲距离交互式图解 |
| `public/mc/index.html` | 蒙特卡洛模拟与能角分布 |
| `public/mc-test/index.html` | 擦边转移与实验对照 |
| `public/research/index.html` | 研究总览、阅读路径与三角度交互对照 |
| `public/scripts/overview.js`、`public/styles/overview.css` | 共用第二篇的谱形汇总，切换谱宽和重心 |
| `public/research/geometry/index.html` | 第一篇，从质心重组到铌靶实验 |
| `public/research/motion/index.html` | 第二篇，比较不同反冲距离下的内部动量分布 |
| `public/scripts/motion*.js`、`public/styles/motion.css` | 切向几何、分组读数、实验对照和第二篇样式 |
| `public/scripts/research*.js`、`public/styles/research.css` | 单构型几何、图表、研究汇总和页面样式 |
| `scripts/research/` | 派生汇总输入、生成工具与检查，均不参与部署 |
| `public/scripts/simulation-ui.js` | 两个模拟页共用的分批调度和图表读数 |
| `public/scripts/comparison-worker.js` | 高斯抽样对照计算 |
| `public/404.html` | 自定义 404 |
| `public/_headers` | 安全响应头（CSP 等） |
| `wrangler.toml` | Pages 项目名称与静态输出目录 |
| `scripts/` | 本地预览与校验脚本（零第三方运行时依赖） |
| `docs/` | 架构、内容、部署、测试文档 |
| `AGENTS.md` | 对后续开发者的硬性约束 |

截图完成后由模型移动到 `.screenshots/archive/`，不进入 Git；不要留在用户目录或项目根目录。

## 当前页面

- `/` 展示 ⁷Li 的入射、t 转移和 α 出射。可暂停、调速、拖动时间轴或定位到转移瞬间。
- `/mc/` 覆盖 8 个反应道，支持面积抽样或均匀抽样、可选的擦边加权和 PNG、CSV 导出。
- `/mc-test/` 在擦边位置附近直接抽样，对照 Cook 等人的实验图。模型计数和实验截面使用不同单位。
- `/research/` 先看位置与运动分别要回答的问题，再切换谱宽、谱重心，比较两种模型和论文读数。站点数据快照为 `b5b67a5`，详见[数据与生成记录](scripts/research/README.md)。
- `/research/geometry/` 固定锂核质心拖动 α，比较空间条件及铌靶三个角度的激发能谱。
- `/research/motion/` 连接第一篇与内部运动。选择入口距离、空间权重与 d 区间，比较动量宽度。滑动切线示意图，再用打乱配对的对照检查三条铌靶谱。两篇都从铌靶、入口距离 9.5 fm 的例子开始。原模拟器的算法未变。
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

