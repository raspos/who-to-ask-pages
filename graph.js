import {icon} from './icons.js?v=4b1cd0360921';
import {apiURL, downloadApi, pagesMode, requestApi} from './transport.js?v=4b1cd0360921';

const nodeTypes={
  Bill:['의안','#407073','square'],Law:['법률','#5d6473','square'],Legislator:['의원','#776eab','circle'],
  Staff:['보좌진','#8563a7','circle'],Official:['공무원','#537d98','circle'],Committee:['위원회','#76878d','hex'],
  Expert:['전문가','#4378bc','circle'],Organization:['기관','#747a80','square'],Research:['연구','#40816b','diamond'],
  Article:['기사','#73838e','square'],Statement:['발언','#7f8087','diamond'],Topic:['주제','#b06e32','hex'],
  Journalist:['기자','#8563a7','circle'],Interview:['인터뷰','#9472a8','diamond'],Policy:['정책','#8f8664','hex'],Event:['행사','#8b7e73','square']
};
const relations={MINUTES:'국회 회의록',SPONSORED:'법안 발의',STAFF_FOR:'의원실 근무 기록',SUBMITTED:'제출',REVIEWS:'심사',SERVES_ON:'위원회 활동',ANNOUNCED:'정책 발표',SPOKE_AT:'공개 발언',MOU:'업무협약',AMENDED:'개정',PROPOSES_AMENDMENT:'개정 제안',IMPLEMENTS:'시행',FOLLOW_UP:'후속 조치',REVIEWED:'취재 경험 공유',AFFILIATED_WITH:'현재 소속',FORMERLY_AFFILIATED_WITH:'과거 소속',AUTHORED:'저술',CO_AUTHORED:'공동 저술',
  COLLABORATED_WITH:'공동 연구',SPECIALIZES_IN:'전문 분야',RESEARCHES:'연구 주제',QUOTED_IN:'기사 인용',MADE_STATEMENT:'공개 발언',
  INTERVIEWED_BY:'취재 기자',PARTICIPATED_IN:'공식 참여',ADVISED:'자문',RELATED_TO:'기타 연관',FUNDED_BY:'연구비 지원',PUBLISHED_IN:'게재',COVERS:'취재 주제',
  CITED_SOURCE:'기사에 인용',INTERVIEWED:'확인된 인터뷰',REGISTERED_SOURCE:'등록한 취재원',ABOUT_TOPIC:'기사 주제',COVERS_TOPIC:'인터뷰 주제',AFFILIATION_AT_PUBLICATION:'기사 당시 소속',RECORDED_AFFILIATION:'등록된 소속'};
