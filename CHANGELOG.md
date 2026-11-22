# Changelog

本项目遵循语义化版本；页面内容尚未接入，当前为脚手架阶段。

## [0.2.0] - 2026-11-22

### Changed

- 托管方式从 Workers assets 切换为 Cloudflare Pages + GitHub 集成。
- 推送到 `main` 自动生产部署，其他分支/PR 生成预览部署。
- 新增 `wrangler.toml` 与本地 Pages 部署预检脚本。
- 自定义域调整为 `model.langz99.dpdns.org`。

### Removed

- 移除 Workers 专用的 `cloudflare.config.ts` 与 `cf` CLI 依赖。

## [0.1.0] - 2026-11-22

### Added

- 初始化独立网页仓库骨架，与旧单文件模型页面解耦。
- 添加 Cloudflare Workers 静态资源部署配置与安全响应头。
- 添加零依赖本地预览服务器与校验脚本。
- 添加架构、内容、部署、测试文档与开发约束。

