(() => {
'use strict';
const API_URL = window.IDEAL_API_URL;
const categories = ['IT / 플랫폼','음식','교육','쇼핑','생활','반려동물','콘텐츠','기타'];
const typeOptions = ['새로운 서비스나 플랫폼','제품이나 상품 아이디어','새로운 사업 기회','특별히 정해진 유형 없음'];
const priceBands = [
  ['100만 원 이하', 0, 1000000],
  ['100만 원 초과 ~ 500만 원 미만', 1000001, 4999999],
  ['500만 원 이상 ~ 1,000만 원 미만', 5000000, 9999999],
  ['1,000만 원 이상 ~ 3,000만 원 미만', 10000000, 29999999],
  ['3,000만 원 이상', 30000000, Infinity]
];
const priceOptions = [...priceBands.map(band => band[0]), '가격 상관없음'];
const conditionOptions = ['참신하고 독창적인 아이디어','실생활에 활용하기 좋은 아이디어','확장 가능성이 높은 아이디어','구체적인 설명이 잘 정리된 아이디어','특별한 조건 없음'];
const interests = {
 'IT / 플랫폼':['인공지능 활용','사람 연결 플랫폼','일상생활 편의 서비스','온라인 쇼핑','업무 자동화','직접 입력하기'],
 '음식':['간편식·밀키트','건강식·식단','외식·배달','식품 제조·유통','푸드테크','직접 입력하기'],
 '교육':['온라인 교육','학습 관리','진로·취업','어린이 교육','성인·취미 교육','직접 입력하기'],
 '쇼핑':['온라인 쇼핑몰','중고 거래','구독 서비스','지역·공동 구매','상품 추천','직접 입력하기'],
 '생활':['시간·일정 관리','가사·정리','지역 생활 편의','이동·교통','생활 정보','직접 입력하기'],
 '반려동물':['돌봄·산책','반려동물 용품','건강 관리','커뮤니티','펫 서비스','직접 입력하기'],
 '콘텐츠':['영상·미디어','창작자 지원','게임·엔터테인먼트','콘텐츠 커뮤니티','디지털 상품','직접 입력하기']
};
const state = {step:0, category:'', otherCategory:'', type:'', interest:'', customInterest:'', price:'', conditions:[], ideas:[]};
const conversation = document.getElementById('conversation');
const composer = document.getElementById('composer');
const dots = document.getElementById('progressDots');
const count = document.getElementById('progressCount');
const progressArea = document.getElementById('progressArea');
const toast = document.getElementById('toast');
const questions = [
 '먼저 어떤 분야의 아이디어에 관심이 있으신가요?',
 '어떤 유형의 아이디어를 찾고 계신가요?',
 '선택한 분야에서 특히 관심 있는 주제가 있나요?',
 '아이디어 구매에 어느 정도의 예산을 생각하고 계신가요?',
 '아이디어를 선택할 때 중요하게 생각하는 조건을 골라주세요.',
 '추천 조건을 확인해주세요. 답변을 수정할 수도 있어요.'
];
function esc(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function toastMsg(t){toast.textContent=t;toast.classList.add('show');clearTimeout(toastMsg.timer);toastMsg.timer=setTimeout(()=>toast.classList.remove('show'),2300);}
function progress(n){dots.innerHTML=Array.from({length:6},(_,i)=>`<span class="progress-dot ${i<=n?'active':''}"></span>`).join('');count.textContent=`${n+1} / 6`;}
function msg(text,type='system'){const row=document.createElement('div');row.className=`message-row ${type}`;row.innerHTML=type==='system'?`<div class="avatar">i</div><div class="bubble"><span class="message-label">ideal</span>${esc(text)}</div>`:`<div class="bubble">${esc(text)}</div>`;conversation.appendChild(row);}
function clear(){conversation.innerHTML='';composer.innerHTML='';}
function btn(label,cls,fn){const b=document.createElement('button');b.type='button';b.className=`btn ${cls}`;b.textContent=label;b.addEventListener('click',fn);return b;}
function nav(onNext,back=true,label='다음 →'){const row=document.createElement('div');row.className='button-row';row.appendChild(back?btn('← 이전','btn-ghost',()=>render(state.step-1)):document.createElement('span'));const right=document.createElement('div');right.className='right-buttons';right.appendChild(btn(label,'btn-primary',onNext));row.appendChild(right);return row;}
function composerWrap(){const w=document.createElement('div');w.className='composer-inner';composer.innerHTML='';composer.appendChild(w);return w;}
function selectGrid(options,selected,multi=false,cols=''){const grid=document.createElement('div');grid.className=`choice-grid ${cols}`;options.forEach(opt=>{const b=document.createElement('button');b.type='button';b.className='choice';if(multi?selected.includes(opt):selected===opt)b.classList.add('selected');b.textContent=opt;b.addEventListener('click',()=>{if(multi){if(opt==='특별한 조건 없음'){state.conditions=state.conditions.includes(opt)?[]:[opt];}else{state.conditions=state.conditions.filter(x=>x!=='특별한 조건 없음');state.conditions=state.conditions.includes(opt)?state.conditions.filter(x=>x!==opt):[...state.conditions,opt];}}else selectedSetter(opt);render(state.step);});grid.appendChild(b);});return grid;}
function resetInterest() {
  state.interest = '';
  state.customInterest = '';
}
function selectedSetter(opt) {
  if (state.step === 0) {
    if (state.category !== opt) resetInterest();
    state.category = opt;
    if (opt !== '기타') state.otherCategory = '';
  }
  if (state.step === 1) state.type = opt;
  if (state.step === 2) {
    state.interest = opt;
    if (opt !== '직접 입력하기') state.customInterest = '';
  }
  if (state.step === 3) state.price = opt;
}
function currentCategory(){return state.category==='기타'?state.otherCategory:state.category;}
function render(n){state.step=Math.max(0,Math.min(5,n));progress(state.step);clear();msg(questions[state.step]);
 const w=composerWrap();
 if(state.step===0){w.appendChild(selectGrid(categories,state.category));const other=document.createElement('input');other.className='text-input other-input';other.placeholder='예) 게임, 식료품';other.value=state.otherCategory;if(state.category==='기타')other.classList.add('show');other.addEventListener('input',()=>{resetInterest();state.otherCategory=other.value;});if(state.category==='기타')w.appendChild(other);
 w.appendChild(nav(()=>{if(!state.category)return toastMsg('관심 카테고리를 선택해주세요.');if(state.category==='기타'&&!state.otherCategory.trim())return toastMsg('기타 카테고리를 입력해주세요.');msg(currentCategory(),'user');render(1);},false));}
 if(state.step===1){w.appendChild(selectGrid(typeOptions,state.type,false,'two'));w.appendChild(nav(()=>{if(!state.type)return toastMsg('아이디어 유형을 선택해주세요.');msg(state.type,'user');render(2);}));}
 if(state.step===2){const opts=interests[state.category]||['관련 서비스','제품·상품','운영·관리','커뮤니티','직접 입력하기'];w.appendChild(selectGrid(opts,state.interest,false,'two'));if(state.interest==='직접 입력하기'||state.customInterest){const inp=document.createElement('input');inp.className='text-input';inp.placeholder=state.category==='음식'?'예) 밀키트, 건강 간식':'예) 일정 관리 앱, 게임';inp.value=state.customInterest;inp.addEventListener('input',()=>state.customInterest=inp.value);w.appendChild(inp);}w.appendChild(nav(()=>{if(!state.interest)return toastMsg('관심 분야를 선택해주세요.');if(state.interest==='직접 입력하기'&&!state.customInterest.trim())return toastMsg('관심 분야를 입력해주세요.');msg(state.interest==='직접 입력하기'?state.customInterest:state.interest,'user');render(3);}));}
 if(state.step===3){w.appendChild(selectGrid(priceOptions,state.price,false,'two'));w.appendChild(nav(()=>{if(!state.price)return toastMsg('희망 가격을 선택해주세요.');msg(state.price,'user');render(4);}));}
 if(state.step===4){w.appendChild(selectGrid(conditionOptions,state.conditions,true,'one'));const hint=document.createElement('p');hint.className='hint';hint.textContent='여러 조건을 선택할 수 있어요.';w.appendChild(hint);w.appendChild(nav(()=>{if(!state.conditions.length)return toastMsg('중요 조건을 선택해주세요.');msg(state.conditions.join(', '),'user');render(5);}));}
 if(state.step===5){const vals=[['관심 카테고리',currentCategory()],['아이디어 유형',state.type],['관심 분야',state.interest==='직접 입력하기'?state.customInterest:state.interest],['희망 가격',state.price],['중요 조건',state.conditions.join(', ')]];const list=document.createElement('div');list.className='review-list';vals.forEach((v,i)=>{const item=document.createElement('div');item.className='review-item';item.innerHTML=`<div class="review-copy"><span class="review-label">${esc(v[0])}</span><div class="review-value">${esc(v[1])}</div></div><button class="edit-link" type="button">수정</button>`;item.querySelector('button').addEventListener('click',()=>render(i));list.appendChild(item);});w.appendChild(list);const row=nav(loadAndRecommend,false,'맞춤 아이디어 찾기 →');row.querySelector('.btn-primary').id='findBtn';w.appendChild(row);}
 conversation.scrollTop=0;
}
function jsonp(url){return new Promise((resolve,reject)=>{const cb='idealCallback_'+Date.now()+'_'+Math.random().toString(36).slice(2);const script=document.createElement('script');const timer=setTimeout(()=>{cleanup();reject(new Error('아이디어 목록을 불러오지 못했습니다.'));},15000);function cleanup(){clearTimeout(timer);delete window[cb];script.remove();}window[cb]=data=>{cleanup();resolve(data);};script.onerror=()=>{cleanup();reject(new Error('서버 연결에 실패했습니다.'));};script.src=`${url}${url.includes('?')?'&':'?'}action=list&callback=${cb}&t=${Date.now()}`;document.head.appendChild(script);});}
function priceNumber(value){const m=String(value??'').replace(/,/g,'').match(/[0-9]+/);return m?Number(m[0]):null;}
function priceMatch(priceText, ideaPrice) {
  if (priceText === '가격 상관없음') return 30;
  const price = priceNumber(ideaPrice);
  const band = priceBands.find(([label]) => label === priceText);
  return price !== null && band && price >= band[1] && price <= band[2] ? 30 : 0;
}
function norm(s){return String(s||'').toLowerCase().replace(/\s+/g,'');}
function typeScore(idea){const text=norm([idea.title,idea.intro,idea.description].join(' '));const dict={'새로운 서비스나 플랫폼':['플랫폼','서비스','앱','어플','매칭','중개','온라인'], '제품이나 상품 아이디어':['제품','상품','제조','용품','키트','디바이스'], '새로운 사업 기회':['사업','창업','수익','시장','비즈니스','유통']};if(state.type==='특별히 정해진 유형 없음')return 10;const words=dict[state.type]||[];return words.some(k=>text.includes(norm(k)))?10:0;}
function interestScore(idea){const text=norm([idea.title,idea.intro,idea.description].join(' '));const term=state.interest==='직접 입력하기'?state.customInterest:state.interest;if(!term)return 0;const terms=term.toLowerCase().split(/[ ,/·]+/).filter(x=>x.length>=2);return terms.some(k=>text.includes(norm(k)))?10:0;}
function conditionScore(idea){if(state.conditions.includes('특별한 조건 없음'))return 10;const text=norm([idea.title,idea.intro,idea.description].join(' '));const checks=state.conditions.map(c=>{if(c.includes('참신'))return ['새로운','독창','차별','혁신','특허'].some(k=>text.includes(norm(k)));if(c.includes('실생활'))return ['생활','일상','편의','실생활','간편'].some(k=>text.includes(norm(k)));if(c.includes('확장'))return ['확장','성장','플랫폼','시장','다양한'].some(k=>text.includes(norm(k)));if(c.includes('구체'))return String(idea.description||'').length>=100;return false;});return checks.some(Boolean)?10:0;}
function scoreIdea(idea){const cat=norm(idea.category)===norm(currentCategory())?40:0;const price=priceMatch(state.price,idea.price);const keywords=typeScore(idea)+interestScore(idea);const extra=conditionScore(idea);return {...idea,score:cat+price+keywords+extra,scoreParts:{cat,price,keywords,extra}};}
async function loadAndRecommend(){const button=document.getElementById('findBtn');if(button){button.disabled=true;button.textContent='아이디어를 찾고 있어요...';}try{const data=await jsonp(API_URL);if(!data||data.success!==true||!Array.isArray(data.ideas))throw new Error(data?.message||'아이디어 목록 형식이 올바르지 않습니다.');const ranked=data.ideas.map(scoreIdea).sort((a,b)=>b.score-a.score);state.ideas=ranked.slice(0,3);renderResults(state.ideas);}catch(e){toastMsg(e.message||'추천 정보를 불러오지 못했습니다.');if(button){button.disabled=false;button.textContent='맞춤 아이디어 찾기 →';}}}
function won(v){const n=priceNumber(v);return n===null?String(v||'가격 미정'):`${n.toLocaleString('ko-KR')}원`;}
function normalizeImageUrl(value){
  const raw=String(value||'').trim();
  if(!raw)return '';
  try{
    const url=new URL(raw);
    if(!/^(?:www\.)?drive\.google\.com$/i.test(url.hostname))return raw;
    let id=url.searchParams.get('id');
    if(!id){const match=url.pathname.match(/\/file\/d\/([A-Za-z0-9_-]+)/);if(match)id=match[1];}
    return id?'https://drive.google.com/thumbnail?id='+encodeURIComponent(id)+'&sz=w1200':raw;
  }catch(e){return raw;}
}
function imageMarkup(idea,small=false){const url=normalizeImageUrl(Array.isArray(idea.imageUrls)?idea.imageUrls[0]:'');return url&&/^https:\/\//i.test(url)?`<img src="${esc(url)}" alt="${esc(idea.title||'아이디어 이미지')}">`:'<span>ideal idea</span>';}
function detailUrl(idea){return `idea-detail.html?id=${encodeURIComponent(idea.id||'')}&from=buyer`;}
function saveBuyerReturn(){
 try{sessionStorage.setItem('idealBuyerReturn',JSON.stringify({state:{step:state.step,category:state.category,otherCategory:state.otherCategory,type:state.type,interest:state.interest,customInterest:state.customInterest,price:state.price,conditions:state.conditions},ideas:state.ideas}));}catch(e){}
}
function renderResults(ideas){progressArea.style.display='none';clear();if(!ideas.length){conversation.innerHTML=`<div class="empty-state"><div class="empty-icon">⌕</div><h2>아직 추천할 아이디어가 없어요.</h2><p>현재 공개된 아이디어 중 조건에 맞는 항목을 찾지 못했어요.<br>전체 아이디어를 둘러보거나 조건을 바꿔 다시 시도해보세요.</p><button class="btn btn-primary" id="retryEmpty">다시 추천받기</button></div>`;document.getElementById('retryEmpty').addEventListener('click',reset);return;}
 const top=ideas[0];const ties=ideas.filter(x=>x.score===top.score).length>1;const heading=document.createElement('div');heading.className='result-heading';heading.innerHTML='<h2>나에게 맞는 아이디어를 찾았어요!</h2><p>입력한 조건과의 일치도를 기준으로 최대 3개를 추천합니다.</p>';conversation.appendChild(heading);
 const card=document.createElement('article');card.className='top-result';card.innerHTML=`<div class="top-ribbon"><span>✦ 가장 추천하는 아이디어</span><span class="rank-pill">${ties?'공동 1위':'1위'}</span></div><div class="top-body"><div class="idea-main"><div class="idea-image">${imageMarkup(top)}</div><div class="idea-copy"><span class="idea-category">${esc(top.category)}</span><h3 class="idea-title">${esc(top.title)}</h3><p class="idea-intro">${esc(top.intro||top.description||'등록된 아이디어입니다.')}</p><div class="idea-price">${esc(won(top.price))}</div></div></div><div class="score-row"><span class="score-label">조건 일치 점수</span><strong class="score-number">${top.score}점</strong></div><div class="score-track"><div class="score-fill" style="width:${top.score}%"></div></div><p class="score-explain">카테고리 ${top.scoreParts.cat}점 · 가격 ${top.scoreParts.price}점 · 키워드 ${top.scoreParts.keywords}점 · 추가 조건 ${top.scoreParts.extra}점</p><button class="btn btn-primary detail-button" type="button" data-detail>아이디어 자세히 보기 →</button></div>`;conversation.appendChild(card);
 if(ideas.length>1){const list=document.createElement('div');list.className='other-results';ideas.slice(1).forEach((idea,i)=>{const row=document.createElement('article');row.className='result-card';row.innerHTML=`<div class="mini-image">${imageMarkup(idea,true)}</div><div class="result-info"><div class="result-rank">${idea.score===top.score?'공동 1위':`${i+2}위`}</div><div class="result-name">${esc(idea.title)}</div><div class="result-meta">${esc(idea.category)} · ${esc(won(idea.price))}</div></div><strong class="result-score">${idea.score}점</strong><button class="result-detail-button" type="button" data-detail-id="${esc(idea.id||'')}">자세히 보기 <span aria-hidden="true">→</span></button>`;list.appendChild(row);});conversation.appendChild(list);}
 const actions=document.createElement('div');actions.className='result-actions';actions.innerHTML='<button class="btn btn-primary" id="exploreBtn">전체 아이디어 탐색하기</button><button class="btn btn-ghost" id="retryBtn">↻ 다시 추천받기</button>';conversation.appendChild(actions);
 document.getElementById('exploreBtn').addEventListener('click',()=>{saveBuyerReturn();location.href='explore.html?from=buyer';});
 const detailButton=conversation.querySelector('[data-detail]');
 if(detailButton)detailButton.addEventListener('click',()=>{saveBuyerReturn();location.href=detailUrl(top);});
 conversation.querySelectorAll('[data-detail-id]').forEach(button=>button.addEventListener('click',()=>{
   const idea=ideas.find(item=>String(item.id||'')===String(button.dataset.detailId||''));
   if(!idea||!idea.id){toastMsg('아이디어 정보를 확인할 수 없습니다.');return;}
   saveBuyerReturn();
   location.href=detailUrl(idea);
 }));
 conversation.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{const fallback=document.createElement('span');fallback.textContent='ideal idea';img.replaceWith(fallback);},{once:true}));
 document.getElementById('retryBtn').addEventListener('click',reset);conversation.scrollTop=0;}
function reset(){Object.assign(state,{step:0,category:'',otherCategory:'',type:'',interest:'',customInterest:'',price:'',conditions:[],ideas:[]});progressArea.style.display='flex';render(0);}
const params=new URLSearchParams(location.search);
if(params.get('restore')==='1'){
 try{
  const saved=JSON.parse(sessionStorage.getItem('idealBuyerReturn')||'null');
  if(saved&&saved.state&&Array.isArray(saved.ideas)){
   Object.assign(state,saved.state);state.ideas=saved.ideas;renderResults(state.ideas);
  }else render(0);
 }catch(e){render(0);}
}else render(0);
})();
