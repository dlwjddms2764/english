'use strict';

/* =========================================================================
 * 문법 연습 (Lesson 1~8, 항목당 6문제)
 * 문제는 grammar-data.js에 있다. 단원별 문법 항목은 비상교육 연습문제를 참고했고,
 * 문장은 모두 새로 만든 것이다. (PRD 8장)
 *
 * 문제 유형
 *   choice  보기 고르기          { options, answer(번호) }
 *   ox      어법 O/X            { answer(true/false), fix(고친 말) }
 *   write   빈칸 쓰기            { answers(정답 여러 개 허용) }
 *   order   단어 배열            { words(정답 순서) }
 * 문장의 **굵게**는 밑줄 친 부분, ___는 빈칸이다.
 * ========================================================================= */
const Grammar = (() => {
  const BEST_KEY = 'vocab_grammar_best_v1';
  const byId = {};
  (window.GRAMMAR || []).forEach((p) => { byId[p.id] = p; });

  const best = () => { try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch (e) { return {}; } };
  function saveBest(pointId, score) {
    const b = best();
    if (!b[pointId] || score > b[pointId]) { b[pointId] = score; try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch (e) {} }
  }

  /** 문장 표시: **밑줄** → 강조, ___ → 빈칸 */
  function fmt(text) {
    return UI.esc(text || '')
      .replace(/\*\*(.+?)\*\*/g, '<mark class="hl">$1</mark>')
      .replace(/___/g, '<span class="blank" aria-label="빈칸">&nbsp;</span>');
  }

  const strip = (t) => (t || '').replace(/\*\*/g, '');
  const norm = (s) => String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

  /** 정답이 들어간 완성 문장 (발음 듣기용) */
  function fullSentence(q) {
    if (q.type === 'order') return q.words.join(' ');
    if (q.type === 'write') return strip(q.text).replace('___', q.answers[0]);
    if (q.type === 'ox') return q.answer ? strip(q.text) : q.text.replace(/\*\*(.+?)\*\*/, q.fix);
    const opt = q.options[q.answer];
    if (q.text.includes('___')) return strip(q.text).replace('___', opt);
    return /[A-Za-z]/.test(opt) ? opt : strip(q.text);
  }

  function correctText(q) {
    if (q.type === 'choice') return q.options[q.answer];
    if (q.type === 'ox') return q.answer ? 'O' : `X → ${q.fix}`;
    if (q.type === 'write') return q.answers.join(' / ');
    return q.words.join(' ');
  }

  function shuffle(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  }

  return { list: () => window.GRAMMAR || [], get: (id) => byId[id], best, saveBest, fmt, norm, fullSentence, correctText, shuffle };
})();

