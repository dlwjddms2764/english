'use strict';

/* =========================================================================
 * 1. 서버(Apps Script 저장 창구) 연결
 *    config.js의 API_URL이 비어 있으면 미리보기용 가짜 서버(MockServer)를 쓴다.
 * ========================================================================= */
const API_URL = ((window.APP_CONFIG && window.APP_CONFIG.API_URL) || '').trim();
const MOCK = !API_URL;
const REQUEST_TIMEOUT_MS = 30000;

const Api = {
  async call(action, payload) {
    if (MOCK) return MockServer.call(action, payload || {});

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    let res;
    try {
      // text/plain으로 보내야 브라우저가 사전 확인 요청(CORS preflight)을 보내지 않아 Apps Script가 받을 수 있다.
      res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, payload: payload || {} }),
        signal: ctrl.signal,
      });
    } catch (e) {
      throw new Error(e.name === 'AbortError' ? '서버 응답이 너무 늦습니다.' : '서버에 연결할 수 없습니다. 인터넷 연결이나 API_URL을 확인해 주세요.');
    } finally {
      clearTimeout(timer);
    }

    let body;
    try { body = await res.json(); }
    catch (e) { throw new Error('서버 응답을 읽을 수 없습니다. Apps Script 배포의 액세스 권한이 "모든 사용자"인지 확인해 주세요.'); }
    if (!body.ok) throw new Error(body.error || '서버 오류');
    return body.data;
  },
};

/**
 * 미리보기용 연습 단어 (교과서 단어 목록이 아니라 일반적인 기초 단어)
 * [단어, 뜻, 품사, 수준, 예문]
 */
const MOCK_WORDS = {
  '0': [
    ['apple', '사과', '명사', '기초', 'I eat an apple every morning.'],
    ['book', '책', '명사', '기초', 'This book is very interesting.'],
    ['friend', '친구', '명사', '기초', 'She is my best friend.'],
    ['happy', '행복한', '형용사', '기초', 'We are happy today.'],
    ['music', '음악', '명사', '기초', 'He listens to music after school.'],
    ['travel', '여행하다', '동사', '기본', 'They travel by train.'],
    ['future', '미래', '명사', '기본', 'What is your dream for the future?'],
    ['science', '과학', '명사', '기본', 'Science is my favorite subject.'],
    ['weather', '날씨', '명사', '기본', 'The weather is nice today.'],
    ['holiday', '휴일', '명사', '기본', 'We went to the beach on the holiday.'],
    ['curious', '호기심이 많은', '형용사', '심화', 'Cats are curious animals.'],
    ['protect', '보호하다', '동사', '심화', 'We should protect the environment.'],
  ],
  '1': [
    ['family', '가족', '명사', '기초', 'There are four people in my family.'],
    ['school', '학교', '명사', '기초', 'I walk to school with my sister.'],
    ['hobby', '취미', '명사', '기초', 'My hobby is drawing cartoons.'],
    ['club', '동아리', '명사', '기초', 'I joined the dance club.'],
    ['subject', '과목', '명사', '기본', 'Math is a difficult subject for me.'],
    ['favorite', '가장 좋아하는', '형용사', '기본', 'Blue is my favorite color.'],
    ['introduce', '소개하다', '동사', '기본', 'Let me introduce my friend Jisu.'],
    ['interest', '관심, 흥미', '명사', '기본', 'He has an interest in robots.'],
    ['friendly', '친절한, 다정한', '형용사', '기본', 'Our new neighbor is very friendly.'],
    ['nervous', '긴장한', '형용사', '심화', 'I was nervous before the test.'],
    ['confident', '자신감 있는', '형용사', '심화', 'She looks confident on the stage.'],
    ['get along with', '~와 잘 지내다', '동사구', '심화', 'I get along with my classmates.'],
  ],
  '2': [
    ['weekend', '주말', '명사', '기초', 'What did you do last weekend?'],
    ['morning', '아침', '명사', '기초', 'I get up at seven in the morning.'],
    ['busy', '바쁜', '형용사', '기초', 'My mom is busy today.'],
    ['library', '도서관', '명사', '기초', 'We study at the library after school.'],
    ['borrow', '빌리다', '동사', '기본', 'Can I borrow your pencil?'],
    ['exercise', '운동하다', '동사', '기본', 'He exercises every evening.'],
    ['healthy', '건강한', '형용사', '기본', 'Eating fruit keeps you healthy.'],
    ['usually', '보통, 대개', '부사', '기본', 'I usually have cereal for breakfast.'],
    ['activity', '활동', '명사', '기본', 'Camping is my favorite outdoor activity.'],
    ['schedule', '일정', '명사', '심화', 'My schedule is full this week.'],
    ['prepare', '준비하다', '동사', '심화', 'We prepared food for the party.'],
    ['volunteer', '자원봉사하다', '동사', '심화', 'They volunteer at the animal shelter.'],
  ],
};

