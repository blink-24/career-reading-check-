/**
 * 진로 독서 확인 — 구글 스프레드시트 API (앱스 스크립트 웹앱)
 *
 * 화면(GitHub Pages)은 이 웹앱에 요청을 보내고, 이 코드는 자기가 붙은 시트와
 * setup()이 만드는 드라이브 폴더 하나만 다룹니다. 다른 시트·스크립트는 건드리지 않고,
 * 아무것도 지우지 않습니다. 설치 방법은 README.md의 「설치」를 따르세요.
 *
 * 시트 탭
 *   제출  : 학생 제출이 한 줄씩 쌓임. 판정·학생에게 보낼 말·메모는 교사 화면이나 시트에서 직접 적음
 *   학생  : A열에 학번을 적고 메뉴 [진로 독서 → 확인 코드 채우기]를 누르면 B열에 4자리 코드가 생김
 *   설정  : 교사 암호, 제출 받기(TRUE/FALSE), 학번 확인 코드 사용(TRUE/FALSE)
 */

// js/config.js 의 TOKEN 과 같은 값(화면 코드에 보이므로 비밀번호가 아니라 엉뚱한 요청을 거르는 표식)
const TOKEN = 'rc-ult39id6byor';

// 웹앱 주소를 브라우저로 열면 보이는 버전 표시(배포가 최신인지 확인용)
const VERSION = '2026-12-23c';

const SH_SUB = '제출', SH_ROSTER = '학생', SH_SET = '설정';
const FOLDER_NAME = '진로독서_확인_사진';
const SUB_HEAD = ['제출 ID', '제출 시각', '학번', '책 제목', '저자', '출판사', '쪽수', '구절', '장면 설명', '진로 연결',
  '사진', '붙여넣기 횟수', '재제출', '서점 목차 검색', '판정', '학생에게 보낼 말', '추가 질문 대상', '추가 질문(제안)',
  '추가 질문 결과', '교사 메모', '사진 ID'];
const COL = {};
SUB_HEAD.forEach((h, i) => { COL[h] = i + 1; });
const VERDICTS = ['확인', '보완 요청', '추가 질문 필요'];
const MIN = { quote: 10, scene: 40, career: 80 };
const MAX_PHOTO_BYTES = 6 * 1024 * 1024;

const QUESTIONS = [
  '{p}쪽 구절 바로 앞과 뒤에 어떤 내용이 나왔는지 1분 동안 설명해 볼래?',
  '이 구절 말고, 책에서 기억나는 다른 사례나 장면 하나를 말해 줄래?',
  '저자가 책 전체에서 가장 하고 싶었던 말을 한 문장으로 하면 뭘까?',
  '목차에서 가장 흥미로웠던 장의 제목과 그 이유를 말해 줄래? (서점 목차와 대조)',
  '읽기 전과 읽은 뒤에 생각이 달라진 점이 하나 있다면?',
  '이 책을 친구에게 권한다면 어떤 친구에게, 어느 부분부터 읽으라고 할래?',
  '책에서 동의하기 어려웠던 주장이나 장면이 있었어? 왜 그렇게 생각했어?'
];

/* ═════════════ 설치 ═════════════ */

