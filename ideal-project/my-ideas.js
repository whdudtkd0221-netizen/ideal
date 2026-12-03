(() => {
  'use strict';
  const items = document.getElementById('items');
  const form = document.getElementById('editor');
  const images = document.getElementById('images');
  const notice = document.getElementById('notice');
  const retry = document.getElementById('retry');
  let selected;
  let sequence = 0;

  function clearEditor() {
    selected = null;
    form.hidden = true;
    form.reset();
    images.replaceChildren();
    document.getElementById('ideaNumber').textContent = '';
  }

  function showError(error) {
    if (error.code === 'AUTH_REQUIRED') {
      clearEditor();
      items.replaceChildren();
      location.replace('auth.html?next=my-ideas.html');
      return;
    }
    notice.textContent = error.message;
    retry.hidden = false;
  }

  function showImage(url) {
    const image = document.createElement('img');
    image.alt = '등록한 아이디어 이미지';
    image.src = url;
    images.append(image);
  }

  async function openIdea(id) {
    const current = ++sequence;
    clearEditor();
    notice.textContent = '아이디어를 불러오는 중입니다.';
    try {
      const idea = await IdealSession.memberRequest('read', { id });
      if (current !== sequence) return;
      selected = idea;
      for (const name of ['title', 'intro', 'category', 'description', 'price', 'visibility']) {
        form.elements[name].value = idea[name];
      }
      form.elements.price.value = idea.price.replace(/,/g, '');
      form.elements.visibility.value = ['공개', '공개 중'].includes(idea.visibility) ? '공개' : '비공개';
      document.getElementById('ideaNumber').textContent = '등록 번호 ' + id;
      for (const button of items.querySelectorAll('button')) {
        button.setAttribute('aria-current', String(button.dataset.id === id));
      }
      form.hidden = false;
      notice.textContent = '';
      if (idea.hasImage) {
        const url = await IdealSession.memberRequest('image', { id });
        if (current === sequence) showImage(url);
      } else {
        idea.publicImages.forEach(showImage);
      }
    } catch (error) { if (current === sequence) showError(error); }
  }

  async function loadList(message) {
    const current = ++sequence;
    clearEditor();
    items.replaceChildren();
    retry.hidden = true;
    notice.textContent = '등록 내역을 확인하고 있습니다.';
    try {
      const list = await IdealSession.memberRequest('mine');
      if (current !== sequence) return;
      notice.textContent = message || (list.length ? list.length + '개의 아이디어' : '등록한 아이디어가 없습니다.');
      list.forEach(idea => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.id = idea.id;
        button.textContent = idea.title + ' · ' + idea.visibility;
        button.onclick = () => openIdea(idea.id);
        item.append(button);
        items.append(item);
      });
    } catch (error) { if (current === sequence) showError(error); }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!selected || document.getElementById('save').disabled) return;
    const fields = Object.fromEntries(new FormData(form));
    const controls = [...form.elements, ...items.querySelectorAll('button'), retry];
    controls.forEach(control => { control.disabled = true; });
    try {
      await IdealSession.memberRequest('update', { ...fields, id: selected.id, version: selected.version });
      await loadList('수정 내용을 저장했습니다.');
    } catch (error) { showError(error); }
    finally { controls.forEach(control => { control.disabled = false; }); }
  });
  window.addEventListener('pagehide', () => { sequence++; clearEditor(); items.replaceChildren(); });
  retry.onclick = () => loadList();
  void loadList();
})();
