import { defineConfig } from 'vite';

/**
 * GitHub Pages 子路径部署配置。
 *
 * 仓库页地址是 `https://<user>.github.io/HD2D_GeoGovernance/`，所有资源必须带
 * `/HD2D_GeoGovernance/` 前缀。src/ 里有大量 `'/art/...'`、`/models/...` 这类
 * 绝对字符串（含模板拼接，Vite 不会处理），所以用 base + 构建期改写两手一起：
 * - base 负责 index.html 里的 link/script 与 Vite 自己产出的资源 URL；
 * - rebasePublicPaths 在产物 JS/CSS 里把 `/art|models|audio|fonts|data/` 开头的字面量
 *   统一加前缀（开发态不生效，源码保持原样）。
 *
 * base 取值顺序：VITE_BASE > CI 的 GITHUB_REPOSITORY > 本地根路径 `/`。
 * 部署到用户站点（<user>.github.io）时把 VITE_BASE 设为 `/` 即可。
 */
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const base = process.env.VITE_BASE ?? (repo ? `/${repo}/` : '/');

const PUBLIC_DIRS = ['art', 'models', 'audio', 'fonts', 'data'];

/** 产物内绝对公共资源路径加 base 前缀 */
function rebasePublicPaths(basePath) {
  const prefix = basePath.replace(/\/$/, '');
  const pattern = new RegExp(`(['"\`])/(${PUBLIC_DIRS.join('|')})/`, 'g');
  const replace = `$1${prefix}/$2/`;
  return {
    name: 'geo-rebase-public-paths',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      if (!prefix) return;
      for (const file of Object.values(bundle)) {
        if (file.type === 'chunk') {
          file.code = file.code.replace(pattern, replace);
        } else if (file.fileName.endsWith('.css') && typeof file.source === 'string') {
          file.source = file.source.replace(pattern, replace);
        }
      }
    },
  };
}

export default defineConfig({
  base,
  plugins: [rebasePublicPaths(base)],
});
