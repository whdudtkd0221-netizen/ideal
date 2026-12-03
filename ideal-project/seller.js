const state = {
  title: '',
  summary: '',
  category: '',
  description: '',
  imageData: '',
  price: '',
  visibility: '',
  isSubmitting: false,
  requestId: '',
  ownerId: '',
  current: 0,
  afterImage: false
};

const steps = ['시작', '제목·소개', '카테고리', '상세 설명', '이미지', '가격', '공개 여부', '미리보기'];
const conversation = document.getElementById('conversation');
const composer = document.getElementById('composer');
const progressDots = document.getElementById('progressDots');
const progressCount = document.getElementById('progressCount');
const toast = document.getElementById('toast');

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[c]));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function updateProgress(step) {
  const safeStep = Math.max(0, Math.min(step, steps.length - 1));
  progressDots.innerHTML = steps
    .map((_, i) => `<span class="progress-dot ${i <= safeStep ? 'active' : ''}"></span>`)
    .join('');
  progressCount.textContent = `${safeStep + 1} / ${steps.length}`;
}

function scrollBottom() {
  requestAnimationFrame(() => {
    conversation.scrollTop = conversation.scrollHeight;
  });
}

function clearConversation() {
  conversation.innerHTML = '';
}

function clearComposer() {
  composer.innerHTML = '';
}

function addMessage(text, type = 'system', label = 'ideal') {
  const row = document.createElement('div');
  row.className = `message-row ${type}`;
  const safeText = escapeHtml(text).replace(/\n/g, '<br>');

  if (type === 'system') {
    row.innerHTML = `<div class="avatar" aria-hidden="true">i</div><div class="bubble"><span class="message-label">${escapeHtml(label)}</span>${safeText}</div>`;
  } else {
    row.innerHTML = `<div class="bubble">${safeText}</div>`;
  }

  conversation.appendChild(row);
}

