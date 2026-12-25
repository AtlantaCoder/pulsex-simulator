// Inspect either exact guest artifact. The hashed application script is unchanged;
// only the hosted Pages variant may connect to the fixed public news JSON.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const file = process.argv[2] || 'pages/index.html';
const html = await readFile(file, 'utf8');
const {version} = JSON.parse(await readFile('package.json','utf8'));
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
if (scripts.length !== 1 || !html.includes(`<meta name="pulsex-release" content="${version}">`)) throw Error('Unexpected artifact edition or executable count.');
const scriptHash = createHash('sha256').update(scripts[0][1]).digest('base64');
const policy=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
const edition=html.match(/<meta name="pulsex-edition" content="(offline|pages)">/)?.[1];
if (!edition || !policy || !html.includes('<meta name="referrer" content="no-referrer">')) throw Error('Missing explicit guest edition/policy.');
const expectedConnect=edition==='pages'?'https://raw.githubusercontent.com/AtlantaCoder/pulsex-simulator/news-feed/news-feed.json':"'none'";
const directives=policy.split(';').map(d=>d.trim()).filter(Boolean);
const expected=["default-src 'none'",`script-src 'sha256-${scriptHash}'`,"style-src 'unsafe-inline'","img-src data:","font-src data:",`connect-src ${expectedConnect}`,"object-src 'none'","base-uri 'none'","form-action 'none'"];
if(directives.length!==expected.length || expected.some(d=>!directives.includes(d)))
  throw Error('Unexpected or broader CSP in exact guest edition.');
if (/<(?:script|link|img|iframe)\b[^>]*(?:src|href)=["'](?:https?:|\/assets\/|\.\/assets\/)/i.test(html.slice(0,html.indexOf('<script')))) throw Error('Offline shell has an external asset.');
console.log(JSON.stringify({version,bytes:Buffer.byteLength(html),sha256:createHash('sha256').update(html).digest('hex'),inlineApplicationScripts:1,edition,externalConnections:edition==='pages'?expectedConnect:'blocked by CSP'}));
