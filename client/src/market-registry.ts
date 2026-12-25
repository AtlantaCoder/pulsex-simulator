import type {Coin} from '@engine';

export type RegistryView='all'|'new'|'trending'|'graduated'|'gainers'|'losers'|'dead';
export const registryViews:readonly RegistryView[]=['all','new','trending','graduated','gainers','losers','dead'];
export const normalizeCoinText=(v:string)=>v.normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/gu,' ');
export function coinMatchScore(c:Pick<Coin,'id'|'name'|'ticker'|'themeName'>,q:string):number{
 const query=normalizeCoinText(q);if(!query)return 1;
 const fields=[c.ticker,c.name,c.themeName??'',c.id].map(normalizeCoinText);
 if(fields.some(f=>f===query))return 3;
 if(fields.some(f=>f.startsWith(query)))return 2;
 return fields.some(f=>f.includes(query))?1:0;
}
export function rankCoins<T extends Pick<Coin,'id'|'name'|'ticker'|'themeName'>>(coins:readonly T[],q:string):T[]{
 return coins.map(c=>({c,score:coinMatchScore(c,q)})).filter(x=>x.score).sort((a,b)=>b.score-a.score).map(x=>x.c);
}
export function registryEligible(c:Coin,view:RegistryView,now:number):boolean{
 const dead=c.listedUntil<now||c.lifecycle==='retired';
 switch(view){
   case 'all':return true;
   case 'new':return !dead&&c.stage==='new';
   case 'graduated':return !dead&&c.stage==='migrated';
   case 'trending':return !dead&&c.buys10s+c.sells10s>0;
   case 'gainers':return !dead&&c.changePct>0;
   case 'losers':return !dead&&c.changePct<0;
   case 'dead':return dead;
 }
}
