# 测试

## 自动检查

```sh
npm test
```

`scripts/check.mjs` 会：

1. 校验必需文件存在且非空。
2. 校验 `package.json` 元数据与脚本。
3. 校验 HTML 基本结构（doctype、lang、viewport、title）。
4. 禁止内联 `<script>`、`<style>` 与 `on*=` 事件处理器。
5. 禁止外部运行时 URL（CDN、外链字体、外链图片）。
6. 校验 HTML 中所有本地 `src`/`href` 均能在 `public/` 命中。
7. 校验 `_headers` 包含 CSP 与基础安全头。
8. 扫描密钥特征。
9. 启动本地 HTTP 服务，验证 200/404、Content-Type 与自定义 404。
10. 校验 `b` 正负镜像的 `D_i / Q_opt` 一致、`D_f = D_i + d`，以及 `b = 0` 的关系。
11. 校验 `REACTION_CHANNELS` 全部 8 条反应道质量/电荷守恒与团簇 `κ` 单调性，校验 `mc-engine.js` 的可复现性、`2π|b|` 与均匀 `b` 均值比、`P_tr(D_i)` 高斯擦边窗与半经典吸收×隧穿加权行为、仅数学定义域剔除计数、`computeGrazingTheta` 参考角及 CSV 导出字段。

## 部署预检

```sh
npm run deploy:dry
```

本地检查 Pages 配置，不访问 Cloudflare API：

- `wrangler.toml` 的项目名与输出目录。
- 输出目录必须是 `public/`。
- `index.html`、`404.html`、`_headers` 与核心静态资源存在。
- 文件数不超过 20,000，单文件不超过 25 MiB。

Cloudflare Pages 的 Git 集成会在推送到 `main` 后自动构建；本仓库的 GitHub Actions 只跑 `npm test` 与 `npm run deploy:dry`，不重复部署。

自动检查覆盖三条页面路由、404 页、对照图和 Worker 入口。固定随机种子，逐格比较分批计算与同步计算的能角分布。

## 人工验收

- 切换静态与动画，拖动时间轴、变速、定位到转移瞬间。检查 b 为 ±18、0，d 为 ±3、0 时的质心和箭头。减弱动态效果时默认停在转移点。
- 在开发者工具中固定 b 或 d，改变另一参数，分组计时 24 次 `renderReactionDiagram`，不计浏览器后续绘制耗时。
- 模拟中暂停再继续，检查主题切换、触摸读数、PNG 和 CSV 导出。调整实验对照参数应撤销旧的抽样对照结果。


页面内容接入后，每次合并前检查：

- 1440px 桌面与 390px 窄屏无横向滚动。
- 浅色/深色主题文字对比度足够。
- 键盘 Tab 顺序合理，焦点可见。
- 浏览器控制台无错误、无 404 资源。
- 图表坐标轴、单位、参数说明完整。
- 页面明确标注模型版本与数据来源。
- 交互图在 `b` 为负、零、正和大 |b| 时都保持正确的偏向与标签。

## 何时扩展测试

- 加入交互图表后：增加 Playwright 端到端测试，覆盖参数输入、导出与错误提示。
- 加入 Worker API 后：增加接口契约测试，并更新 `docs/ARCHITECTURE.md`。

