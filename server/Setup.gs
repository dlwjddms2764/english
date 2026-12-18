/**
 * 시트 구조와 초기 설정.
 * 스프레드시트 메뉴 "어휘앱 → 시트 초기 설정"으로 실행한다. 여러 번 실행해도 기존 데이터는 지워지지 않는다.
 */

/** 시트 이름과 열(첫 줄 제목). 열 순서를 바꾸면 기존 데이터와 어긋나므로, 새 열은 맨 뒤에만 추가한다. */
const SCHEMA = {
  Words:       ['단어ID', '단원', '단어', '뜻', '품사', '예문', '수준'],
  Students:    ['학번', '이름', '학급', '이메일', '포인트', '레벨', '연속학습일', '마지막학습일', '푼문제수', '맞힌문제수', '캐릭터'],
  Records:     ['일시', '학번', '단어ID', '활동유형', '정답여부', '묶음ID'],
  WrongNotes:  ['학번', '단어ID', '연속정답수', '상태', '최근오답유형', '수정일'],
  Assignments: ['과제ID', '학급', '단원', '수준', '활동', '기한'],
  Badges:      ['학번', '배지ID', '획득일'],
  Settings:    ['항목', '값', '설명'],
};

/** Settings 기본값. 이미 있는 항목은 덮어쓰지 않는다. */
function defaultSettings_() {
  return [
    ['교사이메일', Session.getEffectiveUser().getEmail(), '교사 화면에 들어올 수 있는 이메일. 여러 명이면 쉼표로 구분'],
    ['입장코드사용', 'FALSE', 'TRUE이면 학번·이름으로 시작할 때 입장 코드를 입력해야 함'],
    ['입장코드', '', '학급 입장 코드 (예: 1234)'],
    ['랭킹표시', 'FALSE', 'TRUE이면 학생 화면에 랭킹 표시 (3차 기능)'],
    ['졸업연속횟수', '3', '오답 단어장에서 졸업하려면 몇 번 연속 맞혀야 하는지'],
    ['정답포인트', '10', '한 문제 맞힐 때 포인트'],
    ['연속정답보너스', '5', '3문제 연속 맞힐 때마다 추가 포인트'],
    ['졸업포인트', '20', '오답 단어 하나가 졸업할 때 포인트'],
  ];
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('어휘앱')
    .addItem('시트 초기 설정', 'setupSheets')
    .addItem('연습용 예시 단어 넣기', 'insertSampleWords')
    .addToUi();
}

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const created = [];

  Object.keys(SCHEMA).forEach((name) => {
    const headers = SCHEMA[name];
    let sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      created.push(name);
    }
    // 제목 줄이 비어 있거나 열이 모자라면 채운다(기존 제목은 그대로 둔다).
    const width = Math.max(sh.getLastColumn(), 1);
    const current = sh.getRange(1, 1, 1, width).getValues()[0];
    headers.forEach((h, i) => {
      if (!current[i]) sh.getRange(1, i + 1).setValue(h);
    });
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e8eefc');
    sh.setFrozenRows(1);
  });

  // 학번·단어ID는 숫자가 아니라 글자로 다뤄야 0으로 시작하는 값이 깨지지 않는다.
  ss.getSheetByName('Students').getRange('A:A').setNumberFormat('@');
  ss.getSheetByName('Records').getRange('B:C').setNumberFormat('@');
  ss.getSheetByName('WrongNotes').getRange('A:B').setNumberFormat('@');
  ss.getSheetByName('Badges').getRange('A:A').setNumberFormat('@');
  ss.getSheetByName('Words').getRange('A:A').setNumberFormat('@');

  // Settings 기본값 채우기
  const settings = ss.getSheetByName('Settings');
  const existing = readTable_('Settings').map((r) => r['항목']);
  const missing = defaultSettings_().filter((row) => existing.indexOf(row[0]) < 0);
  if (missing.length) {
    settings.getRange(settings.getLastRow() + 1, 1, missing.length, 3).setValues(missing);
  }
  settings.getRange('B:B').setNumberFormat('@');

  // 처음 만든 스프레드시트의 빈 "시트1" 정리
  const blank = ss.getSheetByName('시트1') || ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);

  clearCaches_();
  const msg = (created.length ? '새로 만든 시트: ' + created.join(', ') : '모든 시트가 이미 있습니다.') +
    (missing.length ? '\n추가한 설정: ' + missing.map((r) => r[0]).join(', ') : '');
  try { SpreadsheetApp.getUi().alert('시트 초기 설정 완료\n\n' + msg); } catch (e) { console.log(msg); }
}

/**
 * 개발 중 화면을 시험하기 위한 연습용 단어.
 * 교과서 단어가 아니라 일반적인 기초 단어이며, 단원은 "0"(연습)으로 넣는다. 실제 단어를 올린 뒤에는 지워도 된다.
 */
function insertSampleWords() {
  const samples = [
    ['apple', '사과', '명사', 'I eat an apple every morning.', '기초'],
    ['book', '책', '명사', 'This book is very interesting.', '기초'],
    ['friend', '친구', '명사', 'She is my best friend.', '기초'],
    ['happy', '행복한', '형용사', 'We are happy today.', '기초'],
    ['music', '음악', '명사', 'He listens to music after school.', '기초'],
    ['travel', '여행하다', '동사', 'They travel by train.', '기본'],
    ['future', '미래', '명사', 'What is your dream for the future?', '기본'],
    ['science', '과학', '명사', 'Science is my favorite subject.', '기본'],
    ['weather', '날씨', '명사', 'The weather is nice today.', '기본'],
    ['holiday', '휴일', '명사', 'We went to the beach on the holiday.', '기본'],
    ['curious', '호기심이 많은', '형용사', 'Cats are curious animals.', '심화'],
    ['protect', '보호하다', '동사', 'We should protect the environment.', '심화'],
  ];
  const sh = sheet_('Words');
  const existing = readTable_('Words').map((r) => r['단어']);
  const rows = samples
    .filter((s) => existing.indexOf(s[0]) < 0)
    .map((s) => ['W0-' + s[0], '0'].concat(s));
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  clearCaches_();
  try { SpreadsheetApp.getUi().alert('예시 단어 ' + rows.length + '개를 넣었습니다. (단원 0)'); } catch (e) {}
}
