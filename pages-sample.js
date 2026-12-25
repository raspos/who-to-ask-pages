import {loadSample, searchSample} from './pages-sample-data.js?v=3cdba3290ec1';

const count = n => Number.isFinite(n) ? n.toLocaleString('ko-KR', {maximumFractionDigits:2}) : '—';
const percent = n => Number.isFinite(n) ? count(n) + '%' : '—';
const periods = [[0,'질문 기준'],[-1,'전체 기간'],[7,'최근 7일'],[30,'최근 30일'],[90,'최근 90일'],[365,'최근 1년']];

export async function mountSample(root, {esc, external, query='', radar=false, inline=false, days=0, openSample, openProfile, linkedProfile}) {
  const term = String(query || '').trim();
  const span = periods.some(([n]) => n === Number(days)) ? Number(days) : 0;
  const section = document.createElement('section');
  section.className = 'radar-section article-evidence';
  section.setAttribute('aria-label','중앙일보 기사 자동 추출 후보');
  section.innerHTML = '<p class="field-help" role="status">중앙일보 기사에서 취재원 후보를 찾고 있습니다…</p>';
  root.replaceChildren(section);
  let result;
  try {
    const sample = await loadSample();
    if (section.parentNode !== root) return;
    result = searchSample(sample, term, span);
  } catch {
    section.innerHTML = '<p class="field-help" role="status">중앙일보 기사 후보 색인을 불러오지 못했습니다.</p><button class="btn small" type="button">다시 시도</button>';
    section.querySelector('button').onclick = () => openSample(term,radar,span);
    return;
  }
  const {groups, people, articles, quotes} = result;
  const title = radar ? '중앙일보 인용 분석' : '중앙일보 기사 속 전문가 후보';
  const mode = radar ? '취재원 후보 보기' : '인용 분석 보기';
  const switchButton = `<button class="btn small" type="button" data-sample="switch">${mode}</button>`;
  const pageSize = inline ? Math.min(result.requested||2,10) : radar ? 4 : 10;
  // A name can occur under multiple affiliations or roles. Keep the exact displayed group.
  const cards = [];
  let shown = 0;

  function filters() {
    return `<form class="radar-filter"><div class="radar-fields">
      <label>주제·이름·소속<input type="search" name="term" maxlength="180" placeholder="금리" value="${esc(term)}"></label>
      <label>기사 발행 기간<select name="span">${periods.map(([n,label]) =>
        `<option value="${n}"${n === span ? ' selected' : ''}>${n===0?(result.period?esc(result.period)+' · 질문에서':'자동 · 질문 기준'):label}</option>`).join('')}</select></label>
      <button type="submit" class="btn dark">조회</button>${switchButton}
    </div></form>`;
  }

  function source(item) {
    const valid = /^https:\/\/www\.joongang\.co\.kr\/article\/\d{5,12}$/.test(item.url);
    return `<div class="body-source">${esc(item.date)} · ${valid ? external(item.url,esc(item.title)+' ↗') : esc(item.title)}</div>`;
  }

  function profile(group) {
    const {name, org, role, items} = group;
    const topics = new Map();
    for (const item of items) {
      for (const tag of item.tags) topics.set(tag, (topics.get(tag) || 0) + 1);
    }
    const frequent = [...topics].sort((a,b) => b[1]-a[1]).slice(0,6);
    const recent = items.slice(0,5), older = items.slice(5);
    const article = item => `<li>${source(item)}<small>발언 후보 ${count(item.quotes)}건</small></li>`;
    return `<div class="dialog-body article-evidence">
      <div class="detail-person"><div><h2>${esc(name)}</h2>
        <p>기사 당시 · ${esc([org,role].filter(Boolean).join(' · ') || '소속·직책 미확인')}</p>
      </div></div>
      <p class="fields">자동 추출 · 확인 필요 · 기사 원문에서 발언자와 소속을 확인하세요.</p>
      ${linkedProfile?.(group) || ''}
      <section class="profile-section"><h3>검색 결과 내 인용 이력</h3>
        <p>기사 ${count(group.articles)}건 · 발언 후보 ${count(group.quotes)}건</p>
        <p class="meta-line">첫 기사 ${esc(items.at(-1).date)} · 최근 기사 ${esc(items[0].date)}</p>
        ${frequent.length ? `<p class="fields">주요 주제 · ${frequent.map(([tag,n])=>esc(tag)+' '+count(n)+'건').join(' · ')}</p>` : ''}
      </section>
      <section class="profile-section"><h3>관련 기사 · 최신순</h3>
        <ol class="evidence-list">${recent.map(article).join('')}</ol>
        ${older.length ? `<details class="source-status"><summary>이전 기사 ${count(older.length)}건 더 보기</summary>
          <ol class="evidence-list" start="${recent.length+1}">${older.map(article).join('')}</ol></details>` : ''}
      </section></div>`;
  }

  function card(group, compact=false) {
    const latest = group.best, others = group.items.filter(item=>item!==latest);
    const index = cards.push(group)-1;
    const profileButton = `type="button" data-sample="profile" data-card="${index}" aria-haspopup="dialog"`;
    return `<article class="expert-row">
      <div class="expert-top"><button class="person" ${profileButton} aria-label="${esc(group.name)} 상세 보기">
        <strong>${esc(group.name)}</strong><span aria-hidden="true">›</span></button>
        <span class="meta-line">${esc([group.org,group.role].filter(Boolean).join(' · '))} · 기사 ${count(group.articles)}건</span></div>
      ${latest?.tags.length ? `<div class="meta-line">${esc(latest.tags.slice(0,4).join(' · '))}</div>` : ''}
      <div class="hit-bottom">
        ${latest ? source(latest) : ''}
        <button ${profileButton} class="quick-link more-link" aria-label="${esc(group.name)} 더 보기">더 보기</button>
      </div>
      ${compact || !others.length ? '' : `<details class="source-status"><summary>다른 기사 ${count(others.length)}건</summary>${others.map(source).join('')}</details>`}
    </article>`;
  }

  function analysis() {
    const {citations, top5, hhi} = result;
    const metrics = [['중복 제외 인용',count(citations)],['전문가 후보',count(people)],['상위 5명 비중',percent(top5)],['HHI',count(hhi)]];
    const other = term && groups.length > 1
      ? groups.filter(g => g.articles < citations / people).slice(0,3) : [];
    return `<dl class="radar-stats">${metrics.map(([name,value]) =>
      `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
      ${other.length ? `<details class="source-status"><summary>같은 검색 결과에서 덜 인용된 후보</summary>
        <p>해당 기간에 후보당 평균보다 적은 기사에 등장했습니다. 관련성은 기사 원문에서 확인하세요.</p>
        ${other.map(g => card(g,true)).join('')}</details>` : ''}`;
  }

  function scope() {
    const {asOf, first, last, ok, total} = result;
    if(first>last)return '';
    return `<p class="field-help">${esc(first)} ~ ${esc(last)} · 공개 제목 중 본문 확보 ${count(ok)} / ${count(total)}건
      (${percent(total ? 100 * ok / total : null)})${ok < total || !total ? ' · 불완전한 표본' : ''} · 자료 기준 ${esc(asOf)}</p>
      <details class="source-status"><summary>집계 기준과 수집 시점</summary>
        <p>공개 기사에서 발언 위치와 인물 표기를 자동 대조했습니다. 검색은 기사 제목, 발언 주제, 이름과 당시 소속·직책을 사용합니다. 이름과 당시 소속·직책이 같으면 기사당 한 번 집계합니다. 후보 수는 실제 인원과 다를 수 있습니다.</p>
        ${radar ? '<p>인용 횟수는 전문성 평가와 무관합니다. HHI는 후보별 인용 비중(%)을 제곱해 더한 수치로 10,000에 가까울수록 소수에 집중됩니다.</p>' : ''}
      </details>`;
  }

  const clues = [...result.labels];
  if(result.period)clues.push(result.period+(inline && result.first<=result.last?' ('+result.first+' ~ '+result.last+')':''));
  if(result.byCount)clues.push('인용 기사 많은 순');
  if(result.partial)clues.push('일부 주제 일치 '+result.partial);
  if(result.first>result.last)clues.push('색인 범위 밖의 기간');
  section.innerHTML = `<h2>${title}</h2>${inline ? '' : filters()}
    ${clues.length?`<p class="meta-line" data-search-clues>검색 조건 · ${clues.map(esc).join(" · ")}</p>`:''}
    ${result.empty?'<p class="field-help">주제나 인물, 소속을 함께 입력해 주세요.</p>':''}
    <p class="meta-line" role="status">기사 ${count(articles)}건 · 후보 프로필 ${count(people)}개 · 발언 후보 ${count(quotes)}건</p>
    <p class="field-help">자동 추출 · 확인 필요 · 기사 원문에서 발언자와 소속을 확인하세요.</p>
    ${inline ? '' : scope()}${radar ? analysis() : ''}
    <div data-list>${groups.length ? '' : '<p class="radar-empty">해당 조건으로 찾은 전문가 후보가 없습니다.</p>'}</div>
    <div class="toolbar">${inline ? `<button type="button" class="btn small" data-sample="browse">후보 더 보기 · 조건 변경</button>${switchButton}`
      : '<button type="button" class="btn small" data-sample="more" hidden></button>'}</div>`;

  function append() {
    const batch = groups.slice(shown,shown+pageSize);
    section.querySelector('[data-list]').insertAdjacentHTML('beforeend',batch.map(g => card(g,inline)).join(''));
    shown += batch.length;
    if (!inline) {
      const more = section.querySelector('[data-sample="more"]');
      more.hidden = shown >= groups.length;
      more.textContent = `후보 더 보기 · ${count(shown)} / ${count(groups.length)}개`;
    }
  }
  append();
  const form = section.querySelector('form');
  const open = nextRadar => openSample(form ? form.elements.term.value.trim() : term, nextRadar,
    form ? Number(form.elements.span.value) : span);
  form?.addEventListener('submit',event => {
    event.preventDefault();
    event.stopPropagation();
    open(radar);
  });
  section.addEventListener('click',event => {
    const button = event.target.closest('[data-sample]');
    if (!button) return;
    event.stopPropagation();
    if (button.dataset.sample === 'profile') return openProfile(profile(cards[button.dataset.card]));
    if (button.dataset.sample === 'more') return append();
    open(button.dataset.sample === 'switch' && !radar);
  });
}
