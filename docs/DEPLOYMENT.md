# 部署

托管平台：Cloudflare Pages。

## 当前配置

| 项目 | 值 |
| --- | --- |
| Pages 项目 | `qopt-model-web` |
| GitHub 仓库 | `1twol/qopt-model-web` |
| 生产分支 | `main` |
| 构建命令 | 空（纯静态） |
| 输出目录 | `public` |
| 平台域名 | `qopt-model-web.pages.dev` |
| 自定义域 | `model.langz99.dpdns.org` |
| 自定义域 DNS | CNAME → `qopt-model-web.pages.dev`，Cloudflare 代理开启 |

## 自动部署

Cloudflare Pages 通过 GitHub 集成自动部署：

- 推送到 `main` → 生产部署 → `https://model.langz99.dpdns.org/`
- 推送其他分支或发起 PR → 预览部署（独立预览 URL）

部署前本地检查：

```sh
npm install
npm test
npm run deploy:dry
```

然后正常提交并推送：

```sh
git push origin main
```

不需要安装 Wrangler，也不需要本地登录 Cloudflare。构建和发布由 Cloudflare 完成。

## 验证

推送后等待 Pages 构建完成，然后检查：

```sh
curl -I https://model.langz99.dpdns.org/
curl -I https://model.langz99.dpdns.org/styles/main.css
curl -I https://model.langz99.dpdns.org/does-not-exist
```

预期：`/` 返回 200；静态资源返回 200；不存在路径返回 404 且正文为自定义 404。检查响应头中的 `Content-Security-Policy`、`X-Content-Type-Options`、`Referrer-Policy`。

## 查看与回滚

- Dashboard → Workers & Pages → `qopt-model-web` → Deployments。
- 每次 `main` 推送对应一条生产部署；可选择旧版本执行 Rollback。
- 预览部署不会影响 `model.langz99.dpdns.org`。

## 手动兜底部署

仅在 GitHub 集成不可用或需要紧急发布时使用。需要 Wrangler 登录或 API Token：

```sh
npx wrangler login
npm run deploy
```

等价于：

```sh
wrangler pages deploy ./public --project-name=qopt-model-web --branch=main
```

非交互环境：

```sh
export CLOUDFLARE_API_TOKEN=...
export CLOUDFLARE_ACCOUNT_ID=...
npm run deploy
```

Token 权限最小集：Account → Cloudflare Pages → Edit。不要把 Token 写入仓库；GitHub Actions 使用 Secrets。

## 自定义域

- 自定义域已绑定到 Pages 项目 `qopt-model-web`。
- `model.langz99.dpdns.org` 的 CNAME 指向 `qopt-model-web.pages.dev`，代理开启。
- 证书由 Cloudflare 自动签发；首次部署完成后状态会从 `pending` 变为 `active`。

如果自定义域仍为 pending：

1. 确认 CNAME 记录存在且代理开启。
2. 确认 Pages 已有至少一次成功部署。
3. 在 Pages 项目的 Custom domains 中重试验证。

## 凭据边界

- 仓库内不保存任何 Token、Cookie、账号 ID。
- GitHub 集成由 Cloudflare GitHub App 授权，仓库本身不保存凭据。
- 前端代码不包含服务端密钥；当前为纯静态站点。

