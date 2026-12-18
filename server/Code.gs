/**
 * 중1 영어 어휘 학습 - 저장 창구(API)
 *
 * 화면은 HTML 파일(web 폴더)이고, 이 스크립트는 스프레드시트를 읽고 쓰는 창구 역할만 한다.
 * HTML은 웹 앱 URL로 POST 요청을 보낸다.
 *   요청 본문: {"action": "동작이름", "payload": {...}}   (Content-Type: text/plain)
 *   응답:      {"ok": true, "data": ...} 또는 {"ok": false, "error": "..."}
 *
 * 배포 설정: 실행 - 나 / 액세스 - 모든 사용자
 * (다른 주소에 있는 HTML이 로그인 정보 없이 호출하므로 "모든 사용자"여야 한다.
 *  그래서 이 창구에서는 접속자 이메일을 알 수 없고, 로그인 확인은 3단계에서 별도로 만든다.)
 */

const API_NAME = '중1 영어 어휘 API';
const API_VERSION = '1';
const CACHE_SECONDS = 300;

/** 주소창에서 열어 연결을 확인할 때 쓴다. */
function doGet() {
  return json_({ ok: true, data: { app: API_NAME, version: API_VERSION, time: new Date().toISOString() } });
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: '요청 형식이 올바르지 않습니다.' });
  }
  return json_(handle_(req.action, req.payload || {}));
}

// ---------------------------------------------------------------------------
// 동작 목록
// ---------------------------------------------------------------------------

const API_ = {
  /** 연결 확인 */
  ping: () => ({ app: API_NAME, version: API_VERSION, time: new Date().toISOString() }),

  /** 앱을 열 때 한 번: 학생에게 보내도 되는 설정, 단원 목록 */
  bootstrap: () => ({ settings: publicSettings_(), units: listUnits_() }),

  /** 한 단원의 단어 전체 (수준 필터와 문제 만들기는 화면에서 한다) */
  getWords: (p) => getWords_(String(p.unit || '').trim()),

  /** 학습 기록 묶음 저장. 같은 묶음이 다시 와도(재전송) 한 번만 저장한다. */
  saveRecords: (p) => saveRecords_(p),
};

