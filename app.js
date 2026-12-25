import { icon } from './icons.js?v=e64eb99660e0';
import { apiURL, downloadApi, pagesMode, requestApi } from './transport.js?v=3cdba3290ec1';
import './graph.js?v=3cdba3290ec1';
// Enabled by the Pages builder only when an approved article sample is bundled.
const pagesSample = pagesMode;

const $ = (selector, parent = document) => parent.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeURL = value => {
  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
  } catch { return ''; }
};
const external = (value, content, cls = '') => {
  const url = safeURL(value);
  return url ? `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${content}</a>` : content;
};
const act = (action, label, symbol, cls = '', props = '') => `<button type="button" class="${cls}" data-action="${action}" ${props}>${symbol ? icon(symbol, 17) : ''}<span>${esc(label)}</span></button>`;
const ib = (action, label, symbol, props = '') => `<button type="button" data-action="${action}" class="icon-btn" title="${esc(label)}" aria-label="${esc(label)}" ${props}>${icon(symbol, 19)}</button>`;
const attrs = id => `data-id="${esc(id)}"`;
const day = value => String(value || '').slice(0, 10).replaceAll('-', '.');
const share = {shared:'공동 공유',request:'연결 요청',private:'개인 전용',sensitive:'민감 취재원'};
const privateLevels = {shared:'권한이 있는 뉴스룸 구성원이 열람합니다.',request:'다른 구성원은 담당 기자에게 소개를 요청할 수 있습니다.',private:'등록 기자만 열람할 수 있습니다.',sensitive:'등록 기자만 열람하며 공동 검색에서 제외합니다.'};
const contactLabels = {phone:'연구실 직통전화',office:'공식 업무 전화',extension:'내선번호',department:'부서 사무실',main:'기관 대표전화',press:'보도자료 문의전화',email:'업무용 이메일'};
const providerStatus = {skipped:'검색 생략',empty:'결과 없음',ok:'검색 완료',error:'연결 실패',disabled:'검색 생략',offline:'오프라인',cached:'이전 조회 결과'};
// Set to false to restore the full newsroom navigation and home shortcuts.
const presentationMode = true;
const hiddenView = view => (view === 'usage' && !state.session?.isAdmin) ||
  (presentationMode && ['briefing','diversity','experience'].includes(view));
const suggested = [
  ['education','교육','AI로 쓴 수행평가를 교사는 어떻게 판별할 수 있을까?'],
  ['briefcase','의료·정책','지역의사제가 지방 의료 공백 해소에 효과가 있을까?'],
  ['group','사회','청년 고립과 은둔이 늘어나는 이유는?'],
  ['economy','산업·경제','반도체 호황에도 내수가 부진한 이유는?']
];
const sourceOptions={archive:'중앙일보 기사',catalog:'전문가 자료집',academic:'학술 논문·연구기관',internal:pagesMode?'이 브라우저의 취재원':'뉴스룸 DB',linkedin:pagesMode?'LinkedIn 공개 프로필 색인':'LinkedIn 공개 프로필'};
const defaultSources=Object.keys(sourceOptions);
const filterNames = {expertType:'전문가 유형',region:'지역',years:'최근 활동 기간',hasContact:'공개 연락처 확인',joongang:'중앙일보 코멘트 이력',internal:'취재원 DB 등록'};
const expertTypes = ['대학 교수','연구기관 연구자','공공기관 전문가','현장 실무자','산업 전문가','시민사회 전문가','정책 전문가'];
const regions = ['국내','해외','서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주'];
const scopes = {owner:'나만 보기',department:'소속 부서',newsroom:'뉴스룸 전체'};
const names = {home:'새 취재',chat:'취재 대화',db:'취재원 DB',graph:'관계 지도',reporters:pagesMode?'기자 네트워크':'나의 취재 네트워크',...(!pagesMode?{diversity:'나의 취재원 분석',usage:'데이터 현황'}:{}),radar:'코멘트 쏠림 레이더',assembly:'인물·법안 탐색',issue:'ISSUE MAP',watch:'WORDS WATCH',saved:'저장한 전문가',history:'최근 취재 검색',settings:'설정'};
const state = {
  view:'home', session:null, chats:[], messages:[], chatId:null, experts:[], saved:[], favoriteReady:false,
  requests:[], busy:false, progress:'', controller:null, text:'', libraryQuery:'', filters:{}, sort:'new',
  searchMode:'quick', searchFilters:{}, searchSources:null, allowExternal:false, accounts:[], audit:[],
  menuOpen:false, scopeOpen:false, filtersOpen:false, modal:null, modalText:'', modalKind:'', loading:false,graphId:'',graphPerson:null,diversity:null,archiveReviews:[]
};
const screenSmall = matchMedia('(max-width: 800px)');
const systemDark = matchMedia('(prefers-color-scheme: dark)');
let timer;
let version = 0;
let dialogOpener;
let theme = 'system';
let pagesBoot = pagesMode ? 'loading' : 'ready';
let bootPercent = 0;
function updateBoot(step) {
  if (!pagesMode || pagesBoot !== 'loading') return;
  // Ten worker milestones, session restoration, then chats and saved experts.
  bootPercent = Math.max(bootPercent, Math.round(100 * step / 12));
  const label = $('[data-boot-percent]');
  if (label) label.textContent = bootPercent + '%';
}
const themeKey = pagesMode ? 'wta-theme:' + new URL('.', import.meta.url).pathname : 'wta-theme';
try { theme = localStorage.getItem(themeKey) || 'system'; } catch {}
function applyTheme() {
  const dark = theme === 'dark' || (theme === 'system' && systemDark.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name="theme-color"]').content = dark ? '#191a19' : '#ffffff';
}
function setTheme(value) {
  theme = value; try { localStorage.setItem(themeKey, value); } catch {}
  applyTheme(); header(); if(state.view === 'settings') main();
}
systemDark.addEventListener('change', () => { applyTheme(); header(); });
applyTheme();

