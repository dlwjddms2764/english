/**
 * 0단계 사전 검증용 테스트 앱
 *
 * 확인하는 것
 *  1) 학교 도메인에서 Apps Script 웹앱 배포가 되는가
 *  2) 접속한 학생의 학교 이메일을 서버에서 알 수 있는가 (A-01)
 *  3) 여러 학생이 동시에 저장해도 기록이 빠지지 않는가 (7장 성능)
 *  4) 학생 기기에서 영어 발음(Web Speech API)이 나오는가 (L-02)
 *
 * 이 파일은 "스프레드시트 > 확장 프로그램 > Apps Script"에 붙여 넣어 사용한다.
 * 결과는 같은 스프레드시트의 시트 두 개에 쌓인다.
 */

const VISIT_SHEET = 'Step0_접속기록';
const SAVE_SHEET = 'Step0_저장테스트';

const VISIT_HEADERS = [
  '서버시각', '접속자 이메일', '실행 계정 이메일', '접속자 도메인',
  '기기 ID', '브라우저', '화면 크기', '영어 음성 수', '대표 영어 음성', '임시저장 가능',
];
const SAVE_HEADERS = [
  '서버시각', '접속자 이메일', '기기 ID', '묶음 번호', '순번', '단어', '정답 여부', '잠금 대기(ms)',
];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('0단계 사전 검증')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** 접속자 정보를 기록하고, 서버가 본 계정 정보를 돌려준다. */
function logVisit(client) {
  const id = identity_();
  const c = client || {};
  const row = [
    new Date(), id.activeEmail, id.effectiveEmail, id.activeDomain,
    str_(c.deviceId), str_(c.userAgent), str_(c.screen),
    Number(c.enVoiceCount) || 0, str_(c.enVoiceName), c.storageOk ? '예' : '아니오',
  ];
  withLock_(() => sheet_(VISIT_SHEET, VISIT_HEADERS).appendRow(row));
  return id;
}

/**
 * 학습 기록 묶음 저장 테스트.
 * 실제 앱에서도 문제마다 저장하지 않고 이렇게 묶어서 한 번에 쓴다.
 */
function saveBatch(batch) {
  const started = Date.now();
  const b = batch || {};
  const items = Array.isArray(b.items) ? b.items.slice(0, 100) : [];
  if (!items.length) return { saved: 0, lockWaitMs: 0, totalMs: 0 };

  const email = identity_().activeEmail;
  let lockWaitMs = 0;

  withLock_((waited) => {
    lockWaitMs = waited;
    const now = new Date();
    const rows = items.map((it) => [
      now, email, str_(b.deviceId), str_(b.batchId),
      Number(it.seq) || 0, str_(it.word), it.correct ? 'O' : 'X', waited,
    ]);
    const sh = sheet_(SAVE_SHEET, SAVE_HEADERS);
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  });

  return { saved: items.length, lockWaitMs, totalMs: Date.now() - started };
}

/** 저장 테스트 결과 요약: 기기별로 몇 줄이 저장되었는지. */
function getSaveSummary() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SAVE_SHEET);
  if (!sh || sh.getLastRow() < 2) return { totalRows: 0, devices: [] };

  const values = sh.getRange(2, 1, sh.getLastRow() - 1, SAVE_HEADERS.length).getValues();
  const byDevice = {};
  let maxWait = 0;
  values.forEach((r) => {
    const key = r[2] || '(알 수 없음)';
    if (!byDevice[key]) byDevice[key] = { deviceId: key, email: r[1], rows: 0, batches: {} };
    byDevice[key].rows += 1;
    byDevice[key].batches[r[3]] = true;
    maxWait = Math.max(maxWait, Number(r[7]) || 0);
  });

  const devices = Object.keys(byDevice).map((k) => {
    const d = byDevice[k];
    return { deviceId: d.deviceId, email: d.email, rows: d.rows, batches: Object.keys(d.batches).length };
  });
  return { totalRows: values.length, devices, maxLockWaitMs: maxWait };
}

/** 테스트를 다시 하고 싶을 때 스크립트 편집기에서 직접 실행한다. */
function resetSaveTest() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SAVE_SHEET);
  if (sh && sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
}

// ---- 내부 함수 ----

function identity_() {
  const activeEmail = safe_(() => Session.getActiveUser().getEmail());
  const effectiveEmail = safe_(() => Session.getEffectiveUser().getEmail());
  return {
    activeEmail,
    effectiveEmail,
    activeDomain: domainOf_(activeEmail),
    effectiveDomain: domainOf_(effectiveEmail),
    serverTime: new Date().toISOString(),
  };
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  const t0 = Date.now();
  lock.waitLock(25000); // 25초 안에 차례가 안 오면 오류 -> 화면에서 재시도
  const waited = Date.now() - t0;
  try {
    return fn(waited);
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function sheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function safe_(fn) {
  try { return fn() || ''; } catch (e) { return ''; }
}

function domainOf_(email) {
  const i = (email || '').indexOf('@');
  return i < 0 ? '' : email.slice(i + 1).toLowerCase();
}

function str_(v) {
  return v == null ? '' : String(v).slice(0, 300);
}
