// Inspect exactly the generated artifact intended for the static host. No DOM execution.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const file = process.argv[2] || 'pages/index.html';
const html = await readFile(file, 'utf8');
const {version} = JSON.parse(await readFile('package.json','utf8'));
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
if (scripts.length !== 1 || !html.includes(`<meta name="pulsex-release" content="${version}">`)) throw Error('Unexpected artifact edition or executable count.');
const scriptHash = createHash('sha256').update(scripts[0][1]).digest('base64');
const policy=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
if (!policy || !policy.includes(`script-src 'sha256-${scriptHash}';`) || !policy.includes("connect-src 'none';") || !policy.includes("default-src 'none';")) throw Error('Body or no-network boundary does not match the shipped policy.');
if (/<(?:script|link|img|iframe)\b[^>]*(?:src|href)=["'](?:https?:|\/assets\/|\.\/assets\/)/i.test(html.slice(0,html.indexOf('<script')))) throw Error('Offline shell has an external asset.');
console.log(JSON.stringify({version,bytes:Buffer.byteLength(html),sha256:createHash('sha256').update(html).digest('hex'),inlineApplicationScripts:1,externalConnections:'blocked by CSP'}));
