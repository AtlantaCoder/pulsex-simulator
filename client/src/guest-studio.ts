import { initialStudioState, isStudioState, type StudioState } from '@engine';
import { withGuestLock } from './guest-trading';
/** No previous edition had a studio. Keep it separate from guestProgress: a
 * v1.3 tab may still update that shared key, but must never erase a new listing. */
export const GUEST_STUDIO_KEY = 'pulsex:v1.4:guestStudio';
export function readGuestStudio():StudioState {
  let raw:string|null;
  try { raw=localStorage.getItem(GUEST_STUDIO_KEY); } catch {throw Error('NO_STORAGE');}
  if(raw===null)return initialStudioState();
  try {const value:unknown=JSON.parse(raw);if(isStudioState(value))return value;}catch{/* fail closed */}
  throw Error('BAD_STATE');
}
export function displayedStudio():StudioState {
  try{return readGuestStudio();}catch{return initialStudioState();}
}
export function editGuestStudio(edit:(s:StudioState)=>StudioState):Promise<StudioState>{
  return withGuestLock(()=>{
    const next=edit(readGuestStudio());
    try{localStorage.setItem(GUEST_STUDIO_KEY,JSON.stringify(next));}catch{throw Error('NO_STORAGE');}
    return next;
  });
}
