// Static, provisional article links. No browser imports, text of statements or verified rankings.
import {latestRelease, fetchIndex} from './pages-release.js?v=0651d236f215';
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

const norm = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const stop = new Set('기사 중앙일보 과거 관련 최근 전문가 취재원 현업 실무자 문제 설명 설명할 설명했던 대해서 대해 있는 누가 누구 누구야 찾아 찾아줘 알려줘 찾아주세요 알려주세요 싶어 관련된 발언 코멘트 분석 인터뷰 전망 했던 말한 해줄 해줘 전문 교수 사람 검색 추천 추천해줘 비교'.split(' '));
function tokens(query){
  const words = String(query).normalize('NFKC').toLowerCase().match(/[가-힣a-z0-9]{2,}/g) || [];
  return [...new Set(words.filter(w=>!stop.has(w)).map(w=>w.replace(/^(.{2,}?)(?:에서|으로|에게|에|을|를|은|는|의|이|가|과|와)$/, '$1')).filter(w=>!stop.has(w)))].slice(0,12);
}

export function searchSample(sample, query='', days=0) {
  const {coverage,profiles,articles,rows,asOf} = sample;
  const last = coverage.at(-1)[0];
  const first = days ? new Date(Date.parse(last)-(days-1)*86400000).toISOString().slice(0,10) : coverage[0][0];
  let total=0, ok=0, quotes=0, citations=0;
  for (const [date,size,obtained] of coverage) {
    if (date>=first && date<=last) { total+=size; ok+=obtained; }
  }
  const terms=tokens(query), people=new Map(), ids=new Set();
  if (query.trim() && !terms.length) terms.push(norm(query));
  for (const [aid,pid,tags] of rows) {
    const [id,title,date]=articles[aid];
    if (date<first || date>last) continue;
    const [name,org,role]=profiles[pid];
    let score=0;
    if (terms.length) {
      const person=norm(name+' '+org+' '+role), headline=norm(title);
      for (const term of terms) {
        if (person.includes(term)) score+=4;
        else if (tags.some(t=>norm(t).includes(term))) score+=3;
        else if (headline.includes(term)) score+=2;
      }
      if (!score) continue;
    }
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
    item.quotes++;
    item.tags=[...new Set([...item.tags,...tags])];
  }
  const groups=Array.from(people.values(),({links,...group})=>({
    ...group,articles:links.size,items:[...links.values()].sort((a,b)=>b.date.localeCompare(a.date))
  }));
  groups.sort((a,b)=>b.score-a.score || b.articles-a.articles ||
    b.items[0].date.localeCompare(a.items[0].date) || a.name.localeCompare(b.name,'ko'));
  // Concentration always uses all matches, independently of relevance order and pagination.
  const counts=groups.map(g=>g.articles).sort((a,b)=>b-a);
  const top5=citations ? 100*counts.slice(0,5).reduce((sum,n)=>sum+n,0)/citations : null;
  const hhi=citations ? counts.reduce((sum,n)=>sum+(100*n/citations)**2,0) : null;
  return {asOf,first,last,total,ok,articles:ids.size,quotes,people:groups.length,citations,top5,hhi,groups};
}
