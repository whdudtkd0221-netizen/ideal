function updateProfile_(member, input) {
  const nickname = authCleanText_(input.nickname, 30, '닉네임');
  const displayName = authCleanText_(input.displayName || nickname, 50, '표시 이름');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = authGetMemberSheet_();
    const found = authFindMember_(sheet, member.email);
    if (!found || found.memberId !== member.memberId || found.status !== '정상') throw sessionExpired_();
    let hash = found.passwordHash;
    if (input.newPassword) {
      if (found.loginType !== 'email') throw new Error('Google 계정에서 비밀번호를 관리해주세요.');
      const password = String(input.newPassword);
      if (password.length < 8 || password.length > 128) throw new Error('비밀번호는 8~128자로 입력해주세요.');
      const parts = hash.split(':');
      if (parts.length !== 2 || authHashPassword_(String(input.currentPassword || ''), parts[0]) !== parts[1]) throw new Error('현재 비밀번호를 확인해주세요.');
      const salt = Utilities.getUuid().replace(/-/g, '');
      hash = salt + ':' + authHashPassword_(password, salt);
    }
    sheet.getRange(found.row, 4, 1, 3).setValues([[hash, authSafeCell_(nickname), authSafeCell_(displayName)]]);
    SpreadsheetApp.flush();
    const updated = { ...member, nickname, displayName };
    CacheService.getScriptCache().put('ideal_auth_' + input.token, JSON.stringify(updated), 21600);
    return updated;
  } finally { lock.releaseLock(); }
}
