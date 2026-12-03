const MEMBER_COLUMNS = ['작성자ID', '요청ID', '수정버전', '이미지파일ID'];

function memberError_(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

// Every member operation derives the owner from the server session.
function memberRequest(input) {
  try {
    const member = authGetSession_({ token: input.token }).member;
    if (!member || typeof member.memberId !== 'string' || !member.memberId.trim()) throw sessionExpired_();
    let value;
    switch (input.action) {
      case 'profile': value = updateProfile_(member, input); break;
      case 'me': value = { member }; break;
      case 'logout': value = authLogout_({ token: input.token }); break;
      case 'create': value = createMemberIdea_(member.memberId, input); break;
      case 'saveStatus': value = savedRequest_(ideaRows_(getDatabaseSheet_()), member.memberId, input.requestId); break;
      case 'mine':
        value = ideaRows_(getDatabaseSheet_()).filter(row => row[9] === member.memberId)
          .reverse().map(row => ({ id: row[0], title: row[3], visibility: row[8] }));
        break;
      case 'read': value = memberIdea_(ownedRow_(getDatabaseSheet_(), member.memberId, input.id).row); break;
      case 'image': value = memberImage_(ownedRow_(getDatabaseSheet_(), member.memberId, input.id).row); break;
      case 'update': value = updateMemberIdea_(member.memberId, input); break;
      default: throw memberError_('INVALID', '요청 종류를 확인해주세요.');
    }
    return { success: true, value };
  } catch (error) {
    return { success: false, code: error.code || 'UNKNOWN', message: String(error.message || '요청을 확인할 수 없습니다.') };
  }
}

function ideaRows_(sheet) {
  if (sheet.getLastRow() < 2 || sheet.getMaxColumns() < 13) return [];
  const headers = sheet.getRange(1, 10, 1, 4).getDisplayValues()[0];
  if (headers.join('|') !== MEMBER_COLUMNS.join('|')) {
    if (headers.every(cell => !cell)) return [];
    throw memberError_('SCHEMA', '아이디어목록 J~M열의 제목을 확인해주세요.');
  }
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 13).getDisplayValues();
}

function ensureMemberColumns_(sheet) {
  const width = sheet.getMaxColumns();
  if (width < 13) sheet.insertColumnsAfter(width, 13 - width);
  const headers = sheet.getRange(1, 10, 1, 4);
  if (headers.getDisplayValues()[0].join('|') === MEMBER_COLUMNS.join('|')) return;
  if (!sheet.getRange(1, 10, Math.max(sheet.getLastRow(), 1), 4).isBlank()) {
    throw memberError_('SCHEMA', 'J~M열에 기존 데이터가 있습니다. 열 구성을 확인해주세요.');
  }
  headers.setValues([MEMBER_COLUMNS]);
}

function ownedRow_(sheet, owner, id) {
  const rows = ideaRows_(sheet);
  const index = rows.findIndex(row => row[0] === id && row[9] === owner);
  if (index < 0) throw memberError_('NOT_FOUND', '내 등록 목록에서 이 아이디어를 찾을 수 없습니다.');
  return { row: rows[index], number: index + 2 };
}

function memberIdea_(row) {
  const idea = rowToIdea_(row);
  return {
    id: idea.id, title: idea.title, intro: idea.intro, category: idea.category,
    description: idea.description, price: idea.price, visibility: idea.status,
    version: row[11] || '', hasImage: Boolean(row[12]),
    publicImages: isPublicStatus_(idea.status) ? idea.imageUrls : []
  };
}

function savedRequest_(rows, owner, requestId) {
  if (typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(requestId)) {
    throw memberError_('INVALID', '등록 요청 번호를 확인해주세요.');
  }
  const found = rows.find(row => row[10] === requestId);
  if (!found) return { state: 'missing' };
  if (found[9] !== owner) throw memberError_('OWNER', '등록을 시작한 계정으로 로그인해주세요.');
  return { state: 'saved', ideaId: found[0] };
}

function validatedFields_(input) {
  try {
    const title = cleanText_(input.title, 120, '제목');
    const category = cleanText_(input.category, 40, '카테고리');
    const intro = cleanText_(input.intro, 300, '한 줄 소개');
    const description = cleanText_(input.description, 3000, '상세 설명');
    const price = String(input.price || '').replace(/,/g, '').trim();
    if (!/^\d{1,15}$/.test(price)) throw new Error('희망 가격은 15자리 이내의 원 단위 숫자로 입력해주세요.');
    if (!['공개', '비공개'].includes(input.visibility)) throw new Error('공개 여부를 선택해주세요.');
    return [category, title, intro, description, price].map(safeCell_);
  } catch (error) {
    throw memberError_('INVALID', error.message);
  }
}