/** 처음 한 번 실행: 탭 세 개와 사진 폴더를 만들고 교사 암호를 정합니다. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone('Asia/Seoul'); // 제출 시각을 한국 시간으로 기록
  // 새 시트의 빈 기본 탭(시트1)이 있으면 '제출' 탭으로 바꿔 씀
  if (!ss.getSheetByName(SH_SUB)) {
    const blank = ss.getSheets().find(x => /^(시트|Sheet)1$/.test(x.getName()) && x.getLastRow() === 0);
    if (blank) blank.setName(SH_SUB);
  }
  const sub = ss.getSheetByName(SH_SUB) || ss.insertSheet(SH_SUB);
  if (sub.getLastRow() === 0) {
    sub.getRange(1, 1, 1, SUB_HEAD.length).setValues([SUB_HEAD]).setFontWeight('bold').setBackground('#e6f5c8');
    sub.setFrozenRows(1);
    const n = sub.getMaxRows() - 1;
    sub.getRange(2, COL['제출 시각'], n, 1).setNumberFormat('yyyy-mm-dd hh:mm');
    sub.getRange(2, COL['학번'], n, 1).setNumberFormat('@');
    sub.getRange(2, COL['판정'], n, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(VERDICTS, true).setAllowInvalid(false).build());
    sub.getRange(2, COL['구절'], n, 3).setWrap(true).setVerticalAlignment('top');
    sub.getRange(2, COL['학생에게 보낼 말'], n, 5).setWrap(true).setVerticalAlignment('top');
    [['구절', 220], ['장면 설명', 260], ['진로 연결', 300], ['학생에게 보낼 말', 200], ['추가 질문(제안)', 260], ['추가 질문 결과', 200], ['교사 메모', 180]]
      .forEach(([h, w]) => sub.setColumnWidth(COL[h], w));
    sub.hideColumns(COL['제출 ID']);
    sub.hideColumns(COL['사진 ID']);
  }
  const ros = ss.getSheetByName(SH_ROSTER) || ss.insertSheet(SH_ROSTER);
  if (ros.getLastRow() === 0) {
    ros.getRange(1, 1, 1, 3).setValues([['학번', '확인 코드', '메모']]).setFontWeight('bold').setBackground('#e6f5c8');
    ros.setFrozenRows(1);
    ros.getRange('A:B').setNumberFormat('@');
  }
  const set = ss.getSheetByName(SH_SET) || ss.insertSheet(SH_SET);
  if (set.getLastRow() === 0) {
    set.getRange(1, 1, 4, 3).setValues([
      ['항목', '값', '설명'],
      ['교사 암호', randomCode_(8), '교사 화면에 들어갈 때 씁니다. 바꾸려면 이 칸을 고치세요.'],
      ['제출 받기', true, 'FALSE로 바꾸면 학생 제출이 막힙니다(교사 화면에서도 바꿀 수 있음).'],
      ['학번 확인 코드 사용', true, "TRUE면 '학생' 탭의 학번과 확인 코드가 맞아야 제출됩니다."]
    ]);
    set.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#e6f5c8');
    set.getRange('B2').setNumberFormat('@');
    set.getRange('B3:B4').insertCheckboxes();
    set.getRange('B3:B4').setValues([[true], [true]]);
    set.setColumnWidth(3, 420);
  }
  folder_();
  console.log('준비 끝. 교사 암호는 [설정] 탭 B2에 있어요. 다음: [학생] 탭 A열에 학번을 적고 메뉴 [진로 독서 → 확인 코드 채우기]');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('진로 독서')
    .addItem('확인 코드 채우기', 'fillCodes')
    .addItem('연결 점검', 'testApi')
    .addToUi();
}

/** '학생' 탭 A열의 학번 중 확인 코드가 빈 칸에만 4자리 코드를 채웁니다(있는 코드는 그대로). */
function fillCodes() {
  const sh = sheet_(SH_ROSTER);
  const n = sh.getLastRow() - 1;
  if (n < 1) return;
  const r = sh.getRange(2, 1, n, 2);
  const v = r.getValues();
  const used = new Set(v.map(x => String(x[1])).filter(Boolean));
  let made = 0;
  v.forEach(x => {
    if (String(x[0]).trim() && !String(x[1]).trim()) {
      let c;
      do { c = String(Math.floor(1000 + Math.random() * 9000)); } while (used.has(c));
      used.add(c); x[1] = c; made++;
    }
  });
  r.setNumberFormat('@').setValues(v.map(x => [String(x[0]).trim(), String(x[1])]));
  try { SpreadsheetApp.getActive().toast(made + '명의 확인 코드를 만들었어요.'); } catch (e) { /* 편집기에서 실행할 때 */ }
}

/** 점검용: 편집기에서 실행하면 연결 확인과 교사 목록 읽기를 해 보고 실행 로그에 결과를 남깁니다. */
function testApi() {
  const s = settings_();
  console.log('ping: ' + JSON.stringify(route_({ token: TOKEN, action: 'ping' })));
  const list = route_({ token: TOKEN, action: 'teacher.list', pass: s.pass });
  console.log('teacher.list: ok=' + list.ok + ', 제출 ' + (list.rows ? list.rows.length : 0) + '건, 명단 ' + (list.roster ? list.roster.length : 0) + '명');
}

/* ═════════════ 요청 받기 ═════════════ */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.payload) {
    let req = {};
    try { req = JSON.parse(p.payload); } catch (err) { return out_({ ok: false, error: '요청을 읽을 수 없어요.' }, p.callback); }
    if (req.action === 'student.submit') return out_({ ok: false, error: '제출은 GET으로 받지 않아요.' }, p.callback);
    // 교사 암호가 주소에 남지 않도록 교사 요청은 POST로만 받음
    if (String(req.action || '').indexOf('teacher.') === 0) return out_({ ok: false, error: '교사 요청은 GET으로 받지 않아요.' }, p.callback);
    return out_(route_(req), p.callback);
  }
  return out_({ ok: true, message: 'reading-check endpoint alive', version: VERSION }, p.callback);
}

