import {translateEngineText,type StudioTheme} from '@engine';
import {themeLabel} from './studio-labels';
import {tr,type Lang} from './shared';
import './context.css';

type Context={topic:StudioTheme;labels:readonly string[]};
/** Context labels recognize references in fictional text; they are not facts,
 * location of a real person, political endorsements or trading predictions. */
export default function ContextBadges({context,lang,testId,detail=false}:{context?:Context;lang:Lang;testId?:string;detail?:boolean}){
 if(!context)return null;
 return <div className="st-context-analysis" data-testid={testId} data-topic={context.topic} data-labels={JSON.stringify(context.labels)}>
   {detail&&<small>{tr(lang,'Распознанный текстовый контекст SIM','Recognized SIM text context')}</small>}
   <span className="st-context-tag" data-context-topic={context.topic}>{themeLabel(context.topic,lang)}</span>
   {context.labels.map(label=><span className="st-context-tag context-reference" data-context-label={label} key={label}>{translateEngineText(label,lang)}</span>)}
   {detail&&<p>{tr(lang,'Это распознавание упоминаний в вымышленном тексте, не реальные сведения о странах или людях.','Recognition of references in fictional text, not real claims about countries or people.')}</p>}
 </div>;
}
