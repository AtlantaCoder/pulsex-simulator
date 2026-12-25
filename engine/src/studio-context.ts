import {STUDIO_THEMES,type StudioTheme,type StudioContext} from './studio';
import type {MarketModel} from './types';
import {t} from './content';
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
function legacyTopic(text:string):StudioTheme{
 const words=String(text).slice(0,2000).normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
 let label:StudioTheme='classic',max=0;
 for(const [topic,re] of topics){const score=words.reduce((n,w)=>n+Number(re.test(w)),0);if(score>max){label=topic;max=score}}
 return label;
}
const affinities=STUDIO_THEMES.filter(t=>t!=='classic'&&t!=='world');
export function npcInterests(seed:number,actor:number):StudioTheme[]{
 const n=mix(seed+Math.imul(actor+13,0x243f6a89)),i=n%affinities.length,j=(i+1+mix(n+1)%(affinities.length-1))%affinities.length;
 return [affinities[i],affinities[j]];
}

// Labels are only matched textual references within fictional user-authored
// content. They do not infer an individual's nationality or beliefs.
const labelRules:ReadonlyArray<[string,RegExp]>=[
 [t('United States','США'),/^(?:usa(?:coin|token|meme|sim)?|unitedstates(?:coin|token|meme|sim)?|сша|america|америк\p{L}*)$/u],
 [t('Russia','Россия'),/^(?:russia(?:coin|token|meme|sim)?|russian|росси\p{L}*|русск\p{L}*)$/u],
 [t('China','Китай'),/^(?:china(?:coin|token|meme|sim)?|chinese|кита\p{L}*|中国|中國)$/u],
 [t('United Kingdom','Великобритания'),/^(?:britain|unitedkingdom(?:coin|token|meme|sim)?|british|англи\p{L}*|британи\p{L}*|великобритан\p{L}*)$/u],
 [t('Europe','Европа'),/^(?:europe|european|европ\p{L}*)$/u],
 [t('Ukraine','Украина'),/^(?:ukraine|ukrainian|украин\p{L}*|україн\p{L}*)$/u],
 [t('Japan','Япония'),/^(?:japan|japanese|япон\p{L}*|日本)$/u],
 [t('Korea reference','Упоминание Кореи'),/^(?:korea|korean|коре\p{L}*|한국)$/u],
 [t('India','Индия'),/^(?:india|indian|инди\p{L}*|भारत)$/u],
 [t('Germany','Германия'),/^(?:germany|german|германи\p{L}*|deutschland)$/u],
 [t('France','Франция'),/^(?:france|french|франци\p{L}*|француз\p{L}*)$/u],
 [t('Brazil','Бразилия'),/^(?:brazil|brazilian|бразил\p{L}*)$/u],
 [t('Türkiye','Турция'),/^(?:turkey|türkiye|turkish|турци\p{L}*|турец\p{L}*)$/u],
 [t('Canada','Канада'),/^(?:canada|canadian|канад\p{L}*)$/u],
 [t('Australia','Австралия'),/^(?:australia|australian|австрал\p{L}*)$/u],
 [t('Geographic reference','Географическая тема'),/^(?:country|countries|страна|стран\p{L}*|geograph\p{L}*|географ\p{L}*)$/u],
];
const political=t('Political figure reference','Упоминание политической фигуры');
const politicsReference=/^(?:trump(?:coin|token|meme|sim)?|трамп\p{L}*|biden(?:coin|token|meme|sim)?|байден\p{L}*|putin(?:coin|token|meme|sim)?|путин\p{L}*|politic\p{L}*|полит\p{L}*|president\p{L}*|президент\p{L}*)$/u;
export function classifyStudioContext(text:string):StudioContext {
 const normalized=String(text).slice(0,2000).normalize('NFKC'),lower=normalized.toLowerCase(),words=lower.match(/[\p{L}\p{N}]+/gu)??[];
 const labels=labelRules.filter(([,rule])=>words.some(w=>rule.test(w))).map(([label])=>label);
 if(/\bUS\b/.test(normalized)||/\bunited states\b/i.test(normalized))labels.push('United States');
 if(/\bUK\b/.test(normalized)||/\bunited kingdom\b/i.test(normalized))labels.push('United Kingdom');
 const topic=legacyTopic(lower),politicalRef=words.some(w=>politicsReference.test(w));
 if(politicalRef)labels.push(political);
 // Country/region labels alone describe topic, never predict the market side.
 return {topic:politicalRef?'politics':labels.length&& (topic==='classic'||topic==='cn')?'world':topic,labels:[...new Set(labels)].slice(0,8)};
}
export function classifyStudioTopic(text:string,model:MarketModel='crowd-5'):StudioTheme{return model==='crowd-4'||model==='crowd-5'?classifyStudioContext(text).topic:legacyTopic(text)}
const expertiseSubjects=STUDIO_THEMES.filter(t=>t!=='classic');
export function npcExpertise(seed:number,actor:number):StudioTheme[]{
 const subjects=expertiseSubjects,n=mix(seed+Math.imul(actor+41,0x27d4eb2d)),i=n%subjects.length,j=(i+1+mix(n+19)%(subjects.length-1))%subjects.length;
 return [subjects[i],subjects[j]];
}
