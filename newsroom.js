import { pagesMode } from './transport.js?v=02d14d3aefc6';

// Keep only public topic choices and opaque event hashes for this open app.
const seen=new Map();
let interest='';
export function resetBriefing(){interest='';seen.clear();}
export async function briefing({api,showDialog,dialogHead,esc,external,act,attrs}){
  loadStyle();
  showDialog(dialogHead('관심 분야 알림','history')+`<div class="dialog-body form-stack" id="brief">
    <h2>우리는 왜 늘 같은 사람에게 전화할까?</h2>
    <div class="toolbar">${act('open-radar','1  인용 집중','target','btn small',attrs('media-woori-realestate-ham'))}
      ${act('demo-topic','2  연구자 탐색','search','btn small',attrs('재생에너지 변동성을 줄이는 에너지저장장치와 전력망 투자'))}
      ${act('record-graph','3  발의 관계','network','btn small',attrs('bill-2200562'))}
      ${act('demo-watch','4  전망 변화','history','btn small',attrs('김지연 경제성장률'))}
      ${act('db','5  뉴스룸 DB','db','btn small')}</div>
    <p class="field-help">뉴스룸 취재 경험은 가상 계정으로 별도 시연합니다.</p>
    <div class="nr-search"><input aria-label="관심 주제" placeholder="주제·인물·의안번호" maxlength="90" value="${esc(interest)}"><button class="btn dark">새로 확인</button></div>
    <small>수동 확인 · 현재 열린 앱에서 같은 검색어를 다시 확인하면 저장된 색인의 변경분이 표시됩니다.</small>
    <div id="events" role="status"></div></div>`,'detail-dialog');
  const root=document.querySelector('#brief'),input=root.querySelector('input'),out=root.querySelector('#events');
  let ticket=0;
  async function read(){
    const id=++ticket,q=input.value.trim();
    out.textContent='현재 열람 가능한 자료를 확인하고 있습니다.';
    try{
      const data=await api('briefing?topic='+encodeURIComponent(q));
      if(!out.isConnected||ticket!==id)return;
      interest=q;
      const prior=seen.get(q),updates=data.items.filter(x=>prior&&prior.get(x.key)!==x.version);
      seen.set(q,new Map(data.items.map(x=>[x.key,x.version])));
      const row=x=>`<article class="nr-card"><small>${esc(x.kind)}</small><p>${esc(x.title)}</p><div class="toolbar">${x.target?act(x.target,'근거 보기','file','btn small',attrs(x.value)):''}${x.url?external(x.url,'원문 ↗'):''}</div></article>`;
      out.innerHTML=`<p>${prior?'신규·변경 '+updates.length+'건':'첫 확인 · 비교 기준 저장'} · 전체 ${data.items.length}건</p>${updates.map(row).join('')}${data.items.filter(x=>!updates.includes(x)).map(row).join('')}`;
    }catch(e){out.textContent=e.message;}
  }
  root.querySelector('.nr-search button').onclick=read;
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)read();};
  await read();
}

