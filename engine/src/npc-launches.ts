/** Deterministic fictional creator launches; no live instrument identifiers or external inputs. */
import {launchAt,NPC_LAUNCH_FAMILY_SIZE,NPC_LAUNCH_CREATORS,mix,launchCount,type NpcLaunchIdentity} from './world-identity';
import type {StudioTheme} from './studio';
import type {NpcLaunchMetadata,Scenario} from './types';
const themes=[
 ['Orbit Pets','Орбитальные питомцы','space','OR'],
 ['Pixel Garden','Пиксельный сад','nature','PG'],
 ['Paper Dragons','Бумажные драконы','cn','PD'],
 ['Arcade Club','Аркадный клуб','gaming','AC'],
 ['Synth Festival','Синт-фестиваль','music','SF'],
 ['Tiny Kitchen','Мини-кухня','food','TK'],
 ['Lab Creatures','Лабораторные звери','science','LC'],
 ['Neural Doodles','Нейро-рисунки','ai','ND'],
 ['Cloud Animals','Облачные звери','animals','CA'],
 ['Campus League','Игровая лига','sports','CL'],
 ['Retro Gadgets','Ретро-гаджеты','tech','RG'],
 ['Pocket Tales','Карманные истории','culture','PT'],
 ['Lantern City','Город фонарей','world','LN'],
] as const satisfies readonly (readonly [string,string,StudioTheme,string])[];
const prefixes=['Mint','Soft','Pocket','Paper','Neon','Cycling','Lunar','Tiny','Cloud','Solar','Fizzy','Cosmic','Plush','Quiet','Velvet','Echo'];
const makers=['Fable','Moss','Prism','Pixel','Cinder','Nimbus','Orbit','Juniper','Canvas','Pebble','Pollen','Quartz','Lantern','Sprout','Moth','Ribbon'];
const scenarios:readonly Scenario[]=['growth','viral','fade','panic','recovery','sideways','abandoned','fraud','comeback'];
export function creatorKey(key:number,index:number){return 'maker-'+key.toString(36)+'-'+index.toString(36)}
export function creatorIndex(key:number,id:string):number|null{
 const m=/^maker-([0-9a-z]{1,7})-([0-9a-z]{1,2})$/.exec(id);if(!m||m[1]!==key.toString(36))return null;
 const i=parseInt(m[2],36);return i<NPC_LAUNCH_CREATORS&&i.toString(36)===m[2]?i:null;
}
export function creatorOrdinals(key:number,index:number,tick:number,limit:number):number[]{
 const births=launchCount(key,tick);if(!births)return [];
 const first=(index-key%NPC_LAUNCH_CREATORS+NPC_LAUNCH_CREATORS)%NPC_LAUNCH_CREATORS;
 const seq=Math.floor((births-1-first)/NPC_LAUNCH_CREATORS),result:number[]=[];
 for(let i=seq;i>=0&&result.length<limit;i--)result.push(first+i*NPC_LAUNCH_CREATORS);return result;
}
export function familyAt(key:number,family:number,tick:number){
 const h=mix(key^Math.imul(family+1,0x1e35a7bd)),theme=themes[h%themes.length];
 const first=family*NPC_LAUNCH_FAMILY_SIZE,last=Math.min(first+NPC_LAUNCH_FAMILY_SIZE,launchCount(key,tick));
 const members: string[]=[];for(let i=first;i<last;i++)members.push(launchAt(key,i).id);
 return {id:'nx-news-'+key.toString(36)+'-'+family.toString(36),name:theme[0],nameRu:theme[1],topic:theme[2],ticker:theme[3],born:launchAt(key,first).born,members,h};
}
export function launchMetadata(key:number,b:NpcLaunchIdentity,tick:number):NpcLaunchMetadata{
 const f=familyAt(key,b.family,tick),creator=creatorKey(key,b.creatorIndex);
 return {creatorId:creator,creatorName:makers[mix(key+b.creatorIndex*491)%makers.length]+' Studio '+(b.creatorIndex+1).toString(36).toUpperCase(),sequence:b.ordinal+1,
  familyId:f.id,familyName:f.name,familyNameRu:f.nameRu,relatedCoinIds:f.members.filter(x=>x!==b.id),previousLaunches:Math.floor(b.ordinal/NPC_LAUNCH_CREATORS),rosterSize:b.rosterSize,
  descriptionRu:'Вымышленный проект тренда «'+f.nameRu+'». Создатель — игровой NPC; котировки формируются только виртуальными сделками.'};
}
export function launchProfile(key:number,b:NpcLaunchIdentity){
 const h=mix(key^Math.imul(b.ordinal+5,0x27d4eb2d)),f=familyAt(key,b.family,b.born);
 const familyMood=.20+.80*(mix(f.h+3)/4294967296),arrival=(b.ordinal%NPC_LAUNCH_FAMILY_SIZE),diversity=.35+.65*(mix(h+1)/4294967296);
 let earlierCompetitors=0;for(let i=b.family*NPC_LAUNCH_FAMILY_SIZE;i<b.ordinal;i++){const prior=launchAt(key,i);if(b.born<prior.born+prior.period)earlierCompetitors++}
 return {h,name:prefixes[h%prefixes.length]+' '+f.name+' '+(b.ordinal+1).toString(36).toUpperCase(),ticker:f.ticker+b.ordinal.toString(36).toUpperCase(),
  topic:f.topic,description:'Fictional launch in the '+f.name+' trend, authored by a simulated creator. Quotes result from virtual swaps only.',
  familyMood,attention:Math.min(.98,.26+.50*familyMood*diversity/(1+.08*earlierCompetitors)),community:.18+.65*diversity,
  scenario:scenarios[mix(h+5+Math.round(familyMood*7)+arrival)%scenarios.length]};
}
/** Temporary enthusiasm for the group's shared meme fades after its creation
 * cluster. Concurrent launches share attention; no price multiplier is used.
 * Only births already observed by the simulated tick count as competition. */
export function familyAttention(key:number,family:number,ordinal:number,tick:number):number{
 const start=family*NPC_LAUNCH_FAMILY_SIZE,latest=Math.min(start+NPC_LAUNCH_FAMILY_SIZE,launchCount(key,tick));
 let competing=0;for(let i=start;i<latest;i++){if(i===ordinal)continue;const b=launchAt(key,i);if(tick<b.born+b.period)competing++}
 const elapsed=Math.max(0,tick-launchAt(key,start).born),mood=.35+.65*(mix(key^Math.imul(family+1,0x1e35a7bd))/4294967296);
 return .48+.80*mood*Math.exp(-elapsed/100)/(1+.09*competing);
}
