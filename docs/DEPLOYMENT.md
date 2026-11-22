# 部署

目标平台：Cloudflare Workers + Workers Static Assets（assets-only）。

## 前置

- Cloudflare 账号。
- Node.js >= 22。
- 已执行 `npm install`（`cf` 以 devDependency 固定版本）。

## 首次登录

```sh
npx cf auth login
npx cf auth whoami
```

CI 或非交互环境使用 API Token：

```sh
export CLOUDFLARE_API_TOKEN=...
export CLOUDFLARE_ACCOUNT_ID=...
```

Token 权限最小集：Account → Workers Scripts → Edit。不要把 Token 写入仓库；GitHub Actions 使用 Secrets。

## 预检

```sh
npm test
npm run deploy:dry
```

`deploy:dry` 只校验构建与配置，不访问 Cloudflare API，不需要凭据。

## 发布

```sh
npm run deploy
```

等价于：

```sh
cf deploy ./public
```

- 部署目录：`public/`
- Worker 名称：`qopt-model-web`（来自 `cloudflare.config.ts`）
- 首次部署后地址：`https://qopt-model-web.<workers.dev 子域>.workers.dev/`
- `assets.notFoundHandling = "404-page"`，未命中路径返回 `public/404.html`。

## 验证

```sh
curl -I https://qopt-model-web.<子域>.workers.dev/
curl -I https://qopt-model-web.<子域>.workers.dev/styles/main.css
curl -I https://qopt-model-web.<子域>.workers.dev/does-not-exist
```

预期：`/` 200；静态资源 200；不存在路径 404 且正文为自定义 404。检查响应头中的 `Content-Security-Policy`、`X-Content-Type-Options`、`Referrer-Policy`。

## 回滚

- Dashboard → Workers & Pages → `qopt-model-web` → Deployments / Versions，选择上一个版本重新部署。
- 或 `npx cf workers versions list` 查看版本（以当前 `cf` 版本命令为准）。

## 自定义域名（后续）

1. 域名已接入同一 Cloudflare 账号。
2. 在 Worker 的 Settings → Domains & Routes 添加 Custom Domain。
3. 更新 `docs/CONTENT.md` 和 `README.md` 中的公开地址。

## 凭据边界

- 仓库内不保存任何 Token、Cookie、账号 ID。
- 前端代码不包含服务端密钥；当前为纯静态站点。

