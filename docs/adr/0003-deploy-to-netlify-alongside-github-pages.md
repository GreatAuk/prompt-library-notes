# 同时部署到 Netlify 和 GitHub Pages

应用是纯静态产物，除了 GitHub Pages（子路径 `/prompt-library-notes/`），还要能部署到 Netlify（域名根路径 `/`）。两个目标的 `base` 不同，所以 `vite.config.ts` 不再写死 `base`，而是读环境变量 `BASE_PATH`，默认值仍是 GitHub Pages 的子路径；`netlify.toml` 在构建环境里把它设为 `/`。

Netlify 由它自己拉取仓库构建（`pnpm test && pnpm build`），不经过 GitHub Actions，也就不需要在 GitHub 里保存 Netlify 的令牌。Node 和 pnpm 版本只读 `.node-version` 与 `packageManager`，不在 `netlify.toml` 里重复声明。

## Considered Options

- **用 Netlify 取代 GitHub Pages**：只需一个 `base`，但丢掉现有的部署，没有必要。
- **GitHub Actions 构建后用 Netlify CLI 推送 `dist`**：能复用现有的测试步骤，但要保存令牌，也没有 PR 预览。
- **在 `vite.config.ts` 里按 `process.env.NETLIFY` 判断**：把部署平台的细节写进构建配置；显式的 `BASE_PATH` 更直接，别的平台也能复用。

## Consequences

- 不设 `BASE_PATH` 时，GitHub Pages 构建和本地 `preview` 的行为不变。
- `netlify.toml` 给 `sw.js`、`index.html`、`*.webmanifest` 设 `no-cache`，给 `/assets/*` 设长期 `immutable`，避免 Service Worker 被缓存导致用户拿不到更新。
- 应用没有客户端路由，所以不加 SPA 回退重定向，不存在的资源仍然返回 404。
