import {describe,expect,it} from 'vitest';
import {appendStudioCoin,appendStudioPost,appendStudioAttention,classifyStudioTopic,createMarket,EPOCH,initialStudioState,isStudioState,STUDIO_ATTENTION_COOLDOWN,STUDIO_NEWS_DURATION,initialTradeAccount,NPC_ROSTER_SIZE} from './src';
const count=9,seed='v15-context-fiction',created=15,at=105;
const uuid=(i:number)=>'cd1b7b08-739b-455f-aba4-'+String(i).padStart(12,'0');
const meta=(type:string,n:number,t:number)=>({id:type+'-'+uuid(n),requestId:uuid(n+100),seed,createdTick:t});
const id='sc-'+uuid(1),launch='launch:'+id,sw='sw-'+uuid(2);
const draft={name:'Imaginary political campaign',ticker:'PETALS',description:'Entirely fictional private exercise.',theme:'classic' as const};
const state=appendStudioCoin(initialStudioState(),draft,meta('sc',1,created));
const wave=appendStudioAttention(state,{coinId:id},meta('sw',2,at));
const market=(s=state)=>createMarket(seed,{count}).setStudio(s);
describe('fictional thematic NPC behavior and bounded scenario control',()=>{
 it('classifies thematic text without making factual claims; themed actors use independent finite preferences',()=>{
  expect(classifyStudioTopic('Trump / Трамп — вымышленный сюжет')).toBe('politics');
  expect(classifyStudioTopic('Искусственный интеллект AI нейросеть')).toBe('ai');
  expect(classifyStudioTopic('Football / футбол')).toBe('sports');expect(classifyStudioTopic('Музыка и концерт')).toBe('music');expect(classifyStudioTopic('Some fictional dispatch')).toBe('classic');
  const politics=market().seek(created+70),ai=market(appendStudioCoin(initialStudioState(),{...draft,name:'Imaginary neural AI theme'},meta('sc',1,created))).seek(created+70);
  expect(politics.newsById(launch)?.topic).toBe('politics');expect(ai.newsById(launch)?.topic).toBe('ai');
  const numerics=(e:ReturnType<typeof market>)=>e.fills(id,EPOCH+created,EPOCH+created+71).map(f=>[f.time,f.side,f.quantity,f.notional,f.markPrice]);
  expect(numerics(politics)).not.toEqual(numerics(ai));
  const roster=politics.detail(id)!.participants;
  expect(roster.every(p=>p.interests?.length===2&&new Set(p.interests).size===2&&p.cash>=0&&p.tokens>=0)).toBe(true);
  expect(new Set(roster.flatMap(p=>p.interests??[])).size).toBeGreaterThan(3);
  const a=market().seek(created+70);expect(numerics(a)).toEqual(numerics(politics));
 });
 it('reveals attention immediately but changes future price only through funded NPC fills; keeps wallet and quota separate',()=>{
  const warm=market().seek(at),prev=warm.snapshot(),cold=market(wave);
  const pre=prev.coins.map(c=>[c.id,warm.fills(c.id,EPOCH+at-15,EPOCH+at+1)] as const);
  warm.setStudio(wave);expect(wave.posts).toHaveLength(0);expect(wave.attention).toHaveLength(1);
  expect(warm.newsById(sw)).toMatchObject({scenarioKind:'interest-wave',fictional:true,topic:'politics',time:EPOCH+at,delivery:{at:EPOCH+at,pools:count+1,recipients:(count+1)*NPC_ROSTER_SIZE}});
  expect(warm.coin(id)?.interestWave).toEqual({id:sw,startsAt:EPOCH+at,endsAt:EPOCH+at+STUDIO_NEWS_DURATION});
  for(const [key,fills] of pre)expect(warm.fills(key,EPOCH+at-15,EPOCH+at+1)).toEqual(fills);
  for(const old of prev.coins){const c=warm.coin(old.id)!;expect([c.price,c.volume,c.baseReserve,c.quoteReserve]).toEqual([old.price,old.volume,old.baseReserve,old.quoteReserve]);expect(warm.detail(old.id)!.participants.every(p=>p.awareNews?.some(a=>a.id===sw&&a.time===EPOCH+at))).toBe(true);}
  warm.seek(at+80);cold.seek(at+80);expect(warm.snapshot()).toEqual(cold.snapshot());
  const tagged=warm.fills(id,EPOCH+at+1,EPOCH+at+81).filter(f=>f.studioNewsId===sw);
  expect(tagged.length).toBeGreaterThan(0);expect(tagged.every(f=>f.source==='npc'&&f.quantity>0&&f.notional>0)).toBe(true);
  expect(warm.candles(id,'1S',90).at(-1)?.close).toBeCloseTo(warm.coin(id)!.price,12);
  warm.seek(at+90);expect(warm.coin(id)?.interestWave).toBeUndefined();warm.seek(at-1);expect(warm.newsById(sw)).toBeNull();
  const wallet=initialTradeAccount();expect([wallet.cash,wallet.positions]).toEqual([500,[]]);
  expect(appendStudioAttention(wave,{coinId:id},meta('sw',2,at+1))).toBe(wave);
  expect(()=>appendStudioAttention(wave,{coinId:id},meta('sw',3,at+STUDIO_ATTENTION_COOLDOWN-1))).toThrow('COOLDOWN');
  expect(isStudioState(appendStudioAttention(wave,{coinId:id},meta('sw',3,at+STUDIO_ATTENTION_COOLDOWN)))).toBe(true);
 });
 it('keeps new metadata additive, strictly validates private event state, prevents cross-operation duplicate IDs',()=>{
  const legacy={...state,coins:state.coins.map(c=>{const x={...c};delete x.broadcastLaunch;delete x.contextual;return x})};
  expect(isStudioState(legacy)).toBe(true);
  expect(isStudioState({...wave,attention:[{...wave.attention![0],price:99}]})).toBe(false);
  expect(isStudioState({...wave,attention:[{...wave.attention![0],createdTick:-1}]})).toBe(false);
  expect(()=>appendStudioAttention(state,{coinId:id},{...meta('sw',3,at),requestId:state.coins[0].requestId})).toThrow('CONFLICT');
  expect(()=>appendStudioPost(wave,{coinId:id,title:'Imaginary claim',body:'Only simulated facts',kind:'fake'},{...meta('sn',3,at),requestId:wave.attention![0].requestId})).toThrow('CONFLICT');
  const other=createMarket('another-fictional-world',{count}).seek(at+80).setStudio(wave);expect(other.coin(id)).toBeNull();expect(other.newsById(sw)).toBeNull();
 });
});