/** 미리보기용 가짜 서버 */
const MockServer = {
  offline() { return sessionStorage.getItem('mockOffline') === '1'; },
  call(action, p) {
    return new Promise((resolve, reject) => setTimeout(() => {
      try {
        if (action === 'saveRecords' && this.offline()) throw new Error('(미리보기) 저장 실패 흉내 중');
        if (!this[action]) throw new Error('알 수 없는 요청입니다: ' + action);
        resolve(this[action](p));
      } catch (e) { reject(e); }
    }, 300));
  },
  ping() { return { app: '미리보기 가짜 서버', version: '1', time: new Date().toISOString() }; },
  bootstrap() {
    return {
      settings: { entryCodeRequired: false, rankingVisible: false, graduateStreak: 3,
                  points: { correct: 10, streakBonus: 5, graduate: 20 } },
      units: Object.keys(MOCK_WORDS).map((u) => ({ unit: u, wordCount: MOCK_WORDS[u].length })),
    };
  },
  getWords(p) {
    const list = MOCK_WORDS[p.unit] || [];
    return list.map(([word, meaning, pos, level, example]) =>
      ({ id: 'W' + p.unit + '-' + word, unit: p.unit, word, meaning, pos, level, example }));
  },
  saveRecords(p) { return { saved: p.items.length, duplicate: false }; },
};

/* =========================================================================
 * 2. 기록 대기열
 *    학습 기록은 바로 보내지 않고 기기에 모았다가 묶어서 보낸다.
 *    보내기에 실패하면 기기에 남겨 두었다가 같은 묶음ID로 다시 보낸다(서버가 중복을 걸러 냄).
 * ========================================================================= */
const RecordQueue = (() => {
  const KEY = 'vocab_outbox_v1';
  const BATCH_SIZE = 50;
  const AUTO_FLUSH_MS = 20000;
  let sending = false;
  let lastError = '';

  const empty = () => ({ pending: [], outbox: [] });
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || empty(); } catch (e) { return empty(); } };
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  const newId = (sid) => sid + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

  function add(studentId, items) {
    const s = load();
    const at = new Date().toISOString();
    items.forEach((it) => s.pending.push(Object.assign({ studentId, at }, it)));
    save(s);
    UI.renderStatus();
  }

  /** 모인 기록을 학생별 묶음으로 봉인한 뒤 차례로 보낸다. */
  async function flush() {
    if (sending) return;
    sending = true;
    UI.renderStatus();
    try {
      const s = load();
      while (s.pending.length) {
        const sid = s.pending[0].studentId;
        const chunk = [];
        for (let i = 0; i < s.pending.length && chunk.length < BATCH_SIZE;) {
          if (s.pending[i].studentId === sid) chunk.push(s.pending.splice(i, 1)[0]); else i++;
        }
        s.outbox.push({ batchId: newId(sid), studentId: sid, items: chunk.map(({ studentId, ...rest }) => rest) });
      }
      save(s);

      while (s.outbox.length) {
        await Api.call('saveRecords', s.outbox[0]);
        s.outbox.shift();
        save(s);
      }
      lastError = '';
    } catch (e) {
      lastError = e.message;
    } finally {
      sending = false;
      UI.renderStatus();
    }
  }

  function count() {
    const s = load();
    return s.pending.length + s.outbox.reduce((n, b) => n + b.items.length, 0);
  }

  setInterval(() => { if (count()) flush(); }, AUTO_FLUSH_MS);
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && count()) flush();
  });

  return { add, flush, count, get error() { return lastError; }, get sending() { return sending; } };
})();

