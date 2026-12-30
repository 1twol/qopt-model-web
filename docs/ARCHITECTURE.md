# 架构

## 现状

- 托管：Cloudflare Pages，GitHub 集成。
- 生产分支：`main`；推送后自动构建并发布，其他分支/PR 生成预览部署。
- 构建：无构建命令；输出目录为 `public/`。
- 自定义域：`model.langz99.dpdns.org`，CNAME 指向 `qopt-model-web.pages.dev`（Cloudflare 代理开启）。
- 配置：`wrangler.toml`，只声明 Pages 项目名称、静态输出目录与兼容日期，不包含 Worker 入口。
- 本地预览：`scripts/lib/static-server.mjs`，模拟静态资源、`_headers` 不公开、未命中返回 `404.html`。
- 无构建步骤、无服务端代码、无第三方运行时依赖。

## 请求流程

1. 请求进入 Cloudflare Pages 的 `qopt-model-web` 项目。
2. Pages 在 `public/` 的文件映射中查找路径。
3. 命中则返回静态文件，并应用 `public/_headers` 中的响应头。
4. 未命中时返回 `public/404.html`，状态码 404。
5. `_headers`、`_redirects` 由平台解析，不作为静态文件对外提供。

## 目录契约

| 路径 | 约束 |
| --- | --- |
| `public/` | 只能放可公开的静态资源 |
| `public/research/` | 研究总览、阅读路径和两项指标对照 |
| `public/research/geometry/` | 空间构型研究记录，不加载原模拟器或实验图像 |
| `public/research/motion/` | 内部动量研究记录，与第一篇使用同一套导航、主题和文献链接规则 |
| `scripts/research/` | 不参与部署。仅保存离线汇总和生成、验证脚本 |
| `public/_headers` | 安全头与缓存策略；新增外部来源必须同步 CSP |
| `docs/` | 不参与部署 |
| `scripts/` | 本地工具，不参与部署 |
| `wrangler.toml` | 只放 Pages 项目名、输出目录与兼容日期 |

## 资源规则

- 使用根绝对路径（`/styles/main.css`），保证静态托管与本地预览一致。
- 不依赖构建期路径重写或环境变量注入。
- 第三方库必须 vendored；记录来源、版本、许可证与升级方式。
- CSP 默认 `default-src 'self'`；新增 `connect-src`、`img-src`、`font-src` 等来源必须说明理由。

## 决策记录

### 用分组汇总说明动量与构型的联系

第二篇加载同源 `motion.js`、`motion-math.js` 和 `motion-data.js`。离线按每个入口距离和空间条件，分别计算每个 d 区间的权重、有符号动量的标准差以及绝对值直方图。图中最后一格包含尾部，程序不从图柱反推标准差。转动圆周只改变示意图，不会重抽或改写数据。

谱形检验单独合并入口轨道。切换第一节的单个 R 或 d 区间不会改变第三节的实验条件。浏览器不加载原始模拟事件、论文 PDF、实验原图或计算缓存。两篇各有独立汇总和指纹，均不向原模拟器传参。

### 研究记录使用独立的几何模块和派生汇总

研究页沿用主站导航与主题。`overview.js` 从 `motion-data.js` 获取三个探测角的谱重心及标准差，复算等权平均绝对误差。指标切换、SVG 和表格共用同一份汇总。旧草稿 `/research/#geometry`、`#selection`、`#spectra` 和 `#record` 的书签保留，通过固定片段白名单转至第一篇。

第一篇入口 `research.js` 只加载同源的 `research-math.js` 和 `research-data.js`。前者用粒子坐标算两端质心，后者由 `scripts/research/build.mjs` 生成，保留分箱面积、摘要、参数和源码指纹。方向与团簇间距只控制当前照片，靶及入口距离同时切换几何与空间统计。实验对照单独锁定铌靶。

研究图表均为本地 SVG。以 ResizeObserver 监听实际图宽，不随切换主题重新抽样。所有文献通过普通链接打开，不放开 CSP，不加载远程脚本。既有页面只增加导航、样式适配和缓存版本，不改变计算物理。

### 2026-11-22：Pages Git 集成，推送自动部署

- 决策：Cloudflare Pages 项目连接 GitHub `1twol/qopt-model-web`，生产分支 `main`，无构建命令，输出目录 `public/`。
- 理由：与现有 `home` 子域的 Pages 模式一致；推送后自动部署，不需要本地 Wrangler 登录或手工上传。
- 代价：没有构建期校验、模块打包或 SSR；交互复杂后需要重新评估。
- 触发条件：需要 npm 包打包、服务端 API、多页面模板复用，或 `_headers`/`_redirects` 无法表达的路由规则时，重新评估。
- 备注：最初脚手架按 Workers assets 设计，在接入实际域名前切换为 Pages Git 集成，未产生旧部署。

### 2026-11-22：不复制旧页面

- 决策：新网页从零实现，不复用父目录旧页面的代码。
- 理由：旧页面是单文件离线闭环，结构、样式与交互目标不同；直接复制会把历史耦合带入新仓库。
- 代价：需要重新实现物理内核与图表；旧页面继续作为参考和验收基准。

### 2026-11-26：纯 `(b, d)` 蒙卡独立页面 `/mc/` 与可扩展反应道注册表

- 决策：保留首页 `/` 为转移几何图解，新增独立 `/mc/` 页面与 `mc-engine.js`、`mc-charts.js`、`mc-app.js`，并将反应道参数抽离为 `physics.js` 的 `REACTION_CHANNELS`。
- 理由：能角分布模拟的交互密度高于概念图解页，拆分为独立路由可保持单页认知聚焦，并通过纯 ESM + 原生 Canvas 满足零第三方依赖与 `'self'` CSP。
- 代价：需要在静态校验与双页间同步导航和脚本版本号（`?v=`）。


### 三页共享交互与计算

- `theme.js` 在样式加载前读取用户选择，默认跟随系统。切换主题时通过 `themechange` 重绘 Canvas，不重抽事件。
- `diagram.js` 保留库仑积分步长与最近点，只对绘图点降采样。缓存当前 b 的入射轨迹，动画复用 SVG 节点，轨道与下方距离图分开取景。
- `simulation-ui.js` 共用每帧预算、重绘节流和指针读数。每批最多 1500 个事件，累计约 6 ms 后让出主线程。首批、暂停、结束更新图表，运行中更新间隔至少 90 ms。
- `/mc-test/` 使用独立的 `mc-test-engine.js`。仅在运行抽样对照时创建同源模块 Worker，参数变化或计算结束时释放。
