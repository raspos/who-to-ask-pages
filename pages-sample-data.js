// Static, provisional article links. No browser imports, text of statements or verified rankings.
import {latestRelease, fetchIndex} from './pages-release.js?v=0651d236f215';
import {articleQuery, fold} from './article-query.js?v=3cdba3290ec1';
const release = {"path": "./experts-01b10b8a469e6c87.idx", "hash": "01b10b8a469e6c873f509e770d2530d99700d3412d54a9779337339cb97cfec0"};
let snapshot, current, updating;
async function readSample() {
  const response = await fetch(new URL(release.path,import.meta.url), {
    credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(45000)
  });
  if (!response.ok) throw Error('공개 기사 색인에 연결하지 못했습니다.');
  const bytes = await response.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if (Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==release.hash) throw Error('색인 버전이 다릅니다.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}

export async function loadSample(){
  const update = await latestRelease();
  if (update && current?.hash !== update.sample) {
    if (!updating) updating = (async () => {
      const bytes = await fetchIndex('expert-sample.idx', update.sample);
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const data = await new Response(stream).json();
      if (data.rows.length!==update.observations || data.articles.length!==update.articles ||
          data.profiles.length!==update.profiles) throw Error('Incomplete public sample');
      data.asOf = update.updated.slice(0,16).replace('T',' ')+' KST';
      current = {hash:update.sample,data};
    })().finally(()=>{updating=null;});
    try { await updating; } catch { /* Keep the last valid release during a Pages cache transition. */ }
  }
  if (current) return current.data;
  return snapshot ||= readSample().catch(error=>{snapshot=null;throw error;});
}

// Reuse folded public data across questions. A new release gets a separate, collectable cache.
const indexes=new WeakMap();
function indexOf(sample) {
  if(!indexes.has(sample)){
    const profiles=sample.profiles.map(p=>p.map(fold));
    indexes.set(sample,{
      profiles,names:new Set(profiles.map(p=>p[0])),
      titles:sample.articles.map(a=>fold(a[1])),
      topics:sample.rows.map(r=>r[2].map(fold).join('|'))
    });
  }
  return indexes.get(sample);
}

// Restrict the local, reviewed list as well when a question specifies a publication
// period or names a speaker. The browser sends no query text to the index host.
export async function articleConditions(query) {
  const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  const dated=articleQuery(query,today).range.first;
  const named=/[가-힣]{2,4}\s*(?:교수|총재|연구위원|변호사|박사)/.test(query);
  if(!dated&&!named)return {};
  let sample;
  if(named) {
    try { sample=await loadSample(); } catch { /* The verified catalog still works offline. */ }
  }
  const end=sample?.coverage.at(-1)[0] || (dated && (await latestRelease())?.last) || today;
  const {range,people}=articleQuery(query,end,sample?indexOf(sample).names:undefined);
  return {articlePeriod:range.first?[range.first,range.last]:null,articleNames:people.map(t=>t.key)};
}

export function searchSample(sample, query='', days=0) {
  const {coverage,profiles,articles,rows,asOf} = sample;
  const index=indexOf(sample);
  const plan=articleQuery(query,coverage.at(-1)[0],index.names,days);
  const {range,topics,labels,orgs,soft}=plan;
  const first = range.first>coverage[0][0]?range.first:coverage[0][0];
  const last = range.last<coverage.at(-1)[0]?range.last:coverage.at(-1)[0];
  let total=0, ok=0, quotes=0, citations=0;
  for (const [date,size,obtained] of coverage) {
    if (date>=first && date<=last) { total+=size; ok+=obtained; }
  }
  const people=new Map(), ids=new Set();
  const eligible=index.profiles.map(([name,org,role])=>plan.fits(role,org,name));
  const matches=[];
  let most=0;
  for(let i=0;!plan.empty && i<rows.length;i++) {
    const [aid,pid]=rows[i];
    if(!eligible[pid])continue;
    const date=articles[aid][2];
    if (date<first || date>last) continue;
    const [,org,role]=index.profiles[pid], headline=index.titles[aid], tags=index.topics[i];
    const own=orgs.some(t=>t.has(org));
    if(orgs.length&&!own&&!orgs.some(t=>t.has(headline)))continue;
    if(plan.exclude.some(t=>t.kind==='topic'&&(t.has(headline)||t.has(tags))))continue;
    let score=own?4:0, hit=0;
    for(const t of topics) {
      const inTitle=t.has(headline), inTags=t.has(tags);
      if(!inTitle&&!inTags&&!t.has(org)&&!t.has(role))continue;
      hit++;
      score+=(inTitle?7:0)+(inTags?5:0)+(!inTitle&&!inTags?2:0);
    }
    if(hit<most||hit*2<topics.length)continue;
    if(hit>most){matches.length=0;most=hit;}
    for(const t of soft)if(t.has(headline)||t.has(tags))score+=2;
    matches.push([i,score]);
  }
  // Keep only the closest article-level matches. Never combine clues from different articles.
  for(const [i,score] of matches) {
    const [aid,pid,tags]=rows[i];
    const [id,title,date]=articles[aid];
    const [name,org,role]=profiles[pid];
    if (!people.has(pid)) people.set(pid,{name,org,role,score:0,quotes:0,links:new Map()});
    const group=people.get(pid);
    group.score=Math.max(score,group.score);
    group.quotes++;
    quotes++;
    ids.add(aid);
    if (!group.links.has(aid)) {
      citations++;
      group.links.set(aid,{title,date,url:'https://www.joongang.co.kr/article/'+id,quotes:0,tags:[]});
    }
    const item=group.links.get(aid);
    item.score=Math.max(item.score||0,score);
    item.quotes++;
    item.tags=[...new Set([...item.tags,...tags])];
  }
  const groups=Array.from(people.values(),({links,...group})=>{
    const items=[...links.values()].sort((a,b)=>b.date.localeCompare(a.date));
    return {...group,articles:links.size,items,best:items.find(item=>item.score===group.score)};
  });
  groups.sort((a,b)=>(plan.byCount?b.articles-a.articles:0) || b.score-a.score || b.articles-a.articles ||
    b.items[0].date.localeCompare(a.items[0].date) || a.name.localeCompare(b.name,'ko'));
  // Concentration always uses all matches, independently of relevance order and pagination.
  const counts=groups.map(g=>g.articles).sort((a,b)=>b-a);
  const top5=citations ? 100*counts.slice(0,5).reduce((sum,n)=>sum+n,0)/citations : null;
  const hhi=citations ? counts.reduce((sum,n)=>sum+(100*n/citations)**2,0) : null;
  return {asOf,first,last,total,ok,articles:ids.size,quotes,people:groups.length,citations,top5,hhi,groups,
    labels,period:range.label,partial:matches.length&&most<topics.length?most+'/'+topics.length:'',
    empty:plan.empty,byCount:plan.byCount,requested:plan.requested};
}
