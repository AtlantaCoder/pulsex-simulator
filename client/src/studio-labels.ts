import type {StudioPost} from '@engine';
import type {Lang} from './shared';
export const studioKinds={
  report:['Подтверждено в игре','In-game report'],
  rumor:['Слух','Rumor'],
  fake:['Игровой фейк','Fictional falsehood'],
  debunk:['Опровержение','Correction'],
} as const;
export const studioThemes={
  classic:['Классика','Classic'],
  cn:['Лунный фестиваль','Lunar festival'],
  space:['Космос','Space'],
  nature:['Дикая природа','Wildlife'],
} as const;
export const kindLabel=(kind:StudioPost['kind'],lang:Lang)=>studioKinds[kind][lang==='ru'?0:1];
