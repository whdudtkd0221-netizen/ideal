(() => {
  'use strict';

  const GOOGLE_CLIENT_ID = '517620842841-bm4qstfsia93oo8itu10oafdmnt0th1o.apps.googleusercontent.com';
  const $ = id => document.getElementById(id);
  const loginTab = $('loginTab');
  const signupTab = $('signupTab');
  const loginPanel = $('loginPanel');
  const signupPanel = $('signupPanel');
  const switchCopy = $('switchCopy');
  const notice = $('authNotice');
  let busy = false;

  function showNotice(message, isError = true) {
    notice.textContent = message;
    notice.style.color = isError ? '#d04b4b' : '#3768f5';
  }

  function setMode(mode) {
    const isLogin = mode === 'login';
    loginTab.classList.toggle('active', isLogin);
    signupTab.classList.toggle('active', !isLogin);
    loginTab.setAttribute('aria-selected', String(isLogin));
    signupTab.setAttribute('aria-selected', String(!isLogin));
    loginPanel.hidden = !isLogin;
    signupPanel.hidden = isLogin;
    switchCopy.replaceChildren();
    switchCopy.append(document.createTextNode(isLogin ? '아직 회원이 아니신가요? ' : '이미 회원이신가요? '));
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = isLogin ? '회원가입' : '로그인';
    button.addEventListener('click', () => setMode(isLogin ? 'signup' : 'login'));
    switchCopy.append(button);
    showNotice('');
  }

  async function run(action, values, successText) {
    if (busy) return;
    busy = true;
    const buttons = document.querySelectorAll('.auth-form button[type="submit"]');
    buttons.forEach(button => button.disabled = true);
    showNotice('처리 중입니다...', false);
    try {
      const result = await IdealSession.authRequest(action, values);
      if (!result.token || !result.member) throw new Error('회원 세션을 확인하지 못했습니다.');
      sessionStorage.setItem(IdealSession.tokenKey, result.token);
      showNotice(`${result.member.nickname}님, ${successText}`, false);
      const next = IdealSession.returnPage(new URLSearchParams(location.search).get('next'));
      location.replace(next === 'index.html' ? 'explore.html' : next);
    } catch (error) {
      showNotice(error.message || '요청을 처리하지 못했습니다.');
    } finally {
      busy = false;
      buttons.forEach(button => button.disabled = false);
    }
  }

  loginTab.addEventListener('click', () => setMode('login'));
  signupTab.addEventListener('click', () => setMode('signup'));
  $('switchButton').addEventListener('click', () => setMode('signup'));

  loginPanel.addEventListener('submit', event => {
    event.preventDefault();
    const email = $('loginEmail');
    const password = $('loginPassword').value;
    if (!email.value.trim() || !email.validity.valid) return showNotice('올바른 이메일 주소를 입력해주세요.');
    if (!password) return showNotice('비밀번호를 입력해주세요.');
    void run('authLogin', { email: email.value.trim(), password }, '로그인되었습니다.');
  });

  signupPanel.addEventListener('submit', event => {
    event.preventDefault();
    const email = $('signupEmail');
    const password = $('signupPassword').value;
    const nickname = $('signupNickname').value.trim();
    const displayName = $('signupDisplayName').value.trim();
    if (!email.value.trim() || !email.validity.valid) return showNotice('올바른 이메일 주소를 입력해주세요.');
    if (password.length < 8 || password.length > 128) return showNotice('비밀번호는 8자 이상 128자 이하로 입력해주세요.');
    if (!nickname || nickname.length > 30) return showNotice('닉네임은 1~30자로 입력해주세요.');
    void run('authSignup', { email: email.value.trim(), password, nickname, displayName }, '회원가입이 완료되었습니다.');
  });

  function initGoogleButton() {
    if (!window.google?.accounts?.id) return false;
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: response => {
        if (!response?.credential) return showNotice('Google 인증 정보를 받지 못했습니다.');
        void run('googleLogin', { idToken: response.credential }, 'Google 로그인이 완료되었습니다.');
      }
    });
    google.accounts.id.renderButton($('googleButton'), {
      type: 'standard', theme: 'outline', size: 'large',
      text: 'continue_with', shape: 'rectangular', width: 300
    });
    return true;
  }
  if (!initGoogleButton()) {
    window.addEventListener('load', () => {
      if (!initGoogleButton()) showNotice('Google 로그인 버튼을 불러오지 못했습니다.');
    }, { once: true });
  }
})();
