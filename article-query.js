// Shared by the public candidate index and the title worker. All lookups stay on-device.
export const fold = text => String(text || '').normalize('NFKC').toLowerCase()
  .replace(/[\s·ㆍ‧∙・\-–/]+/g,'');

// A relative period ends on the last day in the selected index, not today's wall clock.
const iso = d => new Date(d).toISOString().slice(0,10);
const day = 86400000;
function period(query, end) {
  const year = Number(end.slice(0,4));
  let first='', last=end, label='';
  const dates=/(?:(20\d\d)\s*년|(지난해|작년|재작년|올해|금년))(?:\s*(1[012]|0?[1-9])\s*월)?(?:\s*(?:부터|~|∼|과)\s*(?:(20\d\d)\s*년(?:\s*(1[012]|0?[1-9])\s*월)?|(1[012]|0?[1-9])\s*월)(?:\s*까지)?|부터|이후)?|지난달|이번\s*달|(?:(?:최근|지난|과거)\s*)?(\d{1,3}|한|두|세)\s*(개월|달|주일|주|일|년)(?:\s*(?:간|동안|이내|사이))?/g;
  const rest=query.replace(dates,(s,y,relative,m,y2,m2,sameYearMonth,n,unit,offset)=>{
      if(n && !/^(최근|지난|과거)/.test(s) && !/(간|동안|이내|사이)$/.test(s))return s;
      if (offset && /\d/.test(query[offset-1])) return s;
      label=s;
      if(n) {
        const size=Number(n)||({한:1,두:2,세:3})[n];
        const days=size*({일:1,주:7,주일:7,달:30,개월:30,년:365})[unit];
        first=iso(Date.parse(end)-(Math.max(1,days)-1)*day);
        last=end;
      } else {
        const startYear=Number(y)||year-(relative==='재작년'?2:/작년|지난해/.test(s)?1:0);
        const month=/달/.test(s)?Number(end.slice(5,7))-(s==='지난달'?1:0):m?Number(m):null;
        first=iso(Date.UTC(startYear,(month??1)-1,1));
        const endMonth=sameYearMonth?Number(sameYearMonth):y2?Number(m2)||12:month??12;
        last=/부터$|이후$/.test(s)?end:iso(Date.UTC(Number(y2)||startYear,endMonth,0));
      }
      return ' ';
    });
  return {rest, first, last, label};
}

