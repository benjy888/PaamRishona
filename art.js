// כל הציורים נראים מלמעלה, כאילו הם מונחים על השולחן שלכם.
const C = { plum: '#34113F', foam: '#FFFDFB', coffee: '#5A2E1A', crema: '#B8763E', milk: '#F6E3C5' };

const LATTE = {
  heart: '<path d="M0 26C-30 6-28-20-11-20-4-20 0-13 0-9c0-4 4-11 11-11 17 0 19 26-11 46Z"/>',
  leaf: '<path d="M0 34C-5 20-26 12-26-2c8-1 16 2 22 8-9-6-18-12-18-24 8 0 15 4 20 11C-7-14-10-22-6-32c3 1 5 3 6 6 1-3 3-5 6-6 4 10 1 18-4 25 5-7 12-11 20-11 0 12-9 18-18 24 6-6 14-9 22-8C26 12 5 20 0 34Z"/>',
  swirl: '<path d="M2 2c6-8 18 0 12 11S-12 22-17 6-4-25 12-22 34 2 28 18" fill="none" stroke-width="7" stroke-linecap="round"/>',
};

// ספל מלמעלה. color: צבע הספל, art: ציור הקצף, turn: כיוון הידית במעלות
export function cup(color, { art = 'heart', turn = 35, lid = false, saucer = true } = {}) {
  const inside = lid
    ? `<circle r="53" fill="${C.foam}"/><circle r="53" fill="${color}" opacity=".28"/><circle r="38" fill="none" stroke="${color}" stroke-width="5" opacity=".7"/><circle r="11" fill="${color}"/>`
    : `<circle r="48" fill="${C.coffee}"/><circle r="43" fill="${C.crema}"/><g class="latte" fill="${C.milk}" stroke="${C.milk}" stroke-width="0">${LATTE[art] || LATTE.heart}</g>`;
  return `${saucer ? `<circle r="82" cy="4" fill="${C.plum}" opacity=".16"/><circle r="80" fill="${C.foam}"/><circle r="72" fill="none" stroke="${color}" stroke-width="5"/>` : ''}
    <g transform="rotate(${turn})"><rect x="40" y="-11" width="44" height="22" rx="11" fill="${color}" stroke="${C.foam}" stroke-width="4"/></g>
    <circle r="57" fill="${color}"/><circle r="51" fill="${C.foam}"/>${inside}`;
}

