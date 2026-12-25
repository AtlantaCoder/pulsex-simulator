import { initialStudioState, isStudioState, type StudioState } from '@engine';
import { withGuestLock } from './guest-trading';
/** Older tabs reject new broadcast metadata; migrate under the same guest mutex,
 * then isolate the new branch from old tabs. Historical posts stay untouched. */
export const LEGACY_GUEST_STUDIO_KEY = 'pulsex:v1.4:guestStudio';
export const V141_GUEST_STUDIO_KEY = 'pulsex:v1.4.1:guestStudio';
const V141_MIGRATION='pulsex:v1.4.1:studioMigrated';
export const V142_GUEST_STUDIO_KEY = 'pulsex:v1.4.2:guestStudio';
const V142_MIGRATION='pulsex:v1.4.2:studioMigrated';
export const V15_GUEST_STUDIO_KEY = 'pulsex:v1.5:guestStudio';
const V15_MIGRATION='pulsex:v1.5:studioMigrated';
export const V16_GUEST_STUDIO_KEY = 'pulsex:v1.6:guestStudio';
const V16_MIGRATION='pulsex:v1.6:studioMigrated';
export const V17_GUEST_STUDIO_KEY = 'pulsex:v1.7:guestStudio';
const V17_MIGRATION='pulsex:v1.7:studioMigrated';
export const V171_GUEST_STUDIO_KEY = 'pulsex:v1.7.1:guestStudio';
const V171_MIGRATION='pulsex:v1.7.1:studioMigrated';
export const V18_GUEST_STUDIO_KEY = 'pulsex:v1.8:guestStudio';
const V18_MIGRATION='pulsex:v1.8:studioMigrated';
export const V181_GUEST_STUDIO_KEY = 'pulsex:v1.8.1:guestStudio';
const V181_MIGRATION='pulsex:v1.8.1:studioMigrated';
export const V182_GUEST_STUDIO_KEY = 'pulsex:v1.8.2:guestStudio';
const V182_MIGRATION='pulsex:v1.8.2:studioMigrated';
export const GUEST_STUDIO_KEY = 'pulsex:v1.9:guestStudio';
const MIGRATION='pulsex:v1.9:studioMigrated';
function rawFor(key:string):string|null{
  try{return localStorage.getItem(key);}catch{throw Error('NO_STORAGE');}
}
function rawState(){
  const raw=rawFor(GUEST_STUDIO_KEY);if(raw!==null)return raw;
  if(rawFor(MIGRATION)!==null)throw Error('BAD_STATE');
  const v182=rawFor(V182_GUEST_STUDIO_KEY);if(v182!==null)return v182;
  if(rawFor(V182_MIGRATION)!==null)throw Error('BAD_STATE');
  const v181=rawFor(V181_GUEST_STUDIO_KEY);if(v181!==null)return v181;
  if(rawFor(V181_MIGRATION)!==null)throw Error('BAD_STATE');
  const v18=rawFor(V18_GUEST_STUDIO_KEY);if(v18!==null)return v18;
  if(rawFor(V18_MIGRATION)!==null)throw Error('BAD_STATE');
  const v171=rawFor(V171_GUEST_STUDIO_KEY);if(v171!==null)return v171;
  if(rawFor(V171_MIGRATION)!==null)throw Error('BAD_STATE');
  const v17=rawFor(V17_GUEST_STUDIO_KEY);if(v17!==null)return v17;
  if(rawFor(V17_MIGRATION)!==null)throw Error('BAD_STATE');
  const v16=rawFor(V16_GUEST_STUDIO_KEY);if(v16!==null)return v16;
  if(rawFor(V16_MIGRATION)!==null)throw Error('BAD_STATE');
  const v15=rawFor(V15_GUEST_STUDIO_KEY);if(v15!==null)return v15;
  if(rawFor(V15_MIGRATION)!==null)throw Error('BAD_STATE');
  const v142=rawFor(V142_GUEST_STUDIO_KEY);if(v142!==null)return v142;
  if(rawFor(V142_MIGRATION)!==null)throw Error('BAD_STATE');
  const prior=rawFor(V141_GUEST_STUDIO_KEY);if(prior!==null)return prior;
  if(rawFor(V141_MIGRATION)!==null)throw Error('BAD_STATE');
  return rawFor(LEGACY_GUEST_STUDIO_KEY);
}
function decode(raw:string|null):StudioState{
  if(raw===null)return initialStudioState();
  try{const value:unknown=JSON.parse(raw);if(isStudioState(value))return value;}catch{/* fail closed */}
  throw Error('BAD_STATE');
}
export function readGuestStudio():StudioState{return decode(rawState());}
export function displayedStudio():StudioState {
  try{return readGuestStudio();}catch{return initialStudioState();}
}
function write(raw:string){
  try{localStorage.setItem(GUEST_STUDIO_KEY,raw);try{localStorage.setItem(MIGRATION,'1');}catch{/* authoritative copy already durable */}}catch(e){if(e instanceof DOMException&&(e.name==='QuotaExceededError'||e.name==='NS_ERROR_DOM_QUOTA_REACHED'))throw Error('STORAGE_FULL');throw Error('NO_STORAGE');}
}
export function migrateGuestStudio():Promise<StudioState>{
  return withGuestLock(()=>{const raw=rawState(),state=decode(raw);if(raw!==null&&rawFor(GUEST_STUDIO_KEY)===null)write(raw);return state;});
}
export function editGuestStudio(edit:(s:StudioState)=>StudioState):Promise<StudioState>{
  return withGuestLock(()=>{
    const next=edit(readGuestStudio());
    write(JSON.stringify(next));return next;
  });
}