/* =========================================================================
 * 3. 앱 상태
 * ========================================================================= */
const State = {
  settings: null,
  units: [],
  student: null,        // 지금 학습 중인 학생 { id, name, className }
  mode: 'student',      // 'student' | 'teacher'
  teacherPreview: false, // 교사가 학생 화면을 미리 보는 중
  previewLevel: null,    // 개발 확인용: 캐릭터 레벨 미리 보기
};

const LOCAL_STUDENT_KEY = 'vocab_student_v1';

/** 지금 학생 정보를 기기에 기억한다. (캐릭터·포인트의 서버 저장은 6단계에서) */
function saveStudent() {
  if (!State.student || State.teacherPreview) return;
  const json = JSON.stringify(State.student);
  localStorage.setItem(LOCAL_STUDENT_KEY, json);
  localStorage.setItem(LOCAL_STUDENT_KEY + ':' + State.student.id, json);
}

const GUIDE_TIPS = [
  '오늘은 어떤 단원을 탐험해 볼까? ✨',
  '틀린 단어는 3번 연속 맞히면 오답 단어장에서 졸업해!',
  '발음 버튼을 눌러 따라 말해 보면 더 잘 외워져. 🔊',
  '포인트를 모으면 캐릭터가 레벨업하고 새 아이템이 생겨!',
];

/* =========================================================================
 * 4. 화면 도우미
 * ========================================================================= */
const UI = {
  el: (id) => document.getElementById(id),

  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  msg(kind, title, detail) {
    const icon = { ok: '✓', warn: '!', bad: '✕', info: 'i' }[kind];
    return `<div class="msg ${kind}"><div class="icon" aria-hidden="true">${icon}</div>
      <div><div><b>${UI.esc(title)}</b></div>${detail ? `<div class="muted">${UI.esc(detail)}</div>` : ''}</div></div>`;
  },

  render(html) { UI.el('app').innerHTML = html; window.scrollTo(0, 0); },

  /** 안내 캐릭터(별이 쌤)와 말풍선 */
  guide(text) {
    return `<div class="guide">
      <img src="img/guide.png" alt="안내 캐릭터 별이 쌤">
      <div class="bubble"><span class="name">별이 쌤</span>${text}</div>
    </div>`;
  },

  /** 학생 캐릭터 카드 (포인트에 따라 레벨과 모습이 바뀐다) */
  myCharacter(student, levelOverride) {
    const info = Avatar.levelFor(student.points || 0);
    const lv = levelOverride || info.level;
    const shown = Avatar.LEVELS[lv - 1];
    const nextText = levelOverride
      ? `(레벨 ${lv} 미리 보기 중)`
      : info.next
        ? `다음 레벨까지 ${info.next.min - info.points}점 · Lv.${info.next.level} 선물: <b>${UI.esc(info.next.unlock)}</b>`
        : '최고 레벨이에요! 🎉';
    return `<div class="card mychar">
      <div class="pic">${Avatar.svg({ type: student.avatar, level: lv })}</div>
      <div class="info">
        <div class="lv">Lv.${lv} ${UI.esc(shown.title)}</div>
        <h2 style="margin:2px 0 0">${UI.esc(Avatar.TYPES[student.avatar].name)}</h2>
        <div class="progress" aria-hidden="true"><div style="width:${Math.round((levelOverride ? 1 : info.progress) * 100)}%"></div></div>
        <div class="muted">포인트 ${info.points}점</div>
        <div class="muted">${nextText}</div>
      </div>
    </div>`;
  },

  renderWho() {
    let text = '';
    if (State.mode === 'teacher') text = '교사';
    else if (State.student) text = `${State.student.className} · ${State.student.id} ${State.student.name}`;
    UI.el('who').textContent = text;
  },

  renderStatus() {
    const n = RecordQueue.count();
    let text = '';
    if (!navigator.onLine) text = `⚠ 인터넷 연결이 끊겼습니다. 기록 ${n}개를 기기에 보관 중이며, 연결되면 자동으로 보냅니다.`;
    else if (RecordQueue.sending && n) text = `기록 ${n}개 저장 중…`;
    else if (n && RecordQueue.error) text = `⚠ 기록 ${n}개 저장 대기 중 (잠시 뒤 다시 보냅니다)`;
    else if (n) text = `기록 ${n}개 저장 대기 중`;
    UI.el('status').textContent = text;
  },

  renderMockBar() {
    if (!MOCK) return;
    const bar = UI.el('mockBar');
    const offline = MockServer.offline();
    bar.innerHTML = `<b>⚠ 미리보기 모드: 가짜 데이터입니다.</b>
      <span>실제 연결은 js/config.js의 API_URL을 채우면 됩니다.</span>
      <button type="button" data-offline class="${offline ? 'on' : ''}">저장 실패 흉내 ${offline ? '켜짐' : '꺼짐'}</button>`;
    bar.classList.remove('hidden');
    bar.querySelector('[data-offline]').onclick = () => {
      sessionStorage.setItem('mockOffline', offline ? '0' : '1');
      UI.renderMockBar();
    };
  },
};