const tree = (x, y, r, c = '#0C5F3A') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.25}" r="${r * 0.5}" fill="#fff" opacity=".13"/>`;
const bean = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="13" ry="9" fill="#2E140B"/><path d="M-12 0C-5-5 5 5 12 0" stroke="#A8673A" stroke-width="2.5" fill="none"/></g>`;

const ART = {
  coffee: [
    () => `<g transform="rotate(-8)">${cup('#FFB81C', { art: 'leaf' })}</g>${bean(-108, 58, 30)}${bean(-92, -70, -20)}${bean(104, -66, 70)}${bean(88, 84, 10)}${bean(-118, 0, 80)}`,
    () => [[-56, -50, '#FF6F91'], [56, -50, '#8FD3FF'], [-56, 56, '#FFB81C'], [56, 56, '#B9E7A5']]
      .map(([x, y, c], i) => `<g transform="translate(${x} ${y}) scale(.72)">${cup(c, { saucer: false, art: ['swirl', 'heart', 'leaf', 'swirl'][i], turn: 20 + i * 80 })}</g>`).join('') + bean(0, 4, 40) + bean(-116, 4, 0) + bean(116, 4, 90),
  ],
  food: [
    () => `<circle r="92" fill="#FFFDFB"/><circle r="74" fill="none" stroke="#FFC9BF" stroke-width="4"/>
      <circle cx="-26" cy="-22" r="27" fill="#34113F"/><circle cx="-26" cy="-22" r="20" fill="#FFFDFB"/><circle cx="-26" cy="-22" r="9" fill="#FF8A5C"/>
      <circle cx="30" cy="-30" r="22" fill="#34113F"/><circle cx="30" cy="-30" r="16" fill="#FFFDFB"/><circle cx="30" cy="-30" r="7" fill="#4DB56A"/>
      <path d="M-44 34c18-20 44-18 60-4s34 6 34 6c-8 24-34 32-56 28s-34-14-38-30Z" fill="#FFB81C"/><path d="M-28 34c12-8 28-6 40 4M-14 48c10-2 22 0 30 4" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>
      <g transform="rotate(24)"><rect x="104" y="-96" width="8" height="190" rx="4" fill="#34113F"/><rect x="118" y="-96" width="8" height="190" rx="4" fill="#34113F"/></g>`,
    () => `<rect x="88" y="-13" width="66" height="26" rx="13" fill="#34113F"/><circle r="94" fill="#34113F"/><circle r="82" fill="#4C2359"/>
      <circle r="68" fill="#FFCF70"/><circle r="58" fill="#FF8A5C"/>
      ${[[-24, -20], [22, -28], [30, 18], [-14, 28], [2, -2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="#FFFDFB"/>`).join('')}
      ${[[-38, 10], [4, -44], [10, 42], [44, -6]].map(([x, y], i) => `<path transform="translate(${x} ${y}) rotate(${i * 70})" d="M0-11c9 5 9 17 0 22-9-5-9-17 0-22Z" fill="#1F8A5B"/>`).join('')}`,
  ],
  trip: [
    () => `<path d="M-118-50c40-40 84-14 118-34s74-22 116 10v92c-30 36-70 22-110 36s-92 20-124-18Z" fill="#8FD6A0"/>
      <path d="M-92-32c34-26 66-6 98-20s56-14 82 8M-96 22c40 26 66 4 100 0s64 8 92-14" fill="none" stroke="#fff" stroke-width="4" opacity=".55"/>
      <path d="M-84 34C-50 4-40 52-4 26S22-34 74-34" fill="none" stroke="#34113F" stroke-width="7" stroke-dasharray="3 15" stroke-linecap="round"/>
      <circle cx="-88" cy="38" r="11" fill="#FFFDFB" stroke="#34113F" stroke-width="5"/>
      <g transform="translate(80 -40)"><path d="M0 4C-22-20-16-46 0-46s22 26 0 50Z" fill="#FF5A4F"/><circle cy="-28" r="7" fill="#fff"/></g>
      ${tree(-54, -36, 17)}${tree(-28, -52, 12)}${tree(34, 34, 18)}${tree(62, 20, 12)}${tree(-34, 62, 12)}`,
    () => `<circle r="96" fill="#0C3F3A"/>
      ${[[-58, -38, 4], [-20, -66, 3], [34, -60, 5], [66, -20, 3], [-72, 12, 3], [58, 38, 4], [10, -34, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFE9A8"/>`).join('')}
      <path d="M-58-38-20-66 10-34 34-60 66-20" fill="none" stroke="#FFE9A8" stroke-width="2" opacity=".6"/>
      <path d="M-56 58-8-12 40 58Z" fill="#FFB81C"/><path d="M-8-12 8 58h-32Z" fill="#34113F"/><path d="M-56 58-8-12-24 58Z" fill="#fff" opacity=".3"/>
      ${tree(-82, 62, 20)}${tree(78, 64, 22)}`,
  ],
  sport: [
    () => `<g transform="rotate(-14)"><rect x="-76" y="-102" width="152" height="204" rx="8" fill="#FF8A5C"/><rect x="-62" y="-88" width="124" height="176" fill="none" stroke="#fff" stroke-width="5"/><path d="M-62 0H62" stroke="#fff" stroke-width="5"/><circle r="24" fill="none" stroke="#fff" stroke-width="5"/></g>
      <circle cx="52" cy="46" r="33" fill="#DFF25A"/><path d="M25 27c22 6 30 26 20 51M60 14c-6 22 4 38 24 40" fill="none" stroke="#fff" stroke-width="5"/>
      <circle cx="-56" cy="-52" r="15" fill="#34113F"/><circle cx="-18" cy="60" r="15" fill="#FF6F91"/>`,
    () => `<rect x="-98" y="-98" width="196" height="196" rx="14" fill="#8C9BFF"/>
      <path d="M-58 78C-70 30-10 30-28-8S40-36 44-76" fill="none" stroke="#FFFDFB" stroke-width="6" stroke-dasharray="2 14" stroke-linecap="round"/>
      ${[[-60, 64, '#FFB81C', 10], [4, 36, '#FF6F91', 60], [-38, -6, '#DFF25A', 120], [40, -18, '#FF5A4F', 30], [-58, -62, '#FF6F91', 80], [48, -76, '#FFB81C', 0], [66, 56, '#DFF25A', 200]]
        .map(([x, y, c, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-20 2c0-16 14-20 24-14s20 8 14 20-38 12-38-6Z" fill="${c}"/><circle cx="2" cy="1" r="4" fill="#34113F"/></g>`).join('')}`,
    // סאפ: גלשן על המים
    () => `<path d="M-120-40c30-50 90-40 130-56s100 4 112 50-10 100-58 122-110 8-146-4-58-72-38-112Z" fill="#8FD3FF"/>
      <path d="M-96-34c14-10 26 10 40 0M44-70c14-10 26 10 40 0M-84 44c14-10 26 10 40 0M62 40c14-10 26 10 40 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <g transform="rotate(32)"><path d="M0-98c24 22 32 58 32 96s-10 78-32 98C-22 76-32 36-32-2S-24-76 0-98Z" fill="#FFB81C"/><path d="M0-78V78" stroke="#FFFDFB" stroke-width="4"/><rect x="-22" y="-26" width="44" height="58" rx="8" fill="#FF6F91"/><path d="M-12-12v30M0-12v30M12-12v30" stroke="#fff" stroke-width="3" opacity=".7"/></g>
      <g transform="translate(64 6) rotate(18)"><rect x="-4" y="-70" width="8" height="108" rx="4" fill="#34113F"/><ellipse cy="52" rx="13" ry="22" fill="#34113F"/></g>`,
    // ריקוד: צעדים על הרצפה
    () => `<rect x="-112" y="-92" width="224" height="184" rx="14" fill="#FFCF70"/><path d="M-112-46h224M-112 0h224M-112 46h224" stroke="#E9A93A" stroke-width="3"/>
      <path d="M-70 40C-60-40 30-70 70-24" fill="none" stroke="#34113F" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
      ${[[-70, 44, -8, '#FF6F91'], [-40, 52, 8, '#FF6F91'], [-48, -22, 30, '#FF6F91'], [-20, -10, 46, '#FF6F91'], [72, -30, 188, '#34113F'], [42, -36, 172, '#34113F'], [54, 34, 210, '#34113F'], [26, 26, 226, '#34113F']]
        .map(([x, y, a, c]) => `<g transform="translate(${x} ${y}) rotate(${a})" fill="${c}"><ellipse cy="-9" rx="9" ry="15"/><ellipse cy="17" rx="7" ry="8"/></g>`).join('')}`,
    // החלקה: משטח ועקבות
    () => `<rect x="-118" y="-84" width="236" height="168" rx="80" fill="#E4F4FF"/><rect x="-106" y="-72" width="212" height="144" rx="70" fill="none" stroke="#8FD3FF" stroke-width="5"/>
      <path d="M-78 26C-60-60 20-58 20-8S-46 34-30-6 60-46 78 18" fill="none" stroke="#FF6F91" stroke-width="5" stroke-linecap="round"/><path d="M-66 36C-40-40 8-40 4-6s-28 18-16-2 60-18 76 36" fill="none" stroke="#34113F" stroke-width="5" stroke-linecap="round"/>
      <circle cx="80" cy="20" r="12" fill="#FF6F91"/><circle cx="64" cy="38" r="12" fill="#34113F"/>`,
  ],
  learn: [
    () => `<g transform="rotate(-7)"><rect x="-108" y="-76" width="216" height="152" rx="10" fill="#34113F"/><rect x="-100" y="-70" width="98" height="140" rx="4" fill="#FFFDFB"/><rect x="2" y="-70" width="98" height="140" rx="4" fill="#FFFDFB"/>
      <path d="M-84-44h60M-84-24h66M-84-4h44" stroke="#C9B4D1" stroke-width="5" stroke-linecap="round"/><circle cx="-50" cy="36" r="19" fill="none" stroke="#FF5A4F" stroke-width="5"/><path d="M-57 36l6 7 10-14" stroke="#FF5A4F" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M26 26c8-40 20-40 24-12s14 22 28-18" fill="none" stroke="#3A4FE0" stroke-width="5" stroke-linecap="round"/><path d="M18-44h64" stroke="#C9B4D1" stroke-width="5" stroke-linecap="round"/></g>
      <g transform="translate(74 62) rotate(-38)"><rect x="-54" y="-8" width="90" height="16" fill="#FF6F91"/><path d="M36-8 58 0 36 8Z" fill="#FFE3C2"/><path d="M50-3 58 0l-8 3Z" fill="#34113F"/><rect x="-66" y="-8" width="14" height="16" rx="4" fill="#FFFDFB"/></g>`,
    () => `<path d="M-96-6c0-58 46-88 100-84s94 46 90 92-40 30-58 34-4 34-28 46S-96 66-96-6Z" fill="#FFFDFB"/>
      <circle cx="-52" cy="-22" r="18" fill="#FF5A4F"/><circle cx="-14" cy="-56" r="17" fill="#3A4FE0"/><circle cx="36" cy="-50" r="16" fill="#1F8A5B"/><circle cx="64" cy="-8" r="14" fill="#FF6F91"/><circle cx="-48" cy="28" r="14" fill="#34113F"/><circle cx="-4" cy="46" r="13" fill="#FFB81C"/>
      <g transform="translate(60 70) rotate(-48)"><rect x="-60" y="-6" width="84" height="12" rx="6" fill="#34113F"/><rect x="20" y="-8" width="16" height="16" fill="#B9A6C0"/><path d="M36-9c18 0 26 5 32 9-6 4-14 9-32 9Z" fill="#FF5A4F"/></g>`,
  ],
};

// מטרה שהושגה: פסגה עם דגל, ושביל נקודות שמוביל אליה
ART.goal = [
  () => `<circle cx="-92" cy="-62" r="24" fill="#FFB81C"/>
    <path d="M-140 96-46-22-8 26 48-66 140 96Z" fill="#34113F"/><path d="M48-66 30-40 40-34 48-46 58-32 68-38Z" fill="#FFFDFB"/>
    <path d="M-86 86c34-18 58-6 78-30s26-46 48-82" stroke="#FF6F91" stroke-width="6" stroke-dasharray="1 13" stroke-linecap="round" fill="none"/>
    <path d="M48-66v-44" stroke="#FFFDFB" stroke-width="5" stroke-linecap="round"/><path d="M48-110 88-99 48-86Z" fill="#FFB81C"/>`,
];

export function art(cat, variant = 0) {
  const set = ART[cat] || ART.learn;
  return `<svg class="art" viewBox="-160 -120 320 240" aria-hidden="true">${set[variant % set.length]()}</svg>`;
}

const I = {
  week: '<circle cx="8.5" cy="12" r="6"/><circle cx="15.5" cy="12" r="6"/>',
  pick: '<rect x="8" y="3" width="11" height="15" rx="2"/><path d="M5 7v12a2 2 0 0 0 2 2h8"/>',
  album: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="9.5" r="1.4"/>',
  us: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  yes: '<path d="m5 13 4.5 4.5L19 7"/>',
  undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5 5 0 0 1 0 10h-4"/>',
  table: '<circle cx="8.5" cy="12" r="6"/><circle cx="15.5" cy="12" r="6"/>',
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="8.5" cy="15" r="1.2"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20H4z"/><path d="M10 20v-5.5h4V20"/>',
  goals: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7"/><circle cx="12" cy="9" r="1.6"/>',
  dots: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
};
export const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
