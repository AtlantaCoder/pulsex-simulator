import {readFile,stat,writeFile} from "node:fs/promises";
import {parseRealNews} from "../shared/real-news.js";
import {bundledRealNews,refreshPublicNews} from "../server/src/real-news.js";

// Only fixed checked-in publisher feeds are fetched. CLI paths are local,
// trusted automation inputs, not public query parameters.
const args=process.argv.slice(2);
let previousPath="",output="",initial=false;
for(let i=0;i<args.length;i++){
 if(args[i]==="--previous"&&!previousPath&&args[i+1])previousPath=args[++i];
 else if(args[i]==="--output"&&!output&&args[i+1])output=args[++i];
 else if(args[i]==="--initial"&&!initial)initial=true;
 else throw Error("Usage: refresh-real-news --output path [--previous path] [--initial]");
}
if(!output)throw Error("--output required");
let previous=bundledRealNews();
if(previousPath){
 try{
  if((await stat(previousPath)).size>64*1024)throw Error("FEED_SIZE");
  const parsed=parseRealNews(JSON.parse(await readFile(previousPath,"utf8")));
  if(parsed&&parsed.status!=="unavailable")previous=parsed;
 }catch{/* Valid bundled dated fallback. */}
}
const next=await refreshPublicNews(previous);
const changed=JSON.stringify(next.items)!==JSON.stringify(previous.items);
console.log(JSON.stringify({status:next.status,fetchedAt:next.fetchedAt,count:next.items.length,sources:[...new Set(next.items.map(x=>x.source))],changed}));
if(initial||next.status==="fresh"&&changed){
 const encoded=JSON.stringify(next,null,2)+"\n";
 if(Buffer.byteLength(encoded)>64*1024)throw Error("FEED_SIZE");
 await writeFile(output,encoded);
}else console.log("No newer or changed verified public items: retain the existing branch JSON.");
