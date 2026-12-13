// Render server-validated statements. All source strings are text, never HTML.
export function renderWords(data,{esc,external}){
  const rows=data.statements||[], byId=new Map(rows.map(s=>[s.id,s]));
  const watch=data.view==='watch', comparisons=data.comparisons||[];
  const btn=(action,id,label)=>`<button type="button" data-action="${action}" data-id="${esc(id)}">${esc(label)}</button>`;
  const tag=(s)=>btn('words-topic',s,s);
  const person=(r)=>btn('words-person',r.personId,r.name);
  const source=(r)=>external(r.url,esc(r.title)+' ↗');
  const metadata=(r)=>[r.affiliation,r.role].filter(Boolean).join(' · ')||'당시 소속 미확인';
  const record=(r)=>`<div class="ww-record">
      <div class="ww-meta">${esc(r.dateKind)} ${esc(r.date)} · ${esc(r.sourceType)}</div>
      <div class="ww-meta">${esc(metadata(r))}</div>
      <blockquote>${r.paraphrase?'요약 · '+esc(r.text):'“'+esc(r.text)+'”'}</blockquote>
      ${r.horizon?`<div class="ww-flag">${esc(r.horizon)} · ${esc(r.metric)} ${esc(r.value)}${esc(r.unit)}</div>`:''}
      <p>${esc(r.context)}</p>
      ${r.environment?`<p>당시 상황 · ${esc(r.environment)}</p>`:''}
      ${r.basis?`<p>분석 근거 · ${esc(r.basis)}</p>`:''}
      <div class="ww-link">${source(r)} ${r.inRadar&&r.identified?btn('open-radar',r.personId,'인용 편중과 대안 취재원') : ''}</div>
      <details><summary>출처와 표현 확인</summary>
        <p>${esc(r.locator)} · 확인일 ${esc(r.checkedAt||'미확인')}</p>
        <p>${esc(r.features.markers?.join(" · ")||r.features.specificity)} · ${r.features.statistics?'수치 표현 확인':'수치 표현 미확인'} · ${r.features.research?'자료·판례 등 언급':'근거 자료 언급 미확인'}</p>
        ${r.conditions?.length?`<p>조건 표현 · ${esc(r.conditions.join(' / '))}</p>`:''}
        ${r.identified?'':'<p>기사 범위에서만 식별되어 시점 간 비교에서 제외했습니다.</p>'}
      </details>
    </div>`;
  const heading=(r)=>`<div class="ww-head">${person(r)}<span>${esc(r.topic)}${r.clause?' · '+esc(r.clause):''}</span></div>`;
  const item=(r)=>`<article>${heading(r)}<small class="ww-flag">${esc(r.stance)}</small>${record(r)}</article>`;
  const paired=new Set();
  const compare=comparisons.map(c=>{
    const a=byId.get(c.before), b=byId.get(c.after);
    if(!a||!b)return '';
    paired.add(a.id);paired.add(b.id);
    return `<article>${heading(b)}
      <div class="ww-take"><b>${esc(c.category)}</b><p>${esc(c.reason)}</p>
      ${c.contextChanges?.length?`<p>함께 볼 차이 · ${esc(c.contextChanges.join(' / '))}</p>`:''}</div>
      <div class="ww-pair">${record(a)}${record(b)}</div></article>`;
  }).join('');
  const actions=(data.actions||[]).map(act=>`<div class="ww-action">
        <div class="ww-meta">${esc(act.date)} · ${esc(act.name)} · ${esc(act.label)}</div>
        ${source(act)} ${btn('official-detail',act.personId,'의원 기록')}
      </div>`).join('');
  const overlap=(entries,getLabel)=>entries.map(it=>`<div><b>${esc(getLabel(it))}</b>
    ${it.ids.map(k=>byId.get(k)).filter(Boolean).map(r=>`<div>${esc(r.name)} · ${source(r)}</div>`).join('')}</div>`).join('');
  const repeats=overlap(data.repeated||[],it=>it.text);
  const similar=overlap(data.similar||[],it=>it.terms.join(' · '));
  const groups=new Map();
  for(const r of rows){
    if(watch&&paired.has(r.id)) continue;
    const key=r.topic+' · '+(r.clause||'세부 조항 미확인');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(r);
  }
  const rest=Array.from(groups.values()).sort((a,b)=>b.length-a.length).map(list=>
    `<section class="ww-group">${list.map(item).join('')}</section>`).join('');
  const tabs=Array.from(new Set([...rows.map(r=>r.topic),...(data.issues||[])])).slice(0,8);
  return `<div class="ww">
    <p class="ww-meta">발언 ${rows.length}건${watch?' · 대조 '+comparisons.length+'쌍':''}</p>
    <div class="ww-tabs">${tabs.map(tag).join('')}</div>
    <p class="ww-info">${watch?'동일인과 발언 시점을 확인한 뒤 세부 쟁점과 전망 기간을 대조합니다.':'개별 발언에서 드러난 견해만 표시합니다. 조항별 의견으로 정책 전체에 대한 찬반을 추정하지 않습니다.'}</p>
    ${rows.length?'':`<p class="ww-info">${esc(data.message)}</p>`}
    ${watch&&rows.length&&!compare?'<p class="ww-info"><b>자료 부족</b> · 같은 사람과 쟁점에서 대조할 수 있는 발언이 두 건 이상 필요합니다.</p>':''}
    ${watch?compare:''}
    ${actions?`<details class="ww-actions" open><summary>관련 인물의 공식 활동 기록</summary>
      <p>발언과 활동 당시의 의안번호를 대조하세요. 발의 기록으로 표결이나 현행 조문에 대한 입장을 추정할 수 없습니다.</p>${actions}</details>`:''}
    ${watch&&compare&&rest?`<details><summary>추가 원문과 비교 보류 발언</summary>${rest}</details>`:rest}
    ${repeats||similar?`<details><summary>반복 문구와 비슷한 표현</summary><p>단어가 겹치는 인용문입니다. 같은 주장인지 원문에서 확인하세요.</p>${repeats}${similar}</details>`:''}
    <p class="ww-meta">인용문은 전체 인터뷰의 일부입니다. 보도일과 실제 발언일은 다를 수 있습니다.</p>
  </div>`;
}
