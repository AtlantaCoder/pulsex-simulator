import {STUDIO_THEMES,type StudioTheme} from './studio';
import {mix} from './world-identity';

// A deliberately small bilingual fiction-only vocabulary. These are thematic
// labels, not factual statements, identity inference, or external news analysis.
const topics:ReadonlyArray<[StudioTheme,RegExp]>=[
 ['politics',/^(?:trump|трамп\p{L}*|politic\p{L}*|полит\p{L}*|election\p{L}*|выбор\p{L}*|president\p{L}*|президент\p{L}*|parliament\p{L}*|парламент\p{L}*|senate|сенат\p{L}*)$/u],
 ['ai',/^(?:ai|ии|llm|neural|нейро\p{L}*|модел\p{L}*|robot\p{L}*|робот\p{L}*|gpt|chatbot\p{L}*)$/u],
 ['gaming',/^(?:game\p{L}*|gaming|игр\p{L}*|геймер\p{L}*|esport\p{L}*|киберспорт\p{L}*|quest|квест\p{L}*|arcade|аркад\p{L}*)$/u],
 ['sports',/^(?:sport\p{L}*|спорт\p{L}*|football|soccer|футбол\p{L}*|hockey|хокке\p{L}*|basketball|баскетбол\p{L}*|goal|гол)$/u],
 ['tech',/^(?:tech\p{L}*|технолог\p{L}*|hardware|software|pixel\p{L}*|пиксел\p{L}*|computer\p{L}*|компьютер\p{L}*|app|приложен\p{L}*)$/u],
 ['culture',/^(?:culture|культур\p{L}*|film\p{L}*|кино|movie\p{L}*|art|искусств\p{L}*|festival\p{L}*|фестивал\p{L}*)$/u],
 ['animals',/^(?:animal\p{L}*|животн\p{L}*|cat\p{L}*|кот\p{L}*|dog\p{L}*|собак\p{L}*|panda|панд\p{L}*|otter|выдр\p{L}*|frog|лягуш\p{L}*|bird\p{L}*|птиц\p{L}*)$/u],
 ['music',/^(?:music|музык\p{L}*|song\p{L}*|песн\p{L}*|concert\p{L}*|концерт\p{L}*|beat\p{L}*|guitar\p{L}*|гитар\p{L}*)$/u],
 ['food',/^(?:food|ед\p{L}*|pizza|пицц\p{L}*|cake\p{L}*|торт\p{L}*|burger\p{L}*|бургер\p{L}*|noodle\p{L}*|лапш\p{L}*|sandwich\p{L}*)$/u],
 ['science',/^(?:science|наук\p{L}*|physics|физик\p{L}*|chemistry|хими\p{L}*|laborator\p{L}*|лаборатор\p{L}*|experiment\p{L}*|эксперимент\p{L}*)$/u],
 ['space',/^(?:space|космос\p{L}*|cosmic|moon|лун\p{L}*|orbit\p{L}*|орбит\p{L}*|star\p{L}*|звезд\p{L}*|saturn|сатурн\p{L}*|planet\p{L}*|планет\p{L}*|comet\p{L}*)$/u],
 ['nature',/^(?:nature|природ\p{L}*|forest\p{L}*|лес\p{L}*|flower\p{L}*|цвет\p{L}*|plant\p{L}*|растен\p{L}*|garden\p{L}*|сад\p{L}*|river\p{L}*|рек\p{L}*)$/u],
 ['cn',/^(?:china|chinese|кита\p{L}*|[\p{Script=Han}]+)$/u],
];
export function classifyStudioTopic(text:string):StudioTheme{
 const words=String(text).slice(0,2000).normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
 let label:StudioTheme='classic',max=0;
 for(const [topic,re] of topics){const score=words.reduce((n,w)=>n+Number(re.test(w)),0);if(score>max){label=topic;max=score}}
 return label;
}
const affinities=STUDIO_THEMES.filter(t=>t!=='classic');
export function npcInterests(seed:number,actor:number):StudioTheme[]{
 const n=mix(seed+Math.imul(actor+13,0x243f6a89)),i=n%affinities.length,j=(i+1+mix(n+1)%(affinities.length-1))%affinities.length;
 return [affinities[i],affinities[j]];
}