// Multi-word expressions are joined before particles are removed. Synonyms share one vote.
const concepts = [
  ['인공지능','ai','artificialintelligence','에이아이'],['생성형ai','생성형인공지능','챗gpt','chatgpt'],
  ['데이터센터','datacenter'],['gpu','그래픽처리장치','지피유'],['hbm','고대역폭메모리','에이치비엠','highbandwidthmemory'],
  ['공급망','공급사슬','supplychain'],['양자내성암호','pqc','postquantumcryptography'],
  ['반도체','semiconductor'],['이차전지','2차전지','배터리'],['전기차','전기자동차'],
  ['가계부채','가계빚','가계대출','가계신용'],['주택담보대출','주담대'],
  ['기준금리','정책금리'],['통화정책','통화정책방향'],['금리'],['대출금리'],['금리인하','금리를낮','금리를내리','금리를내렸'],['금리인상','금리를올리','금리를올렸'],
  ['환율','원달러','달러원','원화값','원화가치','원화','원화환율'],['물가','인플레이션','소비자물가'],
  ['코스피','kospi'],['코스닥','kosdaq'],['주식시장','증시','주식'],['가상자산','암호화폐','가상화폐'],
  ['내수','민간소비'],['부동산','주택시장','주택가격','집값','아파트값','부동산시장'],['전세사기'],
  ['수출'],['국민연금'],['전기요금','전기료'],
  ['학교폭력','학폭'],['수행평가'],['수능','대학수학능력시험'],['입시','대입','대학입시'],
  ['의료공백','의료대란'],['지역의사제','지역의사','지역의료','지방의료'],['의대증원','의대정원'],
  ['양자컴퓨팅','양자컴퓨터','quantumcomputing'],['디램','d램','dram'],['고령화','초고령사회'],
  ['플랫폼노동','플랫폼노동자'],['도시열섬','열섬현상'],['사이버보안','정보보안'],['의료개혁'],
  ['정신건강','정신건강의학'],['저출생','저출산','출산율'],['은둔','은둔형외톨이'],['고립','사회적고립'],
  ['기후변화','기후위기','지구온난화'],['청년'],['청년실업'],['일자리','고용','취업','노동시장'],['연금개혁'],
  ['한미관계','한미외교'],['미국'],['중국'],['한국경제','국내경제']
];
const organizations = [
  ['한국은행','한은','bok'],['한국개발연구원','kdi'],['한국교육개발원','kedi'],
  ['한국금융연구원','한금연','kif'],['한국보건사회연구원','보사연','kihasa'],
  ['한국교육과정평가원','평가원','kice'],['대외경제정책연구원','kiep'],['금융감독원','금감원'],
  ['금융위원회','금융위'],['금융통화위원회','금통위'],['연방준비제도','연준','fed'],
  ['서울대','서울대학교'],['고려대','고려대학교','고대'],['연세대','연세대학교'],
  ['성균관대','성균관대학교'],['이화여대','이화여자대학교'],['카이스트','kaist','한국과학기술원'],
  ['증권사','증권'],['시중은행','은행권']
];
const professions = new Map([
  ['교수',/교수/],['연구원',/연구원/],['연구위원',/연구위원/],['변호사',/변호사/],
  ['의사',/전문의|의사|의학과|의과대|의대|병원/],['전문의',/전문의/],['총재',/^총재$/],
  ['경제학자',/경제|이코노미스트/],['경제학과',/경제학/],['애널리스트',/애널리스트|증권.*연구/],
  ['연구자',/연구|교수|박사/],['소장',/소장/],['박사',/박사/]
]);
const dictionary=new Map();
for(const [kind,list] of [['topic',concepts],['org',organizations],['role',Array.from(professions.keys(),x=>[x])]]) {
  for(const group of list)for(const word of group)if(!dictionary.has(word))dictionary.set(word,{kind,group});
}
const noise=new Set(('기사 중앙일보 언론 보도 기사들 취재 취재원 취재진 전문가 인물 사람 분들 인원 관계자 담당자 실무자 현업 현직 국내외 국내 해외 '+
  '중에서 그중 이중 이들 이번 지난 예전 관련 관련해 관련해서 관련된 관한 관해 대한 대해 대해서 분야 주제 문제 이슈 관련한 내용 경우 대상 담당 경험 직접 과거 최근 자주 가장 많이 여러 어떤 어떤지 누가 누구 누구야 누구지 누구인가요 누구일까 누구일까요 누구를 어디 어떻게 왜 이유 원인 효과 영향 미치는 미칠 미친 해소 방안 방법 것이 건가요 있나 있는 있는지 있을까 있을까요 있나요 있어 있을지 적합한 좋은 잘 좀 먼저 다시 추가 더 새로운 다른 같은 함께 가운데 당시 동안 이후 이전 부터 까지 간 소속 근무 출신 기준 분석 설명 취재한 인터뷰 코멘트 발언 언급 인용 의견 견해 전망 예측 평가 비교 추천 조사 연구 검색 자료 연락처 정보 찾기 정리 확인 관심 중심 실제 가능 가능한 말고 제외 제외한 제외하고 빼고 대신 그리고 또는 혹은 부탁해 부탁드립니다 알려 줘요 주세요 추천해 찾아 말한 해준 나온 나오는 등장한 했던 했어 한 적이 있을만한 뭐라고 있을까 싶어 싶습니다 줄래 누구한테 물어보지 질문'+
  ' 아는 아시는 얘기해줄 만한 주신 해주신 많이 그동안 들려줄 잘아는 추천좀 맡은 남긴 했는지 있는가 소개 알려줄 알려줄래 다루는 적이 찾고 싶다 나온 적합한 좋을까 좋을까요 누구일지 했던가요 해주세요 좀더 소식 해당'+
  ' 소속이 중에 분을 분이 분들께 물어볼 물어보고 하고 위해 이력 직무 임직원 대학 대학교 기고 최근에 해온 했는지 알아봐 있을까요 아닌 아니라 외에 찾아서'+
  ' 내놓은 내놓았던 제시한 달라 최근에 빠진 말했던 다뤘던 하는지 많이 하고싶어 최근까지 명만 누구인지 부탁할게 주제로 전직 임직원 담당한 경험한 바탕으로 연구할'+
  ' the an who is in on about for find experts expert').split(/\s+/));
const generic=/^(?:찾아|알려|소개해|보여|추천해|정리해|검색해|말해|연결해|부탁|얘기해|물어보|설명해|말했|해줄|있을|했나|늘어나|늘어난|나타난|줄어든|판별할|다룬|다뤘|밝힌|밝혔|언급했|전망했|코멘트했|인터뷰했)|^(?:관련|이야기|설명|분석|전망|조사|연구|인용|등장|발언|취재|인터뷰|코멘트|언급|평가|참여|예측|담당|진단|근무|집필|보도|답변|추천|경험|비교|해설|조언)(?:한|할|된|했던|됐던|하는|되는|해|해줄|해준|해주실|하신|하시는|하던|했는지|했어|받은|된다고)$/;
const suffix=/(?:에게서는|에서는|에서도|으로부터|에게서|에게|에서만|에서|에선|에도|에는|으로는|으로|이라면|이라도|이랑|이나|하고|부터|까지|들의|들을|들만|들이|님들|만을|로는|에|로|와|과|의|은|는|을|를|이|가|도|만|나|중|님|들)$/;
const weak=new Set('예방 교사 지방 시장 부진 부진한 호황 동향 변화 변동 대책 기술 현황 최근 산업 정부 시장 확대 해법 방지 정책 대안 사회 한국 경제 배경 가능성 해석 중심'.split(' '));
const negative=/^(?:말고|빼고|제외|외에|아닌|아니라)/;

