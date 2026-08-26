/* ============================================================
   comic-kit.js — parametric SVG parts for the "Just f*cking AI it." studio
   Every part is a pure function returning an SVG markup string drawn in
   LOCAL coordinates. The studio places each element with a transform.
   ============================================================ */
export const CC = (() => {
  const DEFAULT_PALETTE = {
    bg:   '#EFE9DA',
    ink:  '#1a1a1a',
    red:  '#C73E22',
    green:'#5B8A72',
    gold: '#C9A84C',
    teal: '#4A8B8C',
    white:'#FFFFFF',
  };
  let PALETTE = { ...DEFAULT_PALETTE };
  function setPalette(next = {}) { PALETTE = { ...DEFAULT_PALETTE, ...next }; }
  const SHIRTS = ['#C73E22', '#5B8A72', '#C9A84C', '#1a1a1a', '#4A8B8C', '#EFE9DA'];
  const HAIRS = ['flat', 'spiky', 'side', 'none'];
  const EXPRESSIONS = ['neutral','smug','happy','sad','worried','surprised','glasses','zen','dead'];
  const ARMS = ['down','raised','point','facepalm','rub'];

  /* ---------- text measuring (for auto-size bubbles) ---------- */
  const _mc = document.createElement('canvas').getContext('2d');
  function measure(text, font) { _mc.font = font; return _mc.measureText(text).width; }

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ============================================================
     INLINE RICH TEXT
     Lightweight markup parsed into styled <tspan> runs:
       **bold**   *italic*   ~~strike~~   __underline__
     Combine by nesting, e.g. **~~gone~~**.
     ============================================================ */
  function parseInline(text) {
    const T = String(text == null ? '' : text);
    const runs = [];
    let b = false, i = false, st = false, u = false, buf = '';
    const flush = () => { if (buf) { runs.push({ t: buf, b, i, s: st, u }); buf = ''; } };
    // a delimiter only formats if a matching partner exists later on the line
    const closeAhead = (tok, from) => {
      if (tok === '*') {
        for (let j = from; j < T.length; j++)
          if (T[j] === '*' && T[j + 1] !== '*' && T[j - 1] !== '*') return true;
        return false;
      }
      return T.indexOf(tok, from) !== -1;
    };
    let k = 0;
    while (k < T.length) {
      const two = T.substr(k, 2);
      if (two === '**') {
        if (b) { flush(); b = false; k += 2; continue; }
        if (closeAhead('**', k + 2)) { flush(); b = true; k += 2; continue; }
        buf += '**'; k += 2; continue;
      }
      if (two === '~~') {
        if (st) { flush(); st = false; k += 2; continue; }
        if (closeAhead('~~', k + 2)) { flush(); st = true; k += 2; continue; }
        buf += '~~'; k += 2; continue;
      }
      if (two === '__') {
        if (u) { flush(); u = false; k += 2; continue; }
        if (closeAhead('__', k + 2)) { flush(); u = true; k += 2; continue; }
        buf += '__'; k += 2; continue;
      }
      if (T[k] === '*') {
        if (i) { flush(); i = false; k += 1; continue; }
        if (closeAhead('*', k + 1)) { flush(); i = true; k += 1; continue; }
        buf += '*'; k += 1; continue;
      }
      buf += T[k]; k += 1;
    }
    flush();
    return runs;
  }
  function runFont(r, fs, baseItalic, baseBold, family) {
    const it = (baseItalic || r.i) ? 'italic' : 'normal';
    const wt = (baseBold || r.b) ? '700' : '400';
    return `${it} ${wt} ${fs}px ${family || 'Georgia, serif'}`;
  }
  function richWidth(text, fs, baseItalic, baseBold, family) {
    let w = 0;
    for (const r of parseInline(text)) w += measure(r.t, runFont(r, fs, baseItalic, baseBold, family));
    return w;
  }
  function richTspans(text, baseItalic, baseBold) {
    const runs = parseInline(text);
    if (!runs.length) return '';
    return runs.map(r => {
      const it = (baseItalic || r.i) ? 'italic' : 'normal';
      const wt = (baseBold || r.b) ? '700' : '400';
      const deco = [r.s ? 'line-through' : '', r.u ? 'underline' : ''].filter(Boolean).join(' ');
      let attr = `font-style="${it}" font-weight="${wt}"`;
      if (deco) attr += ` text-decoration="${deco}"`;
      return `<tspan ${attr}>${esc(r.t)}</tspan>`;
    }).join('');
  }

  /* ============================================================
     FIGURE
     local origin = head centre (0,0). Torso drops below, head above.
     ============================================================ */
  function hairPath(kind, ink) {
    switch (kind) {
      case 'none': return '';
      case 'spiky':
        return `<path d="M -30,-22 L -22,-44 L -13,-26 L -4,-48 L 5,-26 L 14,-46 L 23,-26 L 30,-40 Q 0,-34 -30,-22 Z" fill="${ink}"></path>`;
      case 'side':
        return `<path d="M -33,-20 Q -8,-54 33,-30 Q 0,-36 -33,-20 Z" fill="${ink}"></path>`;
      case 'flat':
      default:
        return `<path d="M -31,-24 Q 0,-54 31,-24 Q 0,-40 -31,-24 Z" fill="${ink}"></path>`;
    }
  }

  function tear(x, ink) {
    return `<path d="M ${x},10 L ${x - 3},27 L ${x},33 L ${x + 3},27 Z" fill="${PALETTE.teal}" stroke="${ink}" stroke-width="1.2"></path>`;
  }

  function expr(kind, ink) {
    const dot = (x) => `<circle cx="${x}" cy="4" r="2.6" fill="${ink}"></circle>`;
    const sw = 'stroke-width="2.5" fill="none"';
    switch (kind) {
      case 'smug':
        return `<path d="M -19,3 Q -12,-3 -5,3" stroke="${ink}" ${sw}></path>`
             + `<path d="M 5,3 Q 12,-3 19,3" stroke="${ink}" ${sw}></path>`
             + `<path d="M -10,22 Q 0,29 10,22" stroke="${ink}" ${sw}></path>`;
      case 'happy':
        return `<path d="M -19,2 Q -12,-4 -5,2" stroke="${ink}" ${sw}></path>`
             + `<path d="M 5,2 Q 12,-4 19,2" stroke="${ink}" ${sw}></path>`
             + `<path d="M -13,20 Q 0,32 13,20" stroke="${ink}" ${sw}></path>`;
      case 'sad':
        return `<path d="M -19,2 Q -12,-2 -5,2" stroke="${ink}" ${sw}></path>`
             + `<path d="M 5,2 Q 12,-2 19,2" stroke="${ink}" ${sw}></path>`
             + `<path d="M -12,28 Q 0,19 12,28" stroke="${ink}" ${sw}></path>`
             + tear(-15, ink) + tear(15, ink);
      case 'worried':
        return dot(-12) + dot(12)
             + `<path d="M -11,26 Q -5,21 0,26 Q 5,31 11,26" stroke="${ink}" ${sw}></path>`
             + `<path d="M 22,-4 L 26,7 Q 26,11 22,11 Q 18,11 18,7 Z" fill="${PALETTE.teal}" stroke="${ink}" stroke-width="1.2"></path>`;
      case 'surprised':
        return dot(-12) + dot(12)
             + `<ellipse cx="0" cy="26" rx="5" ry="7" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="2.5"></ellipse>`;
      case 'glasses':
        return `<ellipse cx="-12" cy="6" rx="13" ry="16" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="2.5"></ellipse>`
             + `<ellipse cx="12" cy="6" rx="13" ry="16" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="2.5"></ellipse>`
             + `<line x1="-1" y1="6" x2="1" y2="6" stroke="${ink}" stroke-width="2.5"></line>`
             + `<line x1="-8" y1="27" x2="8" y2="27" stroke="${ink}" stroke-width="2"></line>`;
      case 'zen':
        return `<line x1="-18" y1="4" x2="-6" y2="4" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"></line>`
             + `<line x1="6" y1="4" x2="18" y2="4" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"></line>`
             + `<path d="M -10,22 Q 0,28 10,22" stroke="${ink}" ${sw}></path>`;
      case 'dead':
        return `<path d="M -17,-2 L -7,8 M -7,-2 L -17,8" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"></path>`
             + `<path d="M 7,-2 L 17,8 M 17,-2 L 7,8" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"></path>`
             + `<path d="M -11,27 Q -5,22 0,27 Q 5,32 11,27" stroke="${ink}" ${sw}></path>`;
      case 'neutral':
      default:
        return dot(-12) + dot(12)
             + `<line x1="-8" y1="24" x2="8" y2="24" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"></line>`;
    }
  }

  function chestText(t, shirt, ink) {
    const light = (shirt === PALETTE.gold || shirt === PALETTE.bg);
    const col = light ? ink : PALETTE.bg;
    return `<text x="0" y="168" font-family="Impact, sans-serif" font-size="38" font-weight="900" fill="${col}" text-anchor="middle" letter-spacing="1">${esc(t)}</text>`;
  }

  function armSet(kind, color, ink, suit) {
    const c = suit ? ink : color;
    const limb = (d) =>
      `<path d="${d}" stroke="${c}" stroke-width="22" fill="none" stroke-linecap="round"></path>`
    + `<path d="${d}" stroke="${ink}" stroke-width="2.5" fill="none"></path>`;
    const hand = (x, y, rx, ry) =>
      `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="2.5"></ellipse>`;
    const L = 'M -58,140 Q -88,188 -98,228';
    const R = 'M 58,140 Q 88,188 98,228';
    switch (kind) {
      case 'raised':
        return limb(L) + limb('M 58,120 Q 74,58 70,14') + hand(70, 6, 12, 12);
      case 'point':
        return limb(L) + limb('M 58,135 Q 104,92 134,56') + hand(139, 52, 14, 10);
      case 'facepalm':
        return limb(R) + limb('M -58,118 Q -42,54 -10,8') + hand(-7, 2, 13, 11);
      case 'rub':
        return limb('M -58,138 Q -52,182 -12,188') + limb('M 58,138 Q 52,182 12,188')
             + hand(-9, 188, 14, 10) + hand(9, 188, 14, 10);
      case 'down':
      default:
        return limb(L) + limb(R);
    }
  }

  function figure(f) {
    const ink = PALETTE.ink;
    const suit = f.lower === 'suit';
    const shirt = f.shirt || PALETTE.green;
    let s = '';
    if (suit) {
      s += `<path d="M -55,260 L -55,70 Q -55,40 -25,40 L 25,40 Q 55,40 55,70 L 55,260 Z" fill="${ink}"></path>`;
      s += `<path d="M -15,70 L 0,40 L 15,70 L 15,260 L -15,260 Z" fill="${PALETTE.bg}"></path>`;
      s += `<line x1="0" y1="40" x2="0" y2="260" stroke="${PALETTE.red}" stroke-width="5"></line>`;
    } else {
      s += `<path d="M -60,260 L -60,75 Q -60,45 -30,45 L 30,45 Q 60,45 60,75 L 60,260 Z" fill="${shirt}" stroke="${ink}" stroke-width="2.5"></path>`;
    }
    s += armSet(f.arm || 'down', shirt, ink, suit);
    if (f.chest) s += chestText(f.chest, shirt, ink);
    s += `<ellipse cx="0" cy="0" rx="36" ry="42" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="2.5"></ellipse>`;
    s += hairPath(f.hair == null ? 'flat' : f.hair, ink);
    s += expr(f.expression || 'neutral', ink);
    return s;
  }

  /* ============================================================
     ROBOT
     ============================================================ */
  function robotFace(kind, ink) {
    const glow = PALETTE.green;
    switch (kind) {
      case 'dead':
        return `<path d="M -16,-22 L -6,-12 M -6,-22 L -16,-12" stroke="${PALETTE.red}" stroke-width="2.5"></path>`
             + `<path d="M 6,-22 L 16,-12 M 16,-22 L 6,-12" stroke="${PALETTE.red}" stroke-width="2.5"></path>`
             + `<line x1="-8" y1="-2" x2="8" y2="-2" stroke="${PALETTE.red}" stroke-width="2.5"></line>`;
      case 'neutral':
        return `<rect x="-15" y="-22" width="8" height="8" fill="${glow}"></rect>`
             + `<rect x="7" y="-22" width="8" height="8" fill="${glow}"></rect>`
             + `<line x1="-9" y1="-3" x2="9" y2="-3" stroke="${glow}" stroke-width="2.5"></line>`;
      case 'happy':
      default:
        return `<rect x="-15" y="-22" width="8" height="8" fill="${glow}"></rect>`
             + `<rect x="7" y="-22" width="8" height="8" fill="${glow}"></rect>`
             + `<path d="M -10,-6 Q 0,2 10,-6" stroke="${glow}" stroke-width="2.5" fill="none"></path>`;
    }
  }

  function robot(r) {
    const ink = PALETTE.ink;
    const body = r.color || '#8a8d86';
    const bg = PALETTE.bg;
    let s = '';
    // arms
    s += `<line x1="-50" y1="80" x2="-80" y2="124" stroke="${body}" stroke-width="16" stroke-linecap="round"></line>`
       + `<line x1="-50" y1="80" x2="-80" y2="124" stroke="${ink}" stroke-width="2.5"></line>`
       + `<circle cx="-82" cy="128" r="9" fill="${bg}" stroke="${ink}" stroke-width="2.5"></circle>`;
    s += `<line x1="50" y1="80" x2="80" y2="124" stroke="${body}" stroke-width="16" stroke-linecap="round"></line>`
       + `<line x1="50" y1="80" x2="80" y2="124" stroke="${ink}" stroke-width="2.5"></line>`
       + `<circle cx="82" cy="128" r="9" fill="${bg}" stroke="${ink}" stroke-width="2.5"></circle>`;
    // body
    s += `<rect x="-50" y="50" width="100" height="200" rx="10" fill="${body}" stroke="${ink}" stroke-width="2.5"></rect>`;
    s += `<rect x="-30" y="92" width="60" height="46" fill="${bg}" stroke="${ink}" stroke-width="2"></rect>`;
    s += `<text x="0" y="125" font-family="Impact, sans-serif" font-size="26" fill="${PALETTE.red}" text-anchor="middle">A.I.</text>`;
    s += `<circle cx="-20" cy="168" r="6" fill="${PALETTE.red}" stroke="${ink}" stroke-width="1.5"></circle>`;
    s += `<circle cx="0" cy="168" r="6" fill="${PALETTE.gold}" stroke="${ink}" stroke-width="1.5"></circle>`;
    s += `<circle cx="20" cy="168" r="6" fill="${PALETTE.green}" stroke="${ink}" stroke-width="1.5"></circle>`;
    // neck + head
    s += `<rect x="-8" y="38" width="16" height="16" fill="${body}" stroke="${ink}" stroke-width="2"></rect>`;
    s += `<rect x="-34" y="-44" width="68" height="62" rx="6" fill="${body}" stroke="${ink}" stroke-width="2.5"></rect>`;
    s += `<rect x="-26" y="-34" width="52" height="42" fill="${ink}"></rect>`;
    s += robotFace(r.expression || 'happy', ink);
    // antenna
    s += `<line x1="0" y1="-44" x2="0" y2="-64" stroke="${ink}" stroke-width="2.5"></line>`
       + `<circle cx="0" cy="-68" r="5" fill="${PALETTE.red}" stroke="${ink}" stroke-width="2"></circle>`;
    return s;
  }

  /* ============================================================
     SPEECH BUBBLE — auto-sized to text
     ============================================================ */
  function bubblePath(w, h, r, tail, tailX, tailLen, skew) {
    let p = `M ${r},0 L ${w - r},0 Q ${w},0 ${w},${r} L ${w},${h - r} Q ${w},${h} ${w - r},${h} `;
    if (tail === 'bottom') {
      const bx1 = clamp(tailX + 14, r + 2, w - r - 2);
      const bx2 = clamp(tailX - 14, r + 2, w - r - 2);
      const tip = clamp(tailX + skew, 6, w - 6);
      p += `L ${Math.max(bx1, bx2)},${h} L ${tip},${h + tailLen} L ${Math.min(bx1, bx2)},${h} `;
    }
    p += `L ${r},${h} Q 0,${h} 0,${h - r} L 0,${r} Q 0,0 ${r},0 Z`;
    return p;
  }

  function bubble(b) {
    const ink = PALETTE.ink;
    const fs = b.fontSize || 30;
    const baseBold = !!b.bold;
    const lines = b.lines && b.lines.length ? b.lines : [''];
    const padX = 28, padY = 22, lineH = Math.round(fs * 1.18);
    let maxw = 0;
    for (const ln of lines) maxw = Math.max(maxw, richWidth(ln, fs, true, baseBold, 'Georgia, serif'));
    const w = Math.max(b.minW || 0, Math.round(maxw + padX * 2));
    const h = lines.length * lineH + padY * 2;
    const r = b.radius || 22;
    const tail = b.tail === 'none' ? 'none' : 'bottom';
    const tailX = b.tailX != null ? b.tailX : w * 0.45;
    const path = bubblePath(w, h, r, tail, tailX, b.tailLen || 30, b.skew != null ? b.skew : -15);
    let s = `<path d="${path}" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="2.5"></path>`;
    const cx = w / 2;
    let ty = padY + Math.round(fs * 0.82);
    for (const ln of lines) {
      s += `<text x="${cx}" y="${ty}" font-family="Georgia, serif" font-size="${fs}" fill="${ink}" text-anchor="middle">${richTspans(ln, true, baseBold)}</text>`;
      ty += lineH;
    }
    return { svg: s, w, h };
  }

  /* ============================================================
     DESK — cuts figures via a cream cover, then surface + legs
     ============================================================ */
  function desk(d) {
    const ink = PALETTE.ink;
    const w = d.w || 320, topY = 0, ground = (d.groundY != null ? d.groundY : 100);
    const inset = d.legInset != null ? d.legInset : 30;
    let s = '';
    // cover (hide torso/leg overhang below the surface) — drawn in local space
    s += `<rect x="-2" y="2" width="${w + 4}" height="${ground + 40}" fill="${PALETTE.bg}"></rect>`;
    s += `<line x1="0" y1="0" x2="${w}" y2="0" stroke="${ink}" stroke-width="3"></line>`;
    s += `<line x1="${inset}" y1="0" x2="${inset}" y2="${ground}" stroke="${ink}" stroke-width="2.5"></line>`;
    s += `<line x1="${w - inset}" y1="0" x2="${w - inset}" y2="${ground}" stroke="${ink}" stroke-width="2.5"></line>`;
    if (d.books) {
      const bx = d.booksX != null ? d.booksX : 70;
      s += `<rect x="${bx}" y="-25" width="50" height="25" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="1.8" transform="rotate(-3 ${bx + 25} -12)"></rect>`;
      s += `<rect x="${bx}" y="-35" width="50" height="20" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="1.8" transform="rotate(4 ${bx + 25} -25)"></rect>`;
      s += `<rect x="${bx}" y="-50" width="50" height="20" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="1.8" transform="rotate(-2 ${bx + 25} -40)"></rect>`;
    }
    return s;
  }

  /* ============================================================
     LAPTOP — local origin = top-centre of screen
     ============================================================ */
  function laptop(l) {
    const ink = PALETTE.ink, label = l.label != null ? l.label : 'A.I.';
    let s = '';
    s += `<path d="M -65,110 L 65,110 L 70,100 L -70,100 Z" fill="${ink}"></path>`;
    s += `<path d="M -60,100 L -60,0 L 60,0 L 60,100 Z" fill="${ink}"></path>`;
    s += `<rect x="-52" y="8" width="104" height="84" fill="${PALETTE.bg}"></rect>`;
    if (label) s += `<text x="0" y="42" font-family="Impact, sans-serif" font-size="22" font-weight="900" fill="${PALETTE.red}" text-anchor="middle">${esc(label)}</text>`;
    s += `<line x1="-42" y1="55" x2="42" y2="55" stroke="${ink}" stroke-width="1"></line>`;
    s += `<line x1="-42" y1="65" x2="42" y2="65" stroke="${ink}" stroke-width="1"></line>`;
    s += `<line x1="-42" y1="75" x2="20" y2="75" stroke="${ink}" stroke-width="1"></line>`;
    return s;
  }

  /* ============================================================
     WHITEBOARD / SLIDE CARD — local origin = top-left
     ============================================================ */
  function whiteboard(b) {
    const ink = PALETTE.ink, w = b.w || 760, h = b.h || 540;
    let s = `<rect x="0" y="0" width="${w}" height="${h}" fill="${PALETTE.white}" stroke="${ink}" stroke-width="4"></rect>`;
    const cx = w / 2;
    s += `<text x="${cx}" y="75" font-family="Courier New, monospace" font-weight="700" font-size="22" fill="${ink}" text-anchor="middle" letter-spacing="3">${esc(b.header || '')}</text>`;
    s += `<line x1="${cx - 280}" y1="95" x2="${cx + 280}" y2="95" stroke="${ink}" stroke-width="1.5"></line>`;
    s += `<text x="${cx}" y="${h - 80}" font-family="Georgia, serif" font-weight="900" font-size="${b.bigSize || 240}" fill="${PALETTE.red}" text-anchor="middle" letter-spacing="-8">${esc(b.big || 'A.I.')}</text>`;
    s += `<path d="M ${cx - 220},${h - 135} Q ${cx},${h - 115} ${cx + 220},${h - 135}" stroke="${PALETTE.red}" stroke-width="5" fill="none"></path>`;
    const crossed = b.crossed || [];
    if (crossed.length) {
      const slot = w / crossed.length;
      crossed.forEach((t, i) => {
        const tx = slot * i + slot / 2;
        const tw = measure(t, 'italic 20px Georgia, serif');
        s += `<g opacity="0.55"><text x="${tx}" y="${h - 40}" font-family="Georgia, serif" font-style="italic" font-size="20" fill="${ink}" text-anchor="middle">${esc(t)}</text>`;
        s += `<line x1="${tx - tw / 2 - 8}" y1="${h - 46}" x2="${tx + tw / 2 + 8}" y2="${h - 46}" stroke="${ink}" stroke-width="2"></line></g>`;
      });
    }
    // tray
    s += `<line x1="0" y1="${h}" x2="${w}" y2="${h}" stroke="${ink}" stroke-width="2.5"></line>`;
    s += `<rect x="${cx - 30}" y="${h - 8}" width="60" height="10" fill="${PALETTE.red}" stroke="${ink}" stroke-width="1.5"></rect>`;
    return s;
  }

  function card(c) {
    const ink = PALETTE.ink, w = c.w || 240, h = c.h || 170;
    const cx = w / 2;
    let s = `<rect x="0" y="0" width="${w}" height="${h}" fill="${PALETTE.white}" stroke="${ink}" stroke-width="${c.bold ? 4 : 2.5}"></rect>`;
    s += `<text x="${cx}" y="${c.titleY || 42}" font-family="Courier New, monospace" font-size="${c.titleSize || 10}" font-weight="700" fill="${ink}" text-anchor="middle" letter-spacing="${c.titleSpace || 2}">${esc(c.title || '')}</text>`;
    if (c.rule) s += `<line x1="${cx - (c.ruleW || 150) / 2}" y1="${(c.titleY || 42) + 18}" x2="${cx + (c.ruleW || 150) / 2}" y2="${(c.titleY || 42) + 18}" stroke="${ink}" stroke-width="2"></line>`;
    s += `<text x="${cx}" y="${c.bodyY || 115}" font-family="Georgia, serif" font-weight="900" font-size="${c.bodySize || 56}" fill="${PALETTE.red}" text-anchor="middle" letter-spacing="-2">${esc(c.body || 'A.I.')}</text>`;
    if (c.footer) s += `<text x="${cx}" y="${c.footerY || (h - 30)}" font-family="Georgia, serif" font-style="italic" font-size="${c.footerSize || 20}" fill="${ink}" text-anchor="middle">${esc(c.footer)}</text>`;
    return s;
  }

  /* ============================================================
     WASTELAND backdrop — local origin = baseline left
     ============================================================ */
  function wasteland(b) {
    const ink = PALETTE.ink, w = b.w || 1000;
    const sx = w * 0.85, sy = -400, R = b.sunR || 105;  // blazing sun, high + large
    let s = '';

    // --- HEAT SHIMMER: wavy horizontal lines low over the ground ---
    const shimmer = (y, x0, x1, amp, op) => {
      let d = `M ${x0},${y}`;
      const seg = (x1 - x0) / 6;
      for (let i = 1; i <= 6; i++) d += ` q ${seg / 2},${i % 2 ? -amp : amp} ${seg},0`;
      return `<path d="${d}" fill="none" stroke="${ink}" stroke-width="1.5" opacity="${op}"></path>`;
    };
    s += shimmer(-26, w * 0.05, w * 0.4, 5, 0.18);
    s += shimmer(-20, w * 0.55, w * 0.95, 5, 0.18);
    s += shimmer(-40, w * 0.2, w * 0.55, 4, 0.13);

    // --- BLAZING SUN: solid disc + long radiating rays ---
    let rays = '';
    const nRays = 16;
    for (let i = 0; i < nRays; i++) {
      const a = (i / nRays) * Math.PI * 2;
      const len = (i % 2 ? 78 : 52);
      const r0 = R + 12, r1 = R + 12 + len;
      rays += `<line x1="${(sx + Math.cos(a) * r0).toFixed(1)}" y1="${(sy + Math.sin(a) * r0).toFixed(1)}" `
            + `x2="${(sx + Math.cos(a) * r1).toFixed(1)}" y2="${(sy + Math.sin(a) * r1).toFixed(1)}" `
            + `stroke="${PALETTE.red}" stroke-width="3" stroke-linecap="round"></line>`;
    }
    s += `<g opacity="0.9">${rays}</g>`;
    s += `<circle cx="${sx}" cy="${sy}" r="${R}" fill="${PALETTE.gold}" stroke="${PALETTE.red}" stroke-width="4"></circle>`;
    // concentric heat ripples emanating outward
    s += `<circle cx="${sx}" cy="${sy}" r="${R + 36}" fill="none" stroke="${PALETTE.red}" stroke-width="2" opacity="0.4"></circle>`;
    s += `<circle cx="${sx}" cy="${sy}" r="${R + 70}" fill="none" stroke="${PALETTE.red}" stroke-width="1.5" opacity="0.22"></circle>`;
    // squiggle "heat" marks rising off the sun
    s += `<path d="M ${sx - 30},${sy + R + 30} q 8,-14 0,-26 q -8,-12 0,-26" fill="none" stroke="${PALETTE.red}" stroke-width="2" opacity="0.5"></path>`;
    s += `<path d="M ${sx + 30},${sy + R + 30} q 8,-14 0,-26 q -8,-12 0,-26" fill="none" stroke="${PALETTE.red}" stroke-width="2" opacity="0.5"></path>`;

    // --- distant ragged skyline (more jagged, lower, hazier) ---
    s += `<path d="M 0,-140 L 70,-140 L 92,-196 L 118,-150 L 150,-150 L 168,-232 L 188,-150 L 250,-150 L 268,-200 L 286,-152 L 360,-152 L 380,-178 L 398,-150 L 470,-150" fill="none" stroke="${ink}" stroke-width="2" opacity="0.3"></path>`;

    // --- broken walls (more of them, more collapsed) ---
    const wall = (x, ww, hh, rot, crack) =>
      `<g transform="rotate(${rot} ${x + ww / 2} 0)"><rect x="${x}" y="${-hh}" width="${ww}" height="${hh}" fill="none" stroke="${ink}" stroke-width="2.5"></rect>`
      + `<line x1="${x}" y1="${-hh * 0.55}" x2="${x + ww}" y2="${-hh * 0.5}" stroke="${ink}" stroke-width="1.5"></line>`
      + (crack ? `<path d="M ${x + ww * 0.5},0 L ${x + ww * 0.4},${-hh * 0.4} L ${x + ww * 0.6},${-hh * 0.7} L ${x + ww * 0.45},${-hh}" fill="none" stroke="${ink}" stroke-width="1.3"></path>` : '')
      + `</g>`;
    s += wall(w * 0.08, 64, 150, -6, true);
    s += wall(w * 0.22, 44, 78, 7, false);
    s += wall(w * 0.30, 56, 116, -3, true);
    s += wall(w * 0.62, 80, 168, -3, true);
    s += wall(w * 0.74, 38, 60, 9, false);
    // a lone leaning girder/post
    s += `<line x1="${w * 0.90}" y1="0" x2="${w * 0.93}" y2="-120" stroke="${ink}" stroke-width="3"></line>`
       + `<line x1="${w * 0.93}" y1="-120" x2="${w * 0.88}" y2="-104" stroke="${ink}" stroke-width="3"></line>`;

    // --- two dead trees (one main, one small + farther) ---
    const tree = (tx, h, sc) => `<g stroke="${ink}" stroke-width="${3 * sc}" fill="none" stroke-linecap="round">`
       + `<path d="M ${tx},0 L ${tx},${-h}"></path>`
       + `<path d="M ${tx},${-h * 0.6} L ${tx - 45 * sc},${-h * 0.93}"></path>`
       + `<path d="M ${tx},${-h * 0.73} L ${tx + 50 * sc},${-h}"></path>`
       + `<path d="M ${tx - 45 * sc},${-h * 0.93} L ${tx - 62 * sc},${-h * 0.85}"></path>`
       + `<path d="M ${tx - 45 * sc},${-h * 0.93} L ${tx - 50 * sc},${-h * 1.05}"></path>`
       + `<path d="M ${tx + 50 * sc},${-h} L ${tx + 66 * sc},${-h * 0.92}"></path></g>`;
    s += tree(w * 0.44, 150, 1);
    s += tree(w * 0.66, 92, 0.62);

    // --- jagged, CRACKED ground ---
    s += `<path d="M 0,0 L ${w * 0.12},7 L ${w * 0.2},-3 L ${w * 0.3},6 L ${w * 0.42},-4 L ${w * 0.5},5 L ${w * 0.6},-3 L ${w * 0.7},6 L ${w * 0.82},-2 L ${w * 0.92},5 L ${w},0" fill="none" stroke="${ink}" stroke-width="2.5"></path>`;
    // dried mud cracks radiating in the foreground
    const crack = (x, y) => `<g stroke="${ink}" stroke-width="1.3" fill="none" opacity="0.7">`
      + `<path d="M ${x},${y} l 26,10 l -8,12 M ${x + 26},${y + 10} l 22,-4 M ${x},${y} l -20,8 l 4,12"></path></g>`;
    s += crack(w * 0.18, 22) + crack(w * 0.5, 28) + crack(w * 0.8, 20);

    // --- rubble + scattered bones/skull ---
    const rub = (x, y, s2) => `<path d="M ${x},${y} L ${x + s2},${y - s2 * 0.9} L ${x + s2 * 2},${y} Z" fill="none" stroke="${ink}" stroke-width="2"></path>`;
    s += rub(w * 0.14, 6, 14) + rub(w * 0.52, 12, 10) + rub(w * 0.71, 8, 16) + rub(w * 0.40, 14, 8) + rub(w * 0.26, 10, 11);
    // a little skull half-buried
    const kx = w * 0.34, ky = 18;
    s += `<g stroke="${ink}" stroke-width="1.6" fill="none">`
       + `<path d="M ${kx - 12},${ky} a 12,11 0 1 1 24,0 Z"></path>`
       + `<circle cx="${kx - 5}" cy="${ky - 4}" r="2.4" fill="${ink}"></circle>`
       + `<circle cx="${kx + 5}" cy="${ky - 4}" r="2.4" fill="${ink}"></circle>`
       + `<path d="M ${kx - 6},${ky + 4} l 2,3 l 2,-3 l 2,3 l 2,-3"></path></g>`;
    // crossed bones nearby
    s += `<g stroke="${ink}" stroke-width="2" stroke-linecap="round">`
       + `<line x1="${w * 0.6}" y1="16" x2="${w * 0.64}" y2="6"></line>`
       + `<line x1="${w * 0.6}" y1="6" x2="${w * 0.64}" y2="16"></line></g>`;

    // --- RISING SMOKE: curling plumes off ruins + ground fires ---
    const smoke = (x, base, h, sway, op) => {
      const w1 = sway, w2 = sway * 0.6;
      let d = `M ${x},${base}`;
      d += ` C ${x - w1},${base - h * 0.25} ${x + w1},${base - h * 0.45} ${x},${base - h * 0.55}`;
      d += ` C ${x - w2},${base - h * 0.72} ${x + w1 * 0.8},${base - h * 0.85} ${x - w2 * 0.4},${base - h}`;
      return `<path d="${d}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" opacity="${op}"></path>`;
    };
    // little flame licks at two bases
    const flame = (x, y) => `<path d="M ${x},${y} q -6,-12 0,-22 q 4,8 8,2 q 4,12 -2,20 Z" fill="none" stroke="${PALETTE.red}" stroke-width="2"></path>`;
    s += flame(w * 0.10, -2) + smoke(w * 0.10, -22, 150, 16, 0.5) + smoke(w * 0.115, -22, 120, -12, 0.32);
    s += smoke(w * 0.63, -168, 170, 20, 0.5) + smoke(w * 0.645, -168, 130, -14, 0.3);  // off the tall ruin
    s += flame(w * 0.72, 0) + smoke(w * 0.72, -18, 130, 14, 0.45);
    s += smoke(w * 0.31, -116, 130, 16, 0.4);   // off mid wall
    s += smoke(w * 0.45, -8, 100, -10, 0.28);   // faint ground wisp

    return s;
  }

  /* ============================================================
     RAISED HAND (standalone little arm waving above a figure)
     ============================================================ */
  function raisedHand(o) {
    const ink = PALETTE.ink, c = o.color || PALETTE.green;
    let s = `<path d="M 0,80 Q -25,20 -22,-40" stroke="${c}" stroke-width="20" fill="none" stroke-linecap="round"></path>`
          + `<path d="M 0,80 Q -25,20 -22,-40" stroke="${ink}" stroke-width="2.5" fill="none"></path>`
          + `<circle cx="-22" cy="-50" r="12" fill="${PALETTE.bg}" stroke="${ink}" stroke-width="2.5"></circle>`;
    return s;
  }

  /* ============================================================
     LABEL (free monospace / serif text)
     ============================================================ */
  function label(l) {
    const ink = l.color || PALETTE.ink;
    const serif = l.font === 'serif';
    const family = serif ? 'Georgia, serif' : 'Courier New, monospace';
    const baseItalic = serif ? (l.italic !== false) : false;
    const baseBold = l.weight ? (String(l.weight) === '700') : !serif;
    const lsAttr = serif ? '' : ` letter-spacing="${l.space != null ? l.space : 2}"`;
    const lines = (l.text || '').split('\n');
    const size = l.size || 16;
    const anchor = l.align || 'start';
    let s = '';
    lines.forEach((ln, i) => {
      s += `<text x="0" y="${i * size * 1.25}" font-family="${family}"${lsAttr} font-size="${size}" fill="${ink}" text-anchor="${anchor}">${richTspans(ln, baseItalic, baseBold)}</text>`;
    });
    return s;
  }

  /* ============================================================
     Dispatcher
     ============================================================ */
  function renderPart(el) {
    switch (el.kind) {
      case 'figure':     return figure(el);
      case 'robot':      return robot(el);
      case 'bubble':     return bubble(el).svg;
      case 'desk':       return desk(el);
      case 'laptop':     return laptop(el);
      case 'whiteboard': return whiteboard(el);
      case 'card':       return card(el);
      case 'wasteland':  return wasteland(el);
      case 'hand':       return raisedHand(el);
      case 'label':      return label(el);
      default:           return '';
    }
  }

  return {
    setPalette, get PALETTE() { return PALETTE; }, SHIRTS, HAIRS, EXPRESSIONS, ARMS,
    renderPart, bubble, esc, measure, clamp,
    parseInline, richTspans, richWidth,
  };
})();