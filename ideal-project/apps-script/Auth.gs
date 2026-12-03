/**
 * Ideal 회원 인증 기능
 * 회원목록 시트의 A~I열을 사용합니다.
 */
const MEMBER_SPREADSHEET_ID = '1zfGBMQDkoLoDWWss-MxhlWpdLpROy0PMFzyw2O1Vz04';

const AUTH_SHEET_NAME = '회원목록';
const AUTH_HEADERS = [
  '회원ID',
  '가입일시',
  '이메일',
  '비밀번호해시',
  '닉네임',
  '표시이름',
  '로그인방식',
  'Google계정ID',
  '회원상태'
];

// Google Cloud에서 발급받은 OAuth Client ID
const GOOGLE_CLIENT_ID = '517620842841-bm4qstfsia93oo8itu10oafdmnt0th1o.apps.googleusercontent.com';

/**
 * Code.gs의 doPost에서 호출할 회원 인증 처리 함수
 */
function handleAuthRequest(data) {
  try {
    switch (String(data.action || '')) {
      case 'authSignup':
        return authSignup_(data);

      case 'authLogin':
        return authLogin_(data);

      case 'googleLogin':
        return authGoogleLogin_(data);

      case 'authMe':
        return authGetSession_(data);

      case 'authLogout':
        return authLogout_(data);

      default:
        return {
          success: false,
          message: '지원하지 않는 인증 요청입니다.'
        };
    }
  } catch (error) {
    console.error('Auth error:', error);
    return {
      success: false,
      code: error.code || 'AUTH_ERROR',
      message: error.message || '인증 처리 중 오류가 발생했습니다.'
    };
  }
}

/**
 * 회원가입
 */
