import type {StudioPost,StudioTheme} from '@engine';
import type {Lang} from './shared';
export const studioKinds={
  report:['Подтверждено в игре','In-game report'],
  rumor:['Слух','Rumor'],
  fake:['Игровой фейк','Fictional falsehood'],
  debunk:['Опровержение','Correction'],
} as const;
export const studioThemes:Record<StudioTheme,readonly [string,string]>={
  classic:['Классика','Classic'],
  cn:['Лунный фестиваль','Lunar festival'],
  space:['Космос','Space'],
  nature:['Природа','Nature'],
  politics:['Политика','Politics'],
  ai:['Искусственный интеллект','AI'],
  gaming:['Игры','Gaming'],
  sports:['Спорт','Sports'],
  tech:['Технологии','Technology'],
  culture:['Культура','Culture'],
  animals:['Животные','Animals'],
  music:['Музыка','Music'],
  food:['Еда','Food'],
  science:['Наука','Science'],
  world:['Страны и мир','Countries and world'],
};
export const kindLabel=(kind:StudioPost['kind'],lang:Lang)=>studioKinds[kind][lang==='ru'?0:1];
export const themeLabel=(theme:StudioTheme,lang:Lang)=>studioThemes[theme]?.[lang==='ru'?0:1]??theme;