// Panel state never leaves the local server unless a public query is explicitly approved.
const labels={mp:'국회의원',bill:'의안',committee:'위원회',agency:'기관',official:'공무원',staff:'보좌진',policy:'정책',law:'법령'};
const isPerson=k=>['mp','staff','official'].includes(k);
export function loadStyle(file='newsroom'){
  if(document.querySelector('link[data-feature="'+file+'"]'))return;
  const css=document.createElement('link');
  css.dataset.feature=file;css.rel='stylesheet';css.href='./'+file+'.css';document.head.append(css);
}
export async function detail(id,{api,showDialog,dialogHead,esc,external,act,attrs}){
  loadStyle();
  showDialog(dialogHead('공식 기록','file')+'<div class="dialog-body form-stack" id="record-details">자료를 확인하고 있습니다.</div>','detail-dialog');
  const el=document.querySelector('#record-details');
  try{
    const {record:r}=await api('assembly?id='+encodeURIComponent(id));
    if(!el.isConnected)return;
    const render=value=>Array.isArray(value)?value.map(render).join('<br>'):value&&typeof value==='object'?Object.entries(value).map(([k,v])=>esc(k)+' '+render(v)).join(' · '):/^https:\/\//.test(value)?external(value,'원문'):esc(value||'미확인');
    el.innerHTML=`<div><small>${esc(labels[r.kind]||r.kind)} · ${esc(r.number||r.status||'공식 공개자료')}</small><h2>${esc(r.name)}</h2></div>
    <p>${esc(r.summary)}</p><div class="toolbar">${external(r.url,'공식 출처 열기 ↗')}
    ${pagesMode?'':act('record-graph','관계 지도','network','btn small',attrs(r.id))}
    ${isPerson(r.kind)?act('words-person','WORDS WATCH','history','btn small',attrs(r.id)):''}</div>
    <div class="toolbar">${(r.sources||[]).filter(x=>x.url!==r.url).map(x=>external(x.url,x.label||"관련 원문")).join("")}</div>
    <dl class="official-fields">${Object.entries(r.fields||{}).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${render(v)}</dd></div>`).join('')}</dl>
    ${r.links?.length?`<h3>연결된 공식 기록</h3>${r.links.map(l=>`<div class="toolbar">${act('official-detail',l.label||l.type,'file','btn small',attrs(l.target))}${external(l.sourceUrl||r.url,'근거 ↗')}</div>`).join('')}`:''}
    <p class="field-help">최종 확인 ${esc(r.checkedAt)} · 표결, 질의와 발언은 해당 시점의 공식 기록을 기준으로 확인하세요. 공개되지 않은 정보는 추정하지 않습니다.</p>`;
  }catch(e){el.textContent=e.message;}
}
export async function mount(el,view,initial,{api,esc,external,act,attrs}){
  loadStyle();
  const official=view==='assembly',watch=view==='watch';
  const title=official?'인물·법안 탐색':watch?'WORDS WATCH':'ISSUE MAP';
  const intro=official?'인물과 의안, 법령, 정책의 근거를 확인하세요.':watch?'같은 인물의 발언을 시점과 조건에 따라 비교합니다.':'하나의 쟁점에 대한 발언과 조건을 출처별로 살펴봅니다.';
  const hint=official?'의원명, 법안명 또는 의안번호':watch?'인물명 또는 이슈를 입력하세요':'정책명이나 쟁점을 입력하세요';
  const quick=official?['노동조합','상법','국회의원','보좌진']:watch?['김지연 경제성장률','정규철 경제성장률','이용우 노란봉투법']:['노란봉투법 손해배상','상법 개정안','가계부채 규제'];
  const pid=initial?.person||'';
  el.innerHTML=`<div class="page-heading"><div><h1>${title}</h1><p>${intro}</p></div></div>
    <div class="nr-search"><input type="search" autocomplete="off" maxlength="200" aria-label="${hint}" placeholder="${hint}" value="${esc(initial?.q||'')}"><button class="btn dark" data-query>검색</button></div>
    <div class="toolbar nr-suggestions">${quick.map(q=>`<button class="btn small" data-example="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    ${official&&!pagesMode?`<details class="source-status"><summary>공식 사이트에서 추가 조회</summary><label class="check-label"><input type="checkbox">위 검색어가 공개 가능한 내용이며 외부 조회에 동의합니다.</label><button class="btn small" data-online>공개자료 조회</button></details>`:''}
    <div id="nr-results" aria-live="polite"></div>`;
  const input=el.querySelector('[type=search]'),results=el.querySelector('#nr-results');
  let count=0;
  async function query({person='',online=false}={}){
    const q=input.value.trim(),turn=++count;
    results.innerHTML='<p role="status" class="field-help">출처를 확인하고 있습니다…</p>';
    try{
      if(official){
        const consent=!!el.querySelector('[type=checkbox]')?.checked;
        if(online&&(!q||!consent))throw Error('공개 가능한 검색어와 외부 조회 동의를 확인하세요.');
        const d=online?await api('assembly/online','POST',{query:q,consent}):await api('assembly?q='+encodeURIComponent(q));
        if(turn!==count||!el.isConnected)return;
        results.innerHTML=`<p class="field-help">${esc(d.message)} · ${d.records.length}건 표시</p>
          ${d.records.map(r=>`<article class="nr-card"><small>${esc([labels[r.kind]||r.kind,r.number,r.status,r.checkedAt&&r.checkedAt+' 확인'].filter(Boolean).join(' · '))}</small>
            <button data-action="official-detail" ${attrs(r.id)} class="nr-title">${esc(r.name)}</button><p>${esc(r.summary)}</p>
            <div class="toolbar">${act('official-detail','상세 보기','file','btn small',attrs(r.id))}${pagesMode?'':act('record-graph','관계 지도','network','btn small',attrs(r.id))}${external(r.url,'공식 출처 ↗')}</div></article>`).join('')||'<p class="empty-text">검색 범위 안에서 일치하는 공식 기록을 확인하지 못했습니다.</p>'}`;
      }else{
        loadStyle('words-watch');
        const [{renderWords},d]=await Promise.all([import('./words-watch.js?v=02d14d3aefc6'),api('words?view='+view+'&q='+encodeURIComponent(q)+'&personId='+encodeURIComponent(person))]);
        if(turn!==count||!el.isConnected)return;
        const render=()=>{results.innerHTML=renderWords({...d,view},{esc,external});};
        render();
      }
    }catch(e){if(turn===count)results.textContent=e.message;}
  }
  input.oninput=()=>{if(official&&!pagesMode)el.querySelector('[type=checkbox]').checked=false;};
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();query();}};
  el.querySelector('[data-query]').onclick=()=>query();
  for(const b of el.querySelectorAll('[data-example]'))b.onclick=()=>{input.value=b.dataset.example;input.oninput();query();};
  if(official&&!pagesMode)el.querySelector('[data-online]').onclick=()=>query({online:true});
  await query({person:pid});
}