function handle_(action, payload) {
  try {
    const fn = API_[action];
    if (!fn) throw new Error('알 수 없는 요청입니다: ' + action);
    return { ok: true, data: fn(payload) };
  } catch (e) {
    console.error(action, (e && e.stack) || e);
    return { ok: false, error: String((e && e.message) || e) };
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------------------
// 설정·단원
// ---------------------------------------------------------------------------

function allSettings_() {
  return cached_('settings', () => {
    const map = {};
    readTable_('Settings').forEach((r) => { if (r['항목']) map[r['항목']] = String(r['값']); });
    return map;
  });
}

function getSetting_(key, fallback) {
  const v = allSettings_()[key];
  return v === undefined || v === '' ? fallback : v;
}

/** 화면에 보내도 되는 설정만 (입장 코드 값, 교사 이메일은 보내지 않는다) */
function publicSettings_() {
  return {
    entryCodeRequired: getSetting_('입장코드사용', 'FALSE').toUpperCase() === 'TRUE',
    rankingVisible: getSetting_('랭킹표시', 'FALSE').toUpperCase() === 'TRUE',
    graduateStreak: Number(getSetting_('졸업연속횟수', '3')) || 3,
    points: {
      correct: Number(getSetting_('정답포인트', '10')) || 0,
      streakBonus: Number(getSetting_('연속정답보너스', '5')) || 0,
      graduate: Number(getSetting_('졸업포인트', '20')) || 0,
    },
  };
}

function listUnits_() {
  return cached_('units', () => {
    const counts = {};
    readTable_('Words').forEach((w) => {
      const u = String(w['단원']).trim();
      if (u) counts[u] = (counts[u] || 0) + 1;
    });
    return Object.keys(counts)
      .sort((a, b) => (Number(a) - Number(b)) || a.localeCompare(b))
      .map((u) => ({ unit: u, wordCount: counts[u] }));
  });
}

const LEVELS_ = ['기초', '기본', '심화'];

function getWords_(unit) {
  if (!unit) throw new Error('단원을 골라 주세요.');
  return cached_('words:' + unit, () => readTable_('Words')
    .filter((w) => String(w['단원']).trim() === unit && String(w['단어']).trim() && String(w['뜻']).trim())
    .map((w) => {
      const level = String(w['수준']).trim();
      return {
        id: String(w['단어ID'] || ('W' + unit + '-' + String(w['단어']).trim())),
        unit,
        word: String(w['단어']).trim(),
        meaning: String(w['뜻']).trim(),
        pos: String(w['품사'] || '').trim(),
        example: String(w['예문'] || '').trim(),
        // 수준 칸이 비어 있으면 일단 '기본'으로 본다. (자동 분류 W-04는 2단계에서)
        level: LEVELS_.indexOf(level) >= 0 ? level : '기본',
      };
    }));
}

// ---------------------------------------------------------------------------
// 학습 기록
// ---------------------------------------------------------------------------

// grammar 기록은 단어ID 열에 문법 문제 ID(예: G1-1-3)가 들어간다.
const ACTIVITIES_ = ['card', 'meaning', 'spelling', 'blank', 'match', 'battle', 'speed', 'monster', 'grammar'];

function saveRecords_(p) {
  const batchId = String(p.batchId || '').slice(0, 80);
  const studentId = String(p.studentId || '').trim();
  const items = Array.isArray(p.items) ? p.items.slice(0, 200) : [];
  if (!batchId || !/^\d{5}$/.test(studentId)) throw new Error('묶음ID와 학번(5자리)이 필요합니다.');
  if (!items.length) return { saved: 0, duplicate: false };

  const cache = CacheService.getScriptCache();
  const seenKey = 'batch:' + batchId;

  return withLock_(() => {
    if (cache.get(seenKey)) return { saved: 0, duplicate: true };
    const now = new Date();
    const rows = items.map((it) => [
      it.at ? new Date(it.at) : now,
      studentId,
      String(it.wordId || '').slice(0, 40),
      ACTIVITIES_.indexOf(it.activity) >= 0 ? it.activity : 'unknown',
      it.correct ? 'O' : 'X',
      batchId,
    ]);
    appendRows_('Records', rows);
    cache.put(seenKey, '1', 21600); // 6시간 동안 같은 묶음 재저장 방지
    return { saved: rows.length, duplicate: false };
  });
}

// ---------------------------------------------------------------------------
// 시트 도우미
// ---------------------------------------------------------------------------

function sheet_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw new Error('"' + name + '" 시트가 없습니다. 메뉴 어휘앱 → 시트 초기 설정을 먼저 실행해 주세요.');
  return sh;
}

/** 시트를 [{제목: 값, ...}] 배열로 읽는다. */
function readTable_(name) {
  const sh = sheet_(name);
  const lastRow = sh.getLastRow();
  const lastCol = sh.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];
  const values = sh.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values.shift();
  return values.map((row) => {
    const obj = {};
    headers.forEach((h, i) => { if (h) obj[h] = row[i]; });
    return obj;
  });
}

/** 여러 줄을 한 번에 덧붙인다. rows는 SCHEMA 열 순서의 배열. */
function appendRows_(name, rows) {
  if (!rows.length) return;
  const sh = sheet_(name);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    return fn();
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function cached_(key, compute) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const value = compute();
  try { cache.put(key, JSON.stringify(value), CACHE_SECONDS); } catch (e) { /* 100KB 넘으면 캐시 생략 */ }
  return value;
}

function clearCaches_() {
  const keys = ['settings', 'units'];
  try {
    readTable_('Words').forEach((w) => {
      const key = 'words:' + String(w['단원']).trim();
      if (keys.indexOf(key) < 0) keys.push(key);
    });
  } catch (e) { /* Words 시트가 아직 없으면 건너뜀 */ }
  CacheService.getScriptCache().removeAll(keys);
}

/** 교사가 시트를 직접 고치면 캐시를 비워 바로 반영되게 한다. */
function onEdit() {
  clearCaches_();
}
