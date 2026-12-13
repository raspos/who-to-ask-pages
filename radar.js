import { pagesMode } from './transport.js?v=4b1cd0360921';

export function mountRadar(root, {api, esc, external, icon, searchAlternatives,initialId,initialDays,alternatives,contactLabels,focus}) {
  const filters={days:initialDays||7,q:'',source:'',group:'',topic:'',from:'',to:''};
  let overview, person, message='', sequence=0, refreshing=false;
  const count=v=>Number.isFinite(v)?v.toLocaleString('ko-KR'):'미확인';
  const displayTime=value=>{
    if(!value)return '미확인';
    const t=new Date(value);
    return Number.isNaN(t.valueOf())?String(value):new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'}).format(t);
  };
  const opt=(value, current)=>`<option value="${esc(value)}" ${current===value?'selected':''}>${esc(value)}</option>`;
  const rowList=(rows,fn,empty)=>rows?.length?rows.map(fn).join(''):`<p class="radar-empty">${esc(empty)}</p>`;
  const searchParams=extra=>new URLSearchParams(Object.entries({...filters,...extra}).filter(([,v])=>v!=='' && v!=null));
  const b=(action,label,extra='',cls='btn small')=>`<button type="button" class="${cls}" data-radar="${action}" ${extra}>${esc(label)}</button>`;
  const delta=n=>Number.isFinite(n)?(n>0?'+'+n:String(n))+'건':'미확인';
  const health={ok:'확인 완료',partial:'일부 확인',offline:'오프라인',error:'접근 실패',blocked:'접근 제한',disabled:'미연결',not_checked:'미확인',uncollected:'미수집',empty:'표본 없음',cached:'이전 확인 자료'};
  const kind={direct:'직접 인용',indirect:'간접 인용',analysis:'분석·전망',reprint:'재인용',report:'보고서',release:'보도자료',original:'원발 기사',syndicated:'전재',briefing:'브리핑',unknown:'원발 여부 미확인'};
  function header(){
    return `<div class="page-heading"><div><h1>코멘트 쏠림 레이더</h1><p>${pagesMode?'배포본에 포함된 공개 기사만 집계합니다.':'같은 주제를 다룬 기사에서 누구의 발언이 인용됐는지 원문으로 확인하세요.'}</p></div>
      ${person||pagesMode?'':b('refresh',refreshing?'확인 중…':'기사 범위 갱신',refreshing?'disabled':'','btn')}</div>`;
  }
  function controls(){
    const sources=Array.from(new Set([...(overview?.sources||[]).map(r=>r.source),...(overview?.outlets||[]).map(r=>r.name),filters.source].filter(Boolean)));
    const groups=Array.from(new Set((overview?.sources||[]).map(r=>r.group).filter(Boolean)));
    return `<form class="radar-filter" data-radar-form="filters">
      <div class="radar-period" role="group" aria-label="확인 기간">${[7,30,90,365].map(d=>b('days',`최근 ${d}일`,`data-days="${d}" aria-pressed="${d===filters.days&&!filters.from}"`)).join('')}</div>
      <div class="radar-fields"><label>전문가 이름<input name="q" maxlength="100" value="${esc(filters.q)}" placeholder="이름 검색"></label>
      <label>취재 주제<input name="topic" maxlength="100" value="${esc(filters.topic)}" placeholder="예: 통화정책"></label>
      <label>매체 유형<select name="group"><option value="">전체 유형</option>${groups.map(g=>opt(g,filters.group)).join('')}</select></label>
      <label>매체<select name="source"><option value="">전체 매체</option>${sources.map(s=>opt(s,filters.source)).join('')}</select></label>
      <button type="submit" class="btn dark">조회</button></div>
      <details class="source-status"><summary>기간 직접 지정</summary><div class="radar-fields dates"><label>시작일<input type="date" name="from" value="${esc(filters.from)}"></label><label>종료일<input type="date" name="to" value="${esc(filters.to)}"></label><button class="btn small" type="submit">기간 적용</button></div></details></form>`;
  }
  function chart(rows){
    if(!rows?.some(r=>r.articles>0))return '<p class="radar-empty">이 기간에 확인된 기사가 없습니다.</p>';
    const max=Math.max(...rows.map(r=>r.articles||0),1);
    return `<figure class="radar-chart"><div class="radar-bars" aria-hidden="true">${rows.map(r=>`<i style="height:${(Math.max(r.articles||0,0)/max*100).toFixed(2)}%" title="${esc(r.date)} · ${count(r.articles)}건"></i>`).join('')}</div>
      <figcaption><span>${esc(rows[0].date)}</span><span>최대 ${count(max)}건 / 일</span><span>${esc(rows.at(-1).date)}</span></figcaption></figure>
      <details class="source-status"><summary>날짜별 수치</summary><div class="radar-counts">${rows.filter(r=>r.articles||r.mentions).map(r=>`<p>${esc(r.date)} · 기사 ${count(r.articles)}건 · 발언 ${count(r.mentions)}건</p>`).join('')}</div></details>`;
  }
  function stats(items){
    return `<dl class="radar-stats">${items.map(([key,value])=>`<div><dt>${key}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  }
  function sourceCoverage(){
    return `<section class="radar-section"><h2>매체별 확인 범위</h2><p class="field-help">아래 수치는 각 매체의 최근 수집 회차 기준입니다. 위 기간 통계에는 이전에 검증한 기사도 포함됩니다.</p><p class="field-help">${esc(overview.coverageNote||'접근한 기사 원문을 기준으로 집계합니다.')}</p>
      ${rowList(overview.sources,r=>`<article class="radar-source"><div><strong>${esc(r.source)}</strong><small>${esc([health[r.status]||r.status,r.method].filter(Boolean).join(' · '))}</small></div>
      <div><span>확인한 원문 ${count(r.articleCount)}건 · ${r.articleCount>0?'추출 발언 '+count(r.mentionCount)+'건':'발언 집계 불가'}</span><small>${esc(r.scope||'')} · 최근 수집 ${esc(displayTime(r.checkedAt))}${r.checkedAt?' (한국시간)':''}</small></div>
      ${r.detail?`<p>${esc(r.detail)}</p>`:''}</article>`,'아직 매체별 수집 기록이 없습니다.')}</section>`;
  }
  function outletRows(rows){
    return rowList(rows,r=>`<div class="radar-metric"><span>${esc(r.name)}</span><span>기사 ${count(r.articles)}건 · 발언 ${count(r.mentions)}건</span></div>`,'이 조건에서 집계한 매체가 없습니다.');
  }
  function feed(){
    const s=overview.summary||{};
    const recurring=(overview.people||[]).filter(x=>x.identified&&x.articles>=2);
    return `<p class="meta-line">${esc(overview.from||'')} – ${esc(overview.to||'')} · 확인된 원문 기준</p>
      ${recurring.length?`<section class="source-status"><strong>여러 기사에서 발언이 확인된 취재원</strong>
        <p class="field-help">선택한 기간의 기사 2건 이상 · 이름순 · 원문과 대안 취재원을 함께 살펴보세요.</p>
        <div class="toolbar">${recurring.slice(0,16).map(r=>b('person',r.name+' · '+r.articles+'건',`data-id="${esc(r.id)}"`)).join('')}</div></section>`:
        overview.days<365?`<div class="toolbar">${b('days','최근 365일로 넓혀 반복 인용 살펴보기','data-days="365"')}</div>`:''}
      ${stats([['발언 확인 기사',count(s.articles)+'건'],['원발 확인 기사',count(s.independentArticles)+'건'],['서로 다른 발언',count(s.uniqueStatements)+'건'],['인용 확인 매체',count(s.outlets)+'곳']])}
      ${Number.isFinite(s.reviewedArticles)?`<p class="meta-line">선택 기간 확인 원문 ${count(s.reviewedArticles)}건 · 인용 유형별 수치는 인물 상세에서 확인할 수 있습니다.</p>`:''}
      <details class="source-status"><summary>분야별 인용 집중 · 동일인 확인 표본</summary>${(overview.fields||[]).map(x=>`<p>${esc(x.field)} · 기사 ${x.articles}건 · ${x.people}명 · ${x.outlets}개 매체 · 최다 인용 비중 ${count(x.leading)}%</p>`).join('')}</details>
      <section class="radar-section"><h2>기사 등장 추이</h2>${chart(overview.trend)}</section>
      <div class="radar-grid"><section class="radar-section"><h2>취재 주제별 발언 분포</h2>
      ${rowList(overview.topics,r=>`<div class="radar-metric"><div>${b('topic',r.name,`data-value="${esc(r.name)}"`,'radar-link')}<small>기사 ${count(r.articles)}건 · 전문가 ${count(r.experts)}명</small></div>
      <div>${Number.isFinite(r.leadingShare)?'최다 인용자 비중 '+esc(r.leadingShare)+'%':'비중 미확인'}<small>식별된 발언 ${count(r.identifiedMentions)}건 기준</small></div></div>`,'확인된 주제별 발언이 없습니다.')}</section>
      <section class="radar-section"><h2>매체별 인용 분포</h2>${outletRows(overview.outlets)}</section></div>
      <section class="radar-section"><h2>전문가별 기사와 발언</h2>${overview.people?.length?'<p class="field-help">이름순 · 전문가를 선택해 발언 근거와 취재 대안을 확인하세요.</p>':''}
      ${rowList(overview.people,r=>`<div class="radar-person"><button type="button" data-radar="person" data-id="${esc(r.id)}" class="person"><span class="avatar">${icon('user',18)}</span><span><strong>${esc(r.name)}</strong><small>${esc(r.affiliation||'소속 미확인')}</small></span></button>
      <div>${r.alert?'<span class="radar-alert">코멘트 집중도 높음</span>':''}<small>기사 ${count(r.articles)}건 · ${count(r.outlets)}개 매체</small></div></div>`,'이 조건에서 확인된 전문가가 없습니다.')}</section>
      ${overview.archiveExamples?.length?`<details class="source-status"><summary>선택한 기간 밖의 검증된 전문가 (${overview.archiveExamples.length}명)</summary>
        <div class="radar-history">${overview.archiveExamples.map(r=>`<div>${b('person',r.name,`data-id="${esc(r.id)}"`,'radar-link')} <small>${esc(r.affiliation)} · 최근 확인 ${esc(r.lastDate)}</small></div>`).join('')}</div></details>`:''}
      ${sourceCoverage()}
      ${filters.topic?alternativeForm('','',filters.topic):''}`;
  }
  function alternativeForm(id,name,topic){
    return `<form class="radar-section" data-radar-form="alternatives" data-id="${esc(id)}" data-name="${esc(name)}"><h2>다른 취재원 찾기</h2><div class="radar-fields alternatives">
      <label>취재 주제<input name="topic" required maxlength="180" value="${esc(topic)}" placeholder="대안 취재원을 찾을 주제"></label><button type="submit" class="btn dark">대안 전문가 검색</button></div></form>`;
  }
  function articleCard(r){
    return `<article class="archive-item"><small>${esc([r.date,r.source,kind[r.originType]||r.originType].filter(Boolean).join(' · '))}</small>
      <strong>${external(r.url,esc(r.title)+' '+icon('external',12))}</strong>${r.authors?.length?`<small>작성 ${esc(r.authors.join(' · '))}</small>`:''}${r.originUrl&&r.originUrl!==r.url?external(r.originUrl,'원발 기사 확인'):''}
      ${(r.quotes||[]).map(v=>`<blockquote>${esc(v.quote)}</blockquote><small>${esc([kind[v.kind]||v.kind,v.locator,[v.affiliationAtTime,v.positionAtTime].filter(Boolean).join(' '),(v.topics||[]).join(' · ')].filter(Boolean).join(' · '))}</small>`).join('')}</article>`;
  }
  function concentration(c){
    if(!c)return '<p class="field-help">동일인이 확인된 분야 표본이 부족합니다.</p>';
    const p=c.pattern,n=c.sample,d=c.diagnosis||{},min=c.minimum;
    const pct=v=>Number.isFinite(v)?v+'%':'자료 부족';
    const hhi=v=>Number.isFinite(v)?v.toFixed(3):'자료 부족';
    const dist=rows=>(rows||[]).map(r=>esc(r.name)+' '+pct(r.percent)).join(' · ')||'자료 부족';
    const cite=x=>`<article class="archive-item"><small>${esc([x.speechDate&&'발언일 '+x.speechDate,'보도일 '+x.date,x.source,x.org,kind[x.kind],...(x.topics||[])].filter(Boolean).join(' · '))}</small>
      <blockquote>${esc(x.quote)}</blockquote><strong>${external(x.url,esc(x.title)+' '+icon('external',12))}</strong></article>`;
    const comparison=r=>{
      const copy=r.category==='동일 발언 재인용';
      const method=copy?'중복 제외':r.local?'규칙 비교':'판단 보류';
      const metric=!copy&&Number.isFinite(r.similarity)?' · '+(r.model?'의미 유사도 ':'표현 유사도 ')+count(r.similarity):'';
      return `<details class="source-status"><summary>${esc(r.left.date)} → ${esc(r.right.date)} · ${method} · ${esc(r.category)}${metric}</summary>
        ${cite(r.left)}${cite(r.right)}<p>${esc(r.reason||'원문 검토 필요')}</p>
        ${[['공통점',r.common],['차이',r.difference],['새 정보',r.added]].filter(([,v])=>v).map(([label,v])=>`<p>${label} · ${esc(v)}</p>`).join('')}
        <small>${copy?'같은 문구 또는 출처를 독립 발언으로 중복 계산하지 않습니다.':r.local?'로컬 규칙으로 비교한 후보입니다. 원문에서 주장과 근거를 확인하세요.':'자료가 부족해 판정을 보류했습니다.'}</small></details>`;
    };
    const priority=r=>['비교 불가','자료 부족'].includes(r.category)?2:r.category==='동일 발언 재인용'?1:0;
    const pairs=[...(p.comparisons||[])].reverse().sort((a,b)=>priority(a)-priority(b));
    return `<section class="radar-section"><h2>${esc(c.field)} · 취재원 편중 지수</h2>
      <p class="meta-line">${esc(c.start)} – ${esc(c.end)} · 분야 기사 ${n.articles}건 · ${n.outlets}개 매체 · 동일인 확인 ${n.people}명</p>
      ${d.summary?`<p>${esc(d.summary)}</p>`:''}
      ${stats([['SCI · 잠정',c.score==null?'자료 부족':c.score+'점'],['기사 수 백분위',count(c.parts.frequency)],['분야 인용 비중',pct(c.parts.share)],['독립 발언 후보',p.independent+'건']])}
      <p class="field-help">${esc(c.version)} · ${esc(c.label)} · 기사 노출은 전문성이나 직접 인터뷰 횟수를 나타내지 않습니다.</p>
      ${d.summary?`<p>집중도 HHI · 기자 ${hhi(d.reporterHHI)} · 매체 ${hhi(d.outletHHI)} · 주제 ${hhi(d.topicHHI)}</p>
        <p class="field-help">1에 가까울수록 한 곳에 집중됩니다. 2건 미만이면 표시를 보류합니다.</p>`:''}
      <details class="source-status"><summary>기자·매체·주제 분포와 표본 기준</summary>
        <p>바이라인 확인 기사 ${count(d.bylinedArticles)} / ${c.articles}건 · ${dist(c.authors)}</p>
        <p>매체 ${c.outlets.length}곳 · ${dist(c.outlets)}</p>
        <p>주제 확인 인용 ${count(d.knownMentions)} / ${c.mentions}건 · ${dist(d.topics)}</p>
        <small>공동 작성 기사와 복수 주제 인용은 해당 기자와 주제에 각각 균등 배분합니다.</small>
        <p>같은 분야 기사 수 · ${c.cohort.map(r=>esc(r.name)+' '+r.articles+'건').join(' · ')}</p>
        <p>직전 기간 대비 ${pct(c.growth)} · 기사 제목 속 사건 단서 · ${dist(c.events)}</p>
        <p>최소 표본 · 분야 ${min.articles}건, ${min.people}명, 매체 ${min.outlets}곳, 바이라인 ${min.bylines}명, 해당 인물 ${min.individual}건, 비교 ${min.pairs}쌍</p></details>
      <h2>WORDS WATCH · 발언 비교</h2>
      <p>규칙 비교 ${p.localPairs??0}쌍 · 비교 가능 ${d.validPairs??p.valid} / ${d.comparisonPairs??(p.valid+p.unknown)}쌍 · 중복 ${p.copies}건 · 원점 미확인 ${p.unresolved}건</p>
      <p class="field-help">유사 주장 ${pct(p.repeated)} · 새 근거 ${pct(p.newData)} · 원론적 설명 ${pct(p.generic)} · 새 분석 ${pct(p.novel)} · 전망 수정 ${p.changes}건</p>
      ${(p.phrases||[]).map(r=>`<details class="source-status"><summary>겹친 표현 “${esc(r.text)}” · 기사 ${count(r.count)}건</summary>
        <small>다른 날짜의 직접 인용에서 조사를 정리해 대조한 표현입니다. 같은 주장인지 원문에서 확인하세요.</small>
        ${cite(r.left)}${cite(r.right)}</details>`).join('')}
      ${rowList(pairs.slice(0,3),comparison,'비교 가능한 발언이 없습니다.')}
      ${pairs.length>3?`<details class="source-status"><summary>발언 비교 ${pairs.length-3}건 더 보기</summary>${pairs.slice(3).map(comparison).join('')}</details>`:''}
      <p class="field-help">항목을 열면 두 기사의 발언과 원문을 볼 수 있습니다. 실제 취재 질문과 독립 인터뷰 여부는 확인되지 않았습니다.</p></section>`;
  }
  function altBlock(view){
    const desk=view.desk, people=desk?.alternatives||[];
    if(!desk)return '';
    return `<section class="radar-section" data-desk tabindex="-1"><h2>다른 관점으로 취재하기</h2>
      <p><strong>${esc(desk.fit.label)}</strong> · ${desk.fit.url?external(desk.fit.url,esc(desk.fit.title)):esc(desk.fit.title)}</p>
      <p class="field-help">${esc(desk.topic)} · 원문에서 관련 연구·업무와 공식 연락 경로를 확인한 후보입니다. 기사 수는 선택한 표본 기준입니다.</p>
      ${rowList(people,p=>`<article class="archive-item"><strong>${esc(p.name)} · ${esc(p.affiliation)} ${esc(p.position)}</strong>
        <small>${esc(p.angle)} · ${esc(p.matching.join(' · '))} · ${p.observed?'확인 기사 '+count(p.observed)+'건':'노출 미확인'}</small>
        <p>${external(p.alternativeProof.url,esc(p.alternativeProof.title)+' ↗')}</p>
        <p>${esc(p.alternativeProof.summary||'')}</p>
        <small>${p.contacts.map(c=>external(c.sourceUrl,esc((contactLabels[c.type]||'공식 연락처')+' '+c.value)+' ↗')).join(' · ')}</small>
        <details><summary>추천 취재 질문</summary><p>${esc(p.suggestedQuestion)}</p></details></article>`,'해당 분야의 연구와 공식 연락처를 함께 확인한 대안이 없습니다. 아래에서 취재 주제를 조정할 수 있습니다.')}
      ${people.length?b('reviewed',pagesMode?'이 주제로 취재원 검색':'대안 전문가 카드 열기','','btn dark'):''}</section>`;
  }
  function personView(){
    const p=person.person||{},w=person.weekly||{};
    return `${b('back','목록으로 돌아가기','','btn small')}<section class="radar-section"><div class="issue-title"><h2>${esc(p.name)}</h2>${w.alert?'<span class="radar-alert">코멘트 집중도 높음</span>':''}</div>
      <p>${esc(p.affiliation?'기사 당시 '+p.affiliation:'소속 미확인')}${p.identified===false?' · 동명이인 가능성 확인 필요':''}</p><p class="meta-line">최근 등장 ${esc(person.lastDate||'미확인')} · 최근 7일의 전주 대비 기사 수 ${esc(delta(w.comparable?w.delta:null))}</p>
      ${w.alert?`<p class="field-help">${esc(w.alert)} · ${esc(w.alertBasis)}</p>`:''}
      <div class="radar-table-wrap" tabindex="0" role="region" aria-label="기간별 기사와 발언 수. 가로로 이동할 수 있습니다."><table><caption class="sr-only">기간별 기사 등장 및 인용 유형</caption><thead><tr>${['기간','기사','매체','원발','서로 다른 발언','직접','간접','분석','재인용','보고서','브리핑','보도자료','확인 인터뷰'].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead>
      <tbody>${(person.windows||[]).map(r=>`<tr><th scope="row">${esc(r.days)}일<small> · 표본 ${r.coveredDays}일 / ${r.coveredArticles}건</small></th>${['articles','outlets','independentArticles','uniqueStatements','direct','indirect','analyses','reprints','reports','briefings','releases','confirmedInterviews'].map(k=>`<td>${count(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="field-help">${esc(person.coverageNote||'')}</p></section>
      <div class="toolbar">
        ${filters.days!==365||filters.from?b('year','이 인물의 최근 365일 분석'):''}
        ${(person.concentration?.fields||[]).length>1?person.concentration.fields.map(f=>b('field',f,`data-field="${esc(f)}" aria-pressed="${f===person.concentration.field}"`)).join(''):''}
        ${person.desk?.alternatives?.length?b('jump','대안 취재원 '+person.desk.alternatives.length+'명과 연락처 보기','','btn dark small'):''}</div>
      ${concentration(person.concentration)}
      ${altBlock(person)}
      <section class="radar-section"><h2>일별 기사 등장 추이</h2>${chart(person.trend)}</section>
      <div class="toolbar"><button type="button" class="btn small" data-action="words-person" data-id="${esc(p.id)}">WORDS WATCH</button><button type="button" class="btn small" data-action="words-topic" data-id="${esc(filters.topic||person.topics?.[0]?.name||'')}">ISSUE MAP</button></div>
      ${alternativeForm(p.id,p.name,filters.topic||person.desk?.topic||p.topics?.[0]||person.topics?.[0]?.name||'')}
      <div class="radar-grid"><section class="radar-section"><h2>발언 주제</h2>${rowList(person.topics,t=>`<p class="radar-metric">${esc(t.name)} <span>기사 ${count(t.articles)}건 · 발언 ${count(t.mentions)}건</span></p>`,'확인된 발언 주제가 없습니다.')}</section>
      <section class="radar-section"><h2>등장 매체</h2>${outletRows(person.outlets)}</section></div>
      <section class="radar-section"><h2>기사 원문과 발언</h2>${rowList(person.articles,articleCard,'이 기간의 확인 원문이 없습니다.')}</section>
      ${!person.articles?.length&&person.lastArticle?`<section class="radar-section"><h2>선택 기간 밖 최근 확인 기사</h2>${articleCard(person.lastArticle)}</section>`:''}`;
  }
  function render(){
    root.innerHTML=header()+`<p class="radar-progress" role="status" ${message?'':'hidden'}>${esc(message)}</p>`+
      (person?personView():controls()+(overview?feed():''));
  }
  async function load(id='',field=''){
    const ticket=++sequence;
    message='확인한 원문을 불러오고 있습니다…';render();
    try{
      const data=await api(id?'radar/person?'+searchParams({id,extended:1,field,focus:id===initialId?focus:''}):'radar?'+searchParams({}));
      if(ticket!==sequence||!root.isConnected)return;
      if(id)person=data;else{overview=data;person=null;}
      message='';render();
      if(id)root.scrollTop=0;
      if(alternatives&&id){alternatives=false;root.querySelector('[data-radar-form="alternatives"] input')?.focus();}
    }catch(error){if(ticket===sequence&&root.isConnected){message=error.message;render();}}
  }
  root.addEventListener('click',async event=>{
    const btn=event.target.closest('[data-radar]');if(!btn)return;
    const action=btn.dataset.radar;
    if(action==='jump'){
      const target=root.querySelector('[data-desk]');
      target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});return;
    }
    if(action==='field'&&person)return load(person.person.id,btn.dataset.field);
    if(action==='year'&&person){
      filters.days=365;filters.from='';filters.to='';overview=null;
      return load(person.person.id,person.concentration?.field);
    }
    if(action==='reviewed'&&person?.desk){
      const {days,source,group,topic,from,to}=filters;
      return searchAlternatives({personId:person.person.id,name:person.person.name,topic:person.desk.topic,
        days,scope:{days,source,group,topic,from,to},reviewedOnly:true});
    }
    if(action==='refresh'&&!pagesMode){
      if(refreshing)return;
      refreshing=true;message='공개 매체의 기사 원문을 확인하고 있습니다…';render();
      const publicTopic=overview?.topics?.find(row=>row.name===filters.topic)?.name||'';
      try {await api('radar/refresh','POST',{topic:publicTopic});await load();}
      catch(error){if(root.isConnected)message=error.message;}
      finally{refreshing=false;if(root.isConnected)render();}
    }
    if(action==='days'){filters.days=Number(btn.dataset.days);filters.from='';filters.to='';await load();}
    if(action==='topic'){filters.topic=btn.dataset.value;await load();}
    if(action==='person')await load(btn.dataset.id);
    if(action==='back'){person=null;message='';if(overview)render();else await load();}
  });
  root.addEventListener('submit',event=>{
    const form=event.target.closest('[data-radar-form]');if(!form)return;
    event.preventDefault();event.stopPropagation();
    const values=Object.fromEntries(new FormData(form));
    if(form.dataset.radarForm==='alternatives'){
      const {days,source,group,topic}=filters;
      const scope={days,source,group,topic,from:overview?.from||filters.from,to:overview?.to||filters.to};
      searchAlternatives({personId:form.dataset.id,name:form.dataset.name,topic:values.topic.trim(),days,scope});
      return;
    }
    if(Boolean(values.from)!==Boolean(values.to) || (values.from&&values.from>values.to)){
      message='시작일과 종료일을 순서에 맞게 모두 입력해 주세요.';
      const notice=root.querySelector('[role=status]');notice.textContent=message;notice.hidden=false;return;
    }
    Object.assign(filters,values);load();
  });
  load(initialId||'');
}