function stem(word,names) {
  for(let i=0;i<2;i++){
    if(dictionary.has(word)||names?.has(word)||noise.has(word)||generic.test(word))break;
    const next=word.replace(suffix,'');
    if(next.length<2 || next===word)break;
    word=next;
  }
  return word;
}
function term(group,kind='topic'){
  const [key]=group;
  // Do not read AI in "Mail" or 한은 in "신한은행".
  const forms=group.map(w=> {
    if(w==='한은')return s=>/(^|[^신])한은(?!행)/.test(s);
    if(w==='고대')return s=>s.startsWith('고대')&&!s.startsWith('고대역');
    if(/^[a-z]+$/.test(w)){
      const boundary=new RegExp('(?:^|[^a-z])'+w+'(?![a-z])');
      return s=>s.includes(w)&&boundary.test(s);
    }
    return s=>s.includes(w);
  });
  return {key,kind,label:/^[a-z]+$/.test(key)?key.toUpperCase():key,has:s=>forms.some(f=>f(s))};
}

export function articleQuery(query,end,names=new Set(),days=0) {
  const raw=String(query||'').normalize('NFKC').trim().toLowerCase().slice(0,1200);
  const range=period(raw,end);
  if(days)Object.assign(range,{first:days>0?iso(Date.parse(end)-(days-1)*day):'',last:end,label:''});
  const input=range.rest.replace(/(^|\s)(그|이)\s*중(?:에서)?(?=\s|$)/g,' ')
    .replace(/원\s*[·/‧-]\s*달러/g,'원달러').replace(/지방\s*의료\s*공백/g,'의료공백')
    .replace(/소속[이은]?\s*(?=말고|빼고|제외|외에|아닌|아니라)/g,' ')
    .replace(/([가-힣]{2,4})(교수|총재|변호사|연구위원|박사)/g,
      (all,word,role)=>names.has(word)||(!names.size&&word.length===3)?word+' '+role:all)
    .replace(/([가-힣]{2,4})\s+(?:교수|총재|변호사|연구위원|박사)님?[이가]?\s*(말고|제외|빼고|아닌|아니라)/g,
      (all,word,skip)=>names.has(word)||(!names.size&&word.length===3)?word+' '+skip:all);
  const pieces=input.match(/[가-힣a-z0-9]+/g)||[];
  const topics=[],orgs=[],roles=[],people=[],exclude=[],soft=[],seen=new Set();
  for(let i=0;i<pieces.length && seen.size<16;i++) {
    let word=stem(pieces[i],names);
    for(let size=Math.min(4,pieces.length-i);size>1;size--) {
      const phrase=stem(pieces.slice(i,i+size).join(''),names);
      if(dictionary.has(phrase)) {word=phrase;i+=size-1;break;}
    }
    if(word.length<2 || noise.has(word)||generic.test(word)||/^\d+(?:명|분|인|위|개|건)?$/.test(word))continue;
    const known=dictionary.get(word);
    const isName=!known && names.has(word) && !weak.has(word);
    const org=/(?:대학교|대학|연구원|연구소|협회|증권|은행|병원)$/.test(word) || /[가-힣]{2,}대$/.test(word);
    const token=known?term(known.group,known.kind):term([word],isName?'name':org?'org':'topic');
    if(seen.has(token.key))continue;
    seen.add(token.key);
    if(negative.test(pieces[i+1]||''))exclude.push(token);
    else if(token.kind==='role')roles.push(token);
    else if(token.kind==='org')orgs.push(token);
    else if(token.kind==='name')people.push(token);
    else (weak.has(word)?soft:topics).push(token);
  }
  if(!topics.length&&!orgs.length&&!roles.length&&!people.length)topics.push(...soft.splice(0));
  const labels=[...people,...orgs,...roles,...topics].map(t=>t.label);
  labels.push(...exclude.map(t=>t.label+' 제외'));
  const explicitOrg=/소속|재직|근무|출신/.test(input)||orgs.some(t=>pieces.some(w=>w.endsWith('에서')&&t.has(w)))||
    (roles.length>0 && orgs.some(t=>/대$|연구원$|증권사$|카이스트/.test(t.key)));
  const titleTerms=[...people,...orgs,...topics];
  const empty=!!raw&&!labels.length&&!range.first&&!/전체|모든/.test(input);
  return {range,labels,topics,orgs,people,roles,soft,exclude,explicitOrg,empty,
    requested:Number(input.match(/(?:^|\s)(\d{1,2})\s*명(?:만|을|씩)?(?:$|[\s.?!])/)?.[1])||0,
    byCount:/가장\s*많|자주|반복\s*인용|인용\s*(?:횟수|건수|순)|많이\s*(?:인용|등장)/.test(input),
    titleTerms:titleTerms.length?titleTerms:roles,
    fits(role,org,name){
      const matches=t=>professions.get(t.key).test(/경제학|의사|애널리스트|연구자/.test(t.key)?org+' '+role:role);
      return (!people.length||people.some(t=>t.key===name)) && (!roles.length||roles.some(matches)) &&
        (!explicitOrg||!orgs.length||orgs.some(t=>t.has(org))) &&
        !exclude.some(t=>t.kind==='name'?name===t.key:t.kind==='role'?matches(t):t.kind==='org'&&t.has(org));
    }};
}
