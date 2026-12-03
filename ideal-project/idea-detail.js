const API_URL = 'https://script.google.com/macros/s/AKfycbxFPhkykJGucLiI1f4GLhP5SPKB-XLb1tPwodw3LIEM6qXL4ZpsiBl4lDgrvojkn8pQow/exec';
const $ = id => document.getElementById(id);
function jsonp(params,timeoutMs=12000){return new Promise((resolve,reject)=>{const callback='idealCallback_'+Date.now()+'_'+Math.random().toString(36).slice(2,8);const script=document.createElement('script');let timer;window[callback]=data=>{cleanup();resolve(data)};function cleanup(){clearTimeout(timer);delete window[callback];script.remove()}script.onerror=()=>{cleanup();reject(new Error('서버에 연결하지 못했습니다.'))};script.src=API_URL+'?'+new URLSearchParams({...params,callback,t:String(Date.now())});timer=setTimeout(()=>{cleanup();reject(new Error('응답 시간이 초과되었습니다.'))},timeoutMs);document.body.appendChild(script)})}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function price(v){const n=Number(String(v||'').replace(/[^0-9]/g,''));return Number.isFinite(n)&&n>0?n.toLocaleString('ko-KR')+'원':(v?v+'원':'가격 협의')}
function date(v){if(!v)return '-';const d=new Date(v);return Number.isNaN(d.getTime())?v:d.toLocaleDateString('ko-KR')}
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
function render(idea){const images=(Array.isArray(idea.imageUrls)?idea.imageUrls:[]).map(normalizeImageUrl);const main=images[0];$('detailContent').innerHTML=`<div class="detail-layout"><section class="gallery"><div class="gallery-main" id="galleryMain">${main?`<img src="${esc(main)}" alt="${esc(idea.title)} 대표 이미지">`:'<div class="gallery-placeholder">ideal</div>'}</div>${images.length>1?`<div class="thumbnail-row">${images.map((url,i)=>`<button class="thumbnail ${i===0?'active':''}" type="button" data-image="${i}" aria-label="이미지 ${i+1}"><img src="${esc(url)}" alt="아이디어 이미지 ${i+1}"></button>`).join('')}</div>`:''}</section><section class="detail-info"><span class="detail-category">${esc(idea.category||'기타')}</span><h1>${esc(idea.title)}</h1><p class="detail-intro">${esc(idea.intro||'')}</p><div class="meta-panel"><div class="meta-item"><span>등록일</span><strong>${esc(date(idea.createdAt))}</strong></div><div class="meta-item"><span>아이디어 구분</span><strong>${esc(idea.category||'기타')}</strong></div></div><div class="price-block"><span class="price-label">희망 가격</span><strong class="price-value">${esc(price(idea.price))}</strong></div></section></div><section class="description-section"><h2>아이디어 상세 설명</h2><div class="description-text">${esc(idea.description||'등록된 상세 설명이 없습니다.')}</div></section><div class="detail-notice">이 페이지는 아이디어 정보를 확인하기 위한 공간입니다. 실제 거래 조건과 구체적인 사업 활용 방식은 추후 별도 절차를 통해 협의할 수 있습니다.</div>`;
  document.querySelectorAll('[data-image]').forEach(btn=>btn.addEventListener('click',()=>{const i=Number(btn.dataset.image);$('galleryMain').innerHTML=`<img src="${esc(images[i])}" alt="${esc(idea.title)} 이미지 ${i+1}">`;bindImageFallbacks($('galleryMain'));document.querySelectorAll('.thumbnail').forEach(x=>x.classList.toggle('active',x===btn));}));
  bindImageFallbacks($('detailContent'));
}
function bindImageFallbacks(root){
  root.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{
    const placeholder=document.createElement('div');placeholder.className='gallery-placeholder';placeholder.textContent='ideal';img.replaceWith(placeholder);
  },{once:true}));
}
async function init(){const params=new URLSearchParams(location.search);const from=params.get('from');const backToExplore=$('backToExplore');const backToRecommendation=$('backToRecommendation');if(from==='buyer'){if(backToExplore)backToExplore.hidden=true;if(backToRecommendation)backToRecommendation.hidden=false;}else{if(backToExplore)backToExplore.hidden=false;if(backToRecommendation)backToRecommendation.hidden=true;}const id=params.get('id');if(!id){$('detailContent').className='error-state';$('detailContent').innerHTML='아이디어 정보가 전달되지 않았습니다.<br><a href="explore.html">아이디어 목록으로 돌아가기</a>';return}try{const data=await jsonp({action:'detail',id});if(!data.success||!data.idea)throw new Error(data.message||'아이디어를 찾을 수 없습니다.');render(data.idea)}catch(err){$('detailContent').className='error-state';$('detailContent').innerHTML=`${esc(err.message)}<br>해당 아이디어가 공개 상태인지, Apps Script 웹 앱이 최신 버전인지 확인해주세요.<br><a href="explore.html">아이디어 목록으로 돌아가기</a>`}}
init();
