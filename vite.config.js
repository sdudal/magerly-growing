import { defineConfig } from 'vite';
import { readdirSync, readFileSync, writeFileSync } from 'fs';
import { relative, resolve } from 'path';
import { generateAll } from './scripts/i18n/generate.mjs';
import { fillLanguageParts, markLanguageParts } from './scripts/i18n/language-parts.mjs';
import { fillNotFound } from './scripts/i18n/not-found.mjs';
import { extendSitemap } from './scripts/i18n/sitemap.mjs';
import { languageOfPath } from './src/js/languages.js';

const srcDir = resolve(__dirname, 'src');

// The pages in German, Japanese and so on are made from the English pages and i18n/
generateAll();

function getHtmlInputs(dir = srcDir, inputs = {}) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const filePath = resolve(dir, entry.name);

    if (entry.isDirectory()) {
      getHtmlInputs(filePath, inputs);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      const inputName = relative(srcDir, filePath).replace(/\\/g, '/').replace(/\.html$/, '');
      inputs[inputName] = filePath;
    }
  }

  return inputs;
}

// iPhone: Safari shows its own "Open in App Store" bar at the top of every page
const appStoreBar = {
  name: 'app-store-bar',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { name: 'apple-itunes-app', content: 'app-id=6738126809' }, injectTo: 'head' },
  ],
};

// Language menu, hreflang links and sitemap know every language a page exists in
const languages = {
  name: 'languages',
  transformIndexHtml: {
    order: 'pre',
    handler(html, { path }) {
      const language = languageOfPath(path);
      const page = path.replace(/^\//, '').replace(/^(\w\w)\//, (all, code) => (code === language ? '' : all)).replace(/\.html$/, '');
      return page === '404' ? fillNotFound(html) : fillLanguageParts(markLanguageParts(html), page, language);
    },
  },
  closeBundle() {
    const sitemap = resolve(__dirname, 'dist/sitemap.xml');
    writeFileSync(sitemap, extendSitemap(readFileSync(sitemap, 'utf8')));
  },
};

export default defineConfig({
  root: 'src',
  plugins: [languages, appStoreBar],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: getHtmlInputs(),
    },
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,  // Remove console.log statements
        drop_debugger: true, // Remove debugger statements
        pure_funcs: ['console.log', 'console.info', 'console.debug'], // Remove specific console methods
      },
      format: {
        comments: false, // Remove all comments
      },
    },
    cssMinify: true, // Explicitly enable CSS minification
    sourcemap: false,
  },
  server: {
    port: 3000,
    open: true,
    host: true,
  },
  css: {
    postcss: './postcss.config.js',
  },
  publicDir: '../public',
});