function doPost(e) {
  let req = {};
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: '요청을 읽을 수 없어요.' }); }
  return out_(route_(req));
}

function route_(req) {
  try {
    if (TOKEN && req.token !== TOKEN) return { ok: false, error: '연결 표식이 맞지 않아요. config.js의 TOKEN을 확인하세요.' };
    const a = String(req.action || '');
    if (a === 'ping') return { ok: true, version: VERSION, open: settings_().open, useCode: settings_().useCode };
    if (a === 'check') return check_(req);
    if (a === 'student.submit') return submit_(req);
    if (a === 'student.mine') return mine_(req);
    if (a.indexOf('teacher.') === 0) {
      teacherAuth_(req.pass);
      if (a === 'teacher.list') return teacherList_();
      if (a === 'teacher.photo') return teacherPhoto_(req);
      if (a === 'teacher.pick') return teacherPick_(req);
      if (a === 'teacher.save') return teacherSave_(req);
      if (a === 'teacher.setOpen') return teacherSetOpen_(req);
    }
    return { ok: false, error: '알 수 없는 요청이에요.' };
  } catch (err) {
    if (!(err && err.userFacing)) console.error(String(err) + (err && err.stack ? '\n' + err.stack : ''));
    return { ok: false, error: err && err.userFacing ? err.message : '처리 중 문제가 생겼어요. 잠시 뒤 다시 해 주세요.' };
  }
}

/* ═════════════ 학생 ═════════════ */

function submit_(p) {
  const s = settings_();
  if (!s.open) fail_('지금은 제출을 받지 않아요. 선생님께 문의하세요.');
  const id = verifyStudent_(p.id, p.code, s);
  const sid = str_(p.submissionId, 60);
  if (!/^[\w-]{8,60}$/.test(sid)) fail_('제출 번호가 이상해요. 화면을 새로고침해 주세요.');
  const title = str_(p.title, 120), author = str_(p.author, 80), publisher = str_(p.publisher, 80);
  if (!title || !author) fail_('책 제목과 저자를 써 주세요.');
  const page = Number(p.page);
  if (!Number.isInteger(page) || page < 1 || page > 3000) fail_('쪽수를 숫자로 써 주세요.');
  const quote = str_(p.quote, 600), scene = str_(p.scene, 1500), career = str_(p.career, 2000);
  if (quote.length < MIN.quote) fail_('구절은 책에 있는 그대로 ' + MIN.quote + '자 이상 써 주세요.');
  if (scene.length < MIN.scene) fail_('장면 설명은 ' + MIN.scene + '자 이상 써 주세요.');
  if (career.length < MIN.career) fail_('진로 연결 글은 ' + MIN.career + '자 이상 써 주세요.');
  const photo = String(p.photo || '');
  if (!photo) fail_('구절이 있는 쪽 사진을 올려 주세요.');
  const bytes = Utilities.base64Decode(photo);
  if (bytes.length > MAX_PHOTO_BYTES) fail_('사진이 너무 커요. 다시 찍어 올려 주세요.');

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sh = sheet_(SH_SUB);
    if (findRow_(sh, sid)) return { ok: true, duplicate: true, count: countOf_(sh, id) };
    const file = folder_().createFile(
      Utilities.newBlob(bytes, 'image/jpeg', id + '_' + title.slice(0, 30) + '_' + page + '쪽_' + sid.slice(-4) + '.jpg'));
    const same = rowsOf_(sh).filter(x => x.id === id && norm_(x.title) === norm_(title)).length;
    const r = nextRow_(sh);
    const search = 'https://www.aladin.co.kr/search/wsearchresult.aspx?SearchTarget=Book&SearchWord=' + encodeURIComponent(title);
    sh.getRange(r, 1, 1, SUB_HEAD.length).setValues([[
      sid, new Date(), txt_(id), txt_(title), txt_(author), txt_(publisher), page, txt_(quote), txt_(scene), txt_(career),
      '=HYPERLINK("' + file.getUrl() + '","사진 보기")', Number(p.paste) || 0, same ? (same + 1) + '번째' : '',
      '=HYPERLINK("' + search + '","목차 검색")', '', '', false, '', '', '', file.getId()
    ]]);
    sh.getRange(r, COL['추가 질문 대상']).insertCheckboxes();
    return { ok: true, count: countOf_(sh, id) };
  } finally {
    lock.releaseLock();
  }
}

