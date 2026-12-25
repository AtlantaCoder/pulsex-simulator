// Scan tracked source trees, including dotfiles. Never print potential secret values.
import { execFileSync } from 'node:child_process';
import { readFileSync, lstatSync } from 'node:fs';
const files = execFileSync('git',['ls-files','-z'],{maxBuffer:32*1024*1024}).toString().split('\0').filter(Boolean);
const blocked = /(?:^|\/)(?:\.env(?:\..*)?|\.npmrc|\.netrc|id_rsa|id_ed25519|node_modules|coverage|test-results|playwright-report)(?:\/|$)|\.(?:pfx|p12|pem|key|dump|db|sqlite3?|log|zip|tgz)$/i;
const signals=[
 /-----BEGIN (?:OPENSSH |RSA |EC |DSA )?PRIVATE KEY-----/,
 /\b(?:ghp_|gho_|ghu_|ghs_|github_pat_)[a-zA-Z0-9_]{25,}/,
 /\bAKIA[0-9A-Z]{16}\b/, /\b\d{7,12}:[a-zA-Z0-9_-]{33,}\b/,
 /postgres(?:ql)?:\/\/[^\s/:@]+:[A-Za-z0-9_-]{20,}@/i,
 /\b(?:sk_live_|rk_live_)[a-zA-Z0-9]{18,}/
];
let fail=false;
for (const path of files) {
  if ((blocked.test(path) && path !== '.env.example') || lstatSync(path).isSymbolicLink()) { console.error('Disallowed path: '+path); fail=true;continue; }
  const bytes=readFileSync(path); if(bytes.includes(0))continue;
  const lines=bytes.toString('utf8').split('\n');
  for(let i=0;i<lines.length;i++) if(signals.some(re=>re.test(lines[i]))) {console.error('Potential secret: '+path+':'+(i+1));fail=true;}
}
if(!files.length){console.error('No tracked source files to check.');fail=true;}
console.log('Scanned '+files.length+' tracked files.'); if(fail)process.exitCode=1;
