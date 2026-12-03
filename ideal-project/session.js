(() => {
  'use strict';
  const API_URL = 'https://script.google.com/macros/s/AKfycbwMQ6WOuxmjYlG4zVt0DTsSd6grvoidoOQmRFJbI4KebHozSfGqcMDvaj8LXn3a9wdYXQ/exec';
  if (location.pathname.endsWith('/index.html') || location.pathname.endsWith('/')) {
    window.addEventListener('DOMContentLoaded', async () => { try { if (await currentMember()) location.replace('explore.html'); } catch (_) {} });
  }
  const tokenKey = 'ideal_auth_token';
  const pages = ['index.html', 'seller.html', 'buyer-recommend.html', 'explore.html', 'idea-detail.html', 'my-ideas.html', 'profile.html'];
  let sessionCheck;

  function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

  // GET에는 요청 ID만 전송하며, 비밀번호·Google ID 토큰은 절대 URL에 넣지 않습니다.
  function getAuthStatus(requestId) {
    return new Promise((resolve, reject) => {
      const callback = 'idealCallback_' + crypto.randomUUID().replace(/-/g, '');
      const script = document.createElement('script');
      let settled = false;
      const timer = setTimeout(() => finish(new Error('인증 결과 조회 시간이 초과되었습니다.')), 8000);
      function finish(error, data) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        delete window[callback];
        script.remove();
        error ? reject(error) : resolve(data);
      }
      window[callback] = data => finish(null, data);
      script.onerror = () => finish(new Error('인증 결과를 조회할 수 없습니다.'));
      const url = new URL(API_URL);
      url.searchParams.set('action', 'authStatus');
      url.searchParams.set('id', requestId);
      url.searchParams.set('callback', callback);
      script.src = url.toString();
      document.head.append(script);
    });
  }

  async function authRequest(action, values) {
    if (!globalThis.crypto?.randomUUID) throw new Error('localhost 또는 HTTPS 주소에서 열어주세요.');
    const requestId = crypto.randomUUID();
    // Apps Script는 CORS 응답을 제공하지 않으므로 기존 프로젝트의 POST + JSONP 상태 조회 방식을 사용합니다.
    await fetch(API_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, requestId, ...values })
    });
    for (let i = 0; i < 24; i++) {
      await wait(650);
      const result = await getAuthStatus(requestId);
      if (result && result.status === 'pending') continue;
      if (!result || !result.success) {
        const error = new Error(result?.message || '인증 요청을 처리하지 못했습니다.');
        error.code = result?.code;
        if (action === 'authMe' && /로그인이 필요|로그인 정보가 만료/.test(error.message)) error.code = 'AUTH_REQUIRED';
        throw error;
      }
      return result;
    }
    throw new Error('인증 결과 확인 시간이 초과되었습니다. 잠시 후 다시 시도해주세요.');
  }

  function returnPage(value) {
    const root = new URL('.', location.href);
    try {
      const url = new URL(value || 'index.html', root);
      const name = url.pathname.split('/').pop();
      if (url.origin === root.origin && url.pathname === root.pathname + name && pages.includes(name)) {
        return name + url.search + url.hash;
      }
    } catch (_) { /* Fall back to the main page. */ }
    return 'index.html';
  }

  function loginUrl() {
    const target = location.pathname.endsWith('/index.html') ? 'explore.html' : returnPage(location.href);
    return 'auth.html?' + new URLSearchParams({ next: target });
  }

  async function goLogin() {
    if (window.IdealSession.beforeLogin) await window.IdealSession.beforeLogin();
    location.assign(loginUrl());
  }

  async function currentMember() {
    const token = sessionStorage.getItem(tokenKey);
    if (!token) return null;
    if (!sessionCheck) {
      sessionCheck = authRequest('authMe', { token }).then(result => result.member).catch(error => {
        sessionCheck = null;
        if (error.code !== 'AUTH_REQUIRED') throw error;
        if (token === sessionStorage.getItem(tokenKey)) sessionStorage.removeItem(tokenKey);
        return null;
      });
    }
    return sessionCheck;
  }

  let bridge;
  const pending = new Map();
  function memberPort() {
    if (bridge) return bridge;
    bridge = new Promise((resolve, reject) => {
      const frame = document.createElement('iframe');
      frame.hidden = true;
      frame.title = '회원 요청 연결';
      const channel = crypto.randomUUID();
      const url = new URL(API_URL);
      url.search = new URLSearchParams({ action: 'memberBridge', origin: location.origin, channel });
      let port;
      const receive = event => {
        if (event.data?.type !== 'ideal-ready' || event.data.channel !== channel) return;
        if (!/^https:\/\/(?:script\.google\.com|(?:[a-z0-9-]+-)?script\.googleusercontent\.com)$/.test(event.origin)) return;
        // The sender must be our iframe or a descendant of it.
        let source = event.source;
        while (source && source !== frame.contentWindow && source !== source.parent) source = source.parent;
        if (source !== frame.contentWindow) return;
        window.removeEventListener('message', receive);
        const pair = new MessageChannel();
        port = pair.port1;
        port.onmessage = ({ data }) => {
          if (data.ready) {
            clearTimeout(timer);
            resolve(port);
          } else {
            const finish = pending.get(data.id);
            if (finish) finish(data.result);
          }
        };
        event.source.postMessage({ type: 'ideal-connect', channel }, event.origin, [pair.port2]);
      };
      const timer = setTimeout(() => {
        window.removeEventListener('message', receive);
        if (port) port.close();
        frame.remove();
        bridge = null;
        const error = new Error('회원 기능에 연결할 수 없습니다. 네트워크와 Apps Script 배포 버전을 확인해주세요.');
        error.code = 'CONNECT';
        reject(error);
      }, 15000);
      window.addEventListener('message', receive);
      frame.src = url.href;
      document.body.append(frame);
    });
    return bridge;
  }

  async function memberRequest(action, values = {}) {
    const token = sessionStorage.getItem(tokenKey);
    if (!token) throw Object.assign(new Error('로그인이 필요합니다.'), { code: 'AUTH_REQUIRED' });
    const port = await memberPort();
    const id = crypto.randomUUID();
    const result = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('응답이 지연되고 있습니다. 잠시 후 다시 확인해주세요.'));
      }, 45000);
      pending.set(id, result => {
        clearTimeout(timer);
        pending.delete(id);
        resolve(result);
      });
      port.postMessage({ id, input: { ...values, token, action } });
    });
    if (!result?.success) {
      if (result?.code === 'AUTH_REQUIRED' && sessionStorage.getItem(tokenKey) === token) {
        sessionStorage.removeItem(tokenKey);
        sessionCheck = null;
        void renderAccount();
      }
      throw Object.assign(new Error(result?.message || '요청을 확인할 수 없습니다.'), { code: result?.code });
    }
    return result.value;
  }

  function accountLink(text, href) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = text;
    return link;
  }

  async function renderAccount() {
    const bar = document.querySelector('[data-account]');
    if (!bar) return;
    const notice = document.createElement('span');
    notice.setAttribute('role', 'status');
    bar.replaceChildren(notice);
    try {
      if (sessionStorage.getItem(tokenKey)) notice.textContent = '로그인 확인 중…';
      const member = await currentMember();
      if (!member) {
        const login = accountLink('로그인 · 회원가입', loginUrl());
        login.onclick = async event => {
          event.preventDefault();
          try { await goLogin(); } catch (error) { notice.textContent = error.message; }
        };
        notice.textContent = '';
        bar.append(login);
        return;
      }
      notice.textContent = member.nickname + '님';
      const logout = document.createElement('button');
      logout.type = 'button';
      logout.textContent = '로그아웃';
      logout.onclick = async () => {
        logout.disabled = true;
        try {
          await authRequest('authLogout', { token: sessionStorage.getItem(tokenKey) });
          sessionStorage.removeItem(tokenKey);
          if (sessionStorage.getItem('idealSellerDraft')) {
            try {
              if (!window.IdealDraft) await import('./seller-draft.js');
              await window.IdealDraft.clear();
            } catch (_) { sessionStorage.removeItem('idealSellerDraft'); }
          }
          location.replace('index.html');
        } catch (error) {
          notice.textContent = error.message;
          logout.disabled = false;
        }
      };
      bar.append(accountLink('내 정보', 'profile.html'), accountLink('내 아이디어', 'my-ideas.html'), logout);
    } catch (error) {
      notice.textContent = error.message;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = '다시 확인';
      retry.onclick = renderAccount;
      bar.append(retry);
    }
  }

  window.IdealSession = { authRequest, currentMember, memberRequest, goLogin, returnPage, tokenKey };
  window.addEventListener('pageshow', event => {
    if (event.persisted) { location.reload(); return; }
    void renderAccount();
  });
})();