Object.assign(Screens, {
  /* ---------- 문법 항목 고르기 ---------- */
  grammarList() {
    const best = Grammar.best();
    const lessons = {};
    Grammar.list().forEach((p) => { (lessons[p.lesson] = lessons[p.lesson] || []).push(p); });
    const html = Object.keys(lessons).map((l) => `
      <h2 style="margin:18px 0 8px">Lesson ${l}</h2>
      <div class="grid">${lessons[l].map((p) => `
        <button type="button" class="tile" data-point="${p.id}">
          <span class="big" style="font-size:19px">${UI.esc(p.title)}</span>
          <span class="small">${best[p.id] != null ? `최고 기록 ${best[p.id]} / ${p.questions.length} ${best[p.id] === p.questions.length ? '⭐' : ''}` : '아직 안 풀었어요'}</span>
        </button>`).join('')}</div>`).join('');

    UI.render(`
      ${UI.guide('문법도 게임처럼! 배우고 싶은 문법을 골라 봐. 먼저 핵심 정리를 보고 6문제를 풀어. 📝')}
      ${html}
      <div class="actions"><button type="button" class="secondary" id="gBack">← 홈으로</button></div>`);
    document.querySelectorAll('[data-point]').forEach((b) => b.onclick = () => Screens.grammarConcept(b.dataset.point));
    UI.el('gBack').onclick = () => Router.go();
  },

  /* ---------- 핵심 정리 ---------- */
  grammarConcept(pointId) {
    const p = Grammar.get(pointId);
    UI.render(`
      <div class="card">
        <span class="badge">Lesson ${p.lesson} · POINT ${p.point}</span>
        <h1 style="margin-top:8px">${UI.esc(p.title)}</h1>
        <ul class="summary">${p.summary.map((s) => `<li>${UI.esc(s)}</li>`).join('')}</ul>
        <div class="actions">
          <button type="button" id="gStart">🎮 문제 풀기 (${p.questions.length}문제)</button>
          <button type="button" class="secondary" id="gList">다른 문법 고르기</button>
        </div>
      </div>`);
    UI.el('gStart').onclick = () => Screens.grammarQuiz(pointId);
    UI.el('gList').onclick = () => { Music.stop(); Screens.grammarList(); };
  },

  /* ---------- 문제 풀기 ---------- */
  grammarQuiz(pointId) {
    const p = Grammar.get(pointId);
    const s = State.student;
    const qs = p.questions;
    let idx = 0, score = 0;
    Music.start();

    const show = () => {
      const q = qs[idx];
      // 보기는 섞어서 보여 준다 (choice)
      const opts = q.type === 'choice' ? Grammar.shuffle(q.options.map((o, i) => ({ o, i }))) : null;
      let body = '';
      if (q.type === 'choice') {
        body = `<div class="options">${opts.map((x) => `<button type="button" class="opt" data-i="${x.i}">${Grammar.fmt(x.o)}</button>`).join('')}</div>`;
      } else if (q.type === 'ox') {
        body = `<div class="options ox"><button type="button" class="opt" data-ox="1">⭕ O<span class="sr"> 맞다</span></button>
                <button type="button" class="opt" data-ox="0">❌ X<span class="sr"> 틀리다</span></button></div>`;
      } else if (q.type === 'write') {
        body = `<form id="wForm" class="write" autocomplete="off">
                  <input type="text" id="wInput" autocapitalize="off" spellcheck="false" aria-label="정답 쓰기" placeholder="여기에 쓰세요">
                  <button type="submit">확인</button></form>`;
      } else {
        body = `<div class="order-answer" id="oAnswer" aria-label="내가 만든 문장"></div>
                <div class="order-words" id="oWords">${Grammar.shuffle(q.words.map((w, i) => ({ w, i })))
                  .map((x) => `<button type="button" class="chip" data-w="${x.i}">${UI.esc(x.w)}</button>`).join('')}</div>
                <div class="actions"><button type="button" id="oCheck" disabled>확인</button>
                <button type="button" class="secondary" id="oReset">다시 놓기</button></div>`;
      }

      UI.render(`
        <div class="quiz-head">
          <span class="badge">${UI.esc(p.title)}</span>
          <span class="muted">${idx + 1} / ${qs.length} · 맞힌 문제 ${score}</span>
        </div>
        <div class="progress" aria-hidden="true"><div style="width:${(idx / qs.length) * 100}%"></div></div>
        <div class="card quiz">
          <p class="q-inst">${UI.esc(q.q)}</p>
          ${q.ko ? `<p class="q-ko">${UI.esc(q.ko)}</p>` : ''}
          ${q.text ? `<p class="q-text" lang="en">${Grammar.fmt(q.text)}</p>` : ''}
          ${body}
          <div id="feedback"></div>
        </div>`);

      if (q.type === 'choice') document.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => judge(Number(b.dataset.i) === q.answer, b));
      if (q.type === 'ox') document.querySelectorAll('[data-ox]').forEach((b) => b.onclick = () => judge((b.dataset.ox === '1') === q.answer, b));
      if (q.type === 'write') {
        const input = UI.el('wInput');
        input.focus();
        UI.el('wForm').onsubmit = (e) => {
          e.preventDefault();
          if (!input.value.trim()) return;
          judge(q.answers.some((a) => Grammar.norm(a) === Grammar.norm(input.value)), null);
        };
      }
      if (q.type === 'order') {
        const picked = [];
        const ans = UI.el('oAnswer');
        const paint = () => {
          ans.innerHTML = picked.map((i, k) => `<button type="button" class="chip on" data-k="${k}">${UI.esc(q.words[i])}</button>`).join('') || '<span class="muted">아래 단어를 순서대로 누르세요</span>';
          document.querySelectorAll('[data-w]').forEach((b) => { b.disabled = picked.indexOf(Number(b.dataset.w)) >= 0; });
          ans.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { picked.splice(Number(b.dataset.k), 1); paint(); });
          UI.el('oCheck').disabled = picked.length !== q.words.length;
        };
        document.querySelectorAll('[data-w]').forEach((b) => b.onclick = () => { picked.push(Number(b.dataset.w)); paint(); });
        UI.el('oReset').onclick = () => { picked.length = 0; paint(); };
        UI.el('oCheck').onclick = () => judge(picked.map((i) => q.words[i]).join(' ') === q.words.join(' '), null);
        paint();
      }
    };

    const judge = (ok, btn) => {
      const q = qs[idx];
      // 더 못 누르게 잠그기
      document.querySelectorAll('.quiz button, .quiz input').forEach((el) => { el.disabled = true; });
      if (btn) btn.classList.add(ok ? 'right' : 'wrong');
      if (ok) score++;
      if (!State.teacherPreview) RecordQueue.add(s.id, [{ wordId: q.id, activity: 'grammar', correct: ok }]);

      UI.el('feedback').innerHTML = `
        ${UI.msg(ok ? 'ok' : 'bad', ok ? '정답이에요! 🎉' : '아쉬워요!', ok ? '' : '정답: ' + Grammar.correctText(q))}
        <p class="explain">💡 ${UI.esc(q.explain)}</p>
        <p class="q-text small" lang="en">${UI.esc(Grammar.fullSentence(q))}</p>
        <div class="actions">
          <button type="button" class="secondary" id="fbSpeak">🔊 문장 듣기</button>
          <button type="button" id="fbNext">${idx + 1 < qs.length ? '다음 문제 →' : '결과 보기'}</button>
        </div>`;
      UI.el('fbSpeak').onclick = () => Speech.say(Grammar.fullSentence(q));
      UI.el('fbNext').onclick = () => { idx++; if (idx < qs.length) show(); else result(); };
      UI.el('fbNext').focus();
    };

    const result = () => {
      Grammar.saveBest(p.id, score);
      const perfect = score === qs.length;
      const lv = State.previewLevel || Avatar.levelFor(s.points).level;
      UI.render(`
        <div class="card game-demo">
          <span class="badge">${UI.esc(p.title)}</span>
          <div class="pic">${Avatar.svg({ type: s.avatar, level: lv })}</div>
          <h1>${score} / ${qs.length}</h1>
          <p class="lead">${perfect ? '완벽해요! 모두 맞혔어요! ⭐' : score >= qs.length / 2 ? '잘했어요! 틀린 문제를 한 번 더 풀어 볼까요?' : '괜찮아요. 핵심 정리를 다시 보고 도전해 봐요!'}</p>
          <div class="actions" style="justify-content:center">
            <button type="button" id="rAgain">다시 풀기</button>
            <button type="button" class="secondary" id="rConcept">핵심 정리 보기</button>
            <button type="button" class="secondary" id="rList">다른 문법 고르기</button>
          </div>
        </div>`);
      UI.el('rAgain').onclick = () => Screens.grammarQuiz(p.id);
      UI.el('rConcept').onclick = () => { Music.stop(); Screens.grammarConcept(p.id); };
      UI.el('rList').onclick = () => { Music.stop(); Screens.grammarList(); };
      RecordQueue.flush();
    };

    show();
  },
});
