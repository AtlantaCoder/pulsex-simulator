import type {StudioTheme} from '@engine';
import {themeLabel} from './studio-labels';
import type {Lang} from './shared';
import './scenario.css';
export default function TopicTag({topic,lang,news=false}:{topic?:StudioTheme;lang:Lang;news?:boolean}){
 if(!topic||topic==='classic')return null;
 return <span className="st-context-tag" data-market-topic={!news?topic:undefined} data-news-topic={news?topic:undefined}>{themeLabel(topic,lang)}</span>;
}
