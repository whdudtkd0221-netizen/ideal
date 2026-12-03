// Google Apps Script 웹 앱 주소: 기존 판매자 등록 페이지와 동일한 배포 주소를 사용합니다.
const API_URL = 'https://script.google.com/macros/s/AKfycbxFPhkykJGucLiI1f4GLhP5SPKB-XLb1tPwodw3LIEM6qXL4ZpsiBl4lDgrvojkn8pQow/exec';
const CATEGORIES = ['전체','IT / 플랫폼','음식','교육','쇼핑','생활','반려동물','콘텐츠','기타'];
const PAGE_SIZE = 9;
let allIdeas = [], activeCategory = '전체', currentPage = 1;
const $ = (id) => document.getElementById(id);

function jsonp(params, timeoutMs=12000) {
  return new Promise((resolve,reject)=>{
    const callback = 'idealCallback_' + Date.now() + '_' + Math.random().toString(36).slice(2,8);
    const script = document.createElement('script'); let timer;
    window[callback] = data => { cleanup(); resolve(data); };
    function cleanup(){ clearTimeout(timer); delete window[callback]; script.remove(); }
    script.onerror = () => { cleanup(); reject(new Error('서버에 연결하지 못했습니다.')); };
    const query = new URLSearchParams({...params,callback,t:String(Date.now())});
    script.src = API_URL + '?' + query.toString();
    timer = setTimeout(()=>{cleanup();reject(new Error('응답 시간이 초과되었습니다.'));},timeoutMs);
    document.body.appendChild(script);
  });
}
function formatPrice(value){
  const n = Number(String(value||'').replace(/[^0-9]/g,''));
  return Number.isFinite(n) && n>0 ? n.toLocaleString('ko-KR')+'원' : (value ? value+'원' : '가격 협의');
}
function parsePrice(value){ const n=Number(String(value||'').replace(/[^0-9]/g,'')); return Number.isFinite(n)?n:0; }
function formatDate(value){ if(!value)return ''; const d=new Date(value); return Number.isNaN(d.getTime())?value:d.toLocaleDateString('ko-KR'); }
function renderCategories(){ $('categoryRow').innerHTML=CATEGORIES.map(c=>`<button type="button" class="category-chip ${c===activeCategory?'active':''}" data-category="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join(''); }
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function filteredIdeas(){
  const q=$('searchInput').value.trim().toLocaleLowerCase(); const min=$('minPrice').value===''?null:Number($('minPrice').value); const max=$('maxPrice').value===''?null:Number($('maxPrice').value);
  let list=allIdeas.filter(x=>{
    const text=[x.title,x.intro,x.description,x.category].join(' ').toLocaleLowerCase();
    const p=parsePrice(x.price);
    const category = String(x.category || '').trim();
    const filterCategory = CATEGORIES.slice(1, -1).includes(category) ? category : '기타';
    return (activeCategory==='전체'||filterCategory===activeCategory) && (!q||text.includes(q)) && (min===null||p>=min) && (max===null||p<=max);
  });
  const sort=$('sortSelect').value;
  if(sort==='priceAsc') list.sort((a,b)=>parsePrice(a.price)-parsePrice(b.price));
  else if(sort==='priceDesc') list.sort((a,b)=>parsePrice(b.price)-parsePrice(a.price));
  else list.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  return list;
}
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
function render(){
  const list=filteredIdeas(); const pages=Math.max(1,Math.ceil(list.length/PAGE_SIZE)); currentPage=Math.min(currentPage,pages);
  $('resultCount').textContent=`총 ${list.length.toLocaleString('ko-KR')}개의 아이디어`;
  if(!list.length){$('ideaGrid').innerHTML='<div class="state-card">조건에 맞는 아이디어가 없습니다.<br>검색어나 필터를 변경해보세요.</div>';$('pagination').innerHTML='';return;}
  const visible=list.slice((currentPage-1)*PAGE_SIZE,currentPage*PAGE_SIZE);
  $('ideaGrid').innerHTML=visible.map(x=>{
    const image=normalizeImageUrl((x.imageUrls||[])[0]);
    return `<article class="idea-card" tabindex="0" role="link" data-id="${escapeHtml(x.id)}" aria-label="${escapeHtml(x.title)} 상세 보기"><div class="card-image">${image?`<img src="${escapeHtml(image)}" alt="${escapeHtml(x.title)} 대표 이미지" loading="lazy">`:'<div class="image-placeholder">ideal</div>'}</div><div class="card-body"><span class="card-category">${escapeHtml(x.category||'기타')}</span><h3 class="card-title">${escapeHtml(x.title)}</h3><p class="card-intro">${escapeHtml(x.intro||'등록된 아이디어입니다.')}</p><div class="card-bottom"><strong class="card-price">${escapeHtml(formatPrice(x.price))}</strong><time class="card-date">${escapeHtml(formatDate(x.createdAt))}</time></div></div></article>`;
  }).join('');
  $('ideaGrid').querySelectorAll('.card-image img').forEach(img=>img.addEventListener('error',()=>{
    const placeholder=document.createElement('div');placeholder.className='image-placeholder';placeholder.textContent='ideal';img.replaceWith(placeholder);
  },{once:true}));
  $('pagination').innerHTML=pages>1?`<button class="page-button" data-page="${currentPage-1}" ${currentPage===1?'disabled':''} aria-label="이전 페이지">‹</button>${Array.from({length:pages},(_,i)=>`<button class="page-button ${i+1===currentPage?'active':''}" data-page="${i+1}" aria-label="${i+1}페이지">${i+1}</button>`).join('')}<button class="page-button" data-page="${currentPage+1}" ${currentPage===pages?'disabled':''} aria-label="다음 페이지">›</button>`:'';
}
function saveExploreReturn(){try{sessionStorage.setItem('idealExploreReturn',JSON.stringify({search:$('searchInput').value,min:$('minPrice').value,max:$('maxPrice').value,sort:$('sortSelect').value,category:activeCategory,page:currentPage,scrollY:window.scrollY}));}catch(e){}}
function goDetail(id){saveExploreReturn();location.href='idea-detail.html?id='+encodeURIComponent(id)+'&from=explore';}
async function init(){
  const params=new URLSearchParams(location.search);
  if(params.get('restore')==='1'){
    try{const saved=JSON.parse(sessionStorage.getItem('idealExploreReturn')||'null');if(saved){
      $('searchInput').value=saved.search||'';$('minPrice').value=saved.min||'';$('maxPrice').value=saved.max||'';
      $('sortSelect').value=saved.sort||'latest';activeCategory=saved.category||'전체';currentPage=Number(saved.page)||1;
    }}catch(e){}
  }
  renderCategories();
  try{const data=await jsonp({action:'list'});if(!data.success)throw new Error(data.message||'목록을 불러오지 못했습니다.');allIdeas=Array.isArray(data.ideas)?data.ideas:[];render();
    if(params.get('restore')==='1'){try{const saved=JSON.parse(sessionStorage.getItem('idealExploreReturn')||'null');if(saved&&Number.isFinite(Number(saved.scrollY)))window.scrollTo(0,Number(saved.scrollY));}catch(e){}}
  }
  catch(err){$('resultCount').textContent='아이디어 목록을 불러오지 못했습니다.';$('ideaGrid').innerHTML=`<div class="state-card">${escapeHtml(err.message)}<br>Apps Script 코드를 업데이트하고 웹 앱을 새 버전으로 배포했는지 확인해주세요.<br><button type="button" class="retry-button" onclick="location.reload()">다시 시도</button></div>`;$('pagination').innerHTML='';}
}
$('categoryRow').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(!b)return;activeCategory=b.dataset.category;currentPage=1;renderCategories();render();});
$('searchForm').addEventListener('submit',e=>{e.preventDefault();currentPage=1;render();});
['minPrice','maxPrice','sortSelect'].forEach(id=>$(id).addEventListener('change',()=>{currentPage=1;render();}));
$('resetFilters').addEventListener('click',()=>{$('searchInput').value='';$('minPrice').value='';$('maxPrice').value='';$('sortSelect').value='latest';activeCategory='전체';currentPage=1;renderCategories();render();});
$('ideaGrid').addEventListener('click',e=>{const card=e.target.closest('[data-id]');if(card)goDetail(card.dataset.id);});
$('ideaGrid').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-id]')){e.preventDefault();goDetail(e.target.dataset.id);}});
$('pagination').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(!b||b.disabled)return;currentPage=Number(b.dataset.page);render();window.scrollTo({top:document.querySelector('.browse-section').offsetTop-90,behavior:'smooth'});});
init();