function mine_(p) {
  const id = verifyStudent_(p.id, p.code, settings_(), true);
  const label = { '': '확인 중', '확인': '확인 완료', '보완 요청': '보완 요청', '추가 질문 필요': '선생님과 짧은 확인 대화 예정' };
  return {
    ok: true,
    items: rowsOf_(sheet_(SH_SUB)).filter(x => x.id === id).map(x => ({
      at: x.at, title: x.title, author: x.author, page: x.page,
      status: label[x.verdict] || '확인 중', message: x.message
    }))
  };
}

function check_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000); // 저장 중인 요청이 끝난 뒤에 확인
  try { return { ok: true, saved: !!findRow_(sheet_(SH_SUB), str_(p.submissionId, 60)) }; }
  finally { lock.releaseLock(); }
}

// strict=true(조회)면 확인 코드를 끈 상태에서는 거절해 남의 제출을 볼 수 없게 함
function verifyStudent_(rawId, rawCode, s, strict) {
  const id = str_(rawId, 5);
  if (!/^\d{5}$/.test(id)) fail_('학번은 숫자 5자리로 써 주세요.');
  if (!s.useCode) {
    if (strict) fail_('선생님이 확인 코드를 쓰지 않도록 설정해서 제출 내역을 볼 수 없어요.');
    return id;
  }
  const roster = rosterMap_();
  if (!Object.keys(roster).length) fail_('선생님이 아직 학생 명단을 준비하지 않았어요. 선생님께 문의하세요.');
  const key = 'fail-' + id, cache = CacheService.getScriptCache();
  const fails = Number(cache.get(key) || 0);
  if (fails >= 10) fail_('여러 번 틀렸어요. 30분 뒤에 다시 하거나 선생님께 문의하세요.');
  // 명단에 없는 학번도 같은 말로 거절해 명단을 알아낼 수 없게 함
  if (!(id in roster) || !roster[id] || roster[id] !== str_(rawCode, 10)) {
    cache.put(key, String(fails + 1), 1800);
    fail_('학번이나 확인 코드가 맞지 않아요.');
  }
  return id;
}

/* ═════════════ 교사 ═════════════ */

function teacherAuth_(pass) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('teacher-fail') || 0);
  if (fails >= 8) fail_('암호를 여러 번 틀렸어요. 15분 뒤에 다시 하세요.');
  const real = settings_().pass;
  if (real.length < 6) fail_('[설정] 탭의 교사 암호를 6자 이상으로 정해 주세요.');
  if (!pass || String(pass) !== real) {
    cache.put('teacher-fail', String(fails + 1), 900);
    fail_('교사 암호가 맞지 않아요.');
  }
}

function teacherList_() {
  const s = settings_();
  return { ok: true, rows: rowsOf_(sheet_(SH_SUB)), roster: Object.keys(rosterMap_()).sort(), open: s.open, useCode: s.useCode, version: VERSION };
}

