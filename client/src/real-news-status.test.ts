import {describe,it,expect} from 'vitest';
import {parseRealNews} from '../../shared/real-news';
import raw from '../../shared/real-news-snapshot.json';
import {isFutureNews,newsEffectiveStatus,reconcileRealNews} from './real-news-status';
const snapshot=parseRealNews(raw)!;
const now=Date.parse('2026-12-25T14:00:00Z');
describe('public context freshness, independent from SIM clock',()=>{
 it('labels old fresh claims stale and keeps original fetchedAt',()=>{
  const past={...snapshot,status:'fresh' as const,fetchedAt:'2026-12-25T11:00:00Z'};
  expect(newsEffectiveStatus(past,now)).toBe('stale');
  expect(reconcileRealNews(past,snapshot,now)).toEqual({...past,status:'stale'});
 });
 it('rejects future claims and refuses to replace newer verified snapshot with older data',()=>{
  const future={...snapshot,status:'fresh' as const,fetchedAt:'2026-12-25T14:06:00Z'};
  expect(isFutureNews(future,now)).toBe(true);expect(reconcileRealNews(future,snapshot,now)).toBeNull();
  const newer={...snapshot,fetchedAt:'2026-12-25T13:30:00Z'};
  const older={...snapshot,status:'fresh' as const,fetchedAt:'2026-12-25T13:00:00Z'};
  expect(reconcileRealNews(older,newer,now)).toEqual({...newer,status:'stale'});
 });
});
