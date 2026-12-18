'use strict';

/* =========================================================================
 * 게임 배경음악과 볼륨 조절
 *   Music.start()      게임 화면에 들어갈 때 (서서히 커지며 시작)
 *   Music.stop()       게임 화면에서 나갈 때 (서서히 작아지며 멈춤)
 *   Music.duck(true)   단어 발음을 들려주는 동안 음악을 작게
 *   MusicControl.mount(요소)  위쪽 막대의 🔊 버튼과 볼륨 창
 * 볼륨과 음소거 여부는 기기에 기억한다.
 * ========================================================================= */
const Music = (() => {
  const SRC = 'audio/game-bgm.mp3';
  const KEY = 'vocab_sound_v1';
  const DUCK_RATIO = 0.25;   // 발음 재생 중에는 원래 볼륨의 25%
  const FADE_MS = 600;

  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  const state = {
    volume: typeof saved.volume === 'number' ? saved.volume : 0.4,
    muted: !!saved.muted,
    wanted: false,     // 게임 화면이라 음악이 나와야 하는 상태인지
    ducked: false,
  };
  const listeners = [];
  let audio = null;
  let fadeTimer = null;

  function el() {
    if (!audio) {
      audio = new Audio(SRC);   // 처음 게임을 시작할 때 내려받는다 (약 4MB)
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
    }
    return audio;
  }

  const target = () => (state.muted ? 0 : state.volume * (state.ducked ? DUCK_RATIO : 1));

  function fadeTo(vol, ms, done) {
    const a = el();
    clearInterval(fadeTimer);
    const from = a.volume;
    const steps = Math.max(1, Math.round(ms / 30));
    let i = 0;
    fadeTimer = setInterval(() => {
      i++;
      a.volume = Math.min(1, Math.max(0, from + (vol - from) * (i / steps)));
      if (i >= steps) { clearInterval(fadeTimer); if (done) done(); }
    }, 30);
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ volume: state.volume, muted: state.muted })); } catch (e) {}
    listeners.forEach((fn) => fn(getState()));
  }

  function play() {
    if (!state.wanted || state.muted || document.visibilityState === 'hidden') return;
    const a = el();
    const p = a.play();
    if (p && p.catch) {
      // 브라우저는 화면을 한 번 누르기 전에는 소리를 막는다 → 다음 터치 때 다시 시도
      p.catch(() => document.addEventListener('pointerdown', play, { once: true }));
    }
    fadeTo(target(), FADE_MS);
  }

  function start() {
    state.wanted = true;
    play();
  }

  function stop() {
    state.wanted = false;
    if (!audio || audio.paused) return;
    fadeTo(0, FADE_MS, () => audio.pause());
  }

  function setVolume(v) {
    state.volume = Math.min(1, Math.max(0, Number(v) || 0));
    if (state.volume > 0 && state.muted) state.muted = false;
    save();
    if (audio && !audio.paused) { clearInterval(fadeTimer); audio.volume = target(); }
    else play();
  }

  function setMuted(m) {
    state.muted = !!m;
    save();
    if (state.muted) { if (audio && !audio.paused) fadeTo(0, 200, () => audio.pause()); }
    else play();
  }

  function duck(on) {
    state.ducked = !!on;
    if (audio && !audio.paused) fadeTo(target(), 250);
  }

  function getState() {
    return { volume: state.volume, muted: state.muted, playing: !!audio && !audio.paused && state.wanted };
  }

  // 다른 탭으로 가거나 화면이 꺼지면 멈추고, 돌아오면 다시
  document.addEventListener('visibilitychange', () => {
    if (!audio) return;
    if (document.visibilityState === 'hidden') audio.pause();
    else play();
  });

  return { start, stop, setVolume, setMuted, duck, getState, onChange: (fn) => listeners.push(fn) };
})();

/** 위쪽 막대의 🔊 버튼과 볼륨 창 */
const MusicControl = {
  mount(host) {
    host.innerHTML = `
      <button type="button" class="sound-btn" id="soundBtn" aria-haspopup="true" aria-expanded="false" aria-controls="soundPanel"></button>
      <div class="sound-panel hidden" id="soundPanel" role="dialog" aria-label="음악 볼륨">
        <div class="sound-title">🎵 게임 음악</div>
        <div class="sound-row">
          <span aria-hidden="true">🔈</span>
          <input type="range" id="soundRange" min="0" max="100" step="5" aria-label="음악 볼륨">
          <span aria-hidden="true">🔊</span>
          <b id="soundValue" class="sound-value"></b>
        </div>
        <div class="sound-row">
          <button type="button" class="secondary" id="soundMute"></button>
          <button type="button" class="secondary" id="soundTry"></button>
        </div>
        <p class="muted">게임을 할 때만 음악이 나옵니다.</p>
      </div>`;

    const btn = host.querySelector('#soundBtn');
    const panel = host.querySelector('#soundPanel');
    const range = host.querySelector('#soundRange');
    const value = host.querySelector('#soundValue');
    const mute = host.querySelector('#soundMute');
    const tryBtn = host.querySelector('#soundTry');
    let trying = false;

    const paint = (s) => {
      const pct = Math.round(s.volume * 100);
      btn.textContent = s.muted || pct === 0 ? '🔇' : pct < 50 ? '🔉' : '🔊';
      btn.setAttribute('aria-label', s.muted ? '음악 꺼짐, 볼륨 조절 열기' : `음악 볼륨 ${pct}%, 볼륨 조절 열기`);
      range.value = pct;
      value.textContent = s.muted ? '꺼짐' : pct + '%';
      mute.textContent = s.muted ? '🔊 음악 켜기' : '🔇 음악 끄기';
      tryBtn.textContent = trying ? '⏹ 그만 듣기' : '▶ 미리 듣기';
      tryBtn.hidden = s.playing && !trying; // 게임 중에는 이미 음악이 나오므로 숨긴다
    };

    const close = () => {
      panel.classList.add('hidden');
      btn.setAttribute('aria-expanded', 'false');
      if (trying) { trying = false; Music.stop(); paint(Music.getState()); }
    };

    btn.onclick = (e) => {
      e.stopPropagation();
      const open = panel.classList.toggle('hidden') === false;
      btn.setAttribute('aria-expanded', String(open));
      if (open) paint(Music.getState()); else close();
    };
    panel.onclick = (e) => e.stopPropagation();
    document.addEventListener('click', () => { if (!panel.classList.contains('hidden')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

    range.oninput = () => Music.setVolume(range.value / 100);
    mute.onclick = () => Music.setMuted(!Music.getState().muted);
    tryBtn.onclick = () => {
      trying = !trying;
      if (trying) { if (Music.getState().muted) Music.setMuted(false); Music.start(); } else Music.stop();
      paint(Music.getState());
    };

    Music.onChange(paint);
    paint(Music.getState());
  },
};