function teacherPhoto_(p) {
  const file = DriveApp.getFileById(str_(p.fileId, 100));
  const folderId = folder_().getId();
  let inside = false;
  const it = file.getParents();
  while (it.hasNext()) if (it.next().getId() === folderId) inside = true;
  if (!inside) fail_('제출 사진 폴더의 파일이 아니에요.');
  const blob = file.getBlob();
  return { ok: true, src: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

// 아직 추가 질문 대상이 아닌 학생 중 n명을 무작위로 뽑고, 학생마다 제출 하나를 골라 질문 3개를 제안
function teacherPick_(p) {
  const n = Math.max(1, Math.min(30, Number(p.n) || 5));
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sh = sheet_(SH_SUB);
    const rows = rowsOf_(sh);
    const done = new Set(rows.filter(x => x.target).map(x => x.id));
    const by = {};
    rows.filter(x => !done.has(x.id)).forEach(x => { (by[x.id] = by[x.id] || []).push(x); });
    const picked = shuffle_(Object.keys(by)).slice(0, n).map(id => {
      const x = by[id][Math.floor(Math.random() * by[id].length)];
      x.target = true;
      x.questions = shuffle_(QUESTIONS.slice()).slice(0, 3).map((q, i) => (i + 1) + '. ' + q.replace('{p}', x.page)).join('\n');
      sh.getRange(x.row, COL['추가 질문 대상']).setValue(true);
      sh.getRange(x.row, COL['추가 질문(제안)']).setValue(x.questions);
      return x;
    });
    return { ok: true, picked };
  } finally {
    lock.releaseLock();
  }
}

function teacherSave_(p) {
  const sh = sheet_(SH_SUB);
  const row = findRow_(sh, str_(p.submissionId, 60));
  if (!row) fail_('이 제출을 시트에서 찾을 수 없어요. 새로고침해 주세요.');
  const verdict = VERDICTS.indexOf(p.verdict) >= 0 ? p.verdict : '';
  sh.getRange(row, COL['판정']).setValue(verdict);
  sh.getRange(row, COL['학생에게 보낼 말']).setValue(txt_(str_(p.message, 1000)));
  sh.getRange(row, COL['추가 질문 결과']).setValue(txt_(str_(p.result, 2000)));
  sh.getRange(row, COL['교사 메모']).setValue(txt_(str_(p.memo, 2000)));
  return { ok: true };
}

function teacherSetOpen_(p) {
  const sh = sheet_(SH_SET);
  const r = findSetting_(sh, '제출 받기');
  if (!r) fail_("[설정] 탭에 '제출 받기' 줄이 없어요.");
  sh.getRange(r, 2).setValue(!!p.open);
  return { ok: true, open: !!p.open };
}

/* ═════════════ 시트 읽기 ═════════════ */

function rowsOf_(sh) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  return sh.getRange(2, 1, n, SUB_HEAD.length).getValues().map((r, i) => ({
    row: i + 2, sid: String(r[0]),
    at: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'MM-dd HH:mm') : String(r[1]),
    id: String(r[2]).trim(), title: String(r[3]), author: String(r[4]), publisher: String(r[5]), page: String(r[6]),
    quote: String(r[7]), scene: String(r[8]), career: String(r[9]), paste: Number(r[11]) || 0, again: String(r[12]),
    verdict: String(r[14]), message: String(r[15]), target: r[16] === true, questions: String(r[17]),
    result: String(r[18]), memo: String(r[19]), photoId: String(r[20])
  })).filter(x => x.sid && x.id);
}

function rosterMap_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_ROSTER);
  const m = {};
  if (!sh || sh.getLastRow() < 2) return m;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => {
    const id = String(r[0]).trim();
    if (/^\d{5}$/.test(id)) m[id] = String(r[1]).trim();
  });
  return m;
}

function settings_() {
  const sh = sheet_(SH_SET);
  const v = sh.getDataRange().getValues();
  const get = k => { const r = v.find(x => String(x[0]).trim() === k); return r ? r[1] : ''; };
  const bool = x => x === true || String(x).toUpperCase() === 'TRUE';
  return { pass: String(get('교사 암호')).trim(), open: bool(get('제출 받기')), useCode: bool(get('학번 확인 코드 사용')) };
}

function findSetting_(sh, key) {
  const v = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  const i = v.findIndex(x => String(x[0]).trim() === key);
  return i >= 0 ? i + 1 : 0;
}

function findRow_(sh, sid) {
  if (!sid || sh.getLastRow() < 2) return 0;
  const f = sh.getRange(2, COL['제출 ID'], sh.getLastRow() - 1, 1).createTextFinder(sid).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

function countOf_(sh, id) {
  return rowsOf_(sh).filter(x => x.id === id).length;
}

function nextRow_(sh) {
  const r = sh.getLastRow() + 1;
  if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 100);
  return r;
}

/* ═════════════ 도우미 ═════════════ */

function sheet_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) fail_('[' + name + '] 탭이 없어요. 스크립트 편집기에서 setup을 먼저 실행해 주세요.');
  return sh;
}

function folder_() {
  const props = PropertiesService.getScriptProperties();
  const saved = props.getProperty('FOLDER_ID');
  if (saved) {
    try { return DriveApp.getFolderById(saved); } catch (err) { /* 못 찾으면 새로 만듦 */ }
  }
  const f = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

function fail_(msg) {
  const e = new Error(msg);
  e.userFacing = true;
  throw e;
}

function str_(v, max) {
  return String(v == null ? '' : v).replace(/\r/g, '').trim().slice(0, max);
}

// 앞에 ' 를 붙여 글자 그대로 저장(학번 앞자리 보존, '=…' 수식 입력 방지)
function txt_(s) {
  return s ? "'" + s : '';
}

function norm_(s) {
  return String(s).replace(/[\s'"‘’“”「」『』<>《》〈〉]/g, '').toLowerCase();
}

function randomCode_(n) {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}

function shuffle_(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function out_(obj, cb) {
  if (cb && /^[A-Za-z_$][\w$]{0,63}$/.test(cb)) {
    return ContentService.createTextOutput(cb + '(' + JSON.stringify(obj) + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