function createMemberIdea_(owner, data) {
  const sheet = getDatabaseSheet_();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  let uploaded;
  let appending = false;
  try {
    ensureMemberColumns_(sheet);
    const saved = savedRequest_(ideaRows_(sheet), owner, data.requestId);
    if (saved.state === 'saved') return saved;
    const fields = validatedFields_(data);
    const id = Utilities.getUuid();
    if (data.imageData) {
      uploaded = DriveApp.createFile(ideaImageBlob_(data.imageData, id));
      setImageVisibility_(uploaded, data.visibility);
    }
    const fileId = uploaded ? uploaded.getId() : '';
    const url = fileId ? 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1200' : '';
    appending = true;
    sheet.appendRow([id, new Date(), ...fields, url, data.visibility, owner, data.requestId, Utilities.getUuid(), fileId]);
    SpreadsheetApp.flush();
    return { state: 'saved', ideaId: id };
  } catch (error) {
    // A lost acknowledgement can still mean the row committed, even without an image.
    if (appending) {
      SpreadsheetApp.flush();
      const saved = savedRequest_(ideaRows_(sheet), owner, data.requestId);
      if (saved.state === 'saved') return saved;
    }
    if (uploaded) uploaded.setTrashed(true);
    if (!error.code) {
      throw memberError_('REJECTED', '등록을 저장하지 못했습니다. ' + error.message);
    }
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function ideaImageBlob_(data, id) {
  if (typeof data !== 'string' || data.length > Math.ceil(5 * 1024 * 1024 / 3) * 4 + 64) {
    throw memberError_('INVALID', '이미지는 5MB 이하로 등록해주세요.');
  }
  const match = data.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw memberError_('INVALID', 'PNG, JPG, WEBP, GIF 이미지 파일을 선택해주세요.');
  let bytes;
  try { bytes = Utilities.base64Decode(match[2]); }
  catch (_) { throw memberError_('INVALID', '이미지 파일을 다시 선택해주세요.'); }
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw memberError_('INVALID', '이미지 용량을 확인해주세요.');
  const mime = match[1].replace('jpg', 'jpeg');
  return Utilities.newBlob(bytes, mime, 'ideal-' + id + '.' + mime.slice(6).replace('jpeg', 'jpg'));
}

function setImageVisibility_(file, visibility) {
  const access = isPublicStatus_(visibility) ? DriveApp.Access.ANYONE_WITH_LINK : DriveApp.Access.PRIVATE;
  file.setSharing(access, DriveApp.Permission.VIEW);
}

function memberImage_(row) {
  if (!row[12]) throw memberError_('NOT_FOUND', '등록된 이미지가 없습니다.');
  const blob = DriveApp.getFileById(row[12]).getBlob();
  const mime = blob.getContentType();
  if (!/^image\/(jpeg|png|webp|gif)$/.test(mime)) throw memberError_('INVALID', '표시할 수 없는 이미지 형식입니다.');
  return 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

function driveImageIds_(raw) {
  return parseImageUrls_(raw).map(url => {
    if (!/^https:\/\/(?:www\.)?drive\.google\.com\//i.test(url)) return '';
    const match = url.match(/(?:[?&]id=|\/file\/d\/)([A-Za-z0-9_-]+)/);
    return match ? match[1] : '';
  }).filter(Boolean);
}

function updateMemberIdea_(owner, data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sheet = getDatabaseSheet_();
    const entry = ownedRow_(sheet, owner, data.id);
    const row = entry.row;
    if (data.version !== (row[11] || '')) throw memberError_('CONFLICT', '다른 화면에서 수정했습니다. 최신 내용을 다시 열어주세요.');
    const fields = validatedFields_(data);
    const changingSharing = isPublicStatus_(row[8]) !== isPublicStatus_(data.visibility);
    let file;
    if (changingSharing && row[7]) {
      const ids = driveImageIds_(row[7]);
      const shared = ideaRows_(sheet).some(other => other[0] !== row[0] &&
        (other[12] === row[12] || driveImageIds_(other[7]).includes(row[12])));
      if (!row[12] || ids.length !== 1 || ids[0] !== row[12] || parseImageUrls_(row[7]).length !== 1 || shared) {
        throw memberError_('SHARED_IMAGE', '기존 이미지의 사용처를 확인한 뒤 공개 설정을 변경할 수 있습니다.');
      }
      file = DriveApp.getFileById(row[12]);
    }
    const version = Utilities.getUuid();
    // Revoke link access before hiding a row. Grant it only after the public row commits.
    if (file && data.visibility === '비공개') setImageVisibility_(file, '비공개');
    const range = sheet.getRange(entry.number, 3, 1, 10);
    range.setValues([[...fields, row[7], data.visibility, owner, row[10], version]]);
    SpreadsheetApp.flush();
    if (file && data.visibility === '공개') {
      try { setImageVisibility_(file, '공개'); }
      catch (error) {
        setImageVisibility_(file, '비공개');
        sheet.getRange(entry.number, 9).setValue('비공개');
        SpreadsheetApp.flush();
        throw memberError_('SHARING', '이미지 공개 권한을 설정할 수 없어 비공개로 저장했습니다. 목록에서 다시 확인해주세요.');
      }
    }
    return { id: data.id, version };
  } finally {
    lock.releaseLock();
  }
}

// Run in the Apps Script editor. The report never changes rows or Drive permissions.
function auditLegacyImageSharing_() {
  const sheet = getDatabaseSheet_();
  if (sheet.getLastRow() < 2) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getDisplayValues();
  const files = new Map();
  rows.forEach((row, index) => {
    const ids = driveImageIds_(row[7]);
    if (row[7] && ids.length !== parseImageUrls_(row[7]).length) console.log('직접 확인할 이미지 주소가 있는 행', index + 2);
    for (const id of ids) {
      if (!files.has(id)) files.set(id, { fileId: id, publicRows: [], hiddenRows: [] });
      files.get(id)[isPublicStatus_(row[8]) ? 'publicRows' : 'hiddenRows'].push(index + 2);
    }
  });
  const report = [...files.values()].filter(item => item.hiddenRows.length);
  report.forEach(item => {
    try { item.access = String(DriveApp.getFileById(item.fileId).getSharingAccess()); }
    catch (_) { item.access = '관리자 확인 필요'; }
    console.log(JSON.stringify(item));
  });
  return report;
}
