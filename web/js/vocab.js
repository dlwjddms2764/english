'use strict';

/* =========================================================================
 * 단어 학습 (4단계: L-01 단원·수준 선택, L-02 단어 카드+발음,
 *               L-03 뜻 고르기, L-04 철자 맞추기, L-07 수준별 문제 구성)
 *
 * 한 번 학습 = 단어 최대 10개
 *   1) 단어 카드로 익히기 (앞: 단어 / 뒤: 뜻·예문, 발음 듣기)
 *   2) 1라운드: 뜻 문제  3) 2라운드: 철자 문제  4) 결과
 *
 * 수준별 구성
 *   기초: 기초 단어 / 뜻 고르기 3지선다 / 철자는 글자 배열(첫 글자 힌트)
 *   기본: 기초+기본 단어 / 뜻 고르기 4지선다(영→한, 한→영 섞어서) / 철자는 글자 배열
 *   심화: 모든 단어 / 뜻 고르기 4지선다(영→한, 듣고 고르기 섞어서) / 철자는 직접 입력
 * ========================================================================= */
const Vocab = (() => {
  const SESSION_SIZE = 10;
  const cache = {}; // 단원별 단어 (한 번 받아 오면 다시 부르지 않음)

  const LEVELS = {
    '기초': { icon: '🌱', desc: '쉬운 단어부터! 보기 3개 중에 고르고, 첫 글자 힌트가 있어요.',
              allow: ['기초'], choices: 3, meaningModes: ['en2ko'], spelling: 'tiles', hint: true },
    '기본': { icon: '🌿', desc: '보기 4개! 뜻을 고르거나 영어 단어를 골라요.',
              allow: ['기초', '기본'], choices: 4, meaningModes: ['en2ko', 'ko2en'], spelling: 'tiles', hint: false },
    '심화': { icon: '🌳', desc: '발음만 듣고 뜻 고르기, 철자는 직접 써요!',
              allow: ['기초', '기본', '심화'], choices: 4, meaningModes: ['en2ko', 'listen'], spelling: 'type', hint: false },
  };

  async function load(unit) {
    if (!cache[unit]) cache[unit] = await Api.call('getWords', { unit });
    return cache[unit];
  }

  function shuffle(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  }

  const wordsFor = (all, level) => all.filter((w) => LEVELS[level].allow.indexOf(w.level) >= 0);

  /** 오답 보기: 같은 단원에서, 품사가 같은 단어를 먼저 고른다 */
  function distractors(word, all, n, key) {
    const others = shuffle(all.filter((w) => w.id !== word.id && w[key] !== word[key]));
    others.sort((a, b) => (b.pos === word.pos) - (a.pos === word.pos));
    const seen = {};
    return others.filter((w) => (seen[w[key]] ? false : (seen[w[key]] = true))).slice(0, n);
  }

  /** 문제 목록 만들기: 1라운드 뜻 → 2라운드 철자 */
  function buildQuiz(words, all, level) {
    const cfg = LEVELS[level];
    const meaning = shuffle(words).map((w, i) => {
      const mode = cfg.meaningModes[i % cfg.meaningModes.length];
      const key = mode === 'ko2en' ? 'word' : 'meaning';
      const options = shuffle([w].concat(distractors(w, all, cfg.choices - 1, key)));
      return { kind: 'meaning', mode, word: w, options, key };
    });
    const spelling = shuffle(words).map((w) => ({ kind: 'spelling', mode: cfg.spelling, hint: cfg.hint, word: w }));
    return meaning.concat(spelling);
  }

  const norm = (s) => String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

  return { LEVELS, SESSION_SIZE, load, shuffle, wordsFor, buildQuiz, norm };
})();

