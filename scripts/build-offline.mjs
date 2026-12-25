// Build an optional no-network guest edition, not a replacement for the API server.
// The only output is self-contained HTML. Fonts and icons are inline; no wallet or live data.
import { build } from 'vite';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const {version} = JSON.parse(await readFile('package.json', 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Expected stable release version.');
const result = await build({
  configFile: resolve('vite.config.ts'),
  define: { __PULSEX_LOCAL_EDITION__: 'true' },
  build: {
    write: false,
    copyPublicDir: false,
    assetsInlineLimit: 10000000,
    modulePreload: false,
    sourcemap: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const outputs = (Array.isArray(result) ? result : [result]).flatMap(
  (out) => out.output,
);
const js = outputs.find((f) => f.type === 'chunk' && f.isEntry),
  css = outputs.find((f) => f.type === 'asset' && f.fileName.endsWith('.css'));
if (!js || !css || outputs.filter((f) => f.type === 'chunk').length !== 1)
  throw Error('Offline bundle is not self-contained.');
const body = js.code.replace(/<\/script/gi, '<\\/script');
const hash = createHash('sha256').update(body).digest('base64');
const style =
  typeof css.source === 'string'
    ? css.source
    : new TextDecoder().decode(css.source);
if (/url\(\s*['"]?(?:https?:|\/assets\/)/i.test(style))
  throw Error('Offline CSS must have no network dependencies.');
const icon = await readFile('client/public/favicon.svg', 'utf8');
const footer =
  'PulseX offline · Fictional research game. Guest progress is local to this browser. Profiles, registration and synchronization require the full server.';
const escapeHtml = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const files = await readdir('client/public/licenses');
const notices = await Promise.all(
  files
    .filter((f) => f.endsWith('.txt'))
    .map(
      async (f) =>
        '\n' +
        f +
        '\n' +
        (await readFile('client/public/licenses/' + f, 'utf8')),
    ),
);
notices.push('PulseX\n' + (await readFile('LICENSE', 'utf8')));
const credits =
  '<details style="margin:0 auto 70px;max-width:70rem;padding:8px 16px;font:11px system-ui;color:#aab1bf;background:#101216"><summary>PulseX Offline · Лицензии / Open-source notices</summary><pre style="white-space:pre-wrap">' +
  escapeHtml(notices.join('\n')) +
  '</pre></details>';
const html =
  '<!doctype html><html lang="ru"><head><meta charset="UTF-8"><meta name="pulsex-release" content="' + version + '"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#08090c"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'sha256-' +
  hash +
  "'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'\"><meta name=\"description\" content=\"" +
  footer +
  '"><link rel="icon" href="data:image/svg+xml;base64,' +
  Buffer.from(icon).toString('base64') +
  '"><title>PulseX Offline · Учебная игра</title><style>' +
  style +
  '</style></head><body><div id="root"><div id="pulse-startup" role="status" aria-live="polite" style="min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:#08090c;color:#f4f5f7;font-family:system-ui,sans-serif"><div style="width:min(310px,100%);border-top:2px solid #8798ff;padding-top:20px"><strong style="font-size:27px;letter-spacing:-.04em">PulseX</strong><p style="margin:16px 0 6px;font-size:15px">Подготавливаем игровой рынок…</p><p style="margin:0;color:#a8afbc;font-size:12px;line-height:1.55">Preparing the simulated market. На слабых устройствах первый запуск может занять несколько секунд.</p><span style="display:block;color:#89d4be;margin-top:18px;font:11px ui-monospace,monospace">SIMULATION · LOCAL DATA</span></div></div></div><noscript>Для симуляции нужен JavaScript. / Enable JavaScript to run the simulation.</noscript><script type="module">' +
  body +
  '</script>' +
  credits +
  '</body></html>';
await mkdir('dist-offline', { recursive: true });
await writeFile('dist-offline/PulseX-Offline.html', html);
console.log(
  'Guest-only offline HTML: ' +
    Buffer.byteLength(html) +
    ' bytes. No external runtime requests.',
);
