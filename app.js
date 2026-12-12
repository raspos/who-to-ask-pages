import { icon } from './icons.js';
import { apiURL, downloadApi, pagesMode, requestApi } from './transport.js';
import './graph.js';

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
const contactLabels = {phone:'연구실 직통전화',extension:'내선번호',department:'부서 사무실',main:'기관 대표전화',press:'보도자료 문의전화',email:'업무용 이메일'};
const providerStatus = {ok:'검색 완료',error:'연결 실패',disabled:'검색 생략',offline:'오프라인',cached:'이전 조회 결과'};
const suggested = [
  ['economy','산업·경제','반도체 호황에도 내수가 부진한 이유'],
  ['education','교육','수능 출제 경험이 있는 전문가'],
  ['housing','금융·부동산','가계부채와 부동산을 연구한 경제학자'],
  ['cpu','기술·노동','AI 시대 노동시장 변화를 연구한 전문가']
];
const names = {home:'새 취재',chat:'취재 대화',db:'취재원 DB',graph:'관계 지도',reporters:pagesMode?'기자 네트워크':'나의 취재 네트워크',saved:'저장한 전문가',history:'최근 취재 검색',settings:'설정'};
const state = {
  view:'home', session:null, chats:[], messages:[], chatId:null, experts:[], saved:[], favoriteReady:false,
  requests:[], busy:false, progress:'', controller:null, text:'', libraryQuery:'', filters:{}, sort:'new',
  menuOpen:false, scopeOpen:false, filtersOpen:false, modal:null, modalText:'', modalKind:'', loading:false,graphId:'',graphPerson:null,diversity:null,archiveReviews:[]
};
const screenSmall = matchMedia('(max-width: 800px)');
const systemDark = matchMedia('(prefers-color-scheme: dark)');
let timer;
let version = 0;
let dialogOpener;
let theme = 'system';
let pagesBoot = pagesMode ? 'loading' : 'ready';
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
  const nav = (key, label, glyph) => act(key, label, glyph, 'nav-link' + (state.view === key ? ' active' : ''), state.view === key ? 'aria-current="page"' : '');
  $('#sidebar').innerHTML = `<div class="brand-row"><button type="button" data-action="home" class="brand">${brand()}<span><strong>누구한테 물어보지?</strong><small>WHO TO ASK <b>·</b> by databrew</small></span></button>${ib('toggle-side','사이드바 닫기','panel')}</div>
    <div class="side-scroll"><button type="button" data-action="home" class="new-button">${icon('edit',18)}<span>새 취재</span>${icon('plus',16)}</button>
    <nav class="side-nav" aria-label="취재 탐색">${nav('db','취재원 DB','db')}${nav('graph','관계 지도','network')}${nav('reporters',names.reporters,'group')}${nav('saved','저장한 전문가','bookmark')}</nav>
    <div class="recent"><div class="recent-title"><button type="button" data-action="history" ${state.view === 'history' ? 'aria-current="page"':''}>최근 취재 검색</button>${ib('history','최근 취재 검색 전체 보기','history')}</div>
    ${state.chats.length ? state.chats.slice(0,9).map(c => act('open-chat',c.title || '취재 대화','bubble','saved-chat' + (state.view === 'chat' && state.chatId === c.id ? ' selected' : ''),attrs(c.id))).join('') : '<p>아직 취재 기록이 없습니다.</p>'}</div></div>
    <div class="side-bottom">${nav('settings','설정','settings')}<button type="button" data-action="settings" class="account"><span class="account-icon">${icon('briefcase',18)}</span><span><strong>${esc(pagesMode ? '공개 데모' : state.session?.demo === false ? state.session.user?.newsroom || '뉴스룸' : '내 뉴스룸')}</strong><small>${esc(pagesMode ? '이 브라우저에 저장' : state.session?.demo === false ? state.session.user?.name || '뉴스룸 구성원' : '개인 워크스페이스')}</small></span>${icon('chevrons',15)}</button></div>`;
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
  const crumb = state.view === 'chat' ? '취재 대화' : names[state.view];
  $('#header').innerHTML = `<div class="crumb ${state.view==='home'?'home-crumb':''}">${ib('toggle-side','사이드바 열기','panel')}<span class="crumb-icon">${icon('briefcase',15)}</span><span class="space-name">뉴스룸</span><span class="crumb-slash">/</span><strong>${esc(crumb)}</strong>
    ${state.view==='home'?'<span class="mobile-brand"><b>누구한테 물어보지?</b><small>WHO TO ASK · by databrew</small></span>':''}</div>${ib('theme-toggle',isDark() ? '라이트 모드로 변경' : '다크 모드로 변경',isDark()?'sun':'moon')}`;
}
screenSmall.addEventListener('change', () => { state.menuOpen = false; syncSidebar(); });
function composer(home) {
  return `<div class="compose-wrap"><form class="composer" id="compose">
    <textarea id="prompt" rows="1" maxlength="1200" aria-label="취재 주제나 궁금한 점" placeholder="${home ? '취재 주제나 궁금한 점을 입력하세요.' : '추가로 궁금한 점을 입력하세요.'}" ${state.busy ? 'disabled' : ''}>${esc(state.text)}</textarea>
    <div class="compose-actions"><div class="scope-wrap"><button type="button" class="scope-trigger" data-action="scope" aria-expanded="${state.scopeOpen}">${icon('globe',15)}<span>전문가 검색</span>${icon('down',12)}</button>
    ${state.scopeOpen ? `<div class="scope-note"><strong>검색 범위</strong><p>${pagesMode?'중앙일보 공개 기사 색인과 전문가 자료집을 검색합니다. 지원하는 연구 주제는 OpenAlex와 Crossref에서도 조회합니다.':'학술자료, 기관 공개 자료와 열람 가능한 뉴스룸 취재원을 함께 검색합니다. 결과에서 각 출처를 확인할 수 있습니다.'}</p></div>` : ''}</div>
    <button class="send" type="submit" ${pagesBoot==='ready'?'':'disabled'} aria-label="${state.busy ? '검색 화면에서 중지' : '질문 보내기'}" title="${state.busy ? '검색 화면에서 중지':'질문 보내기'}">${icon(state.busy?'stop':'send',20)}</button></div></form></div>`;
}
function homeView() {
  const status = pagesBoot === 'loading' ? '공개 검색 자료를 불러오는 중…' : pagesBoot === 'failed' ? '공개 검색 자료를 불러오지 못했습니다. ' + act('retry-pages','다시 시도','history','btn small') : '공개 데모 · 취재 기록은 이 브라우저에 저장됩니다.';
  return `<section class="home"><div class="home-content"><div class="hero-intro">
    <div class="notebook" aria-hidden="true"><div class="notebook-back"></div><div class="notebook-front"><div class="rings"><i></i><i></i><i></i></div>${icon('mic',26)}<span class="notebook-line"></span></div></div>
    <h1>누구에게 물어볼까요?</h1><p ${pagesMode?'role="status"':''}>${pagesMode?status:'좋은 기사는 좋은 취재원에서 시작된다.'}</p></div>
    ${composer(true)}
    <section class="suggestions" aria-labelledby="examples-title"><h2 id="examples-title">추천 질문</h2><div class="suggest-grid">
    ${suggested.map(([glyph,tag,question],i)=>`<button type="button" class="suggest" data-action="suggest" data-index="${i}" ${pagesBoot==='ready'?'':'disabled'}><span class="suggest-icon">${icon(glyph,19)}</span><span class="suggest-copy"><small>${tag}</small><span>${question}</span></span><span class="suggest-arrow">${icon('arrowup',14)}</span></button>`).join('')}
    </div></section></div></section>`;
}
function sourceBadge(e) {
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
function personMeta(e) { return [e.affiliation, e.position].filter(Boolean).join(' · ') || '현재 소속·직책 미확인'; }
function profileRow(expert) {
  const e = canonical(expert);
  const evidence = (e.evidence || []).filter(x => x.title);
  return `<article class="expert-row"><div class="expert-top"><button class="person" data-action="detail" ${attrs(e.id)}><span class="avatar">${icon('user',20)}</span><span><strong>${esc(e.name)}</strong><small>${esc(personMeta(e))}</small></span></button>
    ${ib('favorite',e.favorite?'저장한 전문가에서 해제':'전문가 즐겨찾기','bookmark',attrs(e.id)+` aria-pressed="${Boolean(e.favorite)}"`)}</div>
    ${e.reason ? `<p class="reason">${esc(e.reason)}</p>` : ''}
    ${evidence.length ? `<div class="row-evidence">${icon('file',15)}${external(evidence[0].url,esc(evidence[0].title))}</div>` : ''}
    <div class="row-foot"><span>${esc(sourceBadge(e))}${e.saved ? ' · DB 등록됨':''}</span>${act('detail','상세 보기','arrowright','text-btn',attrs(e.id))}</div></article>`;
}
function resultView(result) {
  const sources = Array.isArray(result.sources) ? result.sources : [];
  const leads = Array.isArray(result.webLeads) ? result.webLeads : [];
  const graphEvidence=Array.isArray(result.graphEvidence)?result.graphEvidence:[];
  const relationAnswer=result.mode==='graph'||result.plan?.reporterNetwork;
  const experts=result.experts||[], archive=experts.filter(e=>e.joongang?.totalCount||e.origin==='archive');
  const local=experts.filter(e=>!archive.includes(e)&&e.origin==='internal');
  const fresh=experts.filter(e=>!archive.includes(e)&&e.origin!=='internal');
  const group=(title,items)=>`<h2>${title} <span>${items.length}</span></h2><div class="expert-list">${items.map(profileRow).join('')}</div>`;
  return `<div class="result"><div class="answer-brand">${brand()}<strong>WHO TO ASK</strong></div>
    ${result.message ? `<p class="result-message">${esc(result.message)}</p>` : ''}
    ${archive.length?group('중앙일보 기존 취재원',archive):result.mode!=='followup'&&!relationAnswer?'<p class="archive-status">중앙일보 기존 취재원 · 이 검색에서 연결된 원문은 추가 확인이 필요합니다.</p>':''}
    ${fresh.length?group('새롭게 발굴한 전문가',fresh):''}${local.length?group(pagesMode?'이 브라우저에 저장한 취재원':'뉴스룸 취재원',local):''}
    ${!experts.length&&result.mode!=='followup'&&!relationAnswer?'<p class="empty-text">검색어를 다른 연구 주제나 기관명으로 바꿔 보세요.</p>':''}
    ${graphEvidence.length?`<div class="answer-evidence"><h3>관계 근거</h3>${graphEvidence.map(ev=>`<div class="map-citation"><strong>${external(ev.url,esc(ev.title||ev.kind||'근거 자료'))}</strong><small>${esc([ev.kind,ev.date,ev.locator].filter(Boolean).join(' · '))}</small>${ev.excerpt?`<p>${esc(ev.excerpt)}</p>`:''}</div>`).join('')}</div>`:''}
    ${result.plan?.reporterNetwork?act('reporters','기자 네트워크 보기','group','btn small'):''}
    ${leads.length ? `<details class="source-status"><summary>추가 확인할 웹 검색 자료 (${leads.length})</summary><ul>${leads.map(l=>`<li>${external(l.url,esc(l.title))}</li>`).join('')}</ul></details>`:''}
    ${sources.length ? `<details class="source-status"><summary>검색 출처 및 연결 상태</summary><ul>${sources.map(s => `<li>${esc(typeof s === 'string' ? s : [s.name || s.provider || s.source,providerStatus[s.status] || s.status,typeof s.count==='number' && ['cached','ok'].includes(s.status) ? s.count+'건':'',s.detail].filter(Boolean).join(' · '))}</li>`).join('')}</ul>${result.plan?.method?`<p>질문 분석 · ${esc(result.plan.method)}</p>`:''}</details>` : ''}
    ${result.experts?.length ? `<div class="inline-map">${act('inline-map','관계 지도 보기','network','btn',`aria-expanded="false" data-turn="${esc(result.graphTurn||'')}" data-chat="${esc(result.graphChatId||state.chatId)}"`)}<div class="inline-map-slot"></div></div>`:''}</div>`;
}
function chatView() {
  return `<section class="conversation"><div class="thread-scroll" id="thread"><div class="thread-content">
    ${state.messages.map(m => m.role === 'user' ? `<div class="user-wrap"><p class="user-message">${esc(m.text)}</p></div>` : m.result ? resultView(m.result) : `<div class="answer-text"><div class="answer-brand">${brand()}<strong>WHO TO ASK</strong></div><p>${esc(m.text)}</p></div>`).join('')}
    ${state.busy ? `<div class="progress" role="status"><div class="answer-brand">${brand()}<strong>WHO TO ASK</strong></div><p><i class="pulse"></i><span id="progress-text">${esc(state.progress)}</span></p></div>` : ''}</div></div>
    <div class="docked">${composer(false)}</div></section>`;
}
function emptyState(symbol, title, text, action, label) {
  return `<div class="empty-state"><div class="empty-icon">${icon(symbol,27)}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${action ? act(action,label,'plus','btn') : ''}</div>`;
}
function option(value, label, current) {
  return `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`;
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
    ${db ? `<div class="toolbar">${act('archive-import',pagesMode?'기사 코멘트 추출':'중앙일보 원문 등록','file','btn')}${act('import','가져오기','upload','btn')}${pagesMode?act('download-csv','내보내기','download','btn'):`<a class="btn" href="${esc(apiURL('experts/export.csv'))}" download>${icon('download',16)}내보내기</a>`}</div>` : ''}</div>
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
  const start = '<section class="page narrow"><div class="page-heading"><div><h1>설정</h1></div></div>' + appearance;
  if(pagesMode) return start + `<section class="setting-block"><h2>공개 데모</h2><div class="account-detail"><div class="account-icon">${icon('briefcase',21)}</div><div><strong>브라우저 워크스페이스</strong><p>대화와 저장한 전문가는 이 브라우저에 보관합니다. 사이트 데이터를 지우면 함께 삭제됩니다.</p></div></div><p class="note">공개 출처를 검색하고 기자·전문가 관계를 탐색할 수 있습니다. 뉴스룸 로그인과 비공개 취재 기록은 서버 버전에서 이용하세요.</p></section></section>`;
  return start + `
    <section class="setting-block"><h2>뉴스룸 계정</h2><div class="account-detail"><div class="account-icon">${icon('briefcase',21)}</div><div><strong>${esc(s?.demo === false ? s.user?.newsroom || '뉴스룸' : '개인 워크스페이스')}</strong><p>${esc(s?.demo === false ? s.user.name : '이 브라우저의 데모 세션에서 취재원 DB를 사용합니다.')}</p></div></div>
    ${s?.demo === false ? act('logout','로그아웃','','btn') : '<form id="login"><label>뉴스룸 접속 토큰<input type="password" name="token" required autocomplete="off" placeholder="관리자가 발급한 토큰"></label><button type="submit" class="btn dark">로그인</button></form>'}</section>
    <section class="setting-block"><h2>취재원 공유</h2>${Object.entries(share).map(([key,label])=>`<div class="permission-line"><strong>${label}</strong><p>${privateLevels[key]}</p></div>`).join('')}
    ${!s?.privateDataEnabled ? '<p class="note">현재 워크스페이스에서는 비공개 휴대전화 번호와 내부 메모 입력이 제한됩니다.</p>':''}</section>
    ${s?.demo === false ? `<section class="setting-block"><h2>뉴스룸 연결 요청</h2>${requestRows()}</section>`:''}
    <section class="setting-block"><h2>중앙일보 원문 검토</h2>${archiveReviews()}</section>
    ${s?.isAdmin && state.diversity?`<section class="setting-block"><h2>뉴스룸 취재원 다양성</h2><p class="field-help">${esc(state.diversity.basis)}</p>${[['조직 집계',state.diversity.metrics],['전문 분야',state.diversity.fields],['소속 기관',state.diversity.organizations]].filter(([,rows])=>rows?.length).map(([label,rows])=>`<details class="source-status"><summary>${label}</summary>${rows.map(r=>`<p>${esc(r.label)} · ${esc(r.value)}</p>`).join('')}</details>`).join('')}</section>`:''}</section>`;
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
    ${r.sharedContact?`<p>승인된 연락처 · <a href="${esc(contactHref({type:'mobile',value:r.sharedContact}))}">${esc(r.sharedContact)}</a></p>`:''}
    ${r.direction==='received'&&r.status==='pending'?`<div class="toolbar">${[['share','연락처 공유'],['introduce','직접 소개'],['forward','연락 요청 전달'],['decline','거절']].filter(([v])=>v!=='share'||r.canShareContact).map(([v,l])=>act('respond',l,'','btn small',attrs(r.id)+` data-decision="${v}"`)).join('')}</div>`:''}
    ${r.interviewRecorded?'<small>인터뷰 기록 등록됨</small>':r.direction==='received'&&['shared','introduced','forwarded'].includes(r.status)?act('record-interview','실제 인터뷰 등록','mic','btn small',attrs(r.id)+' data-request="1"'):''}</article>`).join('');
}
function graphPage(){
  return `<section class="page graph-page"><div class="page-heading"><div><h1>관계 지도</h1><p>사람과 기관, 연구 자료를 잇는 관계를 탐색하고 각 연결의 근거를 확인하세요.</p></div></div>
    <source-map ${state.graphId?`data-expert="${esc(state.graphId)}"`:''}></source-map></section>`;
}
function reportersPage(){
  return `<section class="page graph-page"><div class="page-heading"><div><h1>${state.graphId?'기자 취재 네트워크':names.reporters}</h1><p>${pagesMode?'작성 기사와 인용된 전문가를 따라 기자별 취재 분야를 살펴보세요.':'공개 기사 속 인용 관계와 확인된 인터뷰 기록을 따라 연결 경로를 살펴보세요.'}</p></div></div>
    <source-map data-reporter-mode="1" ${state.graphId?`data-reporter="${esc(state.graphId)}"`:''}></source-map></section>`;
}
function main() {
  $('#main').innerHTML = state.loading ? '<section class="page"><p role="status" class="muted">불러오는 중…</p></section>' :
    state.view === 'home' ? homeView() : state.view === 'chat' ? chatView() :
    ['db','saved'].includes(state.view) ? libraryView() : state.view === 'graph' ? graphPage() : state.view==='reporters'?reportersPage():state.view === 'history' ? historyView() : settingsView();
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
async function route(view, id, push = true) {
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
    } else if(view === 'db' || view === 'saved') { await refreshCollections(); }
    else if(view === 'history') await refreshChats();
    else if(view === 'settings') {
      state.archiveReviews=pagesMode?[]:(await api('archive/review')).items || [];
      state.requests = state.session?.demo===false?(await api('requests')).requests || []:[];
      state.diversity=state.session?.isAdmin?await api('diversity'):null;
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
  return route(view === 'chat' && id ? 'chat' : Object.hasOwn(names,view) && view !== 'chat' ? view : 'home',id ? decodeURIComponent(id) : null,false);
}
window.addEventListener('popstate', fromHash);
async function runSearch(query) {
  if(!query || state.busy || pagesBoot !== 'ready') return;
  const flag = ++version;
  state.messages.push({role:'user',text:query});
  state.view='chat'; state.busy=true; state.scopeOpen=false; state.text='';
  state.progress='취재 질문을 전송하고 있습니다.'; state.loading=false;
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
    const r=await requestApi('search',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,chatId:state.chatId}),signal:controller.signal});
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
  if(['phone','main','department','press','mobile'].includes(c.type) && /^[+\d()\s.-]{6,30}$/.test(c.value)) return 'tel:'+c.value.replace(/[()\s.-]/g,'');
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
    if(!contacts.length && !['phone','extension','email'].includes(type)) return '';
    return `<div><dt>${label}</dt><dd>${contacts.length ? contacts.map(c=>{
      const href=contactHref(c);
      const dates = [c.sourceDate && day(c.sourceDate)+' 자료',c.verifiedAt && day(c.verifiedAt)+' 확인'].filter(Boolean).join(' · ');
      return `<span class="contact-value">${href?`<a href="${esc(href)}">${esc(c.value)}</a>`:esc(c.value)} ${external(c.sourceUrl,icon('external',12)+'<span class="sr-only">연락처 출처</span>')}<small>${esc(dates)}</small></span>`;
    }).join('') : '<span class="muted">미확인</span>'}</dd></div>`;
  }).join('');
  return `<dl class="contact-grid">${rows}${e.profileUrl ? `<div><dt>공식 프로필</dt><dd>${external(e.profileUrl,'기관 페이지 '+icon('external',12))}</dd></div>`:''}
  ${e.mobile ? `<div><dt>내부 휴대전화</dt><dd><a href="${esc(contactHref({type:'mobile',value:e.mobile}))}">${esc(e.mobile)}</a></dd></div>`:''}</dl>
  <div class="toolbar">${(e.contacts?.length || e.mobile)?act('copy-contact','연락처 복사','copy','btn small',attrs(e.id)):''}${pagesMode?act('download-vcard','vCard','download','btn small',attrs(e.id)):`<a class="btn small" href="${esc(apiURL(vcardPath(e.id)))}" download>${icon('download',14)}vCard</a>`}
  ${e.sharing==='request' && !e.canEdit ? act('request','담당 기자에게 연결 요청','group','btn small',attrs(e.id)):''}</div>`;
}
function archiveTimeline(j){
  if(!j?.totalCount)return '';
  return `<section class="profile-section archive-timeline"><h3>중앙일보 취재 이력</h3><div class="meta-line">검색 범위 내 확인 건수 ${esc(j.totalCount)}건 · 이번 주제 관련 ${esc(j.relatedCount??0)}건</div>
    ${j.firstDate||j.lastDate?`<p class="field-help">첫 확인 ${esc(day(j.firstDate)||'미확인')} · 최근 확인 ${esc(day(j.lastDate)||'미확인')}</p>`:''}
    ${(j.timeline||[]).map(t=>`<article class="archive-item"><small>${esc([day(t.date),t.department,t.topic].filter(Boolean).join(' · '))} ${byline(t)}</small><strong>${external(t.url,esc(t.title)+' '+icon('external',12))}</strong>
      ${t.quote?`<blockquote>${esc(t.quote)}</blockquote>`:''}${t.context?`<p>${esc(t.context)}</p>`:''}
      ${t.affiliationAtTime||t.positionAtTime?`<small>기사 당시 · ${esc([t.affiliationAtTime,t.positionAtTime].filter(Boolean).join(' · '))}</small>`:''}${t.attribution?`<small>발언 귀속 · ${esc(t.attribution)}</small>`:''}</article>`).join('')}</section>`;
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
    ${e.changeCandidate?`<p class="note">소속 변경 후보 · ${esc(e.changeCandidate)}. 뉴스룸 기록과 다른 소속이 검색되어 추가 확인이 필요합니다.</p>`:''}
    <div class="toolbar detail-tools">${e.saved ? act(e.canEdit?'edit-record':'db',e.canEdit?(pagesMode?'저장 관리':'DB 정보 수정'):'취재원 DB 보기',e.canEdit?'edit':'db','btn dark',props) : act('save-form','취재원 DB 저장','db','btn dark',props)}
    ${act('interview','인터뷰 질문','mic','btn',props+' data-kind="questions"')}
    ${act('background','연구 및 이해관계 확인','network','btn',props)}${act('paths','연결 경로 보기','group','btn',props)}</div>
    <section class="profile-section"><h3>추천 근거</h3><p>${esc(e.reason || '추가 확인이 필요합니다.')}</p>
    <div class="meta-line">${esc(e.verification || '추가 확인 필요')}${e.verifiedAt ? ' · '+esc(day(e.verifiedAt))+' 확인':''}</div>
    ${e.profileCheck?`<div class="meta-line">프로필 검증 · ${esc(e.profileCheck)}</div>`:''}
    ${e.affiliationStatus || e.affiliationDate?`<div class="meta-line">소속 확인 · ${esc([e.affiliationStatus,day(e.affiliationDate)].filter(Boolean).join(' · '))}</div>`:''}
    <details class="source-status"><summary>${Number.isFinite(e.score)?'취재 적합도 '+e.score+' / 100':'적합도 평가 보류'}</summary><p>${esc(breakdown || '주제와의 관련성, 연구와 검증 근거 등을 확인할 수 있을 때 점수를 산출합니다.')}</p></details></section>
    ${archiveTimeline(e.joongang)}
    <section class="profile-section"><h3>주요 연구 및 발언</h3>${evidenceBlock(e)}</section>
    <section class="profile-section"><h3>연락처</h3>${contactBlock(e)}</section>
    ${e.saved&&!pagesMode?`<section class="profile-section"><h3>뉴스룸 취재 기록</h3><div class="meta-line">${esc([share[e.sharing],e.ownerName && '담당 '+e.ownerName,e.lastContact && '최근 취재 '+day(e.lastContact)].filter(Boolean).join(' · '))}</div>
    ${e.notes?`<p class="pre">${esc(e.notes)}</p>`:''}${Array.isArray(e.history)?e.history.map(h=>`<p>${esc(day(h.date))} ${external(h.articleUrl,'관련 기사 '+icon('external',12))}</p>`).join(''):''}
    ${e.articleUrl?external(e.articleUrl,'관련 기사 '+icon('external',12)):''}${e.canEdit&&state.session?.privateDataEnabled?act('record-interview','실제 인터뷰 등록','mic','btn small',props):''}</section>`:''}
    ${e.saved&&state.session?.authenticated&&['shared','request'].includes(e.sharing)?`<section class="profile-section">${act('corrections','공개 정보 수정 제안','edit','btn small',props)}</section>`:''}
    <section class="profile-section"><h3>인터뷰 준비</h3><div class="toolbar">${[['summary','자료 요약','file'],['email','요청 이메일 초안','mail'],['sms','요청 문자 초안','bubble']].map(([v,n,i])=>act('interview',n,i,'btn small',props+` data-kind="${v}"`)).join('')}</div></section></div>`,'detail-dialog');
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
      for(const key of ['score','scoreBreakdown','reason','evidence','changeCandidate','profileCheck','joongang']) if(e[key]!=null) current[key]=e[key];
    }
    state.modal.expert=current; detailDialog(current);
  } catch(error) {
    if(state.modal?.id===id) { closeDialog(); notify(error.message); await refreshCollections(); if(state.view==='chat') await route('chat',state.chatId,false); else main(); }
  }
}
function recordForm(id,editing) {
  const e=state.modal?.id===id && state.modal.expert || byId(id); if(!e) return;
  state.modal={type:editing?'edit':'save',id};
  if(pagesMode) {
    const summary = `<h2>${esc(e.name)}</h2><p class="form-intro">${esc(personMeta(e))}</p><p class="field-help">공개 프로필을 이 브라우저의 취재원 DB에 보관합니다.</p>`;
    if(editing) showDialog(dialogHead('저장 관리','db')+`<div class="dialog-body">${summary}<div class="form-actions">${act('delete-form','DB에서 삭제','trash','btn danger',attrs(id))}${act('close','닫기','','btn')}</div></div>`,'form-dialog');
    else showDialog(dialogHead('취재원 DB 저장','db')+`<form id="record-form" class="dialog-body form-stack" ${attrs(id)}>${summary}<input type="hidden" name="sharing" value="private"><div class="form-actions"><button type="submit" class="btn dark">DB에 등록</button></div></form>`,'form-dialog');
    return;
  }
  const privateOk=Boolean(state.session?.privateDataEnabled);
  showDialog(`${dialogHead(editing?'DB 정보 수정':'취재원 DB 저장','db')}<form id="record-form" class="dialog-body form-stack" ${attrs(id)} data-editing="${editing}"><h2>${esc(e.name)}</h2><p class="form-intro">${esc(personMeta(e))}</p>
    ${editing && id.startsWith('record-') ? `<label>이름<input name="name" required maxlength="100" value="${esc(e.name)}"></label>
    <label>소속 기관<input name="affiliation" maxlength="250" value="${esc(e.affiliation)}"></label>
    <label>직책<input name="position" maxlength="160" value="${esc(e.position)}"></label>
    <label>전문 분야<input name="fields" maxlength="500" value="${esc(fieldNames(e))}" placeholder="쉼표로 구분"></label>`:''}
    <label>공유 권한<select name="sharing">${Object.entries(share).map(([v,l])=>option(v,l,e.sharing||'private')).join('')}</select></label><p class="field-help" id="share-help">${privateLevels[e.sharing||'private']}</p>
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
function importDialog() {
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
    <label class="check-label"><input name="authorized" type="checkbox" required>${pagesMode?'이 원문을 분석할 권한이 있습니다.':'이 원문을 뉴스룸에서 등록하고 분석할 권한이 있습니다.'}</label><button type="submit" class="btn dark">${pagesMode?'코멘트 확인':'원문 분석·등록'}</button></form>`,'form-dialog');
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
function interviewDialog(id,kind,text,loading) {
  const titles={questions:'인터뷰 질문',email:'인터뷰 요청 이메일 초안',sms:'인터뷰 요청 문자 초안',summary:'자료 요약'};
  const e=byId(id); if(!e) return;
  showDialog(`${dialogHead(titles[kind],'mic')}<div class="dialog-body"><div class="interview-heading"><span class="avatar">${icon('user',20)}</span><div><h2>${esc(e.name)}</h2><p>${esc(personMeta(e))}</p></div></div>
    <div class="draft" role="status">${esc(text)}</div><div class="form-actions">${act('detail','프로필로 돌아가기','','btn',attrs(id))}${loading?'':act('copy-draft','복사','copy','btn dark')}</div></div>`,'form-dialog');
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
  if(name==='retry-pages') return location.reload();
  if(name==='download-csv') return downloadApi('experts/export.csv','who-to-ask.csv');
  if(name==='download-vcard') return downloadApi(vcardPath(id),'contact.vcf');
  if(['home','db','graph','reporters','saved','history','settings'].includes(name)) return route(name);
  if(name==='open-chat') return route('chat',id);
  if(name==='toggle-side') {
    if(screenSmall.matches) state.menuOpen=!state.menuOpen;
    else document.body.classList.toggle('side-collapsed');
    syncSidebar(); (screenSmall.matches && state.menuOpen?$('.brand-row .icon-btn'):$('#header .icon-btn'))?.focus(); return;
  }
  if(name==='theme-toggle') return setTheme(isDark()?'light':'dark');
  if(name==='set-theme') return setTheme(button.dataset.themeValue);
  if(name==='suggest') return runSearch(suggested[Number(button.dataset.index)][2]);
  if(name==='scope') {
    state.scopeOpen=!state.scopeOpen;
    $('.compose-wrap').outerHTML=composer(state.view==='home');
    sizePrompt(); $('.scope-trigger').focus(); return;
  }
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
    const contacts=(e.contacts||[]).map(c=>[contactLabels[c.type]||c.type,c.value].join(' '));
    if(e.mobile) contacts.push('내부 휴대전화 '+e.mobile);
    return copyText([e.name,e.affiliation,...contacts].filter(Boolean).join('\n'));
  }
  if(name==='copy-draft') return copyText(state.modalText);
  if(name==='request') return requestForm(id);
  if(name==='respond') return responseForm(id,button.dataset.decision);
  if(name==='record-interview') return interviewRecordForm(id,button.dataset.request==='1');
  if(name==='interview') {
    const kind=button.dataset.kind; state.modal={type:'interview',id,kind}; state.modalText='';
    interviewDialog(id,kind,'자료를 정리하고 있습니다…',true);
    try {
      const data=await api('interview','POST',{expertId:id,chatId:state.chatId,kind});
      if(state.modal?.type==='interview' && state.modal.id===id && state.modal.kind===kind) {
        state.modalText=data.text; interviewDialog(id,kind,data.text,false);
      }
    } catch(error) { if(state.modal?.type==='interview' && state.modal.id===id) interviewDialog(id,kind,error.message,true); }
    return;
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
  if(e.target.name==='sharing' && $('#share-help')) $('#share-help').textContent=privateLevels[e.target.value];
});
async function submit(form) {
  if(form.id==='compose') {
    if(state.busy) state.controller?.abort();
    else if(!state.text.trim()) $('#prompt').focus();
    else await runSearch(state.text.trim());
    return;
  }
  const values=Object.fromEntries(new FormData(form));
  if(form.id==='record-form') {
    const id=form.dataset.id;
    if(form.dataset.editing==='true') await api('experts/'+encodeURIComponent(id),'PATCH',values);
    else await api('experts','POST',{expertId:id,chatId:state.chatId,sharing:values.sharing});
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
  state.chats=[]; state.experts=[]; state.saved=[]; state.favoriteReady=false; state.chatId=null;
  state.messages=[]; state.requests=[]; state.modal=null; state.graphPerson=null; state.archiveReviews=[];state.diversity=null;state.session=await api('session');
  await Promise.all([refreshChats(),refreshCollections()]);
  await route('home'); notify(state.session.demo===false?'뉴스룸에 로그인했습니다.':'개인 워크스페이스로 전환했습니다.');
}
async function init() {
  render();
  try {
    state.session=await api('session');
    await Promise.all([refreshChats(),refreshCollections()]);
    pagesBoot='ready';
    if(pagesMode && state.view==='home' && (!location.hash || location.hash==='#home')) main();
    else await fromHash();
  } catch(error) {
    if(pagesMode) { pagesBoot='failed'; render(); }
    notify(error.message);
  }
}
init();