async function api(path, method = 'GET', body) {
  const response = await requestApi(path, {
    ...(pagesMode && path === 'session' ? {onBootStep:updateBoot} : {}),
    method, credentials:'same-origin', headers: body === undefined ? {} : {'Content-Type':'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if(!response.ok) throw new Error(typeof data.error === 'string' ? data.error : data.message || '요청을 처리하지 못했습니다.');
  return data;
}
function notify(message) {
  const el = $('#toast');
  const dialog = $('#dialog');
  (dialog.open ? dialog : document.body).append(el);
  el.textContent = message; el.hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { el.hidden = true; }, 3800);
}
function brand() {
  return `<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`;
}
function isDark() { return document.documentElement.dataset.theme === 'dark'; }
function sidebar() {
  const nav = (key, label, glyph) => hiddenView(key) ? '' : act(key, label, glyph, 'nav-link' + (state.view === key ? ' active' : ''), state.view === key ? 'aria-current="page"' : '');
  $('#sidebar').innerHTML = `<div class="brand-row"><button type="button" data-action="home" class="brand">${brand()}<span><strong>누구한테 물어보지?</strong><small>WHO TO ASK <b>·</b> by databrew</small></span></button>${ib('toggle-side','사이드바 닫기','panel')}</div>
    <div class="side-scroll"><button type="button" data-action="home" class="new-button">${icon('edit',18)}<span>새 취재</span>${icon('plus',16)}</button>
    <nav class="side-nav" aria-label="취재 탐색">${nav('db','취재원 DB','db')}${nav('graph','관계 지도','network')}${nav('reporters',names.reporters,'group')}${nav('assembly',names.assembly,'file')+nav('issue',names.issue,'globe')+nav('watch',names.watch,'history')+nav('radar',names.radar,'target')+(pagesMode?'':nav('diversity',names.diversity,'group'))+(state.session?.isAdmin?nav('usage','데이터 현황','target'):'')}${nav('saved','저장한 전문가','bookmark')}${pagesMode?'':nav('briefing','관심 분야 알림','history')}</nav>
    <div class="recent"><div class="recent-title"><button type="button" data-action="history" ${state.view === 'history' ? 'aria-current="page"':''}>최근 취재 검색</button>${ib('history','최근 취재 검색 전체 보기','history')}</div>
    ${state.chats.length ? state.chats.slice(0,9).map(c => act('open-chat',c.title || '취재 대화','bubble','saved-chat' + (state.view === 'chat' && state.chatId === c.id ? ' selected' : ''),attrs(c.id))).join('') : '<p>아직 취재 기록이 없습니다.</p>'}</div></div>
    <div class="side-bottom">${nav('settings','설정','settings')}<button type="button" data-action="settings" class="account"><span class="account-icon">${icon('briefcase',18)}</span><span><strong>${esc(pagesMode ? '공개 검색' : state.session?.demo === false ? state.session.user?.newsroom || '뉴스룸' : '내 뉴스룸')}</strong><small>${esc(pagesMode ? '이 브라우저에 저장' : state.session?.demo === false ? state.session.user?.name || '뉴스룸 구성원' : '개인 워크스페이스')}</small></span>${icon('chevrons',15)}</button></div>`;
  syncSidebar();
}
function syncSidebar() {
  const hidden = screenSmall.matches ? !state.menuOpen : document.body.classList.contains('side-collapsed');
  $('#sidebar').inert = hidden;
  $('#sidebar').setAttribute('aria-hidden', String(hidden));
  document.body.classList.toggle('mobile-open', state.menuOpen && screenSmall.matches);
  $('#scrim').hidden = !state.menuOpen || !screenSmall.matches;
}
function header() {
  if(state.view==='home'){
    $('#header').innerHTML=`<div class="crumb">${ib('toggle-side','메뉴 열기','panel')}</div>`;
    return;
  }
  const crumb = state.view === 'chat' ? '검색 결과' : names[state.view];
  $('#header').innerHTML = `<div class="crumb ${state.view==='home'?'home-crumb':''}">${ib('toggle-side','사이드바 열기','panel')}<span class="crumb-icon">${icon('briefcase',15)}</span><span class="space-name">뉴스룸</span><span class="crumb-slash">/</span><strong>${esc(crumb)}</strong>
    ${state.view==='home'?'<span class="mobile-brand"><b>누구한테 물어보지?</b><small>WHO TO ASK · by databrew</small></span>':''}</div>${ib('theme-toggle',isDark() ? '라이트 모드로 변경' : '다크 모드로 변경',isDark()?'sun':'moon')}`;
}
screenSmall.addEventListener('change', () => { state.menuOpen = false; syncSidebar(); });
function composer(home) {
  const sources=state.searchSources;
  const scope=(!sources?'전체 검색':sources.length===1?sourceOptions[sources[0]]:sources.length+'개 자료원')+
    (Object.keys(state.searchFilters).length?' · 필터':'')+(state.allowExternal?' · 외부 포함':'');
  return `<div class="compose-wrap"><form class="composer" id="compose">
    <textarea id="prompt" rows="1" maxlength="1200" aria-label="취재 주제나 궁금한 점" placeholder="${home ? '취재 주제나 궁금한 점을 입력하세요.' : '추가로 궁금한 점을 입력하세요.'}" ${state.busy ? 'disabled' : ''}>${esc(state.text)}</textarea>
    <div class="compose-actions"><div class="scope-wrap"><button type="button" class="scope-trigger" data-action="scope" aria-label="검색 범위 · ${esc(scope)}" aria-haspopup="dialog">${icon('globe',15)}<span>${esc(scope)}</span>${icon('down',12)}</button>
    </div>
    <button class="send" type="submit" ${pagesBoot==='ready'?'':'disabled'} aria-label="${state.busy ? '검색 화면에서 중지' : '질문 보내기'}" title="${state.busy ? '검색 화면에서 중지':'질문 보내기'}">${icon(state.busy?'stop':'send',20)}</button></div></form></div>`;
}
function homeView() {
  const status = pagesBoot === 'loading' ? `공개 검색 자료 준비 중 · <strong data-boot-percent>${bootPercent}%</strong>` : pagesBoot === 'failed' ? '공개 검색 자료를 불러오지 못했습니다. ' + act('retry-pages','다시 시도','history','btn small') : '취재 기록은 이 브라우저에 저장됩니다.';
  return `<section class="home"><div class="home-content"><div class="hero-intro">
    <div class="wordmark">${brand()} WHO TO ASK</div>
    <h1>누구한테 물어보지?</h1>${pagesMode&&pagesBoot!=='ready'?`<p role="status">${status}</p>`:''}</div>
    ${composer(true)}
    <section class="suggestions" aria-label="예시 질문"><div class="suggest-grid">
    ${suggested.map(([glyph,tag,question],i)=>`<button type="button" class="suggest" data-action="suggest" data-index="${i}" ${pagesBoot==='ready'?'':'disabled'}><span class="suggest-icon">${icon(glyph,17)}</span><span class="suggest-copy"><span>${question}</span></span></button>`).join('')}
    </div></section></div></section>`;
}
function sourceBadge(e) {
  if(e.linkedIn) return e.linkedIn.cached?'LinkedIn · 공개 색인':'LinkedIn';
  if(e.origin==='archive') return '중앙일보 원문 확인';
  if(e.origin === 'catalog') return '검증 자료집';
  if(e.origin === 'internal') return pagesMode?'이 브라우저의 취재원 DB':'뉴스룸 DB';
  return '외부 검색';
}
function canonical(expert) {
  const fav = state.saved.some(e => e.id === expert.id);
  return {...expert,favorite:state.favoriteReady ? fav : expert.favorite || fav};
}
function allExperts() {
  const recent = state.messages.slice().reverse().flatMap(m => m.result?.experts || []);
  return state.view === 'chat' ? [...recent,...state.experts,...state.saved] : [...state.experts,...state.saved,...recent];
}
function byId(id) { const item = allExperts().find(e => e.id === id) || (state.graphPerson?.id===id ? state.graphPerson:null); return item && canonical(item); }
function fieldNames(e) { return Array.isArray(e.fields) ? e.fields.join(' · ') : String(e.fields || ''); }
function personMeta(e) {
  const confirmed = [e.affiliation, e.position].filter(Boolean).join(' · ');
  const past=e.joongang?.timeline?.[0];
  if(!confirmed&&past) return [past.affiliationAtTime,past.positionAtTime,past.date&&past.date.slice(0,4)+'년 기사 기준'].filter(Boolean).join(' · ');
  return confirmed || '현재 소속·직책 미확인';
}
function deskLine(e){
  const media=e.mediaHistory,d=media?.desk;
  if(pagesMode||!d)return '';
  const p=d.pattern,s=d.sample,example=d.example;
  const props=attrs(d.id)+` data-name="${esc(e.name)}" data-period="${Number(media.days)||365}" data-focus="${esc(d.topic)}"`;
  return `<section class="source-status"><strong>${media.weekly?.alert?'인용 집중 관찰':'인용 분석'} · ${esc(d.field)}</strong>
    <p>${esc(d.start)} – ${esc(d.end)} · 분야 기사 ${s.articles}건 중 ${d.articles}건 · 인용 ${d.mentions} / ${d.total}건 (${d.parts.share}%)</p>
    <p>독립 발언 후보 ${p.independent}건 · 중복 ${p.copies}건 제외 · 비교 가능 ${p.valid}쌍 · ${p.repeated==null?'반복률 판단 보류':'유사 주장 후보 '+p.repeated+'%'}</p>
    ${d.phrase?`<p>직접 인용에서 겹친 표현 · “${esc(d.phrase)}”</p>`:''}
    ${example?`<details><summary>발언 비교 · ${esc(example.category)}</summary><p>${esc(example.reason)}</p>
      ${[example.left,example.right].map(x=>`<p>${external(x.url,esc(x.date)+' 원문 ↗')} · ${esc(x.quote)}</p>`).join('')}
      <small>규칙 비교 · 기자 검토 필요</small></details>`:''}
    <div class="toolbar">${act('open-radar','기자·주제 편중과 발언 비교','target','btn small',props)}
      ${d.alternatives.length?act('desk-alternatives','대안 전문가 '+d.alternatives.length+'명 보기','search','btn dark small',props):act('alternatives','대안 전문가 찾기','search','btn small',props)}
      ${act('words-person','WORDS WATCH','history','btn small',props)}</div>
    ${d.alternatives.length?`<small>다른 관점 · ${d.alternatives.map(x=>esc(x.name)+' ('+esc(x.angle)+')').join(' · ')}</small>`:''}</section>`;
}
function alternativeLine(e){
  if(!e.alternativeProof||pagesMode)return '';
  return `<div class="source-status"><strong>${esc(e.angle)} · ${esc(e.matching.join(' · '))}</strong>
    <p>${(e.contacts||[]).filter(c=>c.sourceUrl&&contactLabels[c.type]).slice(0,2).map(c=>external(c.sourceUrl,esc((contactLabels[c.type]||'공식 연락처')+' '+c.value)+' ↗')).join(' · ')}</p>
    <details><summary>추천 취재 질문</summary><p>${esc(e.suggestedQuestion)}</p></details></div>`;
}
const attribution={direct:'직접 인용',indirect:'간접 인용',report:'보고서',reprint:'재인용',release:'보도자료',briefing:'공개 발언',unclassified:'인용 유형 미확인'};
const contactKinds={tel:'전화',sms:'문자',mailto:'이메일'};
function contactLinks(e){
  const actions=[];
  const found=new Set();
  for(const contact of e.contacts||[]){
    const href=contactHref(contact);
    if(!href)continue;
    const kind=href.split(':')[0];
    if(found.has(kind))continue;
    found.add(kind);
    actions.push(`<a class="quick-link" href="${esc(href)}" title="${esc(contactLabels[contact.type])}">${contactKinds[kind]}</a>`);
  }
  for(const kind of e.privateActions||[]){
    if(Object.hasOwn(contactKinds,kind))actions.push(act('private-contact',(found.has(kind)?'내부 ':'')+contactKinds[kind],'','quick-link',attrs(e.id)+` data-kind="${kind}"`));
  }
  const link=e.linkedInUrl||e.linkedIn?.url;
  if(safeURL(link))actions.push(external(link,'프로필 ↗','quick-link'));
  return actions.join('');
}
function profileRow(expert) {
  const e=canonical(expert), m=e.match||{}, ev=e.evidence?.[0]||{};
  const proof=m.quote||m.summary||m.title||ev.summary||e.reason||ev.title;
  const url=m.url||ev.url||e.linkedInUrl||e.profileUrl;
  const label=e.linkedIn?'LinkedIn':m.quote?'중앙일보':(e.evidence||[]).find(r=>r.url===url)?.publisher||ev.kind||sourceBadge(e);
  const checked=e.linkedIn?.foundAt||e.verifiedAt;
  return `<article class="expert-row compact-hit">
    <div class="hit-heading"><button data-action="detail" ${attrs(e.id)}>${esc(e.name)}</button>
      <span>${esc(personMeta(e))}</span>${e.linkedIn?'<small class="li-badge">LinkedIn</small>':''}</div>
    ${fieldNames(e)?`<div class="hit-fields">${esc(fieldNames(e))}</div>`:''}
    ${proof?`<p class="hit-proof">${m.quote&&m.attribution?`<small>${esc(attribution[m.attribution]||m.attribution)} 발췌 · </small>`:''}${esc(proof)}</p>`:''}
    <div class="hit-bottom"><span class="hit-source">${external(url,esc(e.linkedIn?(ev.publisher||'공개 색인'):label)+(url?' ↗':''))}${m.date?' · '+esc(day(m.date)):e.linkedIn&&checked?' · '+esc(day(checked))+' 확인':''}</span>
      <div class="hit-actions">${contactLinks(e)}${act('detail','더 보기','','quick-link more-link',attrs(e.id))}</div></div>
    </article>`;
}
function linkedInBlock(e){
  const p=e.linkedIn;if(!p)return '';
  return `<section class="profile-section"><h3>${external(e.linkedInUrl||p.url,'LinkedIn 공개 프로필 ↗')}</h3>
    <p class="meta-line">${esc([p.cached?'보관된 공개 색인':'공개 검색 결과',p.foundAt&&day(p.foundAt)+' 확인'].filter(Boolean).join(' · '))}</p>
    ${p.matchedTerms?.length?`<p>${esc(p.matchedTerms.join(' · '))}</p>`:''}</section>`;
}
function exposureLine(r){
  if(!r)return '';
  const scope=Number.isFinite(r.coveredOutlets)?`${esc(r.coveredOutlets)}개 매체 표본`:'확인한 기사 표본';
  const period=r.from&&r.to?`${esc(r.from)} – ${esc(r.to)}`:`최근 ${esc(r.days)}일`;
  if(r.status==='unknown'||r.articles==null)return `<p class="meta-line">${period} · ${scope}에서 매체 등장 이력 미확인</p>`;
  const comparison=typeof r.comparison==='string'&&r.comparison?`<p class="meta-line">${esc(r.comparison)}</p>`:'';
  return `<p class="meta-line">${period} · ${scope}에서 ${esc(r.outlets??0)}개 매체, 기사 ${esc(r.articles)}건 확인</p>${comparison}`;
}
const newsroomTools=()=>({api,esc,external,act,attrs,showDialog,dialogHead,option,notify});
function recordAnswer(r){
  if((r.mode!=='records'&&!r.officialRecords?.length)||pagesMode)return '';
  if(r.mediaPerson){
    if(r.mediaHistory?.desk)return deskLine({name:r.mediaName,mediaHistory:r.mediaHistory});
    const ref=attrs(r.mediaPerson)+` data-period="${Number(r.mediaDays)}"`;
    return `<div class="toolbar">${act('open-radar','인용 기사 확인','file','btn small',ref)}${act('words-person','말의 변화 확인','history','btn small',ref)}${act('alternatives','대안 전문가 찾기','search','btn small',ref)}</div>`;
  }
  const cards=(r.officialRecords||[]).map(v=>`<article class="expert-row"><div class="meta-line">${esc([v.number,v.status,v.checkedAt].filter(Boolean).join(' · '))}</div>
    <h2>${esc(v.name)}</h2><p class="reason">${esc(v.summary)}</p><div class="toolbar">${act('official-detail','공식 기록 보기','file','btn small',attrs(v.id))}${act('record-graph','관계 지도','network','btn small',attrs(v.id))}${external(v.url,'공식 원문 ↗')}</div></article>`).join('');
  const speech=(r.wordSamples||[]).map(s=>`<article class="expert-row"><strong>${esc(s.name)}</strong><p class="meta-line">${esc([s.dateKind,s.date,s.stance].filter(Boolean).join(' · '))}</p><p class="reason">${esc(s.text)}</p>${external(s.url,esc(s.title))}</article>`).join('');
  const more=r.wordsView?act('open-analysis',r.wordsView==='watch'?'시점별 발언 비교':'이슈별 발언 보기','history','btn',attrs(r.wordsQuery||'')+` data-view="${esc(r.wordsView)}" data-person="${esc(r.watchPerson)}"`):act('open-assembly','국회·정책 검색','file','btn',attrs(r.officialQuery||''));
  return cards+speech+`<div class="toolbar">${more}</div>`;
}
let titleId=0;
function titleSummary(result) {
  const data=result.titleSearch;
  if(!data)return '';
  const slot=`id="title-results-${data.id}" class="article-titles" aria-live="polite"`;
  if(data.pending)return `<div ${slot}><p class="search-note">중앙일보 기사 제목을 검색하고 있습니다…</p></div>`;
  if(data.error)return `<div ${slot}><p class="search-note">기사 제목 색인을 열지 못했습니다. ${act('retry-titles','다시 시도','','quick-link',attrs(data.id))}</p></div>`;
  if(!data.count)return '';
  const source=data.custom?'내 기기':'중앙일보';
  const total=Number(data.count).toLocaleString('ko-KR');
  const rows=data.rows||[];
  if(!rows.length)return `<div ${slot}><p class="search-note">${source} 기사 제목 ${total}건 중 일치하는 제목이 없습니다.</p></div>`;
  return `<div ${slot}><details class="source-status" ${pagesSample||result.experts?.length?'':'open'}>
    <summary>관련 기사 제목 · ${source} ${total}건 중 ${rows.length}건 보기</summary>
    <small>제목 검색 결과입니다. 전문가 발언은 원문에서 확인하세요.</small>
    ${rows.map(row=>`<p>${external(row.url,esc(row.title))} <small>${esc(row.date)}</small></p>`).join('')}
  </details></div>`;
}
async function findTitles(result,query) {
  const data=result.titleSearch={id:++titleId,pending:true};
  try{
    const index=await import('./local-articles.js?v=3cdba3290ec1');
    Object.assign(data,await index.search(result.articleQuery||query,8));
  }catch{data.error=true;}
  data.pending=false;
  const slot=$('#title-results-'+data.id);
  if(slot&&data===result.titleSearch)slot.outerHTML=titleSummary(result);
}
function resultView(result, turn) {
  const sources = Array.isArray(result.sources) ? result.sources : [];
  const leads = Array.isArray(result.webLeads) ? result.webLeads : [];
  const graphEvidence=Array.isArray(result.graphEvidence)?result.graphEvidence:[];
  const experts=result.experts||[];
  const notices=sources.filter(s=>['error','disabled','skipped'].includes(s.status)||s.status==='empty'&&result.appliedSources?.length===1||result.allowExternal&&/키 미설정|저장권 미확인/.test(s.detail));
  const metadata=result.articleLeads||[];
  const withBodies=(pagesSample||(!pagesMode&&state.session?.articleDesk))&&result.mode==='unified'&&result.appliedSources?.includes('archive');
  const message=withBodies&&result.message==='검색 범위에서 일치하는 전문가를 확인하지 못했습니다.'
    ? '검증된 추천 결과가 없습니다.' : result.message;
  return `<div class="result compact-results">
    ${message ? `<p class="result-message">${esc(message)}</p>` : ''}
    ${notices.map(s=>`<p class="search-note">${esc(s.name)} · ${esc(s.detail||providerStatus[s.status]||'결과 없음')}</p>`).join('')}
    ${withBodies?`<div data-body-turn="${turn}"></div>`:''}
    ${pagesMode?titleSummary(result):''}
    ${recordAnswer(result)}${experts.map(profileRow).join('')}
    ${result.linkedinSearchUrl&&result.appliedSources?.length===1?`<p class="search-note">${external(result.linkedinSearchUrl,'LinkedIn에서 직접 검색 ↗')}</p>`:''}
    ${metadata.length?`<details class="source-status"><summary>관련 기사 제목 · 발언 미확정</summary>${metadata.map(r=>`<p>${external(r.url,esc(r.title))} <small>${esc(r.date)}</small></p>`).join('')}</details>`:''}
    ${graphEvidence.length?`<div class="answer-evidence"><h3>관계 근거</h3>${graphEvidence.map(ev=>`<div class="map-citation"><strong>${external(ev.url,esc(ev.title||ev.kind||'근거 자료'))}</strong><small>${esc([ev.kind,ev.date,ev.locator].filter(Boolean).join(' · '))}</small>${ev.excerpt?`<p>${esc(ev.excerpt)}</p>`:''}</div>`).join('')}</div>`:''}
    ${result.plan?.reporterNetwork?act('reporters','기자 네트워크 보기','group','btn small'):''}
    ${result.deepEvidence?.length?`<details class="source-status"><summary>심층 탐색 · 연구 공동 저자와 발표 당시 소속</summary>${result.deepEvidence.map(row=>`<div class="map-citation"><strong>${external(row.url,esc(row.title))}</strong><small>${esc([experts.find(e=>e.id===row.expertId)?.name,day(row.date)].filter(Boolean).join(' · '))}</small>
    ${row.coauthors?.length?`<p>공동 저자 · ${esc(row.coauthors.join(', '))}</p>`:''}${row.affiliationsAtPublication?.length?`<p>발표 당시 소속 · ${esc(row.affiliationsAtPublication.join(', '))}</p>`:''}</div>`).join('')}</details>`:''}
    ${leads.length ? `<details class="source-status"><summary>추가 확인할 웹 검색 자료 (${leads.length})</summary><ul>${leads.map(l=>`<li>${external(l.url,esc(l.title))}</li>`).join('')}</ul></details>`:''}
    ${sources.length ? `<details class="source-status"><summary>검색 출처 및 연결 상태</summary><ul>${sources.map(s => `<li>${esc(typeof s === 'string' ? s : [s.name || s.provider || s.source,providerStatus[s.status] || s.status,typeof s.count==='number' && ['cached','ok'].includes(s.status) ? s.count+'건':'',s.detail].filter(Boolean).join(' · '))}</li>`).join('')}</ul>${result.linkedinSearchUrl&&result.appliedSources?.length>1?external(result.linkedinSearchUrl,'LinkedIn에서 직접 검색 ↗'):''}</details>` : ''}
    ${result.experts?.some(e=>e.origin!=='linkedin') ? `<div class="inline-map">${act('inline-map','관계 지도 보기','network','btn',`aria-expanded="false" data-turn="${esc(result.graphTurn||'')}" data-chat="${esc(result.graphChatId||state.chatId)}"`)}<div class="inline-map-slot"></div></div>`:''}</div>`;
}
function chatView() {
  return `<section class="conversation"><div class="thread-scroll" id="thread"><div class="thread-content">
    ${state.messages.map((m,i) => m.role === 'user' ? `<div class="user-wrap"><p class="user-message">${esc(m.text)}</p></div>` : m.result ? resultView(m.result,i) : `<div class="answer-text"><div class="answer-brand">${brand()}<strong>WHO TO ASK</strong></div><p>${esc(m.text)}</p></div>`).join('')}
    ${state.busy ? `<div class="progress" role="status"><div class="answer-brand">${brand()}<strong>WHO TO ASK</strong></div><p><i class="pulse"></i><span id="progress-text">${esc(state.progress)}</span></p></div>` : ''}</div></div>
    <div class="docked">${composer(false)}</div></section>`;
}
function emptyState(symbol, title, text, action, label) {
  return `<div class="empty-state"><div class="empty-icon">${icon(symbol,27)}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${action ? act(action,label,'plus','btn') : ''}</div>`;
}
function option(value, label, current) {
  return `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`;
}
function scopeDialog() {
  const f=state.searchFilters;
  state.modal={type:'scope'};
  showDialog(`${dialogHead('검색 범위','globe')}<form id="scope-form" class="dialog-body form-stack">
    <fieldset class="criteria-checks"><legend>검색 자료원 (복수 선택)</legend>
    <label class="check-label"><input type="checkbox" id="all-sources" ${(state.searchSources||defaultSources).length===Object.keys(sourceOptions).length?'checked':''}>전체 통합 검색</label>
    ${Object.entries(sourceOptions).map(([k,v])=>`<label class="check-label"><input type="checkbox" name="searchSource" value="${k}" ${(state.searchSources||defaultSources).includes(k)?'checked':''}>${esc(v)}</label>`).join('')}
    <label class="check-label"><input type="checkbox" name="allowExternal" ${state.allowExternal?'checked':''}>${pagesMode?'공개 주제어로 외부 학술 자료도 검색':'이번 질문을 외부 학술·프로필 검색 서비스에 전송'}</label>
    <small>${pagesMode?'선택하면 사전에 등록된 학술 주제어만 전송합니다. LinkedIn은 저장된 공개 프로필만 검색합니다.':'공개 가능한 검색어만 입력하세요. 대화 이력과 연락망은 전송하지 않습니다.'}</small></fieldset>
    <div class="pair-fields"><label>전문가 유형<select name="expertType">${option('','모든 유형',f.expertType||'')+expertTypes.map(t=>option(t,t,f.expertType)).join('')}</select></label>
    <label>지역<select name="region">${option('','모든 지역',f.region||'')+regions.map(r=>option(r,r,f.region)).join('')}</select></label></div>
    <label>최근 활동 기간<select name="years">${[['','전체 기간'],['1','최근 1년'],['3','최근 3년'],['5','최근 5년']].map(([k,v])=>option(k,v,String(f.years||''))).join('')}</select></label>
    <div class="criteria-checks">${['hasContact','joongang','internal'].map(k=>`<label class="check-label"><input type="checkbox" name="${k}" ${f[k]?'checked':''}>${filterNames[k]}</label>`).join('')}</div>
    <div class="form-actions">${act('reset-search-filters','필터 초기화','','btn')}<button class="btn dark" type="submit">적용</button></div></form>`,'form-dialog');
}
function searchFromTurn(button) {
  const index=Number(button.closest('[data-result-turn]')?.dataset.resultTurn);
  const result=state.messages[index]?.result;
  if(!result) return null;
  const query=state.messages.slice(0,index).reverse().find(m=>m.role==='user')?.text;
  if(!query) return null;
  return {query, issues:result.plan?.issues||[], filters:{...(result.appliedFilters||{})},searchSources:result.appliedSources||state.searchSources,allowExternal:result.allowExternal??state.allowExternal,searchMode:'quick'};
}
function issueDialog(request) {
  state.modal={type:'issues',request};
  showDialog(`${dialogHead('취재 쟁점 수정','edit')}<form class="dialog-body form-stack" id="issues-form"><p>${esc(request.query)}</p>
    <label>쟁점 <small>한 줄에 한 가지씩 입력하세요.</small><textarea rows="5" name="issues" maxlength="1000" required>${esc(request.issues.join('\n'))}</textarea></label>
    <div class="form-actions">${act('close','취소','','btn')}<button class="btn dark" type="submit">수정한 쟁점으로 검색</button></div></form>`,'form-dialog');
}
function norm(value) { return String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' '); }
function matchesDirectory(query, hay) {
  const words = norm(query).replace(/[?!.,#]/g,' ').trim().split(/\s+/).filter(Boolean);
  return words.every(word=>{
    if(hay.includes(word)) return true;
    if(/^(찾아줘|찾아주세요|찾고|싶어|알려줘|보여줘|추천해줘|관련|연구한|연구하는|연구했던|분야|소속|소속인|소속의|중에서|담당하는|전문가|취재원|전문가를|취재원을)$/.test(word)) return true;
    const stem = word.replace(/(에서|으로|이며|이고|에게|만의|의|이|가|와|과|을|를|만|인|은|는)$/,'');
    return stem.length>=2 && hay.includes(stem);
  });
}
function libraryRows() {
  const all = state.view === 'saved' ? state.saved : state.experts;
  const filtered = all.filter(e => {
    const hay = norm([e.name,e.affiliation,e.position,fieldNames(e),e.ownerName,e.reason,(e.tags || []).join(' '),...(e.evidence || []).map(x=>x.title)].join(' '));
    return matchesDirectory(state.libraryQuery,hay) && (!state.filters.affiliation || e.affiliation === state.filters.affiliation) &&
      (!state.filters.ownerName || e.ownerName === state.filters.ownerName) && (!state.filters.field || e.fields?.includes(state.filters.field));
  }).sort((a,b) => String(b[state.sort === 'contact' ? 'lastContact' : 'createdAt'] || '').localeCompare(String(a[state.sort === 'contact' ? 'lastContact' : 'createdAt'] || '')));
  if(!all.length) return state.view === 'saved' ? emptyState('bookmark','저장한 전문가가 없습니다','전문가 이름 옆의 북마크를 눌러 다시 살펴볼 전문가를 모으세요.','home','새 취재') : emptyState('db','등록된 취재원이 없습니다','검색 결과의 전문가 상세에서 취재원 DB에 등록하세요.','home','새 취재');
  if(!filtered.length) return emptyState('search','일치하는 취재원이 없습니다','검색어나 필터를 변경해 보세요.');
  if(state.view === 'saved') return `<div class="expert-list saved-list">${filtered.map(profileRow).join('')}</div>`;
  const columns = ['소속','전문 분야','연구실 전화',...(pagesMode?['공식 이메일']:['휴대전화','담당 기자','최근 취재일','공유 권한'])];
  const rows = filtered.map(e=>{
    const contact = type => (e.contacts || []).find(c=>c.type===type)?.value || '미확인';
    const details = pagesMode ? [contact('email')] : [e.mobile,e.ownerName,day(e.lastContact),share[e.sharing]];
    const values = [e.affiliation || '미확인',fieldNames(e),contact('phone'),...details];
    return `<tr><th scope="row"><button class="name-cell" data-action="detail" ${attrs(e.id)}>${esc(e.name)}</button></th>${values.map(v=>'<td>'+esc(v||'—')+'</td>').join('')}</tr>`;
  });
  return `<div class="table-scroll"><table><thead><tr>${['이름',...columns].map(s=>'<th scope="col">'+s+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function libraryView() {
  const db = state.view === 'db', all = db ? state.experts : state.saved;
  const select = (key,label,values) => `<label>${label}<select data-filter="${key}">${option('','전체',state.filters[key])}${[...new Set(values.filter(Boolean))].sort().map(v=>option(v,v,state.filters[key])).join('')}</select></label>`;
  return `<section class="page"><div class="page-heading"><div><h1>${names[state.view]}</h1><p>${db?(pagesMode?'이 브라우저에 저장한 전문가와 공개 연락처입니다.':'뉴스룸에서 함께 관리하는 전문가와 연락처입니다.'):'다시 찾아볼 전문가를 모았습니다.'}</p></div>
    ${db ? `<div class="toolbar">${act('archive-import',pagesMode?'기사 코멘트 추출':'중앙일보 원문 등록','file','btn')}${!state.session?.encryptedNewsroom||state.session.canImportContacts?act('import',state.session?.canImportContacts?'연락망 가져오기':'가져오기','upload','btn'):''}${state.session?.encryptedNewsroom?'':pagesMode?act('download-csv','내보내기','download','btn'):`<a class="btn" href="${esc(apiURL('experts/export.csv'))}" download>${icon('download',16)}내보내기</a>`}</div>` : ''}</div>
    <div class="list-tools"><label class="search-field">${icon('search',16)}<input type="search" id="library-query" placeholder="이름, 소속, 전문 분야 검색" aria-label="취재원 검색" value="${esc(state.libraryQuery)}"></label>
    ${act('filters','필터','sliders','btn',`aria-expanded="${state.filtersOpen}"`)}
    ${pagesMode?'':`<select id="sort" aria-label="정렬">${option('new','최근 등록순',state.sort)}${option('contact','최근 취재순',state.sort)}</select>`}</div>
    ${state.filtersOpen?`<div class="filters">${select('affiliation','소속',all.map(e=>e.affiliation))}${select('field','전문 분야',all.flatMap(e=>e.fields || []))}${pagesMode?'':select('ownerName','담당 기자',all.map(e=>e.ownerName))}</div>`:''}
    <div id="library-rows">${libraryRows()}</div></section>`;
}
function historyView() {
  return `<section class="page narrow"><div class="page-heading"><div><h1>최근 취재 검색</h1><p>이전 대화에서 취재를 이어갈 수 있습니다.</p></div></div>${state.chats.length ? `<div class="history-list">${state.chats.map(c=>`<button type="button" data-action="open-chat" ${attrs(c.id)}>${icon('bubble')}<span>${esc(c.title || '취재 대화')}</span><small>${esc(day(c.updatedAt))}</small>${icon('chevron',14)}</button>`).join('')}</div>` : emptyState('history','아직 취재 기록이 없습니다','첫 질문을 입력하면 이곳에서 대화를 다시 열 수 있습니다.','home','새 취재')}</section>`;
}
function settingsView() {
  const s = state.session;
  const appearance = `<section class="setting-block"><h2>화면</h2><div class="setting-row"><div><strong>테마</strong></div><div class="segmented">${[['system','시스템','monitor'],['light','라이트','sun'],['dark','다크','moon']].map(([v,n,i])=>act('set-theme',n,i,theme===v?'selected':'',`data-theme-value="${v}" aria-pressed="${theme===v}"`)).join('')}</div></div></section>`;
  const start = '<section class="page narrow"><div class="page-heading"><div><h1>설정</h1><p>좋은 기사는 좋은 취재원에서 시작된다.</p></div></div>' + appearance;
  if(pagesMode) return start + `<section class="setting-block" id="local-index"></section><section class="setting-block"><h2>공개 검색</h2><div class="account-detail"><div class="account-icon">${icon('briefcase',21)}</div><div><strong>브라우저 워크스페이스</strong><p>대화와 저장한 전문가는 이 브라우저에 보관합니다. 사이트 데이터를 지우면 함께 삭제됩니다.</p></div></div><p class="note">공용 기기에서는 비공개 정보나 개인 연락처를 입력하지 마세요.</p></section></section>`;
  return start + `
    <section class="setting-block"><h2>뉴스룸 계정</h2><div class="account-detail"><div class="account-icon">${icon('briefcase',21)}</div><div><strong>${esc(s?.demo === false ? s.user?.newsroom || '뉴스룸' : '개인 워크스페이스')}</strong><p>${esc(s?.demo === false ? s.user.name : '현재 브라우저에서 취재원 DB를 사용합니다.')}</p></div></div>
    ${s?.demo === false ? act('logout','로그아웃','','btn') : '<form id="login"><label>뉴스룸 접속 토큰<input type="password" name="token" required autocomplete="off" placeholder="관리자가 발급한 토큰"></label><button type="submit" class="btn dark">로그인</button></form>'}</section>
    ${s?.isAdmin?act('usage','데이터 현황','db','btn'):''}
    ${s?.isAdmin?adminSettings():''}
    <section class="setting-block"><h2>취재원 공유</h2>${Object.entries(share).map(([key,label])=>`<div class="permission-line"><strong>${label}</strong><p>${privateLevels[key]}</p></div>`).join('')}
    ${!s?.privateDataEnabled ? '<p class="note">현재 워크스페이스에서는 비공개 휴대전화 번호와 내부 메모 입력이 제한됩니다.</p>':''}</section>
    ${s?.demo === false ? `<section class="setting-block"><h2>뉴스룸 연결 요청</h2>${requestRows()}</section>`:''}
    <section class="setting-block"><h2>중앙일보 원문 검토</h2>${archiveReviews()}</section>
    ${!presentationMode && s?.isAdmin && state.diversity?`<section class="setting-block"><h2>뉴스룸 취재원 다양성</h2><p class="field-help">${esc(state.diversity.basis)}</p>${[['조직 집계',state.diversity.metrics],['전문 분야',state.diversity.fields],['소속 기관',state.diversity.organizations]].filter(([,rows])=>rows?.length).map(([label,rows])=>`<details class="source-status"><summary>${label}</summary>${rows.map(r=>`<p>${esc(r.label)} · ${esc(r.value)}</p>`).join('')}</details>`).join('')}</section>`:''}</section>`;
}
function adminSettings(){
  return `<section class="setting-block"><h2>기자 계정 관리</h2><p class="field-help">현재 뉴스룸 · ${esc(state.session?.user?.newsroom)} · SSO 미연동</p>
    ${state.accounts.map(a=>`<article class="admin-row"><div><strong>${esc(a.name)}</strong><small>${esc([a.department||'부서 미지정',a.role==='admin'?'관리자':'기자',a.active?'사용 중':'비활성'].join(' · '))}</small></div>${act('manage-account','수정','edit','btn small',attrs(a.id))}</article>`).join('')}
    ${act('manage-account','기자 계정 등록','plus','btn')}
    <details class="source-status"><summary>공유 연락처 열람·수정 감사 기록</summary>${state.audit.length?state.audit.map(row=>`<p>${esc([row.occurredAt,row.member,row.action,row.expertName].filter(Boolean).join(' · '))}</p>`).join(''):'<p>열람할 기록이 없습니다.</p>'}</details></section>`;
}
function accountForm(id){
  if(!state.session?.isAdmin)return;
  const a=state.accounts.find(row=>row.id===id);
  state.modal={type:'account',id};
  showDialog(`${dialogHead(a?'기자 계정 수정':'기자 계정 등록','group')}<form class="dialog-body form-stack" id="account-form" ${attrs(id||'')}>
    <label>기자 ID<input name="accountId" maxlength="80" required value="${esc(a?.id)}" ${a?'readonly':''} autocomplete="off"></label>
    <label>기자 이름<input name="name" maxlength="100" required value="${esc(a?.name)}"></label><label>소속 부서<input name="department" maxlength="80" value="${esc(a?.department)}"></label>
    <label>권한<select name="role">${option('reporter','기자',a?.role||'reporter')+option('admin','관리자',a?.role)}</select></label>
    ${state.session.encryptedNewsroom?`<label class="check-label"><input type="checkbox" name="canImport" ${a?.canImport?'checked':''}>기자에게 연락망 가져오기 허용</label><p class="field-help">관리자는 기본적으로 가져올 수 있습니다. 부여한 권한은 다시 로그인하면 메뉴에 표시됩니다.</p>`:''}
    ${a?`<label class="check-label"><input type="checkbox" name="active" ${a.active?'checked':''}>계정 활성화</label>`:''}
    <div class="form-actions">${act('close','취소','','btn')}<button class="btn dark" type="submit">${a?'변경 저장':'계정 등록'}</button></div></form>`,'form-dialog');
}
function archiveReviews(){
  if(!state.archiveReviews.length)return '<p class="muted">검토할 기사 원문이 없습니다.</p>';
  return state.archiveReviews.map(r=>`<article class="archive-item"><small>${esc([{pending:'검토 대기',approved:'승인',rejected:'반려'}[r.status]||r.status,r.byline,day(r.date)].filter(Boolean).join(' · '))}</small><strong>${external(r.url,esc(r.title)+' '+icon('external',12))}</strong>
    ${(r.mentions||[]).map(m=>`<p>${esc(m.name)} · ${esc(m.kind)}</p>${m.quote?`<blockquote>${esc(m.quote)}</blockquote>`:''}`).join('')}
    ${r.canReview?`<div class="toolbar">${['approve','reject'].map(v=>act('archive-review',v==='approve'?'원문 대조 후 승인':'반려',v==='approve'?'check':'close','btn small',attrs(r.id)+` data-decision="${v}"`)).join('')}</div>`:''}</article>`).join('');
}
function requestRows(){
  if(!state.requests.length)return '<p class="muted">아직 주고받은 연결 요청이 없습니다.</p>';
  const labels={pending:'응답 대기',shared:'연락처 공유 승인',introduced:'직접 소개',forwarded:'연락 요청 전달',declined:'요청 거절'};
  return state.requests.map(r=>`<article class="request-row"><div><strong>${esc(r.name)}</strong><small>${r.direction==='received'?'받은 요청':'보낸 요청'} · ${esc(labels[r.status]||r.status)}</small></div><p>${esc(r.topic)} · ${esc(r.purpose)}</p><small>${esc([r.requester,r.channel,day(r.createdAt)].filter(Boolean).join(' · '))}</small>
    ${r.canCall?`<div class="toolbar">${['tel','sms'].map(k=>act('intro-contact',contactKinds[k],'','quick-link',attrs(r.id)+` data-kind="${k}"`)).join('')}</div>`:''}
    ${r.direction==='received'&&r.status==='pending'?`<div class="toolbar">${[['share','연락처 공유'],['introduce','직접 소개'],['forward','연락 요청 전달'],['decline','거절']].filter(([v])=>v!=='share'||r.canShareContact).map(([v,l])=>act('respond',l,'','btn small',attrs(r.id)+` data-decision="${v}"`)).join('')}</div>`:''}
    ${r.interviewRecorded?'<small>인터뷰 기록 등록됨</small>':r.direction==='received'&&['shared','introduced','forwarded'].includes(r.status)?act('record-interview','실제 인터뷰 등록','mic','btn small',attrs(r.id)+' data-request="1"'):''}</article>`).join('');
}
function graphPage(){
  return `<section class="page graph-page"><div class="page-heading"><div><h1>관계 지도</h1><p>사람과 기관, 연구 자료를 잇는 관계를 탐색하고 각 연결의 근거를 확인하세요.</p></div></div>
    <source-map ${state.graphId?.startsWith('record:')?`data-focus="${esc(state.graphId.slice(7))}"`:state.graphId?`data-expert="${esc(state.graphId)}"`:''}></source-map></section>`;
}
function reportersPage(){
  return `<section class="page graph-page"><div class="page-heading"><div><h1>${state.graphId?'기자 취재 네트워크':names.reporters}</h1><p>${pagesMode?'작성 기사와 인용된 전문가를 따라 기자별 취재 분야를 살펴보세요.':'공개 기사 속 인용 관계와 확인된 인터뷰 기록을 따라 연결 경로를 살펴보세요.'}</p></div></div>
    <source-map data-reporter-mode="1" ${state.graphId?`data-reporter="${esc(state.graphId)}"`:''}></source-map></section>`;
}
async function sourcePanel(panel,view){
  const usage=view==='usage';
  const options=state.session?.privateDataEnabled?'<option value="mine">나의 공유 인터뷰</option>'+(state.session.isAdmin?'<option value="room">공유 인터뷰 전체</option>':''):'';
  panel.innerHTML=`<div class="page-heading"><div><h1>${esc(names[view])}</h1></div></div>
  ${usage?'':`<form class="toolbar"><select name="scope" aria-label="자료"><option value="public">공개 기사</option>${options}</select>
  <select name="days" aria-label="기간">${[30,7,90,365].map(d=>'<option value="'+d+'">'+d+'일</option>').join('')}</select>
  <input name="reporter" placeholder="공개 기사 바이라인" aria-label="바이라인"><input name="topic" placeholder="주제" aria-label="주제"><button class="btn">조회</button></form>`}<div role="status"></div>`;
  const out=panel.querySelector('[role=status]');
  async function load(){
    out.textContent='자료를 확인하고 있습니다…';
    try{
      const d=await api(usage?'admin/data':'source-diversity?'+new URLSearchParams(new FormData(panel.querySelector('form'))));
      if(usage){
        const metrics={articles:'기사',experts:'기사 속 전문가',catalogExperts:'자료집 전문가',verifiedQuotes:'검증 발언',pendingQuotes:'자동 추출 대기',linkedinProfiles:'LinkedIn 프로필',linkedContacts:'연결된 연락처',pendingContacts:'연락처 검토',pending:'검증 대기 합계',failures:'수집 실패·접근 불가'};
        const breakdown=(label,rows)=>`<details class="source-status"><summary>${label}</summary><div class="coverage-list">
          ${rows.map(r=>`<p><b>${esc(r.name)}</b> · ${esc(r.articles)}건 · 날짜 수집률 ${esc(r.coverageRate)}% · 발언 추출률 ${r.extractionRate==null?'분석 전':esc(r.extractionRate)+'%'}</p>`).join('')}</div></details>`;
        out.innerHTML=`<p>${esc(d.start)} – ${esc(d.end)} · ${d.available?'최근 갱신 '+esc(d.updatedAt):'색인 준비 중'}</p>
          <dl class="data-counts">${Object.entries(metrics).map(([k,v])=>`<div><dt>${v}</dt><dd>${esc(d[k]??'—')}</dd></div>`).join('')}</dl>
          <p class="meta-line">날짜 수집률은 ${esc(d.coverageBasis)}입니다. 발언 추출률은 ${esc(d.extractionBasis)}입니다.</p>
          ${breakdown('월별 기사',d.periods)}${breakdown('분야별 기사',d.categories)}
          ${d.pendingContacts?'<details class="source-status" id="contact-pending"><summary>검토할 연락처</summary><div></div></details>':''}`;
        if(state.session?.articleDesk&&state.session?.isAdmin){
          import('./body-dashboard.js').then(m=>m.mountBodyDashboard(out,{api,esc}))
            .catch(()=>out.insertAdjacentHTML('beforeend','<p>기사 수집 현황을 불러오지 못했습니다.</p>'));
        }
        const pending=out.querySelector('#contact-pending');
        if(pending)pending.ontoggle=async()=>{
          if(!pending.open)return;
          const box=pending.querySelector('div');
          try{
            const data=await api('admin/contact-pending');
            box.innerHTML=data.pending.map(r=>`<p>${esc([r.name,r.affiliation,r.reason].filter(Boolean).join(' · '))}</p>`).join('');
          }catch(err){box.textContent=err.message;}
        };
        return;
      }
      const m=d.current,percent=v=>v==null?'자료 부족':v+'%';
      const dist=rows=>rows.map(x=>esc(x.name)+' '+percent(x.percent)).join(' · ')||'자료 부족';
      out.innerHTML=`<section class="radar-section"><h2>${d.scope==='public'?'공개 기사 인용':'확인된 공유 인터뷰'} · ${m.people}명</h2>
        <p>${esc(m.start)} – ${esc(m.end)} · ${m.mentions}건 · 표본 내 첫 등장 ${m.fresh}명 (${percent(m.newRate)}) · 이전 이력 ${percent(m.repeatRate)}</p>
        <p>상위 5명 ${percent(m.top5)} · 10명 ${percent(m.top10)} · HHI ${m.hhi??'—'} · 유효 취재원 ${m.effective??'—'}명</p>
        <p class="field-help">바이라인만으로 인터뷰 관계를 추정하지 않습니다. 첫 등장은 확보한 기록을 기준으로 합니다.</p>
        <h2>기간별 유효 취재원</h2>${d.past.map(p=>`<p>${p.months}개월 전 · ${esc(p.start)} – ${esc(p.end)} · ${p.effective??'자료 부족'}${p.effective?'명':''}</p>`).join('')}
        <h2>분야별 인원 비중</h2><p>${dist(m.fields)}</p><h2>기관별 활용 비중</h2><p>${dist(m.institutions)}</p><details><summary>취재원별 활용 비중</summary><p>${dist(m.sources)}</p></details></section>`;
    }catch(e){out.textContent=e.message;}
  }
  panel.querySelector('form')?.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();load();});
  await load();
}
function linkedSampleProfile(group) {
  // Never match a provisional name alone or link to an internal contact.
  const key = value => String(value || '').normalize('NFKC').replace(/대학교/g,'대').replace(/\s+/g,'');
  const org = key(group.org);
  const articles = new Set(group.items.map(item=>item.url));
  const matches = new Set();
  for (const e of allExperts()) {
    if (!['catalog','archive'].includes(e.origin) || !e.id || e.name!==group.name || !org) continue;
    const evidence = [e.match,...(e.evidence||[]),...(e.joongang?.timeline||[])];
    const shared = evidence.some(row=>row?.url && articles.has(row.url));
    const sameOrg = [e.affiliation,...(e.joongang?.timeline||[]).map(row=>row.affiliationAtTime)]
      .some(value=>key(value)===org || (key(value).endsWith('대') && org.startsWith(key(value))));
    if (shared && sameOrg) matches.add(e.id);
  }
  return matches.size===1 ? act('detail','기존 전문가 프로필 보기','user','btn small',attrs([...matches][0])) : '';
}
function publicSample(area, query, radar, days, inline=false) {
  const openSample=(query,analysis,days)=>{
    const view=analysis?'radar':'articles';
    const sample={query,analysis,days};
    // Keep typed queries in the tab's navigation state, out of analytics and URLs.
    history.pushState({sample},'','#'+view);
    return route('radar',null,false,sample);
  };
  import('./pages-sample.js?v=3cdba3290ec1').then(({mountSample})=>{
    if(area.isConnected)return mountSample(area,{esc,external,query,radar,inline,days,openSample,
      linkedProfile:linkedSampleProfile,openProfile:body=>showDialog(dialogHead('기사 속 전문가 후보','user')+body)});
  }).catch(()=>{area.textContent='중앙일보 기사 후보 색인을 열지 못했습니다.';});
}
function main() {
  if(!pagesMode&&!state.loading&&['diversity','usage'].includes(state.view)){
    $('#main').innerHTML='<section class="page radar-page" id="analysis-root"></section>';
    sourcePanel($('#analysis-root'),state.view);return;
  }
  $('#main').innerHTML = state.loading ? '<section class="page"><p role="status" class="muted">불러오는 중…</p></section>' :
    state.view === 'home' ? homeView() : state.view === 'chat' ? chatView() :
    ['assembly','issue','watch'].includes(state.view)?'<section class="page" id="newsroom-root"></section>':['db','saved'].includes(state.view) ? libraryView() : state.view === 'graph' ? graphPage() : state.view==='reporters'?reportersPage():state.view==='radar'?'<section class="page radar-page" id="radar-root"><p role="status">확인 범위를 불러오고 있습니다…</p></section>':state.view === 'history' ? historyView() : settingsView();
  const localIndex=pagesMode&&$('#local-index');
  if(localIndex)import('./local-articles.js?v=3cdba3290ec1').then(m=>{
    if(localIndex.isConnected)return m.mount(localIndex);
  }).catch(()=>localIndex.textContent='기사 제목을 열 수 없습니다. 브라우저 저장 공간을 확인하세요.');
  const panel=$('#newsroom-root');
  if(panel){
    const view=state.view, initial=state.newsroomQuery;
    import('./newsroom.js?v=3cdba3290ec1').then(m=>{if(panel.isConnected)return m.mount(panel,view,initial,newsroomTools());}).catch(e=>panel.textContent=e.message);
  }
  let target=$('#radar-root');
  if(pagesSample&&!state.loading){
    if(target&&!state.newsroomQuery?.person){
      const {query='',analysis=true,days=0}=state.newsroomQuery||{};
      target.innerHTML='<div data-sample-root></div>';
      publicSample(target.firstElementChild,query,analysis,days);
      if(!analysis)return;
      const verified=document.createElement('details');
      verified.className='source-status';
      verified.innerHTML='<summary>원문 검증 자료로 기존 레이더 보기</summary><div class="radar-content"></div>';
      target.append(verified);
      target=verified.lastElementChild;
    }
    const area=[...document.querySelectorAll('[data-body-turn]')].at(-1);
    if(area&&!state.busy){
      const turn=Number(area.dataset.bodyTurn);
      publicSample(area,state.messages[turn].result.articleQuery||state.messages[turn-1]?.text||'',false,0,true);
    }
  }
  if(!pagesMode&&state.session?.articleDesk&&!state.loading){
    const openBodies=(query,analysis=false,days=0,role='expert')=>
      route('radar',null,true,{articleBrowse:true,query,analysis,days,role});
    if(target&&state.newsroomQuery?.articleBrowse){
      const {query,analysis,days,role}=state.newsroomQuery;
      target.innerHTML='<p role="status">중앙일보 본문을 조회하고 있습니다…</p>';
      import('./article-evidence.js').then(({mountEvidence})=>{
        if(target.isConnected)return mountEvidence(target,{api,esc,external,query,days,role,browse:true,
          radar:!!analysis,openBodies,canReview:!!state.session.isAdmin});
      }).catch(()=>target.textContent='본문 발언 자료를 열지 못했습니다.');
      return;
    }
    const history=[...document.querySelectorAll('[data-body-turn]')];
    const area=target?document.createElement('div'):history.at(-1);
    if(target){
      const wrapper=document.createElement('section');
      wrapper.className='page radar-page';
      target.before(wrapper);
      target.className='radar-content';
      wrapper.append(target,area);
      const jump=document.createElement('button');
      jump.type='button';jump.className='btn small';jump.textContent='중앙일보 본문 수집·발언 검토 ↓';
      jump.addEventListener('click',()=>area.scrollIntoView({block:'start'}));
      wrapper.prepend(jump);
      const browse=document.createElement('button');
      browse.type='button';browse.className='btn small';browse.textContent='수집 기사에서 취재원 찾기';
      browse.addEventListener('click',()=>openBodies(''));
      wrapper.prepend(browse);
    }
    if(area){
      const query=target?'':state.messages[Number(area.dataset.bodyTurn)-1]?.text;
      import('./article-evidence.js').then(({mountEvidence})=>{
        if(area.isConnected)return mountEvidence(area,{api,esc,external,query,days:0,radar:!!target,openBodies,canReview:!!state.session.isAdmin});
      }).catch(()=>area.textContent='본문 발언 자료를 열지 못했습니다.');
    }
  }
  if(target)import('./radar.js?v=3cdba3290ec1').then(({mountRadar})=>{
    if(target.isConnected)mountRadar(target,{api,esc,external,icon,searchAlternatives,contactLabels,focus:state.newsroomQuery?.focus,initialId:state.newsroomQuery?.person,initialDays:state.newsroomQuery?.days,alternatives:state.newsroomQuery?.alternatives});
  }).catch(()=>{if(target.isConnected)target.textContent='레이더 화면을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';});
  sizePrompt();
}
function render() { sidebar(); header(); main(); }
function sizePrompt() {
  const p = $('#prompt'); if(!p) return;
  p.style.height = 'auto'; p.style.height = Math.min(Math.max(p.scrollHeight,29),180)+'px';
}
function scrollBottom() { const t = $('#thread'); if(t) t.scrollTop = t.scrollHeight; }
function closeMobile() { state.menuOpen = false; syncSidebar(); }
async function refreshChats() { state.chats = (await api('chats')).chats || []; sidebar(); }
async function refreshCollections() {
  const [db,favorites] = await Promise.all([api('experts'),api('favorites')]);
  state.experts = db.experts || []; state.saved = favorites.experts || []; state.favoriteReady = true;
}
async function route(view, id, push = true, initial=null) {
  if(hiddenView(view)){view='home';id='';initial=null;history.replaceState(null,'','#home');}
  state.newsroomQuery=initial;
  const flag = ++version;
  if(state.controller) state.controller.abort();
  state.controller = null; state.busy = false; state.loading = false; state.scopeOpen = false;
  closeDialog(); closeMobile(); state.view = view; state.text = '';
  state.libraryQuery = ''; state.filters = {}; state.filtersOpen = false;
  state.graphId=['graph','reporters'].includes(view) && id?id:'';
  if(push) { const hash = view === 'chat' || (['graph','reporters'].includes(view)&&id) ? '#'+view+'/'+encodeURIComponent(id) : view === 'home' ? '#home' : '#'+view; if(location.hash !== hash) history.pushState(null,'',hash); }
  if(view === 'home') { state.chatId = null; state.messages = []; render(); return; }
  state.loading = true; render();
  try {
    if(view === 'chat') {
      const data = await api('chats/'+encodeURIComponent(id));
      if(flag !== version) return;
      state.chatId = data.id; state.messages = data.messages || [];
      const latest=state.messages.at(-1)?.result;
      if(pagesMode&&latest?.mode==='unified'&&latest.appliedSources?.includes('archive'))
        findTitles(latest,state.messages.at(-2)?.text);
    } else if(view === 'db' || view === 'saved') { await refreshCollections(); }
    else if(view === 'history') await refreshChats();
    else if(view === 'settings') {
      state.archiveReviews=pagesMode?[]:(await api('archive/review')).items || [];
      state.requests = state.session?.demo===false?(await api('requests')).requests || []:[];
      state.diversity=state.session?.isAdmin?await api('diversity'):null;
      if(!pagesMode && state.session?.isAdmin){
        const [accounts,audit]=await Promise.all([api('admin/accounts'),api('admin/audit')]);
        state.accounts=accounts.accounts||[];state.audit=audit.events||[];
      }
    }
    if(flag !== version) return;
    state.loading = false; render(); if(view === 'chat') scrollBottom();
  } catch(error) {
    if(flag === version) {
      state.loading = false; header(); sidebar();
      $('#main').innerHTML = `<section class="page">${emptyState('search','화면을 불러오지 못했습니다',error.message,'home','새 취재')}</section>`;
    }
  }
}
function fromHash() {
  const [view,id] = location.hash.slice(1).split('/');
  if(pagesSample&&(view==='articles'||view==='radar')){
    const saved=history.state?.sample;
    let query='';
    try {query=decodeURIComponent(id||'').trim().slice(0,180);} catch {}
    return route('radar',null,false,{query:id?query:saved?.query||'',analysis:view==='radar',days:id?0:saved?.days||0});
  }
  if(!pagesMode&&state.session?.articleDesk&&(view==='articles'||(view==='radar'&&id))){
    let query='';
    try { query=decodeURIComponent(id||'').trim().slice(0,180); } catch {}
    return route('radar',null,false,{articleBrowse:true,query,analysis:view==='radar',role:'expert',days:0});
  }
  return route(view === 'chat' && id ? 'chat' : Object.hasOwn(names,view) && view !== 'chat' ? view : 'home',id ? decodeURIComponent(id) : null,false);
}
window.addEventListener('popstate', fromHash);
async function searchAlternatives(criteria){
  state.chatId=null;state.messages=[];
  const query=[criteria.topic,criteria.name&&`${criteria.name} 외에`,'다른 취재원 찾기'].filter(Boolean).join(' · ');
  const {personId,topic,days,scope,reviewedOnly=false}=criteria;
  if(pagesMode)return runSearch(topic||query,{excludeName:criteria.name,excludeId:personId,filters:{},
    allowExternal:false,searchSources:['archive','catalog','academic','linkedin']});
  return runSearch(query,{searchMode:reviewedOnly?'quick':state.searchMode,allowExternal:reviewedOnly?false:state.allowExternal,
    radarCriteria:{personId,topic,days,scope,reviewedOnly}});
}
async function runSearch(query, options={}, radarCriteria=null) {
  radarCriteria=radarCriteria||options.radarCriteria;
  if(!query || state.busy || pagesBoot !== 'ready') return;
  const request = {query,searchMode:state.searchMode,filters:{...state.searchFilters},searchSources:state.searchSources,allowExternal:state.allowExternal,...options};
  request.publicConsent=request.allowExternal===true;
  state.allowExternal=false;
  const flag = ++version;
  state.messages.push({role:'user',text:query});
  state.view='chat'; state.busy=true; state.scopeOpen=false; state.text='';
  state.progress=pagesMode?'이 브라우저에서 검색하고 있습니다.':'취재 질문을 전송하고 있습니다.'; state.loading=false;
  const controller = new AbortController(); state.controller=controller; render(); scrollBottom();
  let completed = false;
  const event = msg => {
    if(flag !== version) return;
    if(msg.type === 'start') {
      state.chatId=msg.chatId;
      const hash='#chat/'+encodeURIComponent(msg.chatId);
      if(location.hash!==hash) history.pushState(null,'', hash);
    } else if(msg.type === 'progress') {
      state.progress=msg.message; const label = $('#progress-text'); if(label) label.textContent=msg.message;
    } else if(msg.type === 'result') {
      state.messages.push({role:'assistant',text:msg.result.message || '',result:msg.result}); completed=true;
    } else if(msg.type === 'error') throw new Error(msg.message || '검색을 완료하지 못했습니다.');
  };
  try {
    if(pagesSample && (!request.searchSources||request.searchSources.includes('archive'))){
      const previous=state.messages.at(-2)?.result?.articleQuery;
      const local=previous && /그\s*중|좁혀/.test(query)?previous+' '+query:query;
      try {
        const {articleConditions}=await import('./pages-sample-data.js?v=3cdba3290ec1');
        Object.assign(request,await articleConditions(local));
      } catch { /* A failed sample download must not disable catalog search. */ }
      if(flag!==version)return;
    }
    const r=await requestApi(radarCriteria?'radar/alternatives':'search',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(radarCriteria?{...radarCriteria,allowExternal:request.allowExternal,searchMode:request.searchMode,publicTopic:request.publicTopic,publicConsent:request.publicConsent}:{...request,chatId:state.chatId}),signal:controller.signal});
    if(!r.ok) { const err=await r.json().catch(()=>({})); throw new Error(err.error || err.message || '검색 요청을 처리하지 못했습니다.'); }
    const reader = r.body.getReader(), decoder = new TextDecoder();
    let buffer='';
    while(true) {
      const {done,value}=await reader.read();
      buffer+=decoder.decode(value,{stream:!done});
      const lines=buffer.split('\n'); buffer=lines.pop();
      for(const line of lines) if(line.trim()) event(JSON.parse(line));
      if(done) break;
    }
    if(buffer.trim()) event(JSON.parse(buffer));
    if(!completed) throw new Error('검색 연결이 종료되었습니다. 질문을 다시 보내 주세요.');
    if(pagesMode&&flag===version&&(!request.searchSources||request.searchSources.includes('archive'))){
      const result=state.messages.at(-1).result;
      if(result?.mode==='unified')findTitles(result,query);
    }
  } catch(error) {
    if(flag === version && !completed) state.messages.push({role:'assistant',text:error.name==='AbortError' ? '검색 수신을 중지했습니다.' : error.message});
  } finally {
    if(flag===version) {
      state.busy=false; state.controller=null; render();
      const items = document.querySelectorAll('.user-wrap');
      items[items.length - 1]?.scrollIntoView({block:'start'});
      refreshChats().catch(()=>{});
    }
  }
}

const contactHref = c => {
  if(c.type==='email' && /^[^\s?&<>@]+@[^\s?&<>@]+$/.test(c.value)) return 'mailto:'+c.value;
  if(['phone','office','main','department','press','mobile'].includes(c.type) && /^[+\d()\s.-]{6,30}$/.test(c.value)) return 'tel:'+c.value.replace(/[()\s.-]/g,'');
  return '';
};
function showDialog(content, cls='') {
  const d=$('#dialog'); if(!d.open) dialogOpener=document.activeElement;
  const toast=$('#toast'); if(toast && d.contains(toast)) { toast.hidden=true; document.body.append(toast); }
  d.className=cls; d.innerHTML=content;
  if(!d.open) d.showModal();
}
function closeDialog() {
  state.modal=null; state.modalText=''; state.modalKind='';
  if($('#dialog').open) $('#dialog').close();
}
const dialogHead = (title,symbol) => `<div class="dialog-head"><span>${icon(symbol,18)}<b id="dialog-title">${esc(title)}</b></span>${ib('close','닫기','close')}</div>`;
function evidenceBlock(e) {
  if(!e.evidence?.length) return '<p class="muted">확인된 자료가 없습니다.</p>';
  return `<ol class="evidence-list">${e.evidence.map(ev=>`<li><div class="evidence-meta">${esc([ev.kind,ev.publisher,day(ev.date)].filter(Boolean).join(' · '))}</div><strong>${external(ev.url, esc(ev.title)+' '+icon('external',13))}</strong>${ev.authors?.length ? `<small>${esc(Array.isArray(ev.authors) ? ev.authors.join(', ') : ev.authors)}</small>`:''}
    ${ev.summary ? `<p><b>자료 요약</b> ${esc(ev.summary)}</p>` : ''}
    ${ev.access || ev.verification ? `<small>${esc(ev.access || ev.verification)}</small>`:''}</li>`).join('')}</ol>`;
}
function vcardPath(id) {
  return 'experts/'+encodeURIComponent(id)+'/contact.vcf'+(state.view==='chat' && state.chatId?'?chatId='+encodeURIComponent(state.chatId):'');
}
function contactBlock(e) {
  const rows = Object.entries(contactLabels).map(([type,label]) => {
    const contacts = (e.contacts || []).filter(c=>c.type === type);
    if(!contacts.length)return '';
    return `<div><dt>${label}</dt><dd>${contacts.length ? contacts.map(c=>{
      const href=contactHref(c);
      const dates = [c.sourceDate && day(c.sourceDate)+' 자료',c.verifiedAt && day(c.verifiedAt)+' 확인',c.verification].filter(Boolean).join(' · ');
      return `<span class="contact-value">${href?`<a href="${esc(href)}">${esc(c.value)}</a>`:esc(c.value)} ${external(c.sourceUrl,icon('external',12)+'<span class="sr-only">연락처 출처</span>')}<small>${esc(dates)}</small></span>`;
    }).join('') : '<span class="muted">미확인</span>'}</dd></div>`;
  }).join('');
  const linkedProfile=/^https:\/\/(?:(?:www|[a-z]{2})\.)?linkedin\.com\/in\//i.test(e.profileUrl);
  return `<dl class="contact-grid">${rows}${e.profileUrl ? `<div><dt>${linkedProfile?'공개 프로필':'공식 프로필'}</dt><dd>${external(e.profileUrl,(linkedProfile?'LinkedIn ':'기관 페이지 ')+icon('external',12))}${linkedProfile?' · 메시지 전송 가능 여부 미확인':''}</dd></div>`:''}
  </dl>
  <div class="toolbar">${contactLinks(e)}${e.contacts?.length?act('copy-contact','연락처 복사','copy','btn small',attrs(e.id)):''}${!state.session?.encryptedNewsroom&&e.contacts?.length?(pagesMode?act('download-vcard','vCard','download','btn small',attrs(e.id)):`<a class="btn small" href="${esc(apiURL(vcardPath(e.id)))}" download>vCard</a>`):''}
  ${e.sharing==='request' && !e.canEdit ? act('request','담당 기자에게 연결 요청','group','btn small',attrs(e.id)):''}</div>`;
}
function archiveTimeline(j){
  if(!j?.totalCount)return '';
  return `<section class="profile-section archive-timeline"><h3>중앙일보 취재 이력</h3><div class="meta-line">검색 범위 내 확인 건수 ${esc(j.totalCount)}건 · 이번 주제 관련 ${esc(j.relatedCount??0)}건</div>
    ${j.firstDate||j.lastDate?`<p class="field-help">첫 확인 ${esc(day(j.firstDate)||'미확인')} · 최근 확인 ${esc(day(j.lastDate)||'미확인')}</p>`:''}
    ${[...(j.timeline||[])].sort((a,b)=>b.date.localeCompare(a.date)).map(t=>`<article class="archive-item"><small>${esc([day(t.date),t.department,t.topic].filter(Boolean).join(' · '))} ${byline(t)}</small><strong>${external(t.url,esc(t.title)+' '+icon('external',12))}</strong>
      ${t.quote?`<blockquote>${esc(t.quote)}</blockquote>`:''}${t.context?`<p>${esc(t.context)}</p>`:''}
      ${t.affiliationAtTime||t.positionAtTime?`<small>기사 당시 · ${esc([t.affiliationAtTime,t.positionAtTime].filter(Boolean).join(' · '))}</small>`:''}${t.attribution?`<small>발언 귀속 · ${esc(attribution[t.attribution]||t.attribution)}</small>`:''}</article>`).join('')}</section>`;
}
function byline(row){
  const ids=Object.entries(row.bylineIds||{});
  if(!ids.length)return row.reporterId?act('byline',row.byline||'기자 프로필','user','text-btn',attrs(row.reporterId)):esc(row.byline);
  const names=Array.isArray(row.byline)?row.byline:String(row.byline||'').split(/[,·/]/).map(s=>s.trim()).filter(Boolean);
  return [...new Set([...names,...ids.map(([name])=>name)])].map(name=>row.bylineIds[name]?act('byline',name,'user','text-btn',attrs(row.bylineIds[name])):esc(name)).join(' · ');
}
function detailDialog(expert) {
  const e=canonical(expert);
  const props=attrs(e.id);
  const breakdown=Array.isArray(e.scoreBreakdown) ? e.scoreBreakdown.map(x=>typeof x==='string'?x:[x.label||x.criterion,x.points??x.score].filter(v=>v!==undefined).join(' ')).join(' · ') :
    e.scoreBreakdown && typeof e.scoreBreakdown==='object' ? Object.entries(e.scoreBreakdown).map(([k,v])=>k+' '+(typeof v === 'object'?v.points??v.score??'':v)).join(' · ') : '';
  showDialog(`${dialogHead('전문가 상세','user')}<div class="dialog-body"><div class="detail-person"><span class="avatar large">${icon('user',29)}</span><div><small>${esc(sourceBadge(e))}</small><h2>${esc(e.name)}</h2><p>${esc(personMeta(e))}</p></div>
    ${ib('favorite',e.favorite?'저장 해제':'전문가 즐겨찾기','bookmark',props+` aria-pressed="${Boolean(e.favorite)}"`)}</div>
    ${fieldNames(e)?`<p class="fields">${esc(fieldNames(e))}</p>`:''}
    ${e.usage?`<details class="source-status"><summary>공유 인터뷰 · 7일 ${e.usage.week}회 · 30일 ${e.usage.month}회${e.usage.repeated?' · 반복 취재':''}</summary>
      <p>30일간 기자 ${e.usage.reporters}명 · 첫 회 이후 ${e.usage.repeated}회 · 기사 링크 ${e.usage.linked}건 · ${e.usage.first?'첫 확인이 최근 30일 내':'신규 여부 미확인'}</p>
      <p>내 활동 30일 · ${Object.entries(e.usage.actions).map(([k,v])=>esc(k)+' '+v).join(' · ')}</p><p>조회·저장·연락 및 기사 링크는 인터뷰 횟수와 구분합니다.</p></details>`:''}
    ${exposureLine(e.radarExposure)}${deskLine(e)}${alternativeLine(e)}
    ${e.linkedIn?linkedInBlock(e,true):''}
    ${e.changeCandidate?`<p class="note">소속 변경 후보 · ${esc(e.changeCandidate)}. 뉴스룸 기록과 다른 소속이 검색되어 추가 확인이 필요합니다.</p>`:''}
    <div class="toolbar detail-tools">${e.saved ? act(e.canEdit?'edit-record':'db',e.canEdit?(pagesMode?'저장 관리':'DB 정보 수정'):'취재원 DB 보기',e.canEdit?'edit':'db','btn dark',props) : act('save-form','취재원 DB 저장','db','btn dark',props)}
    ${pagesMode&&e.publicRadarId?act('open-radar','인용 편중과 대안 취재원','target','btn',attrs(e.publicRadarId)):''}
    ${e.origin!=='linkedin'&&e.sharing!=='sensitive'?act('words-person','WORDS WATCH','history','btn',attrs(e.personId||e.id))+act('issue-person','이슈별 입장','globe','btn',attrs(e.personId||e.id)):''}
    ${state.session?.encryptedNewsroom&&state.session?.privateDataEnabled&&e.saved&&e.sharing!=='sensitive'?act('experience','기자 취재 경험','mic','btn',props):''}
    ${act('interview','인터뷰 질문','mic','btn',props+' data-kind="questions"')}
    ${e.origin!=='linkedin'?act('background','연구 및 이해관계 확인','network','btn',props)+act('paths','연결 경로 보기','group','btn',props):''}</div>
    <section class="profile-section"><h3>추천 근거</h3><p>${esc(e.reason || '추가 확인이 필요합니다.')}</p>
    <div class="meta-line">${esc(e.verification || '추가 확인 필요')}${e.verifiedAt ? ' · '+esc(day(e.verifiedAt))+' 확인':''}</div>
    ${exposureLine(e.radarExposure)}
    ${e.profileCheck?`<div class="meta-line">프로필 검증 · ${esc(e.profileCheck)}</div>`:''}
    ${e.affiliationStatus || e.affiliationDate?`<div class="meta-line">소속 확인 · ${esc([e.affiliationStatus,day(e.affiliationDate)].filter(Boolean).join(' · '))}</div>`:''}
    ${e.questionFit?`<details class="source-status"><summary>질문별 취재 적합도 ${e.questionFit.total} / 100 · 규칙 분석</summary>
      ${e.questionFit.criteria.map(r=>`<p><b>${esc(r.label)} ${r.points}/${r.max}</b> · ${esc(r.why)} ${external(r.url,'근거 ↗')}</p>`).join('')}
      <p>공개 근거의 질문 적합도입니다. 기자 평가와 언론 노출은 제외합니다.</p></details>`:e.questionFit===null?'<p class="field-help">질문별 적합도 보류 · 관련 공개 근거 또는 날짜가 부족합니다.</p>':`<details class="source-status"><summary>${Number.isFinite(e.score)?'취재 적합도 '+e.score+' / 100':'적합도 평가 보류'}</summary><p>${esc(breakdown || '주제와의 관련성, 연구와 검증 근거 등을 확인할 수 있을 때 점수를 산출합니다.')}</p></details>`}</section>
    ${archiveTimeline(e.joongang)}
    <section class="profile-section"><h3>주요 연구 및 발언</h3>${evidenceBlock(e)}</section>
    <section class="profile-section"><h3>연락처</h3>${contactBlock(e)}</section>
    ${e.relatedInternal?.length?`<section class="profile-section"><h3>내부 연락망 대조 후보</h3>
    ${e.relatedInternal.map(c=>`<p>${act('detail',[c.name,c.affiliation,c.position].filter(Boolean).join(' · '),'db','btn small',attrs(c.id))}</p>
    <p class="field-help">${esc(c.basis)} · 담당 ${esc(c.ownerName)}</p>`).join('')}</section>`:''}
    ${e.userEdits && Object.keys(e.userEdits).length?`<details class="source-status"><summary>기자 수정 정보와 원문 비교</summary>${Object.keys(e.userEdits).filter(k=>['name','affiliation','position','fields','contacts'].includes(k)).map(k=>`<p>${esc(({name:'이름',affiliation:'소속',position:'직책',fields:'전문 분야',contacts:'공개 업무 연락처'})[k])} · 원문 ${esc(profileValue(e.sourceProfile?.[k]))} → 기자 입력 ${esc(profileValue(e.userEdits[k]))}</p>`).join('')}</details>`:''}
    ${e.saved&&!pagesMode?`<section class="profile-section"><h3>뉴스룸 취재 기록</h3><div class="meta-line">${esc([share[e.sharing],scopes[e.scope],e.ownerName && '담당 '+e.ownerName,e.lastContact && '최근 취재 '+day(e.lastContact)].filter(Boolean).join(' · '))}</div>
    ${e.notes?`<p class="pre">${esc(e.notes)}</p>`:''}${Array.isArray(e.history)?e.history.map(h=>`<p>${esc(day(h.date))} ${external(h.articleUrl,'관련 기사 '+icon('external',12))}</p>`).join(''):''}
    ${e.articleUrl?external(e.articleUrl,'관련 기사 '+icon('external',12)):''}${e.canEdit&&state.session?.privateDataEnabled?act('record-interview','실제 인터뷰 등록','mic','btn small',props):''}</section>`:''}
    ${e.saved&&state.session?.authenticated&&['shared','request'].includes(e.sharing)?`<section class="profile-section">${act('corrections','공개 정보 수정 제안','edit','btn small',props)}</section>`:''}
    <section class="profile-section"><h3>인터뷰 준비</h3><div class="toolbar">${[['summary','자료 요약','file'],['email','요청 이메일 초안','mail'],['sms',e.linkedIn?'LinkedIn 인터뷰 요청 초안':'요청 문자 초안','bubble']].map(([v,n,i])=>act('interview',n,i,'btn small',props+` data-kind="${v}"`)).join('')}</div></section></div>`,'detail-dialog');
}
async function openDetail(id) {
  const e=byId(id);
  if(!e) return;
  state.modal={type:'detail',id};
  showDialog(dialogHead('전문가 상세','user')+'<div class="dialog-body"><p role="status" class="muted">프로필을 불러오는 중…</p></div>','detail-dialog');
  try {
    const path='experts/'+encodeURIComponent(id)+(state.chatId?'?chatId='+encodeURIComponent(state.chatId):'');
    const {expert}=await api(path);
    if(!expert || state.modal?.type!=='detail' || state.modal.id!==id) return;
    const current={...expert};
    if(state.view==='chat' && e.origin!=='internal') {
      for(const key of ['questionFit','score','scoreBreakdown','reason','reasonSources','evidence','changeCandidate','profileCheck','joongang','radarExposure','linkedIn','linkedInUrl','mediaHistory','alternativeProof','matching','angle','suggestedQuestion']) if(e[key]!=null||key==='questionFit'&&e[key]===null) current[key]=e[key];
    }
    state.modal.expert=current; detailDialog(current);
  } catch(error) {
    if(state.modal?.id===id) { closeDialog(); notify(error.message); await refreshCollections(); if(state.view==='chat') await route('chat',state.chatId,false); else main(); }
  }
}
function profileValue(v){
  return Array.isArray(v)?v.map(x=>typeof x==='string'?x:x.value).filter(Boolean).join(', ')||'없음':v||'미확인';
}
function sharedScopeControls(e){
  const policies=['shared','request'], shared=policies.includes(e.sharing);
  const options=(current)=>Object.entries(scopes).map(([k,v])=>`<option value="${k}" ${k===current?'selected':''} ${k==='department'&&!state.session?.user?.department?'disabled':''}>${v}</option>`).join('');
  return `<div id="share-scopes" ${shared?'':'hidden'}><div class="pair-fields"><label>기록 공유 대상<select name="scope">${options(e.scope||'owner')}</select></label>
    <label>비공개 연락처 열람 범위<select name="contactScope">${options(e.contactScope||'owner')}</select></label></div>
    <p class="field-help">공동 공유 시 휴대전화와 취재 메모는 두 범위에 모두 속한 기자에게 표시됩니다. 연결 요청은 담당 기자의 승인을 거칩니다.</p></div>`;
}
async function recordForm(id,editing) {
  let e=state.modal?.id===id && state.modal.expert || byId(id); if(!e) return;
  const current={type:editing?'edit':'save',id,expert:e};state.modal=current;
  if(pagesMode) {
    const summary = `<h2>${esc(e.name)}</h2><p class="form-intro">${esc(personMeta(e))}</p><p class="field-help">공개 프로필을 이 브라우저의 취재원 DB에 보관합니다.</p>`;
    if(editing) showDialog(dialogHead('저장 관리','db')+`<div class="dialog-body">${summary}<div class="form-actions">${act('delete-form','DB에서 삭제','trash','btn danger',attrs(id))}${act('close','닫기','','btn')}</div></div>`,'form-dialog');
    else showDialog(dialogHead('취재원 DB 저장','db')+`<form id="record-form" class="dialog-body form-stack" ${attrs(id)}>${summary}<input type="hidden" name="sharing" value="private"><div class="form-actions"><button type="submit" class="btn dark">DB에 등록</button></div></form>`,'form-dialog');
    return;
  }
  let duplicates=[];
  if(!editing){
    showDialog(dialogHead('취재원 DB 저장','db')+'<div class="dialog-body"><p role="status">원문 정보와 중복 후보를 확인하고 있습니다…</p></div>','form-dialog');
    try{
      const check=await api('experts/'+encodeURIComponent(id)+'/preview'+(state.chatId?'?chatId='+encodeURIComponent(state.chatId):''));
      if(state.modal!==current)return;
      e=check.expert;current.expert=e;duplicates=check.duplicates||[];
    }catch(err){
      if(state.modal===current)showDialog(dialogHead('취재원 DB 저장','db')+`<div class="dialog-body"><p>${esc(err.message)}</p>${act('detail','프로필로 돌아가기','','btn',attrs(id))}</div>`,'form-dialog');
      return;
    }
  }
  const privateOk=Boolean(state.session?.privateDataEnabled);
  showDialog(`${dialogHead(editing?'DB 정보 수정':'취재원 DB 저장','db')}<form id="record-form" class="dialog-body form-stack" ${attrs(id)} data-editing="${editing}"><h2>${esc(e.name)}</h2><p class="form-intro">${esc(personMeta(e))}</p>
    ${duplicates.length?`<section class="duplicates"><strong>동일 인물일 수 있는 기존 기록</strong>${duplicates.map(d=>`<p>${esc([d.name,d.affiliation,(d.reasons||[]).join(' · ')].filter(Boolean).join(' · '))}</p>`).join('')}<small>등록해도 자동으로 병합되지 않습니다.</small></section>`:''}
    <label>이름<input name="name" required maxlength="100" value="${esc(e.name)}"></label>
    <label>소속 기관<input name="affiliation" maxlength="250" value="${esc(e.affiliation)}"></label>
    <label>직책<input name="position" maxlength="160" value="${esc(e.position)}"></label>
    <label>전문 분야<input name="fields" maxlength="500" value="${esc((e.fields||[]).join(', '))}" placeholder="쉼표로 구분"></label>
    <section class="save-evidence"><strong>확인된 원문 정보</strong>${(e.evidence||[]).slice(0,4).map(ev=>`<p>${external(ev.url,esc(ev.title))}</p>`).join('')}<small>확인일 · ${esc(day(e.verifiedAt)||'미확인')}</small>
    ${(e.sourceProfile?.contacts||e.contacts||[]).map((c,i)=>`<label class="check-label"><input type="checkbox" name="includeContact" value="${i}" ${(e.contacts||[]).some(x=>x.type===c.type&&x.value===c.value)?'checked':''}><span>${esc(contactLabels[c.type]||c.type)} · ${esc(c.value)} ${external(c.sourceUrl,'출처')} ${esc(day(c.verifiedAt))}</span></label>`).join('')}
    <p class="field-help">직접 수정한 값은 원문 정보와 구분해 저장합니다.</p></section>
    <label>공유 권한<select name="sharing">${Object.entries(share).map(([v,l])=>option(v,l,e.sharing||'private')).join('')}</select></label><p class="field-help" id="share-help">${privateLevels[e.sharing||'private']}</p>
    ${sharedScopeControls(e)}
    ${editing?`<label>휴대전화 번호<input type="tel" name="mobile" maxlength="40" value="${esc(e.mobile)}" ${privateOk?'':'disabled'}></label>
    <label>취재 참고 메모<textarea name="notes" rows="3" maxlength="2500" ${privateOk?'':'disabled'}>${esc(e.notes)}</textarea></label>
    <label>최근 취재일<input name="lastContact" type="date" value="${esc(String(e.lastContact||'').slice(0,10))}" ${privateOk?'':'disabled'}></label>
    <label>관련 기사 링크<input name="articleUrl" type="url" value="${esc(e.articleUrl)}" placeholder="https://" ${privateOk?'':'disabled'}></label>
    ${privateOk?'':'<p class="field-help">이 워크스페이스의 비공개 정보 입력은 제한됩니다.</p>'}`:''}
    <div class="form-actions">${editing?act('delete-form','삭제','trash','btn danger',attrs(id)):''}${editing && mergeOptions(e).length?act('merge-form','중복 병합','layers','btn',attrs(id)):''}<button type="submit" class="btn dark">${editing?'변경 저장':'DB에 등록'}</button></div></form>`,'form-dialog');
}
function mergeOptions(e) {
  return state.experts.filter(other=>other.canEdit && other.id!==e.id && other.name===e.name);
}
function mergeForm(id) {
  const e=byId(id); if(!e) return;
  const others=mergeOptions(e); if(!others.length) return;
  state.modal={type:'merge',id};
  showDialog(`${dialogHead('중복 취재원 병합','layers')}<form id="merge-form" class="dialog-body form-stack" ${attrs(id)}><h2>${esc(e.name)}</h2><p>기준 기록은 ${esc(personMeta(e))}입니다. 같은 인물인지 확인한 뒤 병합할 기록을 선택하세요.</p><label>병합할 기록<select name="otherId" required><option value="">기록 선택</option>${others.map(o=>option(o.id,[o.name,personMeta(o),share[o.sharing],day(o.createdAt)].join(' · '),'')).join('')}</select></label>
    <p class="field-help">자료와 취재 이력이 기준 기록으로 이동하고 선택한 기록은 삭제됩니다. 두 기록 중 더 좁은 공유 권한이 적용됩니다.</p><div class="form-actions">${act('edit-record','취소','','btn',attrs(id))}<button type="submit" class="btn dark">두 기록 병합</button></div></form>`,'form-dialog');
}
function deleteForm(id) {
  const e=byId(id); if(!e) return;
  state.modal={type:'delete',id};
  showDialog(`${dialogHead('취재원 삭제','trash')}<div class="dialog-body"><h2>${esc(e.name)} 취재원을 삭제할까요?</h2><p>${pagesMode?'이 브라우저의 취재원 DB에서 삭제합니다.':'뉴스룸에 등록한 연락처와 내부 취재 기록이 삭제됩니다.'}</p><div class="form-actions">${act('edit-record','취소','','btn',attrs(id))}${act('delete-record','삭제','','btn dark',attrs(id))}</div></div>`,'form-dialog');
}
async function importDialog() {
  if (!pagesMode && state.session?.canImportContacts) {
    const { openImport } = await import('./contact-import.js');
    return openImport({api, esc, option, dialogHead, showDialog, closeDialog, session:state.session,
      done:async()=>{ await refreshCollections(); main(); }});
  }
  state.modal={type:'import'};
  showDialog(`${dialogHead('CSV 가져오기','upload')}<form id="import-form" class="dialog-body form-stack"><p>${pagesMode?'UTF-8 CSV의 공개 전문가 프로필을 이 브라우저에 저장합니다.':'UTF-8 CSV 파일에서 공개 취재원 정보를 가져옵니다.'}</p><p class="field-help">지원 열은 이름, 소속, 직책, 전문 분야, 공식 프로필${pagesMode?'':'과 공유 권한'}입니다.</p><label>CSV 파일<input type="file" name="file" accept=".csv,text/csv" required></label><div class="form-actions"><button class="btn dark" type="submit">가져오기</button></div></form>`,'form-dialog');
}
async function requestForm(id){
  const e=(state.modal?.expert?.id===id?state.modal.expert:null)||byId(id)||(await api('experts/'+encodeURIComponent(id))).expert;if(!e)return;
  state.modal={type:'request',id};
  showDialog(`${dialogHead('담당 기자에게 연결 요청','group')}<form class="dialog-body form-stack" id="request-form" ${attrs(id)}><h2>${esc(e.name)}</h2><p class="form-intro">${esc([e.ownerName&&'담당 '+e.ownerName,state.session?.user?.name&&'요청 '+state.session.user.name].filter(Boolean).join(' · '))}</p>
    <label>취재 주제<input name="topic" required maxlength="180"></label><label>인터뷰 목적<textarea name="purpose" rows="3" required maxlength="600"></textarea></label>
    <label>희망 연락 방식<select name="channel">${['담당 기자를 통한 소개','전화','이메일','문자'].map(v=>option(v,v,'담당 기자를 통한 소개')).join('')}</select></label><button class="btn dark" type="submit">연결 요청 보내기</button></form>`,'form-dialog');
}
function responseForm(id,decision) {
  const r=state.requests.find(r=>r.id===id);if(!r)return;
  const labels={share:'연락처 공유',introduce:'직접 소개',forward:'연락 요청 전달',decline:'요청 거절'};
  state.modal={type:'response',id};
  showDialog(`${dialogHead(labels[decision],'group')}<form class="dialog-body form-stack" id="response-form" ${attrs(id)} data-decision="${esc(decision)}"><h2>${esc(r.name)}</h2>
    <p>${esc(r.requester)} 기자의 ‘${esc(r.topic)}’ 연결 요청에 응답합니다.</p>${decision==='share'?'<p class="note">승인하면 이 요청 기자에게 등록된 휴대전화 번호가 공개됩니다.</p>':''}
    <button class="btn dark" type="submit">${esc(labels[decision])} 확인</button></form>`,'form-dialog');
}
function interviewRecordForm(id,isRequest){
  state.modal={type:'record-interview',id};
  showDialog(`${dialogHead('실제 인터뷰 등록','mic')}<form class="dialog-body form-stack" id="interview-record-form" ${attrs(id)} data-request="${isRequest}"><label>인터뷰 날짜<input type="date" name="date" required></label>
    <label>취재 주제<input name="topic" maxlength="180" required></label><label>관련 기사<input type="url" name="articleUrl" placeholder="https://"></label>
    ${isRequest?'<label>인터뷰 담당자<select name="interviewer"><option value="owner">담당 기자 본인</option><option value="requester">연결 요청 기자</option></select></label>':''}
    <label class="check-label"><input type="checkbox" required>실제로 진행한 인터뷰임을 확인합니다.</label><button type="submit" class="btn dark">취재 이력에 등록</button></form>`,'form-dialog');
}
async function archiveImport(){
  state.modal={type:'archive-import'};
  showDialog(`${dialogHead(pagesMode?'중앙일보 기사 코멘트 추출':'중앙일보 원문 등록','file')}<form id="archive-import-form" class="dialog-body form-stack"><p class="field-help" id="archive-coverage"></p>
    <label>원문 URL<input type="url" name="url" required placeholder="https://www.joongang.co.kr/article/…"></label><p class="field-help">확인된 기사는 주소만으로 조회할 수 있습니다. 새 원문을 제공할 때는 제목과 발행일도 입력하세요.${pagesMode?' 붙여 넣은 본문은 이 브라우저에서 분석하고 결과를 미리 보여줍니다.':''}</p><label>기사 제목<input name="title" maxlength="300"></label>
    <div class="map-pair"><label>발행일<input type="date" name="date"></label><label>기자명<input name="byline" maxlength="120"></label></div>
    <label>부서<input name="department" maxlength="100"></label><label>허가된 기사 원문<textarea rows="6" name="text" maxlength="80000"></textarea></label>
    <label class="check-label"><input name="authorized" type="checkbox" required>${pagesMode?'이 원문을 분석할 권한이 있습니다.':'이 원문을 뉴스룸에서 등록하고 분석할 권한이 있습니다.'}</label>
    <button type="submit" class="btn dark">${pagesMode?'코멘트 확인':'원문 분석·등록'}</button></form>`,'form-dialog');
  if(!state.session?.isAdmin)return;
  try{const s=await api('archive/status');const el=$('#archive-coverage');if(el)el.textContent=[typeof s.coverage==='string'&&s.coverage,Number.isFinite(s.articles)&&'확인된 기사 '+s.articles+'건'].filter(Boolean).join(' · ');}catch{}
}
async function pathsDialog(id){
  const person=state.modal?.expert||byId(id);if(!person)return;
  state.modal={type:'paths',id,expert:person};showDialog(dialogHead('연결 경로','network')+'<div class="dialog-body"><p role="status">열람 가능한 연결 경로를 찾고 있습니다…</p></div>','form-dialog');
  const data=await api('paths?expertId='+encodeURIComponent(id));
  if(state.modal?.type!=='paths'||state.modal.id!==id)return;
  showDialog(`${dialogHead('연결 경로','network')}<div class="dialog-body"><h2>${esc(person.name)}</h2><p class="field-help">${esc(data.message||'접근 가능한 자료에 근거한 경로입니다.')}</p>
    ${(data.paths||[]).map(p=>`<article class="archive-item"><strong>${esc(p.label)}</strong><p>${esc((p.steps||[]).map(s=>s.label).join(' → '))}</p>${(p.evidence||[]).map(ev=>`<small>${external(ev.url,esc(ev.title||ev.kind||'근거 자료'))} ${esc(day(ev.date))}</small>`).join('')}
    <div class="toolbar">${p.reporterId?act('byline','기자 네트워크 보기','network','btn small',attrs(p.reporterId)):''}${p.requestable?act('request','담당 기자에게 연결 요청','group','btn small',attrs(p.expertId||id)):''}</div></article>`).join('')}</div>`,'form-dialog');
}
const correctionFields={affiliation:'소속 기관',position:'직책',phone:'연구실 직통전화',extension:'내선번호',department:'부서 사무실 전화',main:'기관 대표전화',email:'업무용 이메일'};
async function corrections(id){
  if(!state.session?.authenticated)return;
  state.modal={type:'corrections',id};
  showDialog(dialogHead('공개 정보 수정 제안','edit')+'<div class="dialog-body"><p role="status">제안을 불러오는 중…</p></div>','form-dialog');
  const {items=[]}=await api('experts/'+encodeURIComponent(id)+'/corrections');
  if(state.modal?.type!=='corrections'||state.modal.id!==id)return;
  showDialog(`${dialogHead('공개 정보 수정 제안','edit')}<div class="dialog-body"><form class="form-stack" id="correction-form" ${attrs(id)}>
    <label>수정 항목<select name="field">${Object.entries(correctionFields).map(([k,v])=>option(k,v,'affiliation')).join('')}</select></label>
    <label>공식 자료에서 확인한 값<input name="value" required maxlength="250"></label><label>출처 유형<select name="sourceType">${['기관 공식 프로필','기관 연락처 안내','기관 공식 발표','공식 연구실 홈페이지'].map(v=>option(v,v,'기관 공식 프로필')).join('')}</select></label>
    <label>자료 제목<input name="title" required maxlength="250"></label><label>공식 출처 URL<input type="url" name="url" required placeholder="https://"></label><label>근거 위치<input name="locator" required maxlength="350" placeholder="페이지, 표 또는 항목 이름"></label><label>확인일<input name="date" required type="date"></label><button type="submit" class="btn dark">검토 요청</button></form>
    ${items.length?`<section class="profile-section"><h3>수정 이력</h3>${items.map(x=>`<article class="archive-item"><strong>${esc(correctionFields[x.field||x.kind]||x.field||x.kind)} · ${esc(x.value)}</strong><small>${esc([{pending:'검토 대기',approved:'승인',rejected:'반려'}[x.status]||x.status,day(x.date)].filter(Boolean).join(' · '))}</small><p>${external(x.url||x.sourceUrl,esc([x.title,x.locator].filter(Boolean).join(' · ')||'공식 출처')+' '+icon('external',12))}</p>
    ${x.canReview?`<div class="toolbar">${['approve','reject'].map(v=>act('correction-review',v==='approve'?'승인':'반려',v==='approve'?'check':'close','btn small',attrs(x.id)+` data-person="${esc(id)}" data-decision="${v}"`)).join('')}</div>`:''}</article>`).join('')}</section>`:''}</div>`,'form-dialog');
}
function interviewDialog(id,kind,text,loading,data={}) {
  const titles={questions:'인터뷰 질문',email:'인터뷰 요청 이메일 초안',sms:'인터뷰 요청 문자 초안',summary:'자료 요약'};
  const e=byId(id); if(!e) return;
  showDialog(`${dialogHead(titles[kind],'mic')}<div class="dialog-body"><div class="interview-heading"><span class="avatar">${icon('user',20)}</span><div><h2>${esc(e.name)}</h2><p>${esc(personMeta(e))}</p></div></div>
    <div class="draft" role="status">${data.items?.length?`<ol class="interview-sources">${data.items.map(row=>`<li>${esc(row.text)}${row.sourceUrl?`<small>${external(row.sourceUrl,esc(row.title||'근거 원문 보기')+' '+icon('external',12))}</small>`:''}</li>`).join('')}</ol>`:esc(text)}</div>
    <div class="form-actions">${act('detail','프로필로 돌아가기','','btn',attrs(id))}${loading?'':act('copy-draft','복사','copy','btn dark')}</div></div>`,'form-dialog');
}
async function loadInterview(request){
  const id=request.expertId,kind=request.kind;
  const active={type:'interview',id,kind};state.modal=active;state.modalText='';
  interviewDialog(id,kind,'자료를 정리하고 있습니다…',true);
  try {
    const data=await api('interview','POST',request);
    if(state.modal===active){
      state.modalText=data.text;
      interviewDialog(id,kind,data.text,false,data);
    }
  } catch(error) {
    if(state.modal===active)interviewDialog(id,kind,error.message,true);
  }
}
async function favorite(id) {
  const e=byId(id); if(!e) return;
  await api('favorites','POST',{expertId:id,chatId:state.chatId,favorite:!e.favorite});
  await refreshCollections();
  const offset=$('#thread')?.scrollTop; main(); if($('#thread') && offset!==undefined) $('#thread').scrollTop=offset;
  if(state.modal?.id===id && state.modal.type==='detail') detailDialog({...byId(id),...(state.modal.expert||{})});
  notify(e.favorite?'저장한 전문가에서 해제했습니다.':'저장한 전문가에 추가했습니다.');
}
async function copyText(text) {
  if(!text) return;
  if(navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); notify('복사했습니다.'); return; } catch {}
  }
  const field=document.createElement('textarea'); field.value=text; field.className='copy-helper';
  ($('#dialog').open ? $('#dialog') : document.body).append(field); field.select();
  const ok=document.execCommand('copy'); field.remove(); notify(ok?'복사했습니다.':'복사 권한을 확인해 주세요.');
}
async function action(name,button) {
  const id=button?.dataset.id;
  if(name==='private-contact'||name==='intro-contact'){
    const kind=button.dataset.kind;
    const actionPath=(name==='intro-contact'?'requests/':'experts/')+encodeURIComponent(id)+'/contact-action';
    const response=await requestApi(actionPath,{method:'POST',cache:'no-store',credentials:'same-origin',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,chatId:state.chatId})});
    if(!response.ok)throw new Error('연락처 접근 권한을 확인하세요.');
    const href=await response.text();
    if(Object.hasOwn(contactKinds,kind)&&href?.startsWith(kind+':')&&!/[\r\n?#]/.test(href))location.assign(href);
    return;
  }
  if(!pagesMode||['alternatives','desk-alternatives','open-radar','official-detail','words-person','issue-person','words-topic','open-analysis','open-assembly'].includes(name)){
    if(presentationMode&&(name==='briefing'||name==='archive-now'))return;
    if(name==='briefing')return (await import('./newsroom.js?v=3cdba3290ec1')).briefing(newsroomTools());
    if(name==='demo-topic'){closeDialog();await route('home');const el=$('#prompt');el.value=id;el.dispatchEvent(new Event('input'));el.focus();return;}
    if(name==='demo-watch')return route('watch','',true,{q:id});
    if(name==='alternatives')return route('radar','',true,{person:id,days:Number(button.dataset.period)||7,alternatives:true});
    if(name==='open-radar')return route('radar','',true,{person:id,days:Number(button.dataset.period)||365,focus:button.dataset.focus});
    if(name==='desk-alternatives'){
      const days=Number(button.dataset.period)||365;
      closeDialog();
      return searchAlternatives({personId:id,name:button.dataset.name,topic:button.dataset.focus,days,scope:{days},reviewedOnly:true});
    }
    if(name==='archive-now'){
      const query=$('#prompt')?.value.trim()||'기준금리 인상이 주택 매수자의 대출 여력에 미치는 영향은?';
      return runSearch(query,{searchMode:'quick',allowExternal:false,searchSources:['archive','catalog'],filters:{}});
    }
    if(name==='record-graph')return route('graph','record:'+id);
    if(name==='official-detail')return (await import('./newsroom.js?v=3cdba3290ec1')).detail(id,newsroomTools());
    if(name==='words-person'||name==='issue-person')return route(name==='words-person'?'watch':'issue','',true,{person:id});
    if(name==='words-topic')return route('issue','',true,{q:id});
    if(name==='open-analysis')return route(button.dataset.view==='watch'?'watch':'issue','',true,{q:id,person:button.dataset.person});
    if(name==='open-assembly')return route('assembly','',true,{q:id});
    if(name==='experience'&&state.session.encryptedNewsroom){
      const e=state.modal?.expert||byId(id);if(!e)return;
      (await import('./newsroom.js?v=3cdba3290ec1')).loadStyle();
      return (await import('./experience.js')).experience(e,newsroomTools());
    }
  }
  if(name==='retry-pages') return location.reload();
  if(pagesMode&&name==='retry-titles'){
    const pos=state.messages.findIndex(m=>String(m.result?.titleSearch?.id)===id);
    if(pos>0){
      const result=state.messages[pos].result;
      findTitles(result,state.messages[pos-1].text);
      button.closest('.article-titles').outerHTML=titleSummary(result);
    }
    return;
  }
  if(name==='download-csv') return downloadApi('experts/export.csv','who-to-ask.csv');
  if(name==='download-vcard') return downloadApi(vcardPath(id),'contact.vcf');
  if(Object.hasOwn(names,name) && name!=='chat') return route(name);
  if(name==='open-chat') return route('chat',id);
  if(name==='toggle-side') {
    if(screenSmall.matches) state.menuOpen=!state.menuOpen;
    else document.body.classList.toggle('side-collapsed');
    syncSidebar(); (screenSmall.matches && state.menuOpen?$('.brand-row .icon-btn'):$('#header .icon-btn'))?.focus(); return;
  }
  if(name==='theme-toggle') return setTheme(isDark()?'light':'dark');
  if(name==='set-theme') return setTheme(button.dataset.themeValue);
  if(name==='suggest'){
    const question=suggested[Number(button.dataset.index)]?.[2];
    if(!question||state.view!=='home')return;
    return runSearch(question);
  }
  if(name==='manage-account') return accountForm(id);
  if(name==='copy-token' && state.modal?.type==='new-token')return copyText($('#issued-token').value);
  if(['edit-issues','repeat-search','remove-search-filter'].includes(name)){
    const request=searchFromTurn(button);if(!request)return;
    if(name==='edit-issues')return issueDialog(request);
    if(name==='remove-search-filter'){
      delete request.filters[button.dataset.key];
      state.searchFilters={...request.filters};
    }
    return runSearch(request.query,request);
  }
  if(name==='reset-search-filters'){
    const form=button.closest('form');
    for(const field of Object.keys(filterNames)){
      const input=form.elements.namedItem(field);
      if(input.type==='checkbox')input.checked=false;else input.value='';
    }
    return;
  }
  if(name==='scope')return scopeDialog();
  if(name==='detail') return openDetail(id);
  if(name==='background') return route('graph',id);
  if(name==='byline')return route('reporters',id);
  if(name==='paths')return pathsDialog(id);
  if(name==='corrections')return corrections(id);
  if(name==='correction-review'){
    await api('corrections/'+encodeURIComponent(id)+'/review','POST',{decision:button.dataset.decision});await refreshCollections();await corrections(button.dataset.person);notify('검토 결과를 저장했습니다.');return;
  }
  if(name==='inline-map'){
    const slot=button.parentElement.querySelector('.inline-map-slot'),opening=!slot.firstElementChild;
    button.setAttribute('aria-expanded',String(opening));button.querySelector('span').textContent=opening?'관계 지도 접기':'관계 지도 보기';
    if(opening){const map=document.createElement('source-map');map.dataset.chat=button.dataset.chat;map.dataset.turn=button.dataset.turn;slot.append(map);}else slot.replaceChildren();
    return;
  }
  if(name==='favorite') return favorite(id);
  if(name==='close') return closeDialog();
  if(name==='save-form' || name==='edit-record') return recordForm(id,name==='edit-record');
  if(name==='delete-form') return deleteForm(id);
  if(name==='merge-form') return mergeForm(id);
  if(name==='delete-record') {
    await api('experts/'+encodeURIComponent(id),'DELETE',{}); closeDialog(); await refreshCollections();
    await route('db'); notify('취재원을 삭제했습니다.'); return;
  }
  if(name==='copy-contact') {
    const e=state.modal?.expert || byId(id); if(!e) return;
    if(!pagesMode&&e.usage)await api('experts/'+encodeURIComponent(id),'POST',{event:'contact'});
    const contacts=(e.contacts||[]).map(c=>[contactLabels[c.type]||c.type,c.value].join(' '));
    if(e.mobile) contacts.push('내부 휴대전화 '+e.mobile);
    for(const c of e.internalContacts||[]) if(c.value!==e.mobile)contacts.push('내부 연락처 '+c.value);
    return copyText([e.name,e.affiliation,...contacts].filter(Boolean).join('\n'));
  }
  if(name==='copy-draft') return copyText(state.modalText);
  if(name==='request') return requestForm(id);
  if(name==='respond') return responseForm(id,button.dataset.decision);
  if(name==='record-interview') return interviewRecordForm(id,button.dataset.request==='1');
  if(name==='interview') {
    const request={expertId:id,chatId:state.chatId,kind:button.dataset.kind,searchMode:'quick',allowExternal:false};
    return loadInterview(request);
  }
  if(name==='filters') { state.filtersOpen=!state.filtersOpen; main(); return; }
  if(name==='import') return importDialog();
  if(name==='archive-import') return archiveImport();
  if(name==='archive-review'){
    await api('archive/review/'+encodeURIComponent(id),'POST',{decision:button.dataset.decision});
    await route('settings');notify('원문 검토 결과를 저장했습니다.');return;
  }
  if(name==='logout') { await api('logout','POST',{}); return resetSession(); }
}
document.addEventListener('click', event=>{
  const button=event.target.closest('[data-action]');
  if(button) { action(button.dataset.action,button).catch(error=>notify(error.message)); return; }
  if(event.target===$('#scrim')) { closeMobile(); $('#header .icon-btn').focus(); }
  if(event.target===$('#dialog')) {
    const box=event.target.getBoundingClientRect();
    if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) closeDialog();
  }
  if(state.scopeOpen && !event.target.closest('.scope-wrap')) {
    state.scopeOpen=false; $('.scope-note')?.remove(); $('.scope-trigger')?.setAttribute('aria-expanded','false');
  }
});
document.addEventListener('graph-expert',async event=>{
  try{
    const {id,nodeId}=event.detail;
    if(byId(id))return await openDetail(id);
    const {expert}=event.target.closest('[data-reporter-mode]')?await api('experts/'+encodeURIComponent(id)):await api('graph/profile?nodeId='+encodeURIComponent(nodeId));
    if(!expert)throw new Error('전문가 프로필을 확인할 수 없습니다.');
    state.graphPerson=expert;state.modal={type:'detail',id:expert.id,expert};detailDialog(expert);
  }catch(err){notify(err.message);}
});
$('#dialog').addEventListener('close',()=>{
  if($('#dialog').open)return;
  const toast=$('#toast'); if(toast && $('#dialog').contains(toast)) { toast.hidden=true; document.body.append(toast); }
  state.modal=null; state.modalText=''; $('#dialog').innerHTML='';
  if(dialogOpener?.isConnected) dialogOpener.focus();
});
document.addEventListener('keydown',e=>{
  if(e.target.id==='prompt' && e.key==='Enter' && !e.shiftKey && !e.isComposing && e.keyCode!==229) {
    e.preventDefault(); if(!state.busy) runSearch(e.target.value.trim());
  }
  if(e.key==='Escape' && state.menuOpen) { closeMobile(); $('#header .icon-btn').focus(); }
  if(e.key==='Escape' && state.scopeOpen) { state.scopeOpen=false; $('.scope-note')?.remove(); $('.scope-trigger')?.setAttribute('aria-expanded','false'); }
});
document.addEventListener('input',e=>{
  if(e.target.id==='prompt') { state.text=e.target.value; sizePrompt(); }
  if(e.target.id==='library-query') { state.libraryQuery=e.target.value; $('#library-rows').innerHTML=libraryRows(); }
});
document.addEventListener('change',e=>{
  if(e.target.id==='sort' || e.target.dataset.filter) {
    if(e.target.id==='sort') state.sort=e.target.value;
    else state.filters[e.target.dataset.filter]=e.target.value;
    $('#library-rows').innerHTML=libraryRows();
  }
  if(e.target.name==='sharing' && $('#share-help')) {
    $('#share-help').textContent=privateLevels[e.target.value];
    $('#share-scopes').hidden=!['shared','request'].includes(e.target.value);
  }
});
function recordPayload(form,values){
  const expert=state.modal.expert,source=expert.sourceProfile||expert, edits={};
  for(const key of ['name','affiliation','position']){
    const value=values[key].trim();
    if(value!==(source[key]||''))edits[key]=value;
  }
  const fields=values.fields.split(/[,·]/).map(v=>v.trim()).filter(Boolean);
  if(JSON.stringify(fields)!==JSON.stringify(source.fields||[]))edits.fields=fields;
  const original=source.contacts||[];
  const selected=[...form.querySelectorAll('[name=includeContact]:checked')].map(el=>original[Number(el.value)]);
  if(selected.length!==original.length)edits.contacts=selected;
  const shared=['shared','request'].includes(values.sharing);
  const data={sharing:values.sharing,scope:shared?values.scope:'owner',contactScope:shared?values.contactScope:'owner',edits};
  for(const key of ['mobile','notes','lastContact','articleUrl'])if(key in values && (key!=='mobile'||values[key].trim()))data[key]=values[key];
  return data;
}
async function submit(form) {
  if(form.id==='compose') {
    if(state.busy) state.controller?.abort();
    else if(!state.text.trim()) $('#prompt').focus();
    else await runSearch(state.text.trim());
    return;
  }
  const values=Object.fromEntries(new FormData(form));
  if(form.id==='scope-form'){
    const filters={};
    if(values.expertType)filters.expertType=values.expertType;
    if(values.region.trim())filters.region=values.region.trim();
    if(values.years)filters.years=Number(values.years);
    for(const k of ['hasContact','internal','joongang'])if(values[k])filters[k]=true;
    const selected=new FormData(form).getAll('searchSource');if(!selected.length)throw new Error('검색 자료원을 하나 이상 선택하세요.');
    state.searchMode='quick';state.searchFilters=filters;state.searchSources=selected.length===defaultSources.length&&defaultSources.every(k=>selected.includes(k))?null:selected;state.allowExternal=Boolean(values.allowExternal);
    closeDialog();$('.compose-wrap').outerHTML=composer(state.view==='home');sizePrompt();$('#prompt').focus();
  } else if(form.id==='issues-form'){
    const issues=values.issues.split('\n').map(line=>line.trim()).filter(Boolean);
    if(!issues.length)throw new Error('취재 쟁점을 입력해 주세요.');
    const request={...state.modal.request,issues};
    closeDialog();await runSearch(request.query,request);
  } else if(form.id==='account-form'){
    const id=form.dataset.id;
    const body={name:values.name,department:values.department,role:values.role};
    if(state.session.encryptedNewsroom)body.canImport=Boolean(values.canImport);
    if(id){body.active=Boolean(values.active);await api('admin/accounts/'+encodeURIComponent(id),'PATCH',body);closeDialog();await route('settings');}
    else{
      const response=await api('admin/accounts','POST',{...body,id:values.accountId});
      await route('settings');
      if(response.token){
        state.modal={type:'new-token'};
        showDialog(`${dialogHead('기자 접속 토큰','group')}<div class="dialog-body form-stack"><p>이 토큰은 지금 한 번 표시됩니다. 등록한 기자에게 안전하게 전달하세요.</p><label>발급된 토큰<input readonly type="password" autocomplete="off" value="${esc(response.token)}" id="issued-token"></label>
        <div class="form-actions">${act('copy-token','토큰 복사','copy','btn')}${act('close','확인','','btn dark')}</div></div>`,'form-dialog');
      }
    }
  } else if(form.id==='record-form') {
    const id=form.dataset.id;
    const data=pagesMode?{sharing:'private'}:recordPayload(form,values);
    if(form.dataset.editing==='true') await api('experts/'+encodeURIComponent(id),'PATCH',data);
    else await api('experts','POST',{expertId:id,chatId:state.chatId,...data});
    await refreshCollections();
    if(state.view==='chat' && state.chatId) state.messages=(await api('chats/'+encodeURIComponent(state.chatId))).messages || [];
    main(); await openDetail(id); notify('취재원 DB에 저장했습니다.');
  } else if(form.id==='merge-form') {
    const id=form.dataset.id;
    await api('experts/'+encodeURIComponent(id)+'/merge','POST',{otherId:values.otherId});
    await refreshCollections(); main(); await openDetail(id); notify('두 취재원 기록을 병합했습니다.');
  } else if(form.id==='import-form') {
    if(values.file.size>1024*1024) throw new Error('1 MB 이하의 CSV 파일을 선택해 주세요.');
    const data=await api('experts/import','POST',{csv:await values.file.text()});
    closeDialog(); await refreshCollections(); main(); notify(data.message || `${data.imported || 0}명을 가져왔습니다.`);
  } else if(form.id==='request-form'){
    const data=await api('experts/'+encodeURIComponent(form.dataset.id)+'/request','POST',values);closeDialog();notify(data.message||'담당 기자에게 연결을 요청했습니다.');
  } else if(form.id==='correction-form'){
    await api('experts/'+encodeURIComponent(form.dataset.id)+'/corrections','POST',values);await corrections(form.dataset.id);notify('공식 근거와 함께 수정 제안을 등록했습니다.');
  } else if(form.id==='response-form'){
    await api('requests/'+encodeURIComponent(form.dataset.id)+'/respond','POST',{decision:form.dataset.decision});closeDialog();await route('settings');notify('응답을 저장했습니다.');
  } else if(form.id==='interview-record-form'){
    const id=form.dataset.id,fromRequest=form.dataset.request==='true';
    await api((fromRequest?'requests/':'experts/')+encodeURIComponent(id)+(fromRequest?'/interview':'/interviews'),'POST',values);
    closeDialog();if(fromRequest)await route('settings');else{await refreshCollections();await openDetail(id);}notify('실제 인터뷰를 등록했습니다.');
  } else if(form.id==='archive-import-form'){
    const data=await api('archive/import','POST',{...values,authorized:true});
    state.modal={type:'archive-result'};showDialog(`${dialogHead('원문 검토 결과','file')}<div class="dialog-body"><p>${esc(data.message||'원문을 등록했습니다.')}</p>
    ${(data.mentions||[]).map(m=>`<article class="archive-item"><strong>${esc(m.name)}</strong><small>${data.indexed?'원문 대조 완료':'추출 후보'} · ${esc(m.kind||m.date||'')}</small>${m.quote?`<blockquote>${esc(m.quote)}</blockquote>`:''}</article>`).join('')}<div class="form-actions">${act('close','닫기','','btn')}</div></div>`,'form-dialog');
  } else if(form.id==='login') {
    await api('login','POST',{token:values.token}); form.reset(); await resetSession();
  }
}
document.addEventListener('submit',e=>{
  e.preventDefault();
  const form=e.target;
  if(form.id!=='compose' && form.dataset.pending==='true') return;
  if(form.id!=='compose') form.dataset.pending='true';
  submit(form).catch(error=>notify(error.message)).finally(()=>delete form.dataset.pending);
});
async function resetSession() {
  if(!pagesMode)(await import('./newsroom.js?v=3cdba3290ec1')).resetBriefing();
  state.chats=[]; state.experts=[]; state.saved=[]; state.favoriteReady=false; state.chatId=null;
  state.messages=[]; state.requests=[]; state.modal=null; state.graphPerson=null; state.archiveReviews=[];state.diversity=null;state.session=await api('session');
  state.accounts=[];state.audit=[];state.searchFilters={};await Promise.all([refreshChats(),refreshCollections()]);
  await route('home'); notify(state.session.demo===false?'뉴스룸에 로그인했습니다.':'개인 워크스페이스로 전환했습니다.');
}
async function init() {
  const initialView=version;
  render();
  try {
    state.session=await api('session');
    updateBoot(11);
    await Promise.all([refreshChats(),refreshCollections()]);
    updateBoot(12);
    pagesBoot='ready';
    if(pagesMode){
      $('.hero-intro [role="status"]')?.remove();
      document.querySelectorAll('.home .send,.home .suggest').forEach(button=>button.disabled=false);
    }
    if(initialView===version && state.view==='home' && (!location.hash || location.hash==='#home')){
      sidebar();header();
      if(document.activeElement!==$('#prompt'))main();
    } else if(initialView===version)await fromHash();
  } catch(error) {
    if(pagesMode) { pagesBoot='failed'; render(); }
    notify(error.message);
  }
}
init();

// Source selection is independent of the existing search filters.
document.addEventListener('change',e=>{const form=e.target.closest?.('#scope-form');if(!form)return;const boxes=[...form.querySelectorAll('input[name="searchSource"]')],all=form.querySelector('#all-sources');if(!all)return;if(e.target===all)boxes.forEach(b=>b.checked=all.checked);else if(e.target.name==='searchSource')all.checked=boxes.every(b=>b.checked);});