function button(label, cls = 'btn-primary', onClick = null) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn ${cls}`;
  b.textContent = label;
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

function navButtons({ back = true, nextLabel = '다음 →', onNext }) {
  const row = document.createElement('div');
  row.className = 'button-row';

  if (back) {
    row.appendChild(button('이전', 'btn-ghost', goBack));
  } else {
    const spacer = document.createElement('span');
    row.appendChild(spacer);
  }

  const right = document.createElement('div');
  right.className = 'right-buttons';
  right.appendChild(button(nextLabel, 'btn-primary', onNext));
  row.appendChild(right);
  return row;
}

function setComposer(node) {
  clearComposer();
  composer.appendChild(node);
  scrollBottom();
}

function inputComposer({ value = '', placeholder = '', multiline = false, onNext, back = true }) {
  const wrap = document.createElement('div');
  wrap.className = 'composer-inner';

  const input = document.createElement(multiline ? 'textarea' : 'input');
  input.className = multiline ? 'text-area' : 'text-input';
  input.value = value;
  input.placeholder = placeholder;
  input.maxLength = multiline ? 3000 : (state.current === 2 ? 300 : 120);
  input.setAttribute('aria-label', '답변 입력');

  const submit = () => {
    const valueToSave = input.value.trim();
    if (!valueToSave) {
      showToast('내용을 입력해주세요.');
      input.focus();
      return;
    }
    onNext(valueToSave);
  };

  const row = navButtons({ back, onNext: submit });
  wrap.append(input, row);
  setComposer(wrap);
  input.focus();
}

function renderHistory({ includeCurrentQuestion = true, currentQuestion = '' } = {}) {
  clearConversation();

  if (state.title) {
    addMessage('좋아요! 먼저 아이디어의 제목을 알려주세요.');
    addMessage(state.title, 'user');
  }

  if (state.summary) {
    addMessage('이 아이디어를 한 문장으로 소개해주세요.');
    addMessage(state.summary, 'user');
  }

  if (state.category) {
    addMessage('어떤 분야의 아이디어인가요?');
    addMessage(state.category, 'user');
  }

  if (state.description) {
    addMessage('구매자가 아이디어를 이해하는 데 도움이 될 만한 내용을 간단하게 설명해주세요.');
    addMessage(state.description, 'user');
  }

  if (state.afterImage && state.imageData) {
    addMessage('아이디어를 보여줄 이미지가 있나요? (선택 사항입니다)');
    addMessage('이미지를 추가했어요.', 'user');
  } else if (state.afterImage && !state.imageData) {
    addMessage('아이디어를 보여줄 이미지가 있나요? (선택 사항입니다)');
    addMessage('건너뛰었어요.', 'user');
  }

  if (state.price) {
    addMessage('이 아이디어의 희망 판매 가격을 알려주세요.');
    addMessage(`${state.price}원`, 'user');
  }

  if (state.visibility) {
    addMessage('아이디어를 어떤 상태로 등록할까요?');
    addMessage(state.visibility, 'user');
  }

  if (includeCurrentQuestion && currentQuestion) addMessage(currentQuestion);
  scrollBottom();
}

function renderStart() {
  state.current = 0;
  state.afterImage = false;
  updateProgress(0);
  clearConversation();
  clearComposer();
  addMessage('아이디어를 등록하시겠습니까?');

  const wrap = document.createElement('div');
  wrap.className = 'composer-inner';
  const row = document.createElement('div');
  row.className = 'button-row';
  row.style.justifyContent = 'flex-end';
  row.appendChild(button('네, 등록할게요', 'btn-primary', () => {
    addMessage('네, 등록할게요', 'user');
    renderTitle();
  }));
  wrap.appendChild(row);
  setComposer(wrap);
}

function renderTitle() {
  state.current = 1;
  updateProgress(1);
  renderHistory({ currentQuestion: '좋아요! 먼저 아이디어의 제목을 알려주세요.' });
  inputComposer({
    value: state.title,
    placeholder: '예) 일상을 빛내주는 작은 빛 액세서리 판매',
    back: true,
    onNext: value => {
      state.title = value;
      renderSummary();
    }
  });
}

function renderSummary() {
  state.current = 2;
  updateProgress(1);
  renderHistory({ currentQuestion: '이 아이디어를 한 문장으로 소개해주세요.' });
  inputComposer({
    value: state.summary,
    placeholder: '예) 은은하게 빛나는 액세서리를 맞춤 제작해 판매해요',
    back: true,
    onNext: value => {
      state.summary = value;
      renderCategory();
    }
  });
}

function renderCategory() {
  state.current = 3;
  updateProgress(2);
  renderHistory({ currentQuestion: '어떤 분야의 아이디어인가요?' });

  const wrap = document.createElement('div');
  wrap.className = 'composer-inner';
  const grid = document.createElement('div');
  grid.className = 'choice-grid';
  const categories = ['IT / 플랫폼', '음식', '교육', '쇼핑', '생활', '반려동물', '콘텐츠', '기타'];

  const other = document.createElement('input');
  other.className = 'text-input other-input';
  other.placeholder = '예) 게임, 식료품, 액세서리';
  other.value = categories.includes(state.category) ? '' : state.category;
  other.maxLength = 40;

  categories.forEach(category => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice';
    b.textContent = category;

    if (state.category === category || (category === '기타' && state.category && !categories.includes(state.category))) {
      b.classList.add('selected');
      if (category === '기타') other.classList.add('show');
    }

    b.addEventListener('click', () => {
      grid.querySelectorAll('.choice').forEach(x => x.classList.remove('selected'));
      b.classList.add('selected');
      if (category === '기타') {
        state.category = '기타';
        other.classList.add('show');
        other.focus();
      } else {
        state.category = category;
        other.value = '';
        other.classList.remove('show');
      }
    });

    grid.appendChild(b);
  });

  const next = () => {
    if (!state.category) {
      showToast('카테고리를 선택해주세요.');
      return;
    }

    if (state.category === '기타' || !categories.includes(state.category)) {
      const value = other.value.trim();
      if (!value) {
        showToast('기타 분야를 입력해주세요.');
        other.focus();
        return;
      }
      state.category = value;
    }

    renderDescription();
  };

  wrap.append(grid, other, navButtons({ onNext: next }));
  setComposer(wrap);
}

function renderDescription() {
  state.current = 4;
  updateProgress(3);
  renderHistory({ currentQuestion: '구매자가 아이디어를 이해하는 데 도움이 될 만한 내용을 간단하게 설명해주세요.' });
  inputComposer({
    value: state.description,
    placeholder: '예) 원하는 색상과 디자인을 선택하면 맞춤 제작해 배송하는 서비스예요.',
    multiline: true,
    back: true,
    onNext: value => {
      state.description = value;
      renderImage();
    }
  });
}

function renderImage() {
  state.current = 5;
  state.afterImage = false;
  updateProgress(4);
  renderHistory({ currentQuestion: '아이디어를 보여줄 이미지가 있나요? (선택 사항입니다)' });

  const wrap = document.createElement('div');
  wrap.className = 'composer-inner';
  const upload = document.createElement('div');
  upload.className = 'upload-box';

  const file = document.createElement('input');
  file.type = 'file';
  file.accept = 'image/png,image/jpeg,image/webp,image/gif';
  file.className = 'file-input';

  const content = document.createElement('div');
  content.className = 'upload-content';
  content.innerHTML = '<div class="upload-icon">＋</div><strong>이미지를 추가해주세요</strong><span class="upload-hint">선택 사항입니다</span>';
  upload.appendChild(content);

  const choose = button('이미지 추가', 'btn-soft', () => file.click());
  const skip = button('건너뛰기', 'btn-ghost', () => {
    state.imageData = '';
    state.afterImage = true;
    renderPrice();
  });

  const row = document.createElement('div');
  row.className = 'button-row';
  row.appendChild(skip);
  const right = document.createElement('div');
  right.className = 'right-buttons';
  right.appendChild(choose);
  row.appendChild(right);

  function showSelectedImage() {
    upload.classList.add('has-image');
    const img = document.createElement('img');
    img.src = state.imageData;
    img.alt = '선택한 아이디어 이미지';
    upload.replaceChildren(img);
    right.replaceChildren(choose, button('다음 →', 'btn-primary', () => {
      state.afterImage = true;
      renderPrice();
    }));
  }
  if (state.imageData) showSelectedImage();
  wrap.append(upload, file, row);

  file.addEventListener('change', () => {
    const selected = file.files?.[0];
    if (!selected) return;

    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(selected.type)) {
      showToast('PNG, JPG, WEBP, GIF 파일을 선택해주세요.');
      file.value = '';
      return;
    }

    if (selected.size > 5 * 1024 * 1024) {
      showToast('이미지는 5MB 이하로 등록해주세요.');
      file.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      state.imageData = reader.result;
      state.afterImage = true;
      showSelectedImage();
      scrollBottom();
    };
    reader.onerror = () => showToast('이미지 파일을 읽을 수 없습니다. 다시 선택해주세요.');
    reader.readAsDataURL(selected);
  });

  setComposer(wrap);
}

function renderPrice() {
  state.current = 6;
  updateProgress(5);
  renderHistory({ currentQuestion: '이 아이디어의 희망 판매 가격을 알려주세요.' });

  const wrap = document.createElement('div');
  wrap.className = 'composer-inner';
  const priceWrap = document.createElement('div');
  priceWrap.className = 'price-wrap';

  const input = document.createElement('input');
  input.className = 'text-input price-input';
  input.inputMode = 'numeric';
  input.maxLength = 15;
  input.placeholder = '예) 1000000';
  input.value = state.price.replace(/,/g, '');

  const won = document.createElement('span');
  won.className = 'won';
  won.textContent = '원';
  priceWrap.append(input, won);

  input.addEventListener('input', () => {
    input.value = input.value.replace(/[^0-9]/g, '');
  });

  const submit = () => {
    if (!input.value) {
      showToast('희망 가격을 입력해주세요.');
      input.focus();
      return;
    }
    state.price = Number(input.value).toLocaleString('ko-KR');
    renderVisibility();
  };

  wrap.append(priceWrap, navButtons({ onNext: submit }));
  setComposer(wrap);
  input.focus();
}

function renderVisibility() {
  state.current = 7;
  updateProgress(6);
  renderHistory({ currentQuestion: '마지막으로, 아이디어를 어떤 상태로 등록할지 선택해주세요.' });

  const wrap = document.createElement('div');
  wrap.className = 'composer-inner';

  const options = document.createElement('div');
  options.className = 'visibility-grid';

  const choices = [
    {
      value: '공개',
      title: '공개하기',
      description: '구매자가 아이디어 탐색 페이지에서 확인할 수 있어요.',
      icon: '🌐'
    },
    {
      value: '비공개',
      title: '비공개하기',
      description: '아이디어를 등록하지만 구매자에게는 공개하지 않아요.',
      icon: '🔒'
    }
  ];

  choices.forEach(choice => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = `visibility-choice${state.visibility === choice.value ? ' selected' : ''}`;
    option.setAttribute('aria-pressed', state.visibility === choice.value ? 'true' : 'false');
    option.innerHTML = `
      <span class="visibility-icon" aria-hidden="true">${choice.icon}</span>
      <strong>${choice.title}</strong>
      <span class="visibility-description">${choice.description}</span>`;
    option.addEventListener('click', () => {
      state.visibility = choice.value;
      options.querySelectorAll('.visibility-choice').forEach(item => {
        item.classList.remove('selected');
        item.setAttribute('aria-pressed', 'false');
      });
      option.classList.add('selected');
      option.setAttribute('aria-pressed', 'true');
    });
    options.appendChild(option);
  });

  const next = () => {
    if (!state.visibility) {
      showToast('공개 또는 비공개 상태를 선택해주세요.');
      return;
    }
    renderPreview();
  };

  wrap.append(options, navButtons({ onNext: next, nextLabel: '미리보기 →' }));
  setComposer(wrap);
}

function ideaCardMarkup() {
  const image = state.imageData
    ? `<img src="${state.imageData}" alt="아이디어 이미지">`
    : '이미지가 등록되지 않았습니다.';

  return `
    <article class="idea-card">
      <div class="idea-image">${image}</div>
      <div class="idea-body">
        <span class="idea-category">${escapeHtml(state.category)}</span>
        <h2 class="idea-title">${escapeHtml(state.title)}</h2>
        <p class="idea-summary">${escapeHtml(state.summary)}</p>
        <div class="idea-price">희망 가격&nbsp; ${escapeHtml(state.price)}원</div>
        ${state.description ? `<p class="idea-description">${escapeHtml(state.description)}</p>` : ''}
      </div>
    </article>`;
}

function renderPreview(message = '') {
  state.current = 8;
  updateProgress(7);
  clearConversation();
  clearComposer();

  addMessage('입력하신 내용과 공개 설정을 확인해주세요.');

  const preview = document.createElement('div');
  preview.className = 'preview-shell';
  preview.innerHTML = `<p class="preview-note visibility-preview">등록 상태: <strong>${escapeHtml(state.visibility)}</strong></p><p class="preview-note">아래는 실제 구매자가 보게 될 아이디어 카드입니다.</p>${ideaCardMarkup()}`;
  conversation.appendChild(preview);
  if (typeof message === 'string' && message) {
    const note = document.createElement('p');
    note.className = 'save-feedback error';
    note.setAttribute('role', 'alert');
    note.textContent = message;
    conversation.appendChild(note);
  }

  const row = document.createElement('div');
  row.className = 'button-row';
  row.innerHTML = '<button type="button" class="btn btn-ghost" id="previewBack">이전</button><div class="right-buttons"><button type="button" class="btn btn-ghost" id="editBtn">수정하기</button><button type="button" class="btn btn-primary" id="submitBtn">등록하기</button></div>';
  composer.appendChild(row);

  document.getElementById('previewBack').addEventListener('click', renderVisibility);
  document.getElementById('editBtn').addEventListener('click', renderTitle);
  document.getElementById('submitBtn').addEventListener('click', () => handleSave('create'));
  scrollBottom();
}


function draftData() {
  const { current, title, summary, category, description, imageData, price, visibility, afterImage, ownerId, requestId } = state;
  return { current, title, summary, category, description, imageData, price, visibility, afterImage, ownerId, requestId };
}

IdealSession.beforeLogin = async () => {
  const draft = draftData();
  const input = composer.querySelector('input:not([type="file"]), textarea');
  const field = { 1: 'title', 2: 'summary', 4: 'description', 6: 'price' }[state.current];
  if (input && field) draft[field] = input.value;
  if (state.current === 3 && input?.classList.contains('show')) draft.category = input.value.trim() || '기타';
  await IdealDraft.save(draft);
};

function pendingView(message, canResend = false) {
  clearComposer();
  const wrap = document.createElement('div');
  wrap.className = 'composer-inner';
  const note = document.createElement('p');
  note.className = 'save-feedback';
  note.setAttribute('role', 'status');
  note.textContent = message;
  wrap.append(note, button('다시 확인', 'btn-primary', () => handleSave('saveStatus')));
  if (canResend) wrap.append(button('같은 요청 다시 보내기', 'btn-ghost', () => handleSave('create')));
  setComposer(wrap);
}

async function handleSave(action) {
  if (state.isSubmitting) return;
  state.isSubmitting = true;
  const wasPending = Boolean(state.requestId);
  composer.querySelectorAll('button').forEach(item => { item.disabled = true; });
  let dispatched = false;
  try {
    const member = await IdealSession.currentMember();
    if (!member) { await IdealSession.goLogin(); return; }
    if (state.ownerId && member.memberId !== state.ownerId) {
      throw new Error('등록을 시작한 계정으로 로그인해주세요.');
    }
    state.ownerId = member.memberId;
    if (!state.requestId) state.requestId = crypto.randomUUID();
    // Commit the request ID and the complete draft before sending any write.
    await IdealDraft.save(draftData());
    const request = { requestId: state.requestId };
    if (action === 'create') Object.assign(request, {
      title: state.title, category: state.category, description: state.description,
      intro: state.summary, price: state.price, imageData: state.imageData, visibility: state.visibility
    });
    dispatched = true;
    const result = await IdealSession.memberRequest(action, request);
    if (result.state === 'saved' && result.ideaId) {
      state.savedIdeaId = result.ideaId;
      try { await IdealDraft.clear(); } catch (_) { /* Restoring this ID can only confirm the same row. */ }
      renderComplete();
    } else {
      pendingView('아직 저장된 내역이 없습니다. 잠시 후 다시 확인하거나 같은 요청을 재전송해주세요.', true);
    }
  } catch (error) {
    if (error.code === 'AUTH_REQUIRED') {
      try { await IdealSession.goLogin(); }
      catch (saveError) { pendingView(saveError.message); }
    } else if ((!wasPending && (!dispatched || error.code === 'CONNECT')) ||
               (action === 'create' && ['INVALID', 'SCHEMA', 'REJECTED'].includes(error.code))) {
      state.requestId = '';
      try { await IdealDraft.save(draftData()); } catch (_) { /* Keep the editable draft on screen. */ }
      renderPreview(error.message);
    } else {
      pendingView('저장 결과를 확인 중입니다. ' + error.message);
    }
  } finally {
    state.isSubmitting = false;
    composer.querySelectorAll('button').forEach(item => { item.disabled = false; });
  }
}

function renderComplete() {
  progressDots.innerHTML = steps.map(() => '<span class="progress-dot active"></span>').join('');
  progressCount.textContent = `${steps.length} / ${steps.length}`;
  clearConversation();
  clearComposer();

  const wrap = document.createElement('div');
  wrap.className = 'complete';
  wrap.innerHTML = `
    <div class="complete-icon">✓</div>
    <h2>아이디어 등록이 완료되었습니다.</h2>
    <p>당신의 아이디어가<br>아이딜에 등록되었습니다.</p>
    ${state.savedIdeaId ? `<p class="saved-id">등록 번호: ${escapeHtml(state.savedIdeaId)}</p>` : ''}
    <div class="complete-actions">
      <a class="btn btn-primary" href="my-ideas.html">내 아이디어 확인하기</a>
      <a class="btn btn-ghost" href="explore.html">아이디어 탐색하기</a>
    </div>`;

  conversation.appendChild(wrap);

}

function goBack() {
  if (state.current === 0) return;
  if (state.current === 1) return renderStart();
  if (state.current === 2) return renderTitle();
  if (state.current === 3) return renderSummary();
  if (state.current === 4) return renderCategory();
  if (state.current === 5) return renderDescription();
  if (state.current === 6) return renderImage();
  if (state.current === 7) return renderPrice();
  if (state.current === 8) return renderVisibility();
}

async function restoreSeller() {
  const draft = await IdealDraft.load();
  if (!draft) { renderStart(); return; }
  if (draft.ownerId) {
    const member = await IdealSession.currentMember();
    if (!member) {
      location.replace('auth.html?next=seller.html');
      return;
    }
    if (member.memberId !== draft.ownerId) {
      renderStart();
      showToast('이 계정에서 새로 작성할 수 있습니다.');
      return;
    }
  }
  Object.assign(state, draft);
  const screens = [renderStart, renderTitle, renderSummary, renderCategory, renderDescription, renderImage, renderPrice, renderVisibility, renderPreview];
  (screens[state.current] || renderStart)();
  if (state.requestId) {
    pendingView('이전에 보낸 등록 요청을 확인 중입니다.');
    await handleSave('saveStatus');
  }
}
restoreSeller().catch(error => {
  clearComposer();
  addMessage(error.message || '초안을 불러올 수 없습니다.');
  composer.append(button('다시 확인', 'btn-primary', () => location.reload()));
});
