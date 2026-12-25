// Probe the production entry point (or a user-supplied local development origin).
const base = new URL(process.argv[2] || 'http://localhost:4000');
for (const path of ['/healthz','/api/market','/']) {
  const r = await fetch(new URL(path,base), {signal:AbortSignal.timeout(6000)});
  if(!r.ok) throw new Error(path+': '+r.status);
  if(path==='/api/market') {
    const clock=await r.json();
    if(typeof clock.seed!=='string'||!Number.isInteger(clock.tick)||clock.tick<0||!(clock.count>0))throw new Error('Invalid simulation clock');
  }
  if(path==='/' && !(await r.text()).includes('id="root"'))throw new Error('Missing built React application');
  console.log(path+' OK');
}
