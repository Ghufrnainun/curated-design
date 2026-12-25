import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CATS, categoryPath, origin, pageMetadata } from "../src/categories.js";
import { ALL_LABEL } from "../src/filter.js";
import data from "../src/data.js";

const template = readFileSync("dist/index.html", "utf8");
const urls = [];
const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
try {
  const { default: App } = await server.ssrLoadModule("/src/App.jsx");
  for (const category of [null, ...CATS]) {
    const path = categoryPath(category);
    const url = origin + path;
    urls.push(url);
    const count = category ? data[category.key].length : Object.values(data).flat().length;
    const { title, description, schema } = pageMetadata(category, count);
    const head = `<title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Curated Design">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${origin}/preview.png">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${origin}/preview.png">
    <script type="application/ld+json">${JSON.stringify(schema)}</script>`;
    const markup = renderToStaticMarkup(createElement(App, { category: category?.key ?? ALL_LABEL }));
    const html = template
      .replace(/<title>[\s\S]*?<meta\s+name="description"[^>]*>/, () => head)
      .replace('<div id="root"></div>', () => `<div id="root">${markup}</div>`);
    assert.ok(html.includes(`rel="canonical" href="${url}"`));
    assert.equal(html.match(/class="row"/g)?.length, count);
    for (const c of CATS) assert.ok(html.includes(`href="${categoryPath(c)}"`));
    mkdirSync("dist" + path, { recursive: true });
    writeFileSync("dist" + path + "index.html", html);
    console.log(path, count);
  }
} finally {
  await server.close();
}

copyFileSync(".github/screenshot.png", "dist/preview.png");
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>
`);
