# 提示词小本子

把 Claude Code 官方提示词库抄成一本随身小本子：一次只看一页，有空就拿出来翻。

## 功能

- 翻页：前后翻页，首尾相接
- 随手翻：随机跳到某一页
- 目录：按「阶段 · 小组」索引，可直接跳页
- 书签：自动记录上次停下的那一页
- 折角：标记喜欢的笔记，目录中可只看折角页
- PWA：可安装，支持离线阅读

术语定义见 [GLOSSARY.md](GLOSSARY.md)。

## 开发

需要 Node（版本见 `.node-version`）和 pnpm。

```bash
pnpm install
pnpm dev
```

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 生成字体子集并启动开发服务器 |
| `pnpm build` | 类型检查并构建到 `dist` |
| `pnpm preview` | 预览构建产物 |
| `pnpm test` | 运行测试 |
| `pnpm typecheck` | 仅类型检查 |
| `pnpm sync` | 从官方页面同步笔记快照 |
| `pnpm fonts` | 生成字体子集 |

## 部署

纯静态产物，同时部署到 GitHub Pages（子路径 `/prompt-library-notes/`）和 Netlify（根路径 `/`）。构建时通过环境变量 `BASE_PATH` 指定 `base`，默认是 GitHub Pages 的子路径。

## 文档

- [GLOSSARY.md](GLOSSARY.md)：领域术语
- [docs/adr](docs/adr)：架构决策记录
