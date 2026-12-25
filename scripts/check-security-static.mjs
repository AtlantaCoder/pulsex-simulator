// Scope: this application's maintained source and candidate production JS, not transitive library sources.
// This is an auditable set of syntactic red flags, not a proof of absence of security issues.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const all = d => readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?all(join(d,e.name)):e.isFile()?[join(d,e.name)]:[]);
const app= ['client/src','engine/src','server/src','shared'].flatMap(all).filter(f=>/\.(?:ts|tsx)$/.test(f)&&!f.includes('.test.'));
const checks = [
 ['imperative HTML sinks',/(?:dangerouslySetInnerHTML|\.(?:innerHTML|outerHTML)\s*=|\.insertAdjacentHTML\s*\(|document\.write(?:ln)?\s*\()/],
 ['dynamic execution',/\beval\s*\(|\bnew\s+Function\s*\(/],
 ['unparameterized Prisma API',/\$(?:query|execute)RawUnsafe\b/],
 ['script-readable session cookies',/document\.cookie\b/],
 ['unrequested major payment/exchange SDKs',/from\s+["'](?:stripe|ethers|web3|ccxt|@solana\/web3\.js)["']/],
 ];
const indicators=[
 /-----BEGIN (?:OPENSSH |RSA |EC |DSA )?PRIVATE KEY-----/,
 /\b(?:ghp_|gho_|ghu_|ghs_|github_pat_)[a-zA-Z0-9_]{25,}/,
 /\bAKIA[0-9A-Z]{16}\b/, /\b\d{7,12}:[a-zA-Z0-9_-]{33,}\b/,
 /postgres(?:ql)?:\/\/[^\s/:@]+:[A-Za-z0-9_-]{16,}@/i,
 /\b(?:sk_live_|rk_live_)[a-zA-Z0-9]{18,}/
];
let failed=false;const flag=(name,file)=>{failed=true;console.error(name+': '+file)};
for(const f of app){const body=readFileSync(f,'utf8');for(const [n,p] of checks)if(p.test(body))flag(n,f)}
const bundles=existsSync('client/dist')?all('client/dist').filter(f=>/\.(js|html|css)$/.test(f)):[];
if (!bundles.length) flag('Build client before checking output','client/dist');
for(const f of [...app,...bundles])if(indicators.some(p=>p.test(readFileSync(f,'utf8'))))flag('Credential indicator (value omitted)',f);
console.log(JSON.stringify({scannedApplicationFiles:app.length,scannedProductionTextAssets:bundles.length,forbiddenSourcePatterns:checks.length,credentialIndicators:indicators.length,passed:!failed}));
if(failed) process.exitCode=1;
