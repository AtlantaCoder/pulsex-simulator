import type {RealNewsFeed} from '../../shared/real-news';
const MAX_AGE=2*60*60*1000,FUTURE_GRACE=5*60*1000;
export function isFutureNews(feed:RealNewsFeed,now:number):boolean{
 return feed.fetchedAt!==null&&Date.parse(feed.fetchedAt)>now+FUTURE_GRACE;
}
export function newsEffectiveStatus(feed:RealNewsFeed,now:number):RealNewsFeed['status']{
 return feed.status==='fresh'&&feed.fetchedAt!==null&&now-Date.parse(feed.fetchedAt)>MAX_AGE?'stale':feed.status;
}
export function reconcileRealNews(next:RealNewsFeed,current:RealNewsFeed,now:number):RealNewsFeed|null{
 if(isFutureNews(next,now))return null;
 if(next.status==='unavailable')return current.items.length?{...current,status:'stale'}:next;
 if(next.fetchedAt&&current.fetchedAt&&Date.parse(next.fetchedAt)<Date.parse(current.fetchedAt))return {...current,status:'stale'};
 const status=newsEffectiveStatus(next,now);
 return status===next.status?next:{...next,status};
}