function authSignup_(data) {
  const email = authCleanEmail_(data.email);
  const password = String(data.password || '');
  const nickname = authCleanText_(data.nickname, 30, '닉네임');
  const displayName = authCleanText_(
    data.displayName || nickname,
    50,
    '표시이름'
  );

  if (password.length < 8 || password.length > 128) {
    throw new Error('비밀번호는 8자 이상 128자 이하로 입력해주세요.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = authGetMemberSheet_();

    if (authFindMember_(sheet, email)) {
      throw new Error('이미 가입된 이메일입니다.');
    }

    const salt = Utilities.getUuid().replace(/-/g, '');
    const passwordHash = authHashPassword_(password, salt);

    const memberId = Utilities.getUuid();

    sheet.appendRow([
      memberId,
      new Date(),
      authSafeCell_(email),
      salt + ':' + passwordHash,
      authSafeCell_(nickname),
      authSafeCell_(displayName),
      'email',
      '',
      '정상'
    ]);

    const member = {
      memberId: memberId,
      email: email,
      nickname: nickname,
      displayName: displayName,
      loginType: 'email'
    };

    return authCreateSession_(member);
  } finally {
    lock.releaseLock();
  }
}

/**
 * 이메일 로그인
 */
function authLogin_(data) {
  const email = authCleanEmail_(data.email);
  const password = String(data.password || '');

  if (!password) {
    throw new Error('비밀번호를 입력해주세요.');
  }

  const sheet = authGetMemberSheet_();
  const found = authFindMember_(sheet, email);

  if (!found || found.loginType !== 'email' || !found.passwordHash) {
    throw new Error('이메일 또는 비밀번호가 올바르지 않습니다.');
  }

  if (found.status !== '정상') {
    throw new Error('현재 이용할 수 없는 계정입니다.');
  }

  const parts = found.passwordHash.split(':');

  if (parts.length !== 2) {
    throw new Error('계정 정보를 확인할 수 없습니다.');
  }

  const calculated = authHashPassword_(password, parts[0]);

  if (calculated !== parts[1]) {
    throw new Error('이메일 또는 비밀번호가 올바르지 않습니다.');
  }

  return authCreateSession_({
    memberId: found.memberId,
    email: found.email,
    nickname: found.nickname,
    displayName: found.displayName,
    loginType: found.loginType
  });
}

/**
 * Google ID 토큰 검증 및 로그인
 */
function authGoogleLogin_(data) {
  const idToken = String(data.idToken || '');

  if (!idToken || idToken.length > 10000) {
    throw new Error('Google 인증 정보가 올바르지 않습니다.');
  }

  const response = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' +
      encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );

  if (response.getResponseCode() !== 200) {
    throw new Error('Google 계정 인증에 실패했습니다.');
  }

  const info = JSON.parse(response.getContentText());

  if (info.aud !== GOOGLE_CLIENT_ID) {
    throw new Error('Google 인증 대상이 일치하지 않습니다.');
  }

  if (
    info.iss !== 'accounts.google.com' &&
    info.iss !== 'https://accounts.google.com'
  ) {
    throw new Error('Google 인증 발급자가 올바르지 않습니다.');
  }

  if (!Number.isFinite(Number(info.exp)) || Number(info.exp) <= Math.floor(Date.now() / 1000)) {
    throw new Error('Google 인증 정보가 만료되었습니다.');
  }

  if (String(info.email_verified) !== 'true' || !info.sub) {
    throw new Error('인증된 Google 이메일을 확인할 수 없습니다.');
  }

  const email = authCleanEmail_(info.email);
  const googleId = String(info.sub);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = authGetMemberSheet_();
    let found = authFindMember_(sheet, email);

    if (found) {
      if (found.loginType !== 'google' || found.googleId !== googleId) {
        throw new Error(
          '이미 다른 방식으로 가입된 이메일입니다. 기존 로그인 방식을 이용해주세요.'
        );
      }

      if (found.status !== '정상') {
        throw new Error('현재 이용할 수 없는 계정입니다.');
      }

      return authCreateSession_({
        memberId: found.memberId,
        email: found.email,
        nickname: found.nickname,
        displayName: found.displayName,
        loginType: 'google'
      });
    }

    const memberId = Utilities.getUuid();
    const nickname = email.split('@')[0].slice(0, 30);
    const displayName = String(info.name || nickname).slice(0, 50);

    sheet.appendRow([
      memberId,
      new Date(),
      authSafeCell_(email),
      '',
      authSafeCell_(nickname),
      authSafeCell_(displayName),
      'google',
      authSafeCell_(googleId),
      '정상'
    ]);

    return authCreateSession_({
      memberId: memberId,
      email: email,
      nickname: nickname,
      displayName: displayName,
      loginType: 'google'
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * 로그인 세션 생성
 */
function authCreateSession_(member) {
  const token =
    Utilities.getUuid().replace(/-/g, '') +
    Utilities.getUuid().replace(/-/g, '');

  CacheService.getScriptCache().put(
    'ideal_auth_' + token,
    JSON.stringify(member),
    21600
  );

  return {
    success: true,
    token: token,
    member: member
  };
}

/**
 * 로그인 상태 확인
 */
function authGetSession_(data) {
  const token = String(data.token || '');

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    throw sessionExpired_();
  }

  const cached = CacheService.getScriptCache().get(
    'ideal_auth_' + token
  );

  if (!cached) {
    throw sessionExpired_();
  }

  return {
    success: true,
    member: JSON.parse(cached)
  };
}

/**
 * 로그아웃
 */
function authLogout_(data) {
  const token = String(data.token || '');

  if (/^[a-f0-9]{64}$/i.test(token)) {
    CacheService.getScriptCache().remove('ideal_auth_' + token);
  }

  return { success: true };
}

/**
 * 회원목록 시트 확인
 */
function authGetMemberSheet_() {
  const ss = SpreadsheetApp.openById(MEMBER_SPREADSHEET_ID);
  const sheet = ss.getSheetByName(AUTH_SHEET_NAME);

  if (!sheet) {
    throw new Error('회원목록 시트를 찾을 수 없습니다.');
  }

  const headers = sheet.getRange(1, 1, 1, 9).getDisplayValues()[0];

  if (headers.join('|') !== AUTH_HEADERS.join('|')) {
    throw new Error('회원목록의 첫 번째 행 제목을 확인해주세요.');
  }

  return sheet;
}

/**
 * 이메일로 회원 검색
 */
function authFindMember_(sheet, email) {
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) return null;

  const rows = sheet.getRange(2, 1, lastRow - 1, 9).getDisplayValues();

  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][2]).toLowerCase() === email) {
      return {
        row: i + 2,
        memberId: rows[i][0],
        email: rows[i][2],
        passwordHash: rows[i][3],
        nickname: rows[i][4],
        displayName: rows[i][5],
        loginType: rows[i][6],
        googleId: rows[i][7],
        status: rows[i][8]
      };
    }
  }

  return null;
}

/**
 * 비밀번호 해시
 * 교육용 프로토타입 방식이며 실제 서비스용 보안 저장 방식은 아닙니다.
 */
function authHashPassword_(password, salt) {
  let value = salt + ':' + password;

  for (let i = 0; i < 12000; i++) {
    const digest = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      value,
      Utilities.Charset.UTF_8
    );

    value = digest.map(function (byte) {
      return ('0' + (byte & 255).toString(16)).slice(-2);
    }).join('');
  }

  return value;
}

/**
 * 이메일 형식 확인
 */
function authCleanEmail_(value) {
  const email = String(value || '').trim().toLowerCase();

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error('올바른 이메일 주소를 입력해주세요.');
  }

  return email;
}

/**
 * 입력값 확인
 */
function authCleanText_(value, maxLength, label) {
  const text = String(value || '').trim();

  if (!text || text.length > maxLength) {
    throw new Error(label + ' 입력값을 확인해주세요.');
  }

  return text;
}

/**
 * 스프레드시트 수식 입력 방지
 */
function authSafeCell_(value) {
  const text = String(value || '');
  return /^[=+@\-]/.test(text) ? "'" + text : text;
}

function sessionExpired_() {
  const error = new Error('로그인이 필요합니다. 다시 로그인해주세요.');
  error.code = 'AUTH_REQUIRED';
  return error;
}