const visibilityName={public:'공개 자료',shared:'뉴스룸 공유',internal:'내부 취재',newsroom:'뉴스룸',private:'개인 전용',request:'연결 요청'};
const statuses={pending:'검토 대기',approved:'승인',rejected:'반려',verified:'확인됨',confirmed:'확인됨',reported:'수정 요청'};
const connectionStyles={confirmed:'확인된 인터뷰',article:'기사 언급',repeat:'반복 인터뷰',older:'과거 기록',registration:'취재원 등록'};
const esc=v=>String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uri=v=>{try{const u=new URL(v);return /^https?:$/.test(u.protocol)?u.href:'';}catch{return ''}};
const link=(url,label)=>uri(url)?`<a href="${esc(uri(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon('external',12)}</a>`:esc(label);
const typ=t=>nodeTypes[t]||[t||'기타','#7c8278','circle'];
const rel=t=>relations[t]||t;
const opts=(items,cur)=>items.map(([k,v])=>`<option value="${esc(k)}" ${k===cur?'selected':''}>${esc(v)}</option>`).join('');
const button=(key,label,sym,extra='')=>`<button type="button" data-map-act="${key}" class="btn small" ${extra}>${sym?icon(sym,14):''}${esc(label)}</button>`;
const tool=(key,label,sym)=>`<button type="button" data-map-act="${key}" class="icon-btn" aria-label="${esc(label)}" title="${esc(label)}">${sym.length<=1?esc(sym):icon(sym,16)}</button>`;
const shapes=(shape,r)=>{
  if(shape==='square') return `<rect x="${-r}" y="${-r}" width="${r*2}" height="${r*2}" rx="3"/>`;
  if(shape==='diamond') return `<path d="M 0 ${-r-1} L ${r+1} 0 0 ${r+1} ${-r-1} 0 Z"/>`;
  if(shape==='hex') return `<path d="M ${-r} 0 ${-r*.5} ${-r*.9} ${r*.5} ${-r*.9} ${r} 0 ${r*.5} ${r*.9} ${-r*.5} ${r*.9} Z"/>`;
  return `<circle r="${r}"/>`;
};
let sequence=0;
async function api(path,params) {
  const r=await requestApi(path,{credentials:'same-origin',method:params?'POST':'GET',
    headers:params?{'Content-Type':'application/json'}:{},body:params?JSON.stringify(params):undefined});
  const data=await r.json().catch(()=>({})); if(!r.ok) throw new Error(data.error || '자료를 불러오지 못했습니다.'); return data;
}
class SourceMap extends HTMLElement {
  constructor() {
    super(); this.uid='map-'+(++sequence); this.graph={nodes:[],edges:[]}; this.filters={type:'',rel:'',scope:'',year:''};
    this.small=matchMedia('(max-width:540px)').matches;this.baseLimit=this.small?16:21;
    this.limit=this.baseLimit; this.zoom=1;this.pan={x:0,y:0};this.positions=new Map();this.sel=null;this.focusNode='';this.query='';
    this.expanded=false;this.filterOpen=false;this.list=false;this.version=0;this.notice='';this.review=false;this.reporterFilters={department:'',year:'',from:'',to:'',topic:'',style:'',institution:'',field:''};
    this.addEventListener('click',e=>this.click(e).catch(err=>this.message(err.message)));
    this.addEventListener('change',e=>this.change(e));
    this.addEventListener('submit',e=>this.submit(e).catch(err=>this.message(err.message)));
    this.addEventListener('pointerdown',e=>this.down(e)); this.addEventListener('pointermove',e=>this.move(e));
    this.addEventListener('pointerup',e=>this.up(e));this.addEventListener('pointercancel',e=>this.up(e));
    this.addEventListener('wheel',e=>{if(e.target.closest('.network-canvas') && (e.ctrlKey || e.metaKey)){e.preventDefault();this.scale(e.deltaY<0?1.14:1/1.14);}}, {passive:false});
    this.addEventListener('keydown',e=>{
      if((e.key==='Enter'||e.key===' ') && e.target.matches('svg [data-node],svg [data-edge]')){e.preventDefault();this.select(e.target.dataset.node?'node':'edge',e.target.dataset.node||e.target.dataset.edge);}
      if(e.key==='Escape'&&this.expanded){this.full(false);}
    });
  }
  connectedCallback() {this.focusNode=this.dataset.focus || '';this.reporterMode=this.hasAttribute('data-reporter-mode');this.reporter=this.dataset.reporter||'';this.load();}
  disconnectedCallback(){this.version++;if(this.expanded)document.body.classList.remove('map-full-open');}
  params() {
    const p=new URLSearchParams();for(const [key,value] of Object.entries({chatId:this.dataset.chat,turn:this.dataset.turn,expertId:this.dataset.expert,focus:this.focusNode,q:this.query,limit:Math.max(this.limit,30)})) if(value)p.set(key,value);
    if(!pagesMode&&!this.reporterMode){
      p.set('network','1');
      for(const k of ['category','period'])if(this.filters[k])p.set(k,this.filters[k]);
    }
    return p;
  }
  async load() {
    const v=++this.version;this.innerHTML='<div class="map-loading" role="status"><i class="pulse"></i> 관계 자료를 불러오는 중…</div>';
    try{
      const params=this.params();
      if(this.reporterMode){
        if(this.reporter)params.set('reporter',this.reporter);else if(!pagesMode)params.set('mine','1');
        for(const [key,val] of Object.entries(this.reporterFilters))if(val)params.set(key,val);
      }
      const data=await api((this.reporterMode?'reporters?':'graph?')+params);
      if(!this.isConnected || v!==this.version)return;
      this.graph={...data,nodes:data.nodes||[],edges:data.edges||[]};
      this.sel=this.focusNode && this.graph.nodes.some(n=>n.id===this.focusNode)?{kind:'node',id:this.focusNode}:null;
      if(!this.sel && !this.reporterMode && this.dataset.expert) {
        const e=this.graph.nodes.find(n=>n.properties?.expertId===this.dataset.expert);
        if(e){this.focusNode=e.id;this.sel={kind:'node',id:e.id};}
      }
      this.positions.clear();this.zoom=1;this.pan={x:0,y:0};this.review=false;this.notice='';this.draw();
    }catch(err){if(v===this.version)this.innerHTML=`<div class="map-loading" role="alert">${esc(err.message)} ${button('reload','다시 불러오기','history')}</div>`;}
  }
  view() {
    const f=this.filters, all=this.graph.nodes;
    const edges=this.graph.edges.filter(e=>{
      const dates=[e.validFrom,e.validTo,e.date,...(e.evidence||[]).map(v=>v.date)].filter(Boolean);
      return (!f.category||e.category===f.category) && (!f.period||e.period===f.period) && (!f.rel||e.type===f.rel) && (!f.scope||(f.scope==='public'?e.visibility==='public':e.visibility!=='public')) && (!f.year||dates.some(d=>String(d).startsWith(f.year)));
    });
    const ids=new Set(edges.flatMap(e=>[e.source,e.target]));
    let pool=all.filter(n=>(!f.category&&!f.period&&!f.scope&&!f.year&&!f.rel)||ids.has(n.id));
    if(this.reporterMode && this.query){
      const needle=this.query.toLocaleLowerCase(),found=new Set(pool.filter(n=>n.label.toLocaleLowerCase().includes(needle)).map(n=>n.id));
      const neighbors=new Set(edges.filter(e=>found.has(e.source)||found.has(e.target)).flatMap(e=>[e.source,e.target]));pool=pool.filter(n=>found.has(n.id)||neighbors.has(n.id));
    }
    if(f.type) {
      const typed=new Set(pool.filter(n=>n.type===f.type).map(n=>n.id));
      const related=new Set(edges.filter(e=>typed.has(e.source)||typed.has(e.target)).flatMap(e=>[e.source,e.target]));
      pool=pool.filter(n=>typed.has(n.id)||related.has(n.id));
    }
    const degree=new Map();
    for(const e of edges){degree.set(e.source,(degree.get(e.source)||0)+1);degree.set(e.target,(degree.get(e.target)||0)+1);}
    const priority=n=>(n.id===this.focusNode?100000:0)+(n.type===f.type?500:0)+(degree.get(n.id)||0)*2;
    pool.sort((a,b)=>priority(b)-priority(a)||a.label.localeCompare(b.label,'ko'));
    const nodes=pool.slice(0,this.limit),used=new Set(nodes.map(n=>n.id));
    return {nodes,total:pool.length,degree,edges:edges.filter(e=>used.has(e.source)&&used.has(e.target)&&(!f.type||nodes.some(n=>n.type===f.type&&(e.source===n.id||e.target===n.id))))};
  }
  draw() {
    const g=this.view();
    const years=[...new Set(this.graph.edges.flatMap(e=>[e.validFrom,e.validTo,...(e.evidence||[]).map(v=>v.date)]).filter(Boolean).map(d=>String(d).slice(0,4)).filter(v=>/^\d{4}$/.test(v)))].sort().reverse();
    const cfg=(key,label,values)=>`<label>${label}<select data-map-filter="${key}">${opts([['','전체'],...values],this.filters[key])}</select></label>`;
    const {nodes,edges}=g;
    if(this.sel && !((this.sel.kind==='node'?nodes:edges).some(item=>item.id===this.sel.id))) this.sel=null;
    this.innerHTML=`${this.reporterMode?this.reporterHead():''}<div class="map-ui"><div class="map-bar"><div class="map-counter">${icon('network',17)}<strong>관계 지도</strong><span>노드 ${nodes.length} · 관계 ${edges.length}</span></div>
      <div class="map-tools">${tool('zoom-out','축소','−')}<span class="zoom-label">${Math.round(this.zoom*100)}%</span>${tool('zoom-in','확대','+') }${tool('reset-view','화면 맞춤','target')}${tool('full',this.expanded?'전체 화면 닫기':'전체 화면',this.expanded?'close':'expand')}</div></div>
      <div class="map-controls"><form class="map-find" data-form="find">${icon('search',14)}<input name="q" type="search" aria-label="관계 지도 노드 검색" placeholder="노드 이름 또는 주제로 검색" value="${esc(this.query)}"><button aria-label="지도 검색" title="지도 검색">${icon('arrowright',14)}</button></form>
      ${button('filters','필터','sliders',`aria-expanded="${this.filterOpen}"`)}${button('list',this.list?'지도 보기':'목록 보기',this.list?'network':'file')}</div>
      ${this.filterOpen?`<div class="map-filters">${cfg('type','중심 노드 유형',Object.keys(nodeTypes).filter(k=>this.graph.nodes.some(n=>n.type===k)).map(t=>[t,typ(t)[0]]))}
      ${pagesMode?'':cfg('category','관계 범주',(this.graph.categories||[]).map((v,i)=>[String(i+1),v]))+cfg('period','관계 시점',[['current','현재 소속'],['past','과거·당시'],['event','사건·기록']])}
      ${cfg('rel','관계 유형',[...new Set(this.graph.edges.map(e=>e.type))].map(k=>[k,rel(k)]))}${cfg('year','발생 연도',years.map(y=>[y,y]))}${pagesMode?'':cfg('scope','공개 범위',[['public','공개 자료'],['internal','내부 취재']])}</div>`:''}
      <div class="map-notice" role="status">${esc(this.notice || (typeof this.graph.message==='string'?this.graph.message:''))}</div>
      ${!nodes.length?`<div class="map-empty">${icon('network',29)}<h3>표시할 관계가 없습니다</h3><p>열람 가능한 자료에서 조건에 맞는 관계를 확인하지 못했습니다.</p>${this.query||Object.values(this.filters).some(Boolean)?button('clear','검색·필터 초기화','history'):''}</div>`:this.list?this.listView(g):this.canvas(g)}
      ${nodes.length?`<div class="map-legend">${Object.keys(nodeTypes).filter(t=>nodes.some(n=>n.type===t)).map(t=>`<span><i class="key-${typ(t)[2]}" style="background:${typ(t)[1]}"></i>${typ(t)[0]}</span>`).join('')}<small>크기 · 현재 지도의 연결 수</small></div>`:''}
      ${this.sel?this.inspector(g):''}
      ${this.reporterMode?`<div class="line-legend">${Object.entries(connectionStyles).map(([k,v])=>`<span><i class="line-${k}"></i>${v}</span>`).join('')}</div>`:''}
      <div class="map-bottom">${button('more','관계 더 펼치기','plus',this.limit>=90||(!this.graph.truncated&&this.limit>=this.graph.nodes.length)?'disabled':'')}${this.limit>this.baseLimit||this.focusNode?button('less','관계 접기','history'):''}
      ${this.reporterMode?'':pagesMode?button('download','공개 JSON-LD','download'):`<a class="btn small" href="${esc(apiURL('graph/export.jsonld?'+this.params()))}" download>${icon('download',13)}공개 JSON-LD</a>${button('reviews','수정 제안·검토','edit')}`}</div><div class="map-collab"></div></div>${this.reporterMode?this.reporterHistory():''}`;
    if(this.review)this.reviewPanel().catch(err=>this.message(err.message));
  }
  reporterHead(){
    const p=this.graph.profile||{},f=this.reporterFilters;
    const reporters=this.graph.reporters||[];
    return `<section class="reporter-head"><form class="reporter-filters" data-form="reporter"><label>기자<select name="reporter" aria-label="취재 네트워크 기자">${opts([['',pagesMode?'전체 기자':'나의 네트워크'],...reporters.map(r=>[r.id,[r.name,r.department].filter(Boolean).join(' · ')])],this.reporter)}</select></label>
      <label>부서<input name="department" placeholder="전체" value="${esc(f.department)}"></label><label>연도<input name="year" type="number" min="1900" max="2100" placeholder="전체" value="${esc(f.year)}"></label><label>주제<input name="topic" placeholder="전체" value="${esc(f.topic)}"></label><label>기관<input name="institution" placeholder="전체" value="${esc(f.institution)}"></label>
      <label>관계<select name="style">${opts([['','전체'],...Object.entries(connectionStyles)],f.style)}</select></label><button class="btn" type="submit">조회</button>
      <details class="reporter-extra" ${f.from||f.to||f.field?'open':''}><summary>기간·전문 분야 상세 조건</summary><div><label>시작일<input type="date" name="from" value="${esc(f.from)}"></label><label>종료일<input type="date" name="to" value="${esc(f.to)}"></label><label>전문 분야<input name="field" value="${esc(f.field)}" placeholder="전체"></label></div></details></form>
      ${p.name?`<div class="reporter-profile"><span class="avatar">${icon('user',21)}</span><div><h2>${esc(p.name)}</h2><p>${esc([p.department,...(p.topics||[]).slice(0,4)].filter(Boolean).join(' · '))}</p></div></div>`:''}
      ${p.name?`<p class="reporter-basis">검색 범위 내 기사 ${esc(p.articleCount??0)}건 · 확인된 인터뷰 ${esc(p.confirmedCount??0)}건. ${esc(p.basis||'각 수치는 확인한 자료의 건수입니다.')}</p>`:!this.reporter?`<p class="reporter-basis">${pagesMode?'기자를 선택하면 해당 기자의 작성 기사와 기사 속 전문가를 볼 수 있습니다.':'본인과 연결된 취재 기록이 없으면 기자를 선택해 확인된 공개 자료를 탐색할 수 있습니다.'}</p>`:''}</section>`;
  }
  reporterHistory(){
    const p=this.graph.profile||{};if(!p.timeline?.length)return '';
    const grouping=(label,rows)=>rows?.length?`<details class="source-status"><summary>${label}</summary><p>${rows.map(r=>esc(r.label)+' '+esc(r.value)+'건').join(' · ')}</p></details>`:'';
    return `<section class="reporter-timeline"><h2>연결된 취재원</h2>${pagesMode?'':`<p class="reporter-basis">공동 공유 ${esc(p.sharedCount??0)}명 · 연결 요청 가능 ${esc(p.requestableCount??0)}명</p>`}
    ${(p.experts||[]).map(e=>`<button class="relation-line" type="button" data-map-act="reporter-expert" data-person-id="${esc(e.id)}"><strong>${esc(e.name)}</strong><span>${esc([e.org,'기사 '+(e.articleCount??0)+'건','인터뷰 '+(e.confirmedCount??0)+'건',e.lastDate].filter(Boolean).join(' · '))}</span></button>`).join('')}
    ${grouping('전문 분야별 근거',p.fields)}${grouping('기관별 취재원',p.organizations)}${grouping('연도별 근거',p.years)}</section>
    <section class="reporter-timeline"><h2>근거 자료 이력</h2>${p.timeline.map(t=>`<article class="archive-item"><small>${esc([t.date,t.topic,t.name,t.kind].filter(Boolean).join(' · '))}</small><strong>${link(t.url,t.title||'확인된 인터뷰 기록')}</strong></article>`).join('')}</section>`;
  }
  calcPositions({nodes,edges,degree}) {
    const center=nodes.find(n=>n.id===this.focusNode) || (this.reporterMode?nodes.find(n=>n.type==='Journalist'):null) || nodes.filter(n=>n.type==='Topic').sort((a,b)=>(degree.get(b.id)||0)-(degree.get(a.id)||0))[0] || nodes[0];
    if(!center)return;
    const near=new Set(edges.filter(e=>e.source===center.id||e.target===center.id).flatMap(e=>[e.source,e.target]));
    const remaining=nodes.filter(n=>n!==center).sort((a,b)=>Number(near.has(b.id))-Number(near.has(a.id))||(degree.get(b.id)||0)-(degree.get(a.id)||0));
    const inner=remaining.length<10?remaining.length:Math.min(this.small?5:7,remaining.length);
    const cx=this.small?215:450,cy=this.small?195:260;
    if(!this.positions.has(center.id))this.positions.set(center.id,{x:cx,y:cy});
    for(let i=0;i<remaining.length;i++){
      const node=remaining[i];if(this.positions.has(node.id))continue;
      const outer=i>=inner,ringIndex=outer?i-inner:i,count=outer?remaining.length-inner:inner;
      const angle=2*Math.PI*ringIndex/Math.max(count,1)-Math.PI/2+(outer?.19:0);
      const rx=this.small?(outer?165:remaining.length<10?142:80):(outer?354:remaining.length<10?245:168);
      const ry=this.small?(outer?154:remaining.length<10?126:69):(outer?205:remaining.length<10?147:111);
      this.positions.set(node.id,{x:cx+Math.cos(angle)*rx,y:cy+Math.sin(angle)*ry});
    }
  }
  canvas(g) {
    this.calcPositions(g);
    const selected=this.sel?.id;const edge=this.sel?.kind==='edge'?g.edges.find(e=>e.id===selected):null;
    const highlighted=new Set(edge?[edge.source,edge.target]:selected?[selected,...g.edges.filter(e=>e.source===selected||e.target===selected).flatMap(e=>[e.source,e.target])]:[]);
    const nodes=g.nodes.map(n=>{
      const p=this.positions.get(n.id),[label,color,shape]=typ(n.type),r=Math.min(14,7+Math.sqrt(g.degree.get(n.id)||0)*1.5)*(this.small?.75:1);
      const max=this.small?6:13,short=n.label.length>max?n.label.slice(0,max-1)+'…':n.label;
      return `<g class="map-node ${highlighted.has(n.id)?'highlight':''} ${n.id===selected?'selected':''}" data-node="${esc(n.id)}" role="button" aria-label="${esc(label+' '+n.label)}" tabindex="0" transform="translate(${p.x} ${p.y})"><title>${esc(label+' · '+n.label)}</title><circle class="halo" r="${r+5}"/><g class="shape" fill="${color}">${shapes(shape,r)}</g><text y="${r+17}">${esc(short)}</text></g>`;
    }).join('');
    const lines=g.edges.map(e=>{
      const on=e.id===selected||e.source===selected||e.target===selected;
      const style={confirmed:'confirmed',article:'mention',repeat:'repeated',older:'past'}[e.style]||'';
      return `<g class="map-edge ${on?'highlight':''} ${e.visibility!=='public'?'inside':''} ${style}" data-edge="${esc(e.id)}" tabindex="0" role="button" aria-label="${esc(rel(e.type)+' 근거')}"><title>${esc(rel(e.type))}</title><line class="edge-line" marker-end="url(#${this.uid}-arrow)"/>${style==='repeated'?'<line class="edge-gap"/>':''}<line class="edge-hit"/></g>`;
    }).join('');
    queueMicrotask(()=>this.transformNodes());
    return `<svg viewBox="${this.small?'0 0 430 390':'0 0 900 520'}" class="network-canvas" aria-label="방향성 취재 관계 지도" role="group"><defs><marker id="${this.uid}-arrow" viewBox="0 0 7 7" refX="6" refY="3.5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L7 3.5 L0 7 Z" fill="currentColor"/></marker></defs><g class="network-world">${lines}${nodes}</g></svg>`;
  }
  transformNodes() {
    const root=this.querySelector('.network-world');if(!root)return;
    const cx=this.small?215:450,cy=this.small?195:260;
    root.setAttribute('transform',`translate(${this.pan.x+cx} ${this.pan.y+cy}) scale(${this.zoom}) translate(${-cx} ${-cy})`);
    const links=new Map(this.graph.edges.map(e=>[e.id,e]));
    for(const el of root.querySelectorAll('[data-node]')) {const p=this.positions.get(el.dataset.node);if(p)el.setAttribute('transform',`translate(${p.x} ${p.y})`);}
    for(const el of root.querySelectorAll('[data-edge]')){
      const e=links.get(el.dataset.edge);if(!e)continue;const a=this.positions.get(e.source),b=this.positions.get(e.target);if(!a||!b)continue;
      const len=Math.hypot(b.x-a.x,b.y-a.y)||1,dx=(b.x-a.x)/len,dy=(b.y-a.y)/len;
      for(const line of el.querySelectorAll('line')) {
        for(const [k,v] of Object.entries({x1:a.x+dx*13,y1:a.y+dy*13,x2:b.x-dx*15,y2:b.y-dy*15}))line.setAttribute(k,v);
      }
    }
  }
  listView({nodes,edges}) {
    const label=id=>this.graph.nodes.find(n=>n.id===id)?.label || '';
    return `<div class="map-list"><h4>노드</h4><div class="map-chips">${nodes.map(n=>`<button type="button" data-node="${esc(n.id)}"><i class="key-${typ(n.type)[2]}" style="background:${typ(n.type)[1]}"></i>${esc(n.label)}</button>`).join('')}</div><h4>관계</h4>${edges.map(e=>`<button type="button" data-edge="${esc(e.id)}" class="relation-line"><span>${esc(label(e.source))} → ${esc(label(e.target))}</span><small>${esc(rel(e.type))}</small></button>`).join('')}</div>`;
  }
  inspector(g) {
    const {kind,id}=this.sel, data=(kind==='node'?g.nodes:g.edges).find(x=>x.id===id);if(!data)return '';
    const label=id=>this.graph.nodes.find(n=>n.id===id)?.label || '';
    const close=tool('unselect','선택 해제','close');
    if(kind==='node') {
      const p=data.properties||{}, nearby=g.edges.filter(e=>e.source===id||e.target===id);
      return `<section class="map-inspect" aria-label="노드 상세"><div class="inspect-heading"><div><small>${esc(typ(data.type)[0])}</small><h3>${esc(data.label)}</h3></div>${close}</div>
      <p>${esc([p.affiliation,p.position,Array.isArray(p.authors)?p.authors.join(', '):p.authors,p.publisher,p.date].filter(Boolean).join(' · '))}</p>
      ${p.summary?`<p>${esc(p.summary)}</p>`:''}${p.url||p.profileUrl?`<p>${link(p.url||p.profileUrl,p.profileUrl?'공식 프로필':'자료 원문')}</p>`:''}
      <div class="map-node-tools">${!pagesMode&&this.reporterMode&&p.expertId?`<button class="btn small" data-action="background" data-id="${esc(p.expertId)}">연구·기관 관계</button><button class="btn small" data-action="words-person" data-id="${esc(p.expertId)}">공개 발언</button>`:''}${!pagesMode&&p.recordId?`<button class="btn small" data-action="official-detail" data-id="${esc(p.recordId)}">공식 기록</button>`:''}${!pagesMode&&p.watchId?`<button class="btn small" data-action="words-person" data-id="${esc(p.watchId)}">WORDS WATCH</button>`:''}${button('focus','이 노드 중심으로','target')}${p.expertId?button('expert','전문가 상세','user'):''}</div>
      ${nearby.length?`<details><summary>연결된 관계 ${nearby.length}개</summary>${nearby.map(e=>`<button class="relation-line" data-edge="${esc(e.id)}"><span>${esc(label(e.source))} → ${esc(label(e.target))}</span><small>${esc(rel(e.type))}</small></button>`).join('')}</details>`:''}</section>`;
    }
    return `<section class="map-inspect" aria-label="관계 근거"><div class="inspect-heading"><div><small>${esc(rel(data.type))} · ${esc(visibilityName[data.visibility]||data.visibility)}</small><h3>${esc(label(data.source))} → ${esc(label(data.target))}</h3></div>${close}</div><p>${esc(data.description)}</p>
    <div class="evidence-meta">${esc([data.categoryLabel,statuses[data.status]||data.status,data.validFrom&&'시작 '+data.validFrom,data.validTo&&'종료 '+data.validTo,data.verifiedAt&&'확인 '+data.verifiedAt].filter(Boolean).join(' · '))}</div>
    ${this.reporterMode?`<div class="evidence-meta">${esc(connectionStyles[data.style]||'근거 기록')} · 근거 ${esc(data.count??data.evidence?.length??0)}건</div>`:''}
    ${(data.evidence||[]).map(ev=>`<div class="map-citation"><strong>${link(ev.url,ev.title||'근거 자료')}</strong><small>${esc([ev.kind,ev.date,ev.locator].filter(Boolean).join(' · '))}</small>${ev.excerpt?`<p>${esc(ev.excerpt)}</p>`:''}</div>`).join('')}
    ${this.reporterMode||pagesMode||data.readOnly?'':button('report','관계 수정 요청','edit')}</section>`;
  }
  select(kind,id){this.sel={kind,id};this.review=false;this.draw();const pane=this.querySelector('.map-inspect');if(pane){pane.tabIndex=-1;pane.focus({preventScroll:true});pane.scrollIntoView({block:'nearest'});}}
  message(text){this.notice=text;const el=this.querySelector('.map-notice');if(el)el.textContent=text;}
  scale(by){this.zoom=Math.min(2.8,Math.max(.5,this.zoom*by));this.transformNodes();const el=this.querySelector('.zoom-label');if(el)el.textContent=Math.round(this.zoom*100)+'%';}
  full(open){this.expanded=open;this.classList.toggle('full-map',open);document.body.classList.toggle('map-full-open',open);this.draw();this.querySelector('[data-map-act=full]')?.focus();}
  async click(event) {
    if(this.justDragged){this.justDragged=false;return;}
    const hit=event.target.closest('[data-node],[data-edge]');if(hit&&!event.target.closest('[data-map-act]')){this.select(hit.dataset.node?'node':'edge',hit.dataset.node||hit.dataset.edge);return;}
    const b=event.target.closest('[data-map-act]');if(!b)return;
    const key=b.dataset.mapAct;
    if(key==='download'){await downloadApi('graph/export.jsonld?'+this.params(),'source-map.jsonld');return;}
    if(key==='zoom-in'||key==='zoom-out'){this.scale(key==='zoom-in'?1.25:.8);return;}
    if(key==='filters'){this.filterOpen=!this.filterOpen;this.draw();return;}
    if(key==='list'){this.list=!this.list;this.draw();return;}
    if(key==='reset-view'){this.zoom=1;this.pan={x:0,y:0};this.positions.clear();this.draw();return;}
    if(key==='full'){this.full(!this.expanded);return;}
    if(key==='unselect'){this.sel=null;this.draw();return;}
    if(key==='focus' && this.sel?.kind==='node'){this.focusNode=this.sel.id;this.query='';this.limit=this.baseLimit;await this.load();return;}
    if(key==='more'||key==='less'||key==='clear'){
      if(key==='more')this.limit=Math.min(90,this.limit+20);
      else {this.limit=this.baseLimit;this.focusNode=this.dataset.focus||'';if(key==='clear'){this.filters={type:'',rel:'',year:'',scope:''};this.query='';}}
      await this.load();return;
    }
    if(key==='expert'){
      const n=this.graph.nodes.find(n=>n.id===this.sel?.id);if(n?.properties?.expertId)this.dispatchEvent(new CustomEvent('graph-expert',{bubbles:true,detail:{nodeId:n.id,id:n.properties.expertId,name:n.label,chatId:this.dataset.chat||n.properties.chatId||null}}));
      return;
    }
    if(key==='reporter-expert'){
      this.dispatchEvent(new CustomEvent('graph-expert',{bubbles:true,detail:{id:b.dataset.personId}}));return;
    }
    if(key==='reviews'){this.review=!this.review;this.draw();return;}
    if(key==='report'||key==='propose'){this.review=true;this.proposalForm(key==='report');return;}
    if(key==='review'){
      await api('graph/proposals/'+encodeURIComponent(b.dataset.id)+'/review',{decision:b.dataset.decision});await this.load();this.review=true;this.draw();return;
    }
    if(key==='reload')await this.load();
  }
  change(event) {
    const key=event.target.dataset.mapFilter;if(!key)return;
    this.filters[key]=event.target.value;this.positions.clear();this.sel=null;
    if(['period','category'].includes(key)&&!this.reporterMode){
      this.filters.rel='';this.filters.type='';this.load();return;
    }
    this.draw();
  }
  point(event,svg){const m=svg.getScreenCTM();if(!m)return{x:0,y:0};return new DOMPoint(event.clientX,event.clientY).matrixTransform(m.inverse());}
  down(event){
    if(event.button!==0)return;const svg=event.target.closest('.network-canvas');if(!svg)return;
    const el=event.target.closest('[data-node],[data-edge]'),id=el?.dataset.node;const p=this.point(event,svg);
    this.drag={svg,id,el,start:p,initial:{...(id?this.positions.get(id):this.pan)},moved:false,pointerId:event.pointerId};
  }
  move(event){
    const d=this.drag;if(!d||d.pointerId!==event.pointerId)return;const now=this.point(event,d.svg),dx=now.x-d.start.x,dy=now.y-d.start.y;
    if(!d.moved&&Math.hypot(dx,dy)<4)return;
    if(!d.moved){d.moved=true;d.svg.setPointerCapture(event.pointerId);}
    if(d.id)this.positions.set(d.id,{x:d.initial.x+dx/this.zoom,y:d.initial.y+dy/this.zoom});
    else this.pan={x:d.initial.x+dx,y:d.initial.y+dy};
    this.transformNodes();
  }
  up(event){if(!this.drag||this.drag.pointerId!==event.pointerId)return;this.justDragged=this.drag.moved;this.drag=null;if(this.justDragged)setTimeout(()=>this.justDragged=false,100);}
  async reviewPanel(){
    const el=this.querySelector('.map-collab');if(!el)return;
    el.innerHTML='<p class="muted">검토 목록을 불러오는 중…</p>';
    const {proposals=[]}=await api('graph/proposals');if(!el.isConnected)return;
    el.innerHTML=`<div class="inspect-heading"><h3>수정 제안·검토</h3>${this.graph.nodes.length>1?button('propose','관계 추가 제안','plus'):''}</div>
      ${proposals.length?proposals.map(p=>`<article class="proposal"><div><strong>${esc(rel(p.type))}</strong><small>${esc(statuses[p.status]||p.status)}</small></div><p>${esc(p.description)}</p><small>${esc([p.action==='remove'?'관계 수정·삭제 제안':'관계 추가 제안',p.createdBy,p.createdAt,p.reviewedAt&&'검토 '+p.reviewedAt].filter(Boolean).join(' · '))}</small><p>${link(p.url,p.title||'근거 자료')}</p>
      ${p.canReview && p.status==='pending'?`<div class="toolbar">${button('review','승인','check',`data-id="${esc(p.id)}" data-decision="approve"`)}${button('review','반려','close',`data-id="${esc(p.id)}" data-decision="reject"`)}</div>`:''}</article>`).join(''):'<p>등록된 수정 제안이 없습니다.</p>'}`;
  }
  proposalForm(report){
    const el=this.querySelector('.map-collab');if(!el)return;const e=report?this.graph.edges.find(e=>e.id===this.sel?.id):null;
    const pairs=this.graph.nodes.map(n=>[n.id,typ(n.type)[0]+' · '+n.label]);
    el.innerHTML=`<form class="map-proposal form-stack" data-form="proposal"><h3>${report?'관계 수정 요청':'근거를 첨부해 관계 제안'}</h3>
      <div class="map-pair"><label>출발 노드<select name="source">${opts(pairs,e?.source||this.sel?.id)}</select></label><label>도착 노드<select name="target">${opts(pairs,e?.target||pairs[1]?.[0])}</select></label></div>
      <label>관계 유형<select name="type">${opts(Object.entries(relations),e?.type||'RELATED_TO')}</select></label>
      <input type="hidden" name="action" value="${report?'remove':'add'}">${e?`<input type="hidden" name="edgeId" value="${esc(e.id)}">`:''}
      <label>${report?'수정 요청 사유':'관계 설명'}<textarea name="description" rows="2" maxlength="1200" required></textarea></label><label>출처 제목<input name="title" maxlength="300" required></label>
      <label>출처 URL<input type="url" name="url" required placeholder="https://"></label><label>근거 문구 또는 위치<input name="excerpt" maxlength="1200" required></label><label>자료 발행일<input name="date" type="date"></label>
      <div class="toolbar"><button class="btn dark" type="submit">검토 요청</button>${button('reviews','닫기','close')}</div></form>`;
    el.scrollIntoView({block:'nearest'});
  }
  async submit(event) {
    const form=event.target;if(!form.dataset.form)return;
    event.preventDefault();event.stopPropagation();
    const data=Object.fromEntries(new FormData(form));
    if(form.dataset.form==='find'){
      const q=data.q.trim();
      const exact=q&&this.graph.nodes.find(n=>n.label.toLocaleLowerCase()===q.toLocaleLowerCase());
      if(exact){this.focusNode=exact.id;this.query='';}else{this.focusNode='';this.query=q;}
      this.limit=this.baseLimit;this.filters={type:'',rel:'',year:'',scope:''};await this.load();
    }else if(form.dataset.form==='reporter'){
      if(data.from&&data.to&&data.from>data.to){this.message('시작일은 종료일보다 앞서야 합니다.');return;}
      this.reporter=data.reporter||'';
      for(const key of Object.keys(this.reporterFilters))this.reporterFilters[key]=data[key]?.trim()||'';
      this.focusNode='';this.query='';this.filters={type:'',rel:'',year:'',scope:''};this.limit=this.baseLimit;await this.load();
    }else{
      if(data.source===data.target){this.message('서로 다른 노드를 선택하세요.');return;}
      if(form.dataset.pending)return;form.dataset.pending='1';
      try{await api('graph/proposals',data);await this.reviewPanel();this.message('수정 제안을 검토 목록에 등록했습니다.');}
      finally{delete form.dataset.pending;}
    }
  }
}
customElements.define('source-map',SourceMap);
