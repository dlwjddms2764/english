'use strict';

/* =========================================================================
 * 학생이 키우는 캐릭터 (G-03 캐릭터 키우기의 바탕)
 *
 * 그림 파일 없이 코드(SVG)로 그린다. 머리·옷·모자·지팡이 등을 부품으로 나눠,
 * 레벨이 오를 때마다 부품이 하나씩 바뀌거나 추가된다.
 *   Avatar.svg({ type: 'star' | 'bolt', level: 1~5 })  → SVG 문자열
 *   Avatar.levelFor(points)                            → 레벨 정보
 * ========================================================================= */
const Avatar = (() => {
  /** 레벨표. min = 그 레벨이 되는 데 필요한 포인트 */
  const LEVELS = [
    { level: 1, min: 0,    title: '새싹 탐험가',  unlock: '기본 옷' },
    { level: 2, min: 100,  title: '꼬마 탐험가',  unlock: '모자' },
    { level: 3, min: 300,  title: '마법 탐험가',  unlock: '별 지팡이' },
    { level: 4, min: 600,  title: '멋쟁이 탐험가', unlock: '블랙 스타일 옷과 부츠' },
    { level: 5, min: 1000, title: '단어 마스터',  unlock: '반짝이는 빛과 금색 리본' },
  ];

  /** 고를 수 있는 캐릭터 */
  const TYPES = {
    star: { name: '별빛이', hair: '#4a3428', hairDark: '#36251c', long: true,  hat: 'beret' },
    bolt: { name: '번개',   hair: '#2f2a2a', hairDark: '#1f1b1b', long: false, hat: 'cap' },
  };

  const SKIN = '#ffe2cf';
  const SKIN_SHADE = '#f6c9ae';

  function levelFor(points) {
    const p = Math.max(0, Number(points) || 0);
    let cur = LEVELS[0];
    LEVELS.forEach((l) => { if (p >= l.min) cur = l; });
    const next = LEVELS.find((l) => l.min > p) || null;
    const progress = next ? (p - cur.min) / (next.min - cur.min) : 1;
    return Object.assign({}, cur, { points: p, next, progress });
  }

  /** 꼭짓점 n개 별 모양 좌표 */
  function star(cx, cy, r, inner, n) {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const rad = (Math.PI / n) * i - Math.PI / 2;
      const rr = i % 2 === 0 ? r : inner;
      pts.push((cx + rr * Math.cos(rad)).toFixed(1) + ',' + (cy + rr * Math.sin(rad)).toFixed(1));
    }
    return pts.join(' ');
  }

  function svg(opts) {
    const t = TYPES[opts.type] || TYPES.star;
    const lv = Math.min(5, Math.max(1, Number(opts.level) || 1));
    const hasHat = lv >= 2, hasWand = lv >= 3, chic = lv >= 4, shiny = lv >= 5;
    const p = [];

    // ---- 바닥 그림자, 반짝이(5레벨)
    p.push('<ellipse cx="100" cy="306" rx="52" ry="8" fill="rgba(0,0,0,.12)"/>');
    if (shiny) {
      p.push('<circle cx="100" cy="170" r="98" fill="url(#avGlow)"/>');
      [[30, 60, 9], [172, 150, 7], [26, 200, 6], [168, 250, 8], [44, 268, 5]].forEach(([x, y, r], i) =>
        p.push(`<polygon class="av-spark" style="animation-delay:${i * 0.35}s" points="${star(x, y, r, r * 0.35, 4)}" fill="#ffe27a"/>`));
    }

    // ---- 뒷머리
    if (t.long) {
      p.push(`<path d="M47 96 Q44 36 100 36 Q156 36 153 96 L160 190 Q156 212 138 206 Q140 180 132 150 L68 150 Q60 180 62 206 Q44 212 40 190 Z" fill="${t.hair}"/>`);
    }

    // ---- 다리와 신발
    p.push(`<rect x="81" y="222" width="15" height="64" rx="7" fill="${SKIN}"/>`);
    p.push(`<rect x="104" y="222" width="15" height="64" rx="7" fill="${SKIN}"/>`);
    if (chic) {
      [77, 101].forEach((x) => {
        p.push(`<rect x="${x}" y="254" width="23" height="40" rx="6" fill="#26262c"/>`);
        p.push(`<rect x="${x - 2}" y="290" width="27" height="9" rx="3" fill="#111114"/>`);
        p.push(`<path d="M${x + 7} 262 h9 M${x + 7} 269 h9 M${x + 7} 276 h9" stroke="#d9d9e3" stroke-width="1.6"/>`);
      });
    } else {
      p.push('<rect x="77" y="281" width="22" height="13" rx="6" fill="#ff8fab"/>');
      p.push('<rect x="101" y="281" width="22" height="13" rx="6" fill="#ff8fab"/>');
    }

    // ---- 옷 (아래)
    if (chic) {
      p.push('<path d="M66 206 L134 206 L138 236 L104 236 L100 226 L96 236 L62 236 Z" fill="#2b2b31"/>');
      p.push('<path d="M76 214 h14 M110 214 h14" stroke="#9a9aa8" stroke-width="2"/>');
      p.push('<rect x="64" y="204" width="72" height="6" rx="2" fill="#18181c"/>');
    } else if (t.long) {
      p.push('<path d="M66 206 L134 206 L148 244 Q100 252 52 244 Z" fill="#ffafcc"/>');
      p.push('<path d="M60 240 Q100 248 140 240" stroke="#ff8fab" stroke-width="3" fill="none"/>');
    } else {
      p.push('<path d="M66 206 L134 206 L138 238 L104 238 L100 226 L96 238 L62 238 Z" fill="#3d5a80"/>');
    }

    // ---- 옷 (위)
    if (chic) {
      p.push('<path d="M68 154 Q100 162 132 154 L133 208 L67 208 Z" fill="#1e1e24"/>');
    } else {
      p.push(`<path d="M68 154 Q100 146 132 154 L135 210 L65 210 Z" fill="${t.long ? '#a2d2ff' : '#8ecae6'}"/>`);
      p.push('<path d="M88 152 Q100 162 112 152" stroke="#fff" stroke-width="3" fill="none"/>');
    }

    // ---- 팔 (왼쪽은 허리에 손, 오른쪽은 지팡이가 있으면 위로)
    const armL = 'M70 160 Q56 186 66 210';
    const armR = hasWand ? 'M130 160 Q148 140 150 116' : 'M130 160 Q144 186 136 210';
    p.push(`<path d="${armL}" stroke="${SKIN}" stroke-width="13" stroke-linecap="round" fill="none"/>`);
    p.push(`<path d="${armR}" stroke="${SKIN}" stroke-width="13" stroke-linecap="round" fill="none"/>`);
    if (chic) { // 비치는 검은 소매
      p.push(`<path d="${armL}" stroke="rgba(30,30,36,.6)" stroke-width="14" stroke-linecap="round" fill="none"/>`);
      p.push(`<path d="${armR}" stroke="rgba(30,30,36,.6)" stroke-width="14" stroke-linecap="round" fill="none"/>`);
    } else { // 반소매
      p.push(`<path d="M70 160 Q64 172 63 178" stroke="${t.long ? '#a2d2ff' : '#8ecae6'}" stroke-width="15" stroke-linecap="round" fill="none"/>`);
      p.push(`<path d="${hasWand ? 'M130 160 Q137 152 141 147' : 'M130 160 Q136 172 137 178'}" stroke="${t.long ? '#a2d2ff' : '#8ecae6'}" stroke-width="15" stroke-linecap="round" fill="none"/>`);
    }
    p.push(`<circle cx="66" cy="211" r="7.5" fill="${SKIN}"/>`);
    p.push(`<circle cx="${hasWand ? 150 : 136}" cy="${hasWand ? 113 : 211}" r="7.5" fill="${SKIN}"/>`);

    // ---- 별 지팡이 (손 뒤에서 위로)
    if (hasWand) {
      p.push('<line x1="146" y1="128" x2="164" y2="62" stroke="#dcdce8" stroke-width="4.5" stroke-linecap="round"/>');
      p.push('<circle cx="166" cy="54" r="22" fill="rgba(255,236,150,.35)"/>');
      p.push(`<polygon points="${star(166, 54, 15, 6.5, 5)}" fill="#fff6c2" stroke="#f2c230" stroke-width="2" stroke-linejoin="round"/>`);
      p.push(`<circle cx="${hasWand ? 150 : 136}" cy="113" r="7.5" fill="${SKIN}"/>`);
    }

    // ---- 목과 얼굴
    p.push(`<rect x="92" y="136" width="16" height="20" rx="6" fill="${SKIN_SHADE}"/>`);
    p.push(`<circle cx="100" cy="92" r="50" fill="${SKIN}"/>`);

    // 눈 (5레벨은 윙크)
    p.push('<ellipse cx="81" cy="101" rx="6.5" ry="8.5" fill="#2b1d16"/><circle cx="83.5" cy="97.5" r="2.4" fill="#fff"/>');
    p.push('<path d="M73 93 Q80 88 88 92" stroke="#2b1d16" stroke-width="2" fill="none" stroke-linecap="round"/>');
    if (shiny) {
      p.push('<path d="M111 102 Q119 95 127 102" stroke="#2b1d16" stroke-width="3" fill="none" stroke-linecap="round"/>');
    } else {
      p.push('<ellipse cx="119" cy="101" rx="6.5" ry="8.5" fill="#2b1d16"/><circle cx="121.5" cy="97.5" r="2.4" fill="#fff"/>');
      p.push('<path d="M112 92 Q120 88 127 93" stroke="#2b1d16" stroke-width="2" fill="none" stroke-linecap="round"/>');
    }
    p.push('<ellipse cx="71" cy="114" rx="8" ry="4.5" fill="#ff9eb5" opacity=".55"/><ellipse cx="129" cy="114" rx="8" ry="4.5" fill="#ff9eb5" opacity=".55"/>');
    p.push(chic
      ? '<path d="M92 117 Q100 126 108 117 Q100 121 92 117 Z" fill="#e05780"/>'
      : '<path d="M92 117 Q100 125 108 117" stroke="#c2546a" stroke-width="2.6" fill="none" stroke-linecap="round"/>');

    // ---- 앞머리
    if (t.long) {
      p.push(`<path d="M50 96 Q48 44 100 40 Q152 44 150 96 Q144 72 124 64 Q114 80 92 70 Q74 82 62 70 Q54 80 50 96 Z" fill="${t.hair}"/>`);
      // 땋은 머리
      [124, 139, 154, 169, 184].forEach((y, i) =>
        p.push(`<ellipse cx="${55 - i * 0.6}" cy="${y}" rx="7.5" ry="8.5" fill="${i % 2 ? t.hair : t.hairDark}"/>`));
      p.push('<circle cx="52" cy="195" r="4" fill="#ff8fab"/>');
    } else {
      p.push(`<path d="M48 94 Q44 40 100 38 Q156 40 152 94 Q146 70 132 62 L126 76 L114 60 L104 76 L92 60 L82 76 L70 62 Q56 72 48 94 Z" fill="${t.hair}"/>`);
    }

    // ---- 모자
    if (hasHat) {
      if (t.hat === 'beret') {
        p.push('<g transform="rotate(-10 104 50)">');
        p.push('<ellipse cx="104" cy="50" rx="56" ry="21" fill="#f4a6c0"/>');
        p.push('<ellipse cx="104" cy="58" rx="46" ry="8" fill="#e98aaa"/>');
        p.push('<circle cx="104" cy="30" r="4.5" fill="#e98aaa"/>');
        if (shiny) p.push('<path d="M128 52 l12 -7 v14 Z M128 52 l-12 -7 v14 Z" fill="#e8b84a"/><circle cx="128" cy="52" r="3.5" fill="#d49b2c"/>');
        p.push('</g>');
      } else {
        p.push('<path d="M52 72 Q54 30 100 28 Q146 30 148 72 Z" fill="#4361ee"/>');
        p.push('<path d="M98 70 Q140 62 172 74 Q142 84 98 76 Z" fill="#3a0ca3"/>');
        p.push('<circle cx="100" cy="30" r="4" fill="#3a0ca3"/>');
        if (shiny) p.push(`<polygon points="${star(100, 52, 9, 4, 5)}" fill="#ffd60a"/>`);
      }
    }

    const defs = shiny
      ? '<defs><radialGradient id="avGlow"><stop offset="0" stop-color="#fff6c2" stop-opacity=".9"/><stop offset="1" stop-color="#fff6c2" stop-opacity="0"/></radialGradient></defs>'
      : '';
    return `<svg class="avatar" viewBox="0 0 200 320" role="img" aria-label="${t.name} 캐릭터 레벨 ${lv}">${defs}${p.join('')}</svg>`;
  }

  return { LEVELS, TYPES, levelFor, svg };
})();