Object.assign(Screens, {
  /* ---------- 수준 고르기 ---------- */
  async vocabLevel(unit) {
    Screens.loading();
    let all;
    try { all = await Vocab.load(unit); }
    catch (e) { return Screens.error(e.message); }
    const unitName = unit === '0' ? '연습 단원' : unit + '단원';

    const tiles = Object.keys(Vocab.LEVELS).map((lv) => {
      const cfg = Vocab.LEVELS[lv];
      const n = Vocab.wordsFor(all, lv).length;
      return `<button type="button" class="tile level-tile" data-level="${lv}" ${n ? '' : 'disabled'}>
        <span class="big">${cfg.icon} ${lv}</span>
        <span class="small">${UI.esc(cfg.desc)}</span>
        <span class="small"><b>단어 ${n}개</b>${n > Vocab.SESSION_SIZE ? ` · 한 번에 ${Vocab.SESSION_SIZE}개씩` : ''}</span>
      </button>`;
    }).join('');

    UI.render(`
      ${UI.guide(`<b>${unitName}</b>을 골랐구나! 어떤 수준으로 도전해 볼까?`)}
      <div class="grid">${tiles}</div>
      <div class="actions"><button type="button" class="secondary" id="vBack">← 홈으로</button></div>`);
    document.querySelectorAll('[data-level]').forEach((b) => b.onclick = () => {
      const pool = Vocab.shuffle(Vocab.wordsFor(all, b.dataset.level)).slice(0, Vocab.SESSION_SIZE);
      Screens.vocabCards({ unit, unitName, level: b.dataset.level, all, words: pool });
    });
    UI.el('vBack').onclick = () => Router.go();
  },

  /* ---------- 단어 카드 ---------- */
  vocabCards(session) {
    const ws = session.words;
    let i = 0, flipped = false;

    const show = () => {
      const w = ws[i];
      const ex = w.example
        ? UI.esc(w.example).replace(new RegExp('\\b(' + w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\w*)', 'i'), '<mark class="hl">$1</mark>')
        : '';
      UI.render(`
        <div class="quiz-head">
          <span class="badge">${UI.esc(session.unitName)} · ${session.level} · 단어 카드</span>
          <span class="muted">${i + 1} / ${ws.length}</span>
        </div>
        <div class="progress" aria-hidden="true"><div style="width:${((i + 1) / ws.length) * 100}%"></div></div>
        <button type="button" class="flashcard ${flipped ? 'back' : ''}" id="card" aria-label="${flipped ? '앞면 보기' : '뒷면 보기'}">
          ${flipped
            ? `<span class="fc-word small" lang="en">${UI.esc(w.word)}</span>
               <span class="fc-meaning">${UI.esc(w.meaning)}</span>
               ${w.pos ? `<span class="badge">${UI.esc(w.pos)}</span>` : ''}
               ${ex ? `<span class="fc-example" lang="en">${ex}</span>` : ''}`
            : `<span class="fc-word" lang="en">${UI.esc(w.word)}</span>
               <span class="muted">눌러서 뜻 보기 👆</span>`}
        </button>
        <div class="actions" style="justify-content:center">
          <button type="button" class="secondary" id="cSpeak">🔊 단어 듣기</button>
          ${flipped && w.example ? '<button type="button" class="secondary" id="cSpeakEx">🔊 예문 듣기</button>' : ''}
        </div>
        <div class="actions" style="justify-content:space-between">
          <button type="button" class="secondary" id="cPrev" ${i === 0 ? 'disabled' : ''}>← 이전</button>
          ${i < ws.length - 1
            ? '<button type="button" id="cNext">다음 →</button>'
            : '<button type="button" id="cQuiz">🎮 퀴즈 시작!</button>'}
        </div>
        <div class="actions"><button type="button" class="link" id="cSkip">카드 건너뛰고 바로 퀴즈</button>
          <button type="button" class="link" id="cHome">그만하기</button></div>`);

      UI.el('card').onclick = () => { flipped = !flipped; show(); };
      UI.el('cSpeak').onclick = () => Speech.say(w.word);
      if (UI.el('cSpeakEx')) UI.el('cSpeakEx').onclick = () => Speech.say(w.example);
      UI.el('cPrev').onclick = () => { i--; flipped = false; show(); };
      if (UI.el('cNext')) UI.el('cNext').onclick = () => { i++; flipped = false; show(); };
      if (UI.el('cQuiz')) UI.el('cQuiz').onclick = () => Screens.vocabQuiz(session);
      UI.el('cSkip').onclick = () => Screens.vocabQuiz(session);
      UI.el('cHome').onclick = () => Router.go();
      if (!flipped) Speech.say(w.word); // 새 카드가 나오면 발음을 한 번 들려준다
    };
    show();
  },

  /* ---------- 퀴즈 ---------- */
  vocabQuiz(session) {
    const s = State.student;
    const qs = Vocab.buildQuiz(session.words, session.all, session.level);
    const results = {}; // 단어ID → { word, meaningOk, spellingOk }
    let idx = 0, score = 0, streak = 0;
    Music.start();

    const header = (q) => `
      <div class="quiz-head">
        <span class="badge">${q.kind === 'meaning' ? '1라운드 · 뜻' : '2라운드 · 철자'}</span>
        <span class="muted">${idx + 1} / ${qs.length} · 맞힌 문제 ${score}${streak >= 3 ? ` · 🔥 ${streak}연속` : ''}</span>
      </div>
      <div class="progress" aria-hidden="true"><div style="width:${(idx / qs.length) * 100}%"></div></div>`;

    const show = () => {
      const q = qs[idx];
      const w = q.word;
      if (q.kind === 'meaning') {
        const prompt = q.mode === 'ko2en'
          ? `<p class="q-inst">뜻에 알맞은 영어 단어를 고르세요.</p><p class="q-big">${UI.esc(w.meaning)}</p>`
          : q.mode === 'listen'
            ? `<p class="q-inst">발음을 듣고 알맞은 뜻을 고르세요.</p>
               <p class="q-big"><button type="button" class="secondary listen-btn" id="qListen">🔊 다시 듣기</button></p>`
            : `<p class="q-inst">알맞은 뜻을 고르세요.</p>
               <p class="q-big" lang="en">${UI.esc(w.word)} <button type="button" class="secondary mini" id="qListen" aria-label="발음 듣기">🔊</button></p>`;
        UI.render(`${header(q)}<div class="card quiz">${prompt}
          <div class="options">${q.options.map((o, k) => `<button type="button" class="opt" data-k="${k}" ${q.key === 'word' ? 'lang="en"' : ''}>${UI.esc(o[q.key])}</button>`).join('')}</div>
          <div id="feedback"></div></div>`);
        if (UI.el('qListen')) UI.el('qListen').onclick = () => Speech.say(w.word);
        if (q.mode === 'listen') Speech.say(w.word);
        document.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => judge(q.options[Number(b.dataset.k)].id === w.id, b));
        return;
      }

      // 철자
      const hintLine = `<p class="q-inst">뜻을 보고 영어 단어를 완성하세요.</p>
        <p class="q-big">${UI.esc(w.meaning)} <button type="button" class="secondary mini" id="qListen" aria-label="발음 듣기">🔊</button></p>`;
      if (q.mode === 'type') {
        UI.render(`${header(q)}<div class="card quiz">${hintLine}
          <p class="muted">${w.word.split(' ').map((part) => part.replace(/./g, '_ ').trim()).join(' / ')}
            (${w.word.replace(/ /g, '').length}글자${w.word.indexOf(' ') >= 0 ? `, ${w.word.split(' ').length}단어` : ''})</p>
          <form id="sForm" class="write" autocomplete="off">
            <input type="text" id="sInput" lang="en" autocapitalize="off" spellcheck="false" aria-label="영어 단어 쓰기">
            <button type="submit">확인</button></form>
          <div id="feedback"></div></div>`);
        UI.el('qListen').onclick = () => Speech.say(w.word);
        const input = UI.el('sInput');
        input.focus();
        UI.el('sForm').onsubmit = (e) => {
          e.preventDefault();
          if (input.value.trim()) judge(Vocab.norm(input.value) === Vocab.norm(w.word), null);
        };
        return;
      }

      // 글자 배열: 칸(slots)에 글자 조각(tiles)을 눌러 채운다. 띄어쓰기는 미리 비워 둔다.
      const chars = w.word.split('');
      const slots = chars.map((c) => (c === ' ' ? { space: true } : { want: c, tile: null }));
      const letterIdx = slots.map((sl, k) => (sl.space ? -1 : k)).filter((k) => k >= 0);
      const tiles = Vocab.shuffle(letterIdx.map((k) => ({ id: k, ch: chars[k] })));
      if (q.hint) { const first = letterIdx[0]; slots[first].tile = tiles.find((t) => t.id === first) || null; slots[first].fixed = true; }

      UI.render(`${header(q)}<div class="card quiz">${hintLine}
        <div class="slots" id="slots" lang="en"></div>
        <div class="order-words" id="tiles" lang="en"></div>
        <div class="actions"><button type="button" class="secondary" id="sBack">⌫ 지우기</button>
          <button type="button" class="secondary" id="sClear">처음부터</button></div>
        <div id="feedback"></div></div>`);
      UI.el('qListen').onclick = () => Speech.say(w.word);

      const used = () => slots.filter((sl) => sl.tile).map((sl) => sl.tile.id);
      const paint = () => {
        UI.el('slots').innerHTML = slots.map((sl, k) => sl.space
          ? '<span class="slot space"></span>'
          : `<button type="button" class="slot ${sl.fixed ? 'fixed' : ''}" data-s="${k}" ${sl.fixed ? 'disabled' : ''}>${sl.tile ? UI.esc(sl.tile.ch) : ''}</button>`).join('');
        const u = used();
        UI.el('tiles').innerHTML = tiles.map((t) =>
          `<button type="button" class="chip" data-t="${t.id}" ${u.indexOf(t.id) >= 0 ? 'disabled' : ''}>${UI.esc(t.ch)}</button>`).join('');
        document.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => {
          const slot = slots.find((sl) => !sl.space && !sl.tile);
          if (!slot) return;
          slot.tile = tiles.find((t) => t.id === Number(b.dataset.t));
          paint();
          if (!slots.some((sl) => !sl.space && !sl.tile)) {
            const typed = slots.map((sl) => (sl.space ? ' ' : sl.tile.ch)).join('');
            judge(Vocab.norm(typed) === Vocab.norm(w.word), null);
          }
        });
        document.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { slots[Number(b.dataset.s)].tile = null; paint(); });
      };
      UI.el('sBack').onclick = () => {
        const filled = slots.filter((sl) => sl.tile && !sl.fixed);
        if (filled.length) { filled[filled.length - 1].tile = null; paint(); }
      };
      UI.el('sClear').onclick = () => { slots.forEach((sl) => { if (!sl.fixed) sl.tile = null; }); paint(); };
      paint();
    };

    const judge = (ok, btn) => {
      const q = qs[idx];
      const w = q.word;
      document.querySelectorAll('.quiz button, .quiz input').forEach((el) => { el.disabled = true; });
      if (btn) btn.classList.add(ok ? 'right' : 'wrong');
      if (!ok && q.kind === 'meaning') {
        const right = document.querySelector(`[data-k="${q.options.findIndex((o) => o.id === w.id)}"]`);
        if (right) right.classList.add('right');
      }
      if (ok) { score++; streak++; } else streak = 0;

      const r = results[w.id] = results[w.id] || { word: w };
      r[q.kind + 'Ok'] = ok;
      if (!State.teacherPreview) {
        RecordQueue.add(s.id, [{ wordId: w.id, activity: q.kind === 'meaning' ? 'meaning' : 'spelling', correct: ok }]);
      }

      Speech.say(w.word);
      UI.el('feedback').innerHTML = `
        ${UI.msg(ok ? 'ok' : 'bad', ok ? (streak >= 3 ? `정답! 🔥 ${streak}연속!` : '정답이에요! 🎉') : '아쉬워요!',
                 `${w.word} = ${w.meaning}`)}
        <div class="actions"><button type="button" id="fbNext">${idx + 1 < qs.length ? '다음 →' : '결과 보기'}</button></div>`;
      const next = () => { idx++; if (idx < qs.length) show(); else result(); };
      UI.el('fbNext').onclick = next;
      UI.el('fbNext').focus();
    };

    const result = () => {
      const list = Object.keys(results).map((k) => results[k]);
      const wrong = list.filter((r) => r.meaningOk === false || r.spellingOk === false);
      const lv = State.previewLevel || Avatar.levelFor(s.points).level;
      const pct = Math.round((score / qs.length) * 100);
      RecordQueue.flush();

      UI.render(`
        <div class="card game-demo">
          <span class="badge">${UI.esc(session.unitName)} · ${session.level}</span>
          <div class="pic">${Avatar.svg({ type: s.avatar, level: lv })}</div>
          <h1>${score} / ${qs.length} <span class="muted">(${pct}%)</span></h1>
          <p class="lead">${wrong.length === 0 ? '모든 단어를 완벽하게 맞혔어요! ⭐' : `틀린 단어 ${wrong.length}개를 한 번 더 연습해 볼까요?`}</p>
        </div>
        ${wrong.length ? `<div class="card">
          <h2>다시 볼 단어</h2>
          <ul class="wordlist">${wrong.map((r) => `
            <li><button type="button" class="secondary mini" data-say="${UI.esc(r.word.word)}" aria-label="${UI.esc(r.word.word)} 발음 듣기">🔊</button>
              <b lang="en">${UI.esc(r.word.word)}</b> ${UI.esc(r.word.meaning)}
              <span class="muted">${r.meaningOk === false ? '뜻 ✕' : ''} ${r.spellingOk === false ? '철자 ✕' : ''}</span></li>`).join('')}
          </ul>
          <p class="muted">틀린 단어는 5단계에서 "나의 오답 단어장"에 자동으로 모이고, 다음 학습 때 먼저 나오게 됩니다.</p>
        </div>` : ''}
        <div class="actions" style="justify-content:center">
          ${wrong.length ? '<button type="button" id="rWrong">틀린 단어만 다시</button>' : ''}
          <button type="button" class="${wrong.length ? 'secondary' : ''}" id="rAgain">새 단어로 계속</button>
          <button type="button" class="secondary" id="rHome">홈으로</button>
        </div>`);

      document.querySelectorAll('[data-say]').forEach((b) => b.onclick = () => Speech.say(b.dataset.say));
      if (UI.el('rWrong')) UI.el('rWrong').onclick = () =>
        Screens.vocabQuiz(Object.assign({}, session, { words: wrong.map((r) => r.word) }));
      UI.el('rAgain').onclick = () => {
        const pool = Vocab.wordsFor(session.all, session.level);
        const seen = session.words.map((x) => x.id);
        const fresh = Vocab.shuffle(pool.filter((x) => seen.indexOf(x.id) < 0));
        const words = fresh.concat(Vocab.shuffle(pool.filter((x) => seen.indexOf(x.id) >= 0))).slice(0, Vocab.SESSION_SIZE);
        Music.stop();
        Screens.vocabCards(Object.assign({}, session, { words }));
      };
      UI.el('rHome').onclick = () => Router.go();
    };

    show();
  },
});
