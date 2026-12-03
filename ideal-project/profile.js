(() => {
  const form = document.getElementById('profile');
  const notice = document.getElementById('notice');
  function error(e) {
    if (e.code === 'AUTH_REQUIRED') location.replace('auth.html?next=profile.html');
    else notice.textContent = e.message;
  }
  IdealSession.memberRequest('me').then(({member}) => {
    form.elements.nickname.value = member.nickname;
    form.elements.displayName.value = member.displayName;
    document.getElementById('email').textContent = member.email;
    document.getElementById('passwordFields').hidden = member.loginType !== 'email';
    document.getElementById('googleNote').hidden = member.loginType === 'email';
    form.hidden = false;
    notice.textContent = new URLSearchParams(location.search).has('saved') ? '저장했습니다.' : '';
  }).catch(error);
  form.onsubmit = async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    if (values.newPassword !== values.confirmation) { notice.textContent = '새 비밀번호가 서로 다릅니다.'; return; }
    if (values.newPassword && !values.currentPassword) { notice.textContent = '현재 비밀번호를 입력해주세요.'; return; }
    const button = form.querySelector('button');
    button.disabled = true;
    try { await IdealSession.memberRequest('profile', values); location.replace('profile.html?saved=1'); }
    catch (e) { error(e); button.disabled = false; }
  };
})();
