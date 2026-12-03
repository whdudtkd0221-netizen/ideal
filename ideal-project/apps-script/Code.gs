const SPREADSHEET_ID = '1nJLjgFtplcdldw92N6n28oWMvu_IsnutaIqnwx1Gtgc';

/**
 * ideal 아이디어 저장 API
 * 독립형 Apps Script 프로젝트에서 사용합니다.
 * 시트 열 순서: 아이디어ID, 등록일시, 카테고리, 아이디어 제목,
 * 한 줄 소개, 상세 설명, 희망 가격, 이미지 URL, 공개 상태
 * 회원 등록 데이터는 J~M열에 작성자 ID, 요청 ID, 수정 버전, 이미지 파일 ID를 기록합니다.
 */

function doGet(e) {
  const params = (e && e.parameter) || {};
  const callback = String(params.callback || '');
  try {
    if (params.action === 'memberBridge' && typeof memberRequest === 'function') {
      const origin = String(params.origin || '');
      const channel = String(params.channel || '');
      if (!/^https?:\/\/[a-zA-Z0-9.\-[\]:]+$/.test(origin) || !/^[a-f0-9-]{36}$/i.test(channel)) {
        return textOutput('회원 연결 주소를 확인해주세요.');
      }
      const page = HtmlService.createTemplateFromFile('MemberBridge');
      page.appOrigin = origin;
      page.channel = channel;
      return page.evaluate().setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }
    if (params.action === 'authStatus' && typeof handleAuthRequest === 'function') {
      if (!/^[A-Za-z0-9_-]{8,100}$/.test(String(params.id || ''))) return textOutput('요청 ID 오류');
      const cached = CacheService.getScriptCache().get('ideal_auth_result_' + params.id);
      return jsonpOutput(callback, cached ? JSON.parse(cached) : { status: 'pending' });
    }
    if (params.action === 'status') {
      if (!/^idealCallback_[A-Za-z0-9_]+$/.test(callback)) return textOutput('잘못된 callback');
      const requestId = String(params.id || '');
      const cached = CacheService.getScriptCache().get('ideal_' + requestId);
      const result = cached ? JSON.parse(cached) : { status: 'pending' };
      return jsonpOutput(callback, result);
    }
    if (params.action === 'list') {
      const ideas = getPublicIdeas();
      return callback ? jsonpOutput(callback, { success: true, ideas: ideas }) : jsonOutput({ success: true, ideas: ideas });
    }
    if (params.action === 'detail') {
      const idea = getPublicIdeaById(String(params.id || ''));
      const result = idea ? { success: true, idea: idea } : { success: false, message: '공개된 아이디어를 찾을 수 없습니다.' };
      return callback ? jsonpOutput(callback, result) : jsonOutput(result);
    }
    return jsonOutput({ success: true, message: 'ideal API is working' });
  } catch (error) {
    const result = { success: false, message: String(error && error.message ? error.message : '요청을 처리하지 못했습니다.') };
    return callback && /^idealCallback_[A-Za-z0-9_]+$/.test(callback) ? jsonpOutput(callback, result) : jsonOutput(result);
  }
}

function getPublicIdeas() {
  const sheet = getDatabaseSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const rows = sheet.getRange(2, 1, lastRow - 1, 9).getDisplayValues();
  return rows.map(rowToIdea_).filter(function (idea) { return idea && isPublicStatus_(idea.status); })
    .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
}

function getPublicIdeaById(id) {
  if (!id) return null;
  const sheet = getDatabaseSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const rows = sheet.getRange(2, 1, lastRow - 1, 9).getDisplayValues();
  for (var i = 0; i < rows.length; i++) {
    const idea = rowToIdea_(rows[i]);
    if (idea && idea.id === id && isPublicStatus_(idea.status)) return idea;
  }
  return null;
}

function rowToIdea_(row) {
  if (!row || !row[0]) return null;
  return {
    id: String(row[0]), createdAt: String(row[1]), category: String(row[2]),
    title: String(row[3]), intro: String(row[4]), description: String(row[5]),
    price: String(row[6]), imageUrls: parseImageUrls_(row[7]), status: String(row[8])
  };
}

function parseImageUrls_(value) {
  const raw = String(value || '').trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String).filter(isHttpUrl_);
  } catch (ignored) {}
  return raw.split(/[\n,|]+/).map(function (url) { return url.trim(); }).filter(isHttpUrl_);
}

function isHttpUrl_(value) {
  return /^https:\/\//i.test(String(value || ''));
}

function isPublicStatus_(status) {
  return ['공개', '공개 중'].indexOf(String(status || '').trim()) !== -1;
}

function jsonpOutput(callback, data) {
  if (!/^idealCallback_[A-Za-z0-9_]+$/.test(callback)) return textOutput('잘못된 callback');
  return ContentService.createTextOutput(callback + '(' + JSON.stringify(data) + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function textOutput(message) {
  return ContentService.createTextOutput(message).setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const id = String(data.requestId || '');
    if (!/^[A-Za-z0-9_-]{8,100}$/.test(id)) throw new Error('요청 ID를 확인해주세요.');
    const cache = CacheService.getScriptCache();
    const actions = ['authSignup', 'authLogin', 'googleLogin', 'authMe', 'authLogout'];
    if (actions.includes(data.action) && typeof handleAuthRequest === 'function') {
      const result = handleAuthRequest(data);
      cache.put('ideal_auth_result_' + id, JSON.stringify(result), 120);
      return jsonOutput({ success: true, received: true });
    }
    const message = '새로고침한 뒤 로그인하여 등록해주세요.';
    cache.put('ideal_' + id, JSON.stringify({ status: 'error', message }), 600);
    return jsonOutput({ success: false, message });
  } catch (error) {
    return jsonOutput({ success: false, message: String(error.message || '요청을 확인해주세요.') });
  }
}

function cleanText_(value, maxLength, label) {
  const text = String(value == null ? '' : value).trim();
  if (!text) throw new Error(label + ' 항목이 비어 있습니다.');
  if (text.length > maxLength) throw new Error(label + ' 항목이 너무 깁니다.');
  return text;
}

function safeCell_(value) {
  const text = String(value == null ? '' : value);
  return /^[=+@\-]/.test(text) ? "'" + text : text;
}

function jsonOutput(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function getDatabaseSheet_() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName('아이디어목록');
  if (!sheet) throw new Error('아이디어목록 시트를 찾을 수 없습니다. 시트 탭 이름을 확인해주세요.');
  return sheet;
}

function testConnection() {
  const sheet = getDatabaseSheet_();
  Logger.log('스프레드시트 연결 성공');
  Logger.log('스프레드시트 ID: ' + SPREADSHEET_ID);
  Logger.log('시트 이름: ' + sheet.getName());
  Logger.log('현재 데이터 행 수: ' + sheet.getLastRow());
}