/** 영어 발음 (브라우저 내장 음성). 말하는 동안 배경음악을 줄인다. */
const Speech = {
  voice() {
    if (!('speechSynthesis' in window)) return null;
    const en = speechSynthesis.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang));
    return en.find((v) => /en[-_]US/i.test(v.lang)) || en[0] || null;
  },
  say(text) {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    const v = Speech.voice();
    u.lang = v ? v.lang : 'en-US';
    if (v) u.voice = v;
    u.rate = 0.9;
    u.onstart = () => Music.duck(true);
    u.onend = u.onerror = () => Music.duck(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  },
};
if ('speechSynthesis' in window) speechSynthesis.getVoices(); // 음성 목록 미리 불러오기

/* =========================================================================
 * 5. 화면
 * ========================================================================= */
const Screens = {
  loading() { UI.render('<div class="spinner" aria-label="불러오는 중"></div>'); },

  error(message) {
    UI.render(`<div class="card">${UI.msg('bad', '앱을 불러오지 못했습니다', message)}
      <div class="actions"><button type="button" id="retry">다시 시도</button></div></div>`);
    UI.el('retry').onclick = () => location.reload();
  },

  /* ---------- 시작(로그인) ---------- */
  start() {
    UI.render(`
      ${UI.guide('안녕! 나는 별이 쌤이야. 👋<br>학번과 이름을 입력하고 단어 탐험을 시작해 볼까?')}
      <div class="card">
        <form id="loginForm" autocomplete="off">
          <label for="sid">학번 (5자리)</label>
          <input id="sid" type="text" inputmode="numeric" maxlength="5" placeholder="예: 10101" required>
          <label for="sname">이름</label>
          <input id="sname" type="text" maxlength="20" placeholder="예: 김하늘" required>
          <div id="loginMsg"></div>
          <div class="actions"><button type="submit">시작하기</button></div>
        </form>
        <p class="muted">구글 계정 로그인과 입장 코드는 3단계에서 추가합니다.</p>
      </div>
      <div class="actions"><button type="button" class="link" id="toTeacher">선생님이신가요?</button></div>`);

    UI.el('loginForm').onsubmit = (e) => {
      e.preventDefault();
      const id = UI.el('sid').value.trim();
      const name = UI.el('sname').value.trim();
      if (!/^\d{5}$/.test(id)) { UI.el('loginMsg').innerHTML = UI.msg('warn', '학번은 숫자 5자리로 입력해 주세요'); return; }
      if (!name) { UI.el('loginMsg').innerHTML = UI.msg('warn', '이름을 입력해 주세요'); return; }
      // 1단계 뼈대: 기기에만 기억한다. 서버 확인·입장 코드는 3단계에서 붙인다.
      // 같은 기기에서 같은 학번으로 다시 시작하면 고른 캐릭터와 포인트를 이어 간다.
      let prev = null;
      try { prev = JSON.parse(localStorage.getItem(LOCAL_STUDENT_KEY + ':' + id)); } catch (err) {}
      State.student = Object.assign({ points: 0, avatar: null }, prev,
        { id, name, className: id.slice(0, 1) + '-' + Number(id.slice(1, 3)) });
      saveStudent();
      Router.go();
    };
    UI.el('toTeacher').onclick = () => { State.mode = 'teacher'; Router.go(); };
  },

  /* ---------- 학생 홈 ---------- */
  studentHome() {
    const s = State.student;
    const unitTiles = State.units.length
      ? State.units.map((u) => `
          <button type="button" class="tile" data-unit="${UI.esc(u.unit)}">
            <span class="big">${u.unit === '0' ? '연습' : UI.esc(u.unit) + '단원'}</span>
            <span class="small">단어 ${u.wordCount}개</span>
          </button>`).join('')
      : UI.msg('info', '아직 등록된 단어가 없습니다', '선생님이 단어를 올리면 여기에 단원이 나타납니다.');

    const tip = GUIDE_TIPS[Math.floor(Math.random() * GUIDE_TIPS.length)];
    const levelBtns = Avatar.LEVELS.map((l) =>
      `<button type="button" class="secondary" data-lv="${l.level}" aria-pressed="${State.previewLevel === l.level}">Lv.${l.level}</button>`).join('');

    UI.render(`
      ${UI.guide(`<b>${UI.esc(s.name)}</b>, 반가워! ${tip}`)}
      ${UI.myCharacter(s, State.previewLevel)}
      <h2 style="margin-top:22px">문법 연습</h2>
      <div class="grid">
        <button type="button" class="tile" id="toGrammar">
          <span class="big">📝 문법 연습</span>
          <span class="small">Lesson 1~8 · 문법 16개 · 핵심 정리와 6문제씩</span>
        </button>
      </div>
      <h2 style="margin-top:22px">단어 학습</h2>
      <div class="grid">${unitTiles}</div>

      <div class="card" style="margin-top:20px">
        <h2>개발 확인용 <span class="badge">1단계</span></h2>
        <p class="muted">캐릭터 레벨별 모습, 게임 음악, 기록 저장을 시험할 수 있습니다.</p>
        <div class="levels">${levelBtns}<button type="button" class="secondary" data-lv="0">실제 레벨</button>
          <button type="button" class="secondary" id="changeChar">캐릭터 바꾸기</button></div>
        <div class="actions">
          <button type="button" id="gameDemo">🎮 게임 화면 시험 (음악)</button>
          <button type="button" class="secondary" id="fakeRecords">가짜 기록 5개 만들기</button>
          <button type="button" class="secondary" id="flushNow">지금 저장하기</button>
          ${State.teacherPreview
            ? '<button type="button" class="secondary" id="backTeacher">교사 화면으로</button>'
            : '<button type="button" class="secondary" id="logout">다른 학생으로 시작</button>'}
        </div>
        <div id="devMsg"></div>
      </div>`);

    document.querySelectorAll('[data-unit]').forEach((b) => b.onclick = () => Screens.vocabLevel(b.dataset.unit));
    document.querySelectorAll('[data-lv]').forEach((b) => b.onclick = () => {
      State.previewLevel = Number(b.dataset.lv) || null;
      Screens.studentHome();
    });
    UI.el('changeChar').onclick = () => Screens.chooseAvatar();
    UI.el('toGrammar').onclick = () => Screens.grammarList();
    UI.el('gameDemo').onclick = () => Screens.gameDemo();
    UI.el('fakeRecords').onclick = () => {
      const words = ['apple', 'book', 'friend', 'happy', 'music'];
      RecordQueue.add(s.id, words.map((w) => ({ wordId: 'W0-' + w, activity: 'meaning', correct: Math.random() > 0.3 })));
      UI.el('devMsg').innerHTML = UI.msg('ok', '기록 5개를 기기에 모았습니다', '20초마다 자동으로 보내거나, "지금 저장하기"를 누르면 바로 보냅니다.');
    };
    UI.el('flushNow').onclick = async () => {
      if (!RecordQueue.count()) { UI.el('devMsg').innerHTML = UI.msg('info', '보낼 기록이 없습니다'); return; }
      await RecordQueue.flush();
      UI.el('devMsg').innerHTML = RecordQueue.error
        ? UI.msg('warn', '저장하지 못했습니다. 기록은 기기에 남아 있습니다', RecordQueue.error)
        : UI.msg('ok', '저장 완료', MOCK ? '(미리보기라 실제로 저장되지는 않았습니다)' : 'Records 시트에서 확인할 수 있습니다.');
    };
    if (UI.el('backTeacher')) UI.el('backTeacher').onclick = () => {
      State.teacherPreview = false; State.student = null; State.mode = 'teacher'; Router.go();
    };
    if (UI.el('logout')) UI.el('logout').onclick = async () => {
      if (RecordQueue.count()) await RecordQueue.flush();
      localStorage.removeItem(LOCAL_STUDENT_KEY);
      State.student = null;
      Router.go();
    };
  },

  /* ---------- 캐릭터 고르기 (처음 한 번, 개발 중에는 다시 고를 수 있음) ---------- */
  chooseAvatar() {
    const s = State.student;
    let picked = s.avatar || null;
    const tiles = Object.keys(Avatar.TYPES).map((key) => `
      <button type="button" class="tile" data-type="${key}" aria-pressed="${picked === key}">
        <div class="pic">${Avatar.svg({ type: key, level: 1 })}</div>
        <span class="big">${UI.esc(Avatar.TYPES[key].name)}</span>
      </button>`).join('');

    UI.render(`
      ${UI.guide('함께 탐험할 캐릭터를 골라 줘! 단어를 맞히고 포인트를 모으면 캐릭터가 점점 멋져져. ✨')}
      <div class="card">
        <div class="choose">${tiles}</div>
        <div class="actions"><button type="button" id="pickDone" ${picked ? '' : 'disabled'}>이 캐릭터로 시작</button></div>
      </div>`);

    document.querySelectorAll('[data-type]').forEach((b) => b.onclick = () => {
      picked = b.dataset.type;
      document.querySelectorAll('[data-type]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      UI.el('pickDone').disabled = false;
    });
    UI.el('pickDone').onclick = () => {
      s.avatar = picked;
      saveStudent();
      Router.go();
    };
  },

  /* ---------- 게임 화면 시험: 배경음악과 발음 재생 시 음악 줄이기 ---------- */
  gameDemo() {
    const s = State.student;
    const words = ['apple', 'friend', 'weather', 'holiday', 'science'];
    let i = 0;
    UI.render(`
      <div class="card game-demo">
        <span class="badge">게임 화면 시험</span>
        <div class="pic">${Avatar.svg({ type: s.avatar, level: State.previewLevel || Avatar.levelFor(s.points).level })}</div>
        <div class="word-big" id="demoWord">${words[0]}</div>
        <p class="muted">게임 화면에 들어오면 음악이 나옵니다. 오른쪽 위 🔊 버튼으로 볼륨을 조절해 보세요.<br>
          발음을 들을 때는 음악이 잠깐 작아집니다.</p>
        <div class="actions" style="justify-content:center">
          <button type="button" id="demoSpeak">🔊 발음 듣기</button>
          <button type="button" class="secondary" id="demoNext">다음 단어</button>
          <button type="button" class="secondary" id="demoExit">나가기</button>
        </div>
      </div>`);
    Music.start();

    UI.el('demoSpeak').onclick = () => Speech.say(words[i]);
    UI.el('demoNext').onclick = () => { i = (i + 1) % words.length; UI.el('demoWord').textContent = words[i]; };
    UI.el('demoExit').onclick = () => Router.go();
  },

  /* ---------- 교사 홈 ---------- */
  teacherHome() {
    const st = State.settings;
    const total = State.units.reduce((n, u) => n + u.wordCount, 0);
    UI.render(`
      <h1>교사 화면</h1>
      <p class="lead">단어를 관리하고 학생 학습 현황을 확인합니다. (교사 로그인은 3단계에서 추가)</p>
      <div class="grid">
        <button type="button" class="tile" disabled><span class="big">📚 단어 관리</span><span class="small">2단계에서 만듭니다</span></button>
        <button type="button" class="tile" disabled><span class="big">📊 학생 진도</span><span class="small">7단계에서 만듭니다</span></button>
        <button type="button" class="tile" disabled><span class="big">⚙️ 설정</span><span class="small">7단계 (지금은 Settings 시트에서 수정)</span></button>
        <button type="button" class="tile" id="asStudent"><span class="big">👀 학생 화면 보기</span><span class="small">학생에게 보이는 화면을 미리 봅니다</span></button>
      </div>

      <div class="card" style="margin-top:20px">
        <h2>연결 상태 <span class="badge">1단계 확인용</span></h2>
        <div id="pingMsg">${UI.msg('info', '확인 중…')}</div>
        <dl class="kv">
          <dt>저장 창구 주소</dt><dd>${MOCK ? '(비어 있음 - 미리보기 모드)' : UI.esc(API_URL)}</dd>
          <dt>등록된 단어</dt><dd>${State.units.length}개 단원 · ${total}개</dd>
          <dt>입장 코드</dt><dd>${st.entryCodeRequired ? '사용' : '사용 안 함'}</dd>
          <dt>랭킹 표시</dt><dd>${st.rankingVisible ? '켜짐' : '꺼짐'}</dd>
          <dt>졸업 연속 횟수</dt><dd>${st.graduateStreak}번</dd>
          <dt>포인트</dt><dd>정답 ${st.points.correct} · 연속 보너스 ${st.points.streakBonus} · 졸업 ${st.points.graduate}</dd>
        </dl>
      </div>
      <div class="actions"><button type="button" class="link" id="toStudent">학생 시작 화면으로</button></div>`);

    const t0 = Date.now();
    Api.call('ping').then(
      () => { UI.el('pingMsg').innerHTML = UI.msg(MOCK ? 'warn' : 'ok',
        MOCK ? '미리보기 모드입니다 (실제 스프레드시트에 연결되지 않음)' : '스프레드시트 저장 창구에 연결되었습니다',
        `응답 시간 ${((Date.now() - t0) / 1000).toFixed(1)}초`); },
      (e) => { UI.el('pingMsg').innerHTML = UI.msg('bad', '저장 창구에 연결하지 못했습니다', e.message); });

    UI.el('asStudent').onclick = () => {
      State.teacherPreview = true;
      State.mode = 'student';
      State.student = { id: '00000', name: '미리보기', className: '교사', points: 0, avatar: 'star' };
      Router.go();
    };
    UI.el('toStudent').onclick = () => { State.mode = 'student'; Router.go(); };
  },
};

/* =========================================================================
 * 6. 어느 화면을 보여 줄지 결정
 * ========================================================================= */
const Router = {
  go() {
    Music.stop(); // 게임 화면이 아닌 곳에서는 음악을 끈다
    UI.renderWho();
    if (State.mode === 'teacher') return Screens.teacherHome();
    if (State.student && !State.student.avatar) return Screens.chooseAvatar();
    if (State.student) return Screens.studentHome();
    return Screens.start();
  },
};

/* =========================================================================
 * 7. 시작
 * ========================================================================= */
(async function boot() {
  UI.renderMockBar();
  MusicControl.mount(UI.el('sound'));
  UI.renderStatus();
  window.addEventListener('online', UI.renderStatus);
  window.addEventListener('offline', UI.renderStatus);
  Screens.loading();
  try {
    const data = await Api.call('bootstrap');
    State.settings = data.settings;
    State.units = data.units;
    try { State.student = JSON.parse(localStorage.getItem(LOCAL_STUDENT_KEY)); } catch (e) {}
    Router.go();
    if (RecordQueue.count()) RecordQueue.flush(); // 지난번에 못 보낸 기록
  } catch (e) {
    Screens.error(e.message);
  }
})();
