// ═══════════════════════════════════════════════════════════════════
//  FENG SHUI LUOPAN MODULE
//  Integrated into the XKDG Calendar. Reuses existing helpers:
//   - XKDG_TABLE         (jiazi → {hex, qi, yun, alt})
//   - JIAZI_FAMILY_DATA  (jiazi → [{family, role}])
//   - isHetuPair, getInverseHex
//   - HEX_NAMES (for hex 2-64 — we add 1 below if missing)
// ═══════════════════════════════════════════════════════════════════

// SEQ: clockwise hex layout from 180°. Hex 44 starts at 180°.
const FS_SEQ = [44,28,50,32,57,48,18,46,6,47,64,40,59,29,4,7,33,31,56,62,
                53,39,52,15,12,45,35,16,20,8,23,2,24,27,3,42,51,21,17,25,
                36,22,63,37,55,30,49,13,19,41,60,61,54,38,58,10,11,26,5,9,
                34,14,43,1];

// Trigram binary table — bottom-to-top
const FS_BIN = {
  1:0b111111,2:0b000000,3:0b010001,4:0b100010,5:0b010111,6:0b111010,7:0b000010,8:0b010000,
  9:0b110111,10:0b111011,11:0b000111,12:0b111000,13:0b111101,14:0b101111,15:0b000100,16:0b001000,
  17:0b011001,18:0b100110,19:0b000011,20:0b110000,21:0b101001,22:0b100101,23:0b100000,24:0b000001,
  25:0b111001,26:0b100111,27:0b100001,28:0b011110,29:0b010010,30:0b101101,31:0b011100,32:0b001110,
  33:0b111100,34:0b001111,35:0b101000,36:0b000101,37:0b110101,38:0b101011,39:0b010100,40:0b001010,
  41:0b100011,42:0b110001,43:0b011111,44:0b111110,45:0b011000,46:0b000110,47:0b011010,48:0b010110,
  49:0b011101,50:0b101110,51:0b001001,52:0b100100,53:0b110100,54:0b001011,55:0b001101,56:0b101100,
  57:0b110110,58:0b011011,59:0b110010,60:0b010011,61:0b110011,62:0b001100,63:0b010101,64:0b101010
};
const FS_XT  = {Qian:9,Dui:4,Li:3,Zhen:8,Xun:2,Kan:7,Gen:6,Kun:1};
const FS_TRI = {Qian:[1,1,1],Dui:[1,1,0],Li:[1,0,1],Zhen:[1,0,0],
                Xun:[0,1,1],Kan:[0,1,0],Gen:[0,0,1],Kun:[0,0,0]};

function fsTrigramName(trio){
  for (const [n,v] of Object.entries(FS_TRI))
    if (v[0]===trio[0]&&v[1]===trio[1]&&v[2]===trio[2]) return n;
  return 'Kun';
}
function fsQiYun(num){
  const b=FS_BIN[num]||0;
  const lines=[]; for (let i=5;i>=0;i--) lines.push((b>>i)&1);
  const low=[lines[5],lines[4],lines[3]], upp=[lines[2],lines[1],lines[0]];
  const same=[0,1,2].map(i=>low[i]===upp[i]?1:0);
  const ns=same.reduce((a,b)=>a+b,0), nd=3-ns;
  let yun;
  if (nd===0) yun=1;
  else if (nd===3) yun=9;
  else if (ns===1 && same[0]) yun=2;
  else if (ns===1 && same[1]) yun=3;
  else if (ns===1 && same[2]) yun=4;
  else if (nd===1 && !same[0]) yun=8;
  else if (nd===1 && !same[1]) yun=7;
  else if (nd===1 && !same[2]) yun=6;
  else yun=5;
  const uName=fsTrigramName(upp);
  return {qi: FS_XT[uName], yun, upper: uName, lower: fsTrigramName(low)};
}

// ── Period system (Zheng Shen / Ling Shen) ─────────────────────
let FS_POST_2044 = false;
// Strict period classification (luopan colouring, hexagram info).
function fsIsZhengShenStrict(yun){ return FS_POST_2044 ? yun<=4 : yun>=6; }
// Role check for facings/sittings: XKDG exception (Edu, session 32) — period 1 and 9
// hexagrams are ALWAYS good, also as facings, in either cycle.
function fsIsZhengShen(yun){ return yun === 1 || yun === 9 || fsIsZhengShenStrict(yun); }
function fsIsLingShen(yun){  return FS_POST_2044 ? yun>=6 : yun<=4; }

// ── getHexFamilies — derived from JIAZI_FAMILY_DATA + XKDG_TABLE ──
// For a given hex number, return set of families it belongs to.
// Walks all jiazi; if jiazi's hex (or alt.hex) == hexNum, accumulate its families.
let _FS_HEX_FAMILIES = null;
function getHexFamilies(hexNum){
  if (!_FS_HEX_FAMILIES){
    _FS_HEX_FAMILIES = {};
    for (const jz in XKDG_TABLE){
      const entry = XKDG_TABLE[jz];
      const ent = JIAZI_FAMILY_DATA[jz] || [];
      if (ent.length === 0) continue;
      // Session 37 (Edu): a parent hexagram belongs to ONE family. A double JiaZi (with an alt
      // hexagram) gives its parent family to the main hex and its child families to the alt hex.
      const isPar = e => e.role === 'father' || e.role === 'mother';
      const hasPar = ent.some(isPar), hasAlt = !!(entry.alt && entry.alt.hex);
      const add = (h, list) => { if (!_FS_HEX_FAMILIES[h]) _FS_HEX_FAMILIES[h] = new Set(); list.forEach(e => _FS_HEX_FAMILIES[h].add(e.family)); };
      if (hasPar && hasAlt) { add(entry.hex, ent.filter(isPar)); add(entry.alt.hex, ent.filter(e => !isPar(e))); }
      else { add(entry.hex, hasPar ? ent.filter(isPar) : ent); if (hasAlt) add(entry.alt.hex, ent); }
    }
    // Convert sets to arrays
    Object.keys(_FS_HEX_FAMILIES).forEach(h => {
      _FS_HEX_FAMILIES[h] = Array.from(_FS_HEX_FAMILIES[h]);
    });
  }
  return _FS_HEX_FAMILIES[hexNum] || [];
}

// ── hexConnectionLabels — 5-rule check, source ↔ destination ─────
// Direct check (no setting prerequisite). Used for hex↔hex pairings
// like facing↔water and facing↔person, where neither side has a
// 4-pillar context.
function hexConnectionLabels(srcHex, srcQi, srcYun, dstHex, dstQi, dstYun, opts){
  const out = [];
  // Feng Shui (opts.fs): Adding ONLY to 10 (Edu, session 32). 5/15 are for dates only.
  const sums = (opts && opts.fs) ? [10] : [5,10,15];
  // 1. Hetu — qi or yun
  if (isHetuPair(srcQi, dstQi))   out.push('Hetu (qi)');
  if (isHetuPair(srcYun, dstYun)) out.push('Hetu (yun)');
  // 2. Adding — qi or yun sums to 5, 10, or 15
  const qSum = srcQi + dstQi, yS = srcYun + dstYun;
  if (sums.includes(qSum))  out.push('Adding qi='+qSum);
  if (sums.includes(yS))    out.push('Adding yun='+yS);
  // 3. Pure Qi — same qi or same yun
  if (srcQi  === dstQi)  out.push('Pure Qi (qi)');
  if (srcYun === dstYun) out.push('Pure Qi (yun)');
  // 4. Family — share at least one Jia Zi family
  const sf = getHexFamilies(srcHex);
  const df = getHexFamilies(dstHex);
  const shared = sf.filter(f => df.includes(f));
  if (shared.length) out.push('Family: ' + shared.join(','));
  // 5. Inverse — getInverseHex(src) === dst
  if (getInverseHex(srcHex) === dstHex) out.push('Inverse Hex');
  return out;
}

// ── Read date settings from _currentDayAnalysis.items ─────────────
// Each rule can only fire on a line (qi or yun) that the date already
// exhibits as a setting (e.g. "Hetu Periods" means yun-line Hetu).
function fsGetDateSettings(){
  const off = { hetuQi:false, hetuYun:false, addingQi:false, addingYun:false,
                pureQiQi:false, pureQiYun:false, family:false, inverse:false };
  if (typeof _currentDayAnalysis === 'undefined' || !_currentDayAnalysis) return off;
  const items = _currentDayAnalysis.items || [];
  const has = test => items.some(test);
  return {
    hetuQi:    has(i => i.text && i.text.includes('Hetu')   && i.text.includes('Elements')),
    hetuYun:   has(i => i.text && i.text.includes('Hetu')   && i.text.includes('Periods')),
    addingQi:  has(i => i.text && i.text.includes('Adding') && i.text.includes('Elements')),
    addingYun: has(i => i.text && i.text.includes('Adding') && i.text.includes('Periods')),
    pureQiQi:  has(i => i.text === 'Pure Qi' || i.text === 'Pure Qi Elements'),
    pureQiYun: has(i => i.text === 'Pure Qi' || i.text === 'Pure Qi Periods'),
    family:    has(i => i.tag === 'family'),
    inverse:   has(i => i.text && i.text.startsWith && i.text.startsWith('Inverse Hex')),
  };
}

// ── Extract family names the current date is bound to ─────────────
// (date has a Family setting only when all 4 pillars share that family
// AND the gender-balance rule passes; analyzeXkdg pushes items like
// {text:"XXX Family", tag:"family"} when so.)
function fsGetDateFamilies(){
  if (typeof _currentDayAnalysis === 'undefined' || !_currentDayAnalysis) return [];
  return (_currentDayAnalysis.items || [])
    .filter(i => i.tag === 'family' && i.text)
    .map(i => i.text.replace(/\s+Family$/,'').trim());
}

// ── hexDateConnectionLabels — facing ↔ day pillar ─────────────────
// Feng-shui rules: yun-line Hetu / Adding only. Pure Qi NOT used.
// Family path: the whole date is bound to a family AND the facing
// hex is in that same family (still requires facing to be Zheng Shen,
// enforced by caller).
function hexDateConnectionLabels(srcHex, srcQi, srcYun, dayHex, dayQi, dayYun, settings){
  const out = [];
  if (isHetuPair(srcYun, dayYun))                 out.push('Hetu (yun)');
  const yS = srcYun + dayYun;
  if ([5,10,15].includes(yS))                     out.push('Adding yun='+yS);
  const dateFams = fsGetDateFamilies();
  if (dateFams.length > 0){
    const srcFams = getHexFamilies(srcHex);
    const shared = srcFams.filter(f => dateFams.includes(f));
    if (shared.length) out.push('Family: ' + shared.join(','));
  }
  return out;
}

// ── waterMatchVsFacing — water ↔ facing pairing rules ─────────────
// Yun-line Hetu/Adding only (no Pure Qi, no Inverse, no qi-line).
// Adding: ONLY to 10 (Edu, session 31). Adding to 5 or 15 pairs two hexagrams of
// the same kind (both Zheng Shen or both Ling Shen); only 10 guarantees one ZS and
// one LS. Session 32: every Feng Shui pair uses only 10; 5/15 only when one side is a date.
// Family path: the water and the FACING share a family — "all in family"
// (facing, water, persons) is the preferred option. The date may communicate
// in any other way; it no longer gates the family path here.
function fsWaterMatchVsFacing(facing, water){
  const labels = [];
  if (isHetuPair(water.yun, facing.yun))                  labels.push('Hetu (yun)');
  const yS = water.yun + facing.yun;
  if (yS === 10)                                          labels.push('Adding yun=10');
  // XKDG exception (Edu, session 32): a period 1 or 9 FACING is always good, and pairs
  // with its Ling Shen water by adding to 5 or 15 (lower cycle now: facing 1 + water 4).
  else if ((facing.yun === 1 || facing.yun === 9) && (yS === 5 || yS === 15))
                                                          labels.push('Adding yun=' + yS + ' (1/9 exception)');
  const fFams = getHexFamilies(facing.hexNum);
  const wFams = getHexFamilies(water.hexNum);
  const shared = fFams.filter(f => wFams.includes(f));
  if (shared.length) labels.push('Family: ' + shared.join(','));
  return labels;
}

// ── fsWaterScore — qi-line points for ranking ─────────────────────
// Each qi-line Hetu/Adding hit adds 1 point. Higher score = better pair.
function fsWaterScore(facing, water){
  let score = 0;
  if (isHetuPair(water.qi, facing.qi))         score += 1;
  const qSum = water.qi + facing.qi;
  if (qSum === 10)                             score += 1;   // FS: Adding only to 10
  // Yin/Yang mountain match (Di Pan facing ↔ Tien Pan water): heavy bonus
  // so YY-aligned pairs always rank above non-aligned ones.
  if (fsYinYangMatch(facing.startDeg + 2.8125, water.centerDeg)) score += 3;
  // Same family as the facing: the preferred option ("all in family"), so it
  // outranks every other bonus.
  const fF = getHexFamilies(facing.hexNum), wF = getHexFamilies(water.hexNum);
  if (fF.some(f => wF.includes(f))) score += 5;
  return score;
}

// ── 24-Mountains Yin/Yang (Pure Yin / Pure Yang 净阴净阳) ──────────
// San He convention: Hetu pairings of trigrams with stems/branches.
//   YANG (12): 乾甲 Qian-Jia · 坤乙 Kun-Yi
//              · 离(午)壬寅戌 Li-Ren-Yin-Xu
//              · 坎(子)癸申辰 Kan-Gui-Shen-Chen
//   YIN  (12): 艮丙 Gen-Bing · 巽辛 Xun-Xin
//              · 震(卯)庚亥未 Zhen-Geng-Hai-Wei
//              · 兑(酉)丁巳丑 Dui-Ding-Si-Chou
// Order matches MTN_24 (compass clockwise from Ren centered at 345°).
const FS_MTN_YANG = [
  true,  true,  true,  false, false, true,    // Ren Zi Gui Chou Gen Yin
  true,  false, true,  true,  false, false,   // Jia Mao Yi Chen Xun Si
  false, true,  false, false, true,  true,    // Bing Wu Ding Wei Kun Shen
  false, false, false, true,  true,  false    // Geng You Xin Xu Qian Hai
];

// ── 24-Mountains → corresponding trigram (San He grouping) ────────
// Each mountain belongs to one of the 8 trigrams via the Hetu pairings above.
const FS_MTN_TRIGRAM = [
  'Li',   'Kan',  'Kan',  'Dui',  'Gen',  'Li',    // Ren Zi Gui Chou Gen Yin
  'Qian', 'Zhen', 'Kun',  'Kan',  'Xun',  'Dui',   // Jia Mao Yi Chen Xun Si
  'Gen',  'Li',   'Dui',  'Zhen', 'Kun',  'Kan',   // Bing Wu Ding Wei Kun Shen
  'Zhen', 'Dui',  'Xun',  'Li',   'Qian', 'Zhen'   // Geng You Xin Xu Qian Hai
];
// ── 24-Mountains → Chinese characters (for Flying Stars module) ───
// Same order as FS_MTN_TRIGRAM. Index 0 = Ren centered at 345°.
const FS_MTN_CHAR = [
  '壬', '子', '癸', '丑', '艮', '寅',  // Ren Zi Gui Chou Gen Yin
  '甲', '卯', '乙', '辰', '巽', '巳',  // Jia Mao Yi Chen Xun Si
  '丙', '午', '丁', '未', '坤', '申',  // Bing Wu Ding Wei Kun Shen
  '庚', '酉', '辛', '戌', '乾', '亥'   // Geng You Xin Xu Qian Hai
];
// Convert compass degrees → Chinese mountain character (one of 24).
// Each mountain occupies 15°. Ren (壬) is centered at 345°, so the index 0
// covers 337.5°-352.5°. Formula matches fsMountainTrigramDi.
function fsMountainCharFromDeg(deg){
  const d = ((deg % 360) + 360) % 360;
  const idx = Math.floor((d + 22.5) / 15) % 24;
  return FS_MTN_CHAR[idx];
}
const FS_TRIGRAM_SYM = {
  'Qian': '☰', 'Kun':  '☷', 'Li':   '☲', 'Kan':  '☵',
  'Gen':  '☶', 'Xun':  '☴', 'Zhen': '☳', 'Dui':  '☱'
};
const FS_TRIGRAM_ZH = {
  'Qian': '乾', 'Kun':  '坤', 'Li':   '离', 'Kan':  '坎',
  'Gen':  '艮', 'Xun':  '巽', 'Zhen': '震', 'Dui':  '兑'
};
// Pure YY trigram numbers (Lo Shu without center 5)
const FS_TRIGRAM_NUM = {
  'Kun':  1, 'Xun': 2, 'Li':   3, 'Dui':  4,
  'Gen':  6, 'Kan': 7, 'Zhen': 8, 'Qian': 9
};
// Trigram lines [bottom, middle, top] — 1=Yang, 0=Yin
const FS_TRIGRAM_LINES = {
  'Qian': [1,1,1], 'Kun':  [0,0,0],
  'Zhen': [1,0,0], 'Gen':  [0,0,1],
  'Li':   [1,0,1], 'Kan':  [0,1,0],
  'Dui':  [1,1,0], 'Xun':  [0,1,1]
};
// Compare two trigrams: returns array of indices (0=bottom, 1=middle, 2=top) where they differ
function fsTrigramLineDiff(t1, t2) {
  const l1 = FS_TRIGRAM_LINES[t1], l2 = FS_TRIGRAM_LINES[t2];
  if (!l1 || !l2) return [];
  const diffs = [];
  for (let i = 0; i < 3; i++) if (l1[i] !== l2[i]) diffs.push(i);
  return diffs;
}
// Compute Pure YY star name for facing/water trigram pair.
// Based on which lines differ between F and W trigrams.
// Lines: 0 = bottom (prima), 1 = middle (seconda), 2 = top (terza)
function fsPureYYStar(fTri, wTri) {
  return fsPureYYStarInfo(fTri, wTri).name;
}
// Same as fsPureYYStar but returns {name, auspicious} object.
// Auspicious stars: Fu Bi, Wu Qu, Tan Lang, Ju Men — these are also Pure YY matches.
// Inauspicious: Lian Zhen, Wen Qu, Po Jun, Lu Cun — these are NOT Pure YY matches.
function fsPureYYStarInfo(fTri, wTri) {
  if (!fTri || !wTri) return { name: '', auspicious: null };
  const diffs   = fsTrigramLineDiff(fTri, wTri);
  const diffKey = diffs.join(',');
  switch (diffKey) {
    case '':      return { name: 'Fu Bi',                       auspicious: true  }; // 0 changes
    case '0':     return { name: 'Lian Zhen',                   auspicious: false }; // only 1st
    case '1':     return { name: 'Wu Qu',                       auspicious: true  }; // only 2nd
    case '2':     return { name: 'Wen Qu',                      auspicious: false }; // only 3rd
    case '0,1':   return { name: 'Po Jun',                      auspicious: false }; // 1st + 2nd
    case '0,2':   return { name: 'Tan Lang',                    auspicious: true  }; // 1st + 3rd
    case '1,2':   return { name: 'Lu Cun',                      auspicious: false }; // 2nd + 3rd
    case '0,1,2': return { name: 'perfect match - Ju Men',      auspicious: true  }; // all three
    default:      return { name: '', auspicious: null };
  }
}

// Di Pan: mountain i centered at compass (i*15 − 15)°. Wu at 180°, Zi at 0°.
function fsMountainYangDi(deg){
  const d = ((deg % 360) + 360) % 360;
  const idx = Math.floor((d + 22.5) / 15) % 24;
  return FS_MTN_YANG[idx];
}
// Tien Pan: Di Pan rotated +7.5° clockwise. So Tien Pan at compass deg
// equals Di Pan at (deg − 7.5°).
function fsMountainYangTien(deg){
  return fsMountainYangDi(deg - 7.5);
}
// Trigram for a Di Pan mountain (used for Facing)
function fsMountainTrigramDi(deg){
  const d = ((deg % 360) + 360) % 360;
  const idx = Math.floor((d + 22.5) / 15) % 24;
  return FS_MTN_TRIGRAM[idx];
}
// Trigram for a Tien Pan mountain (used for Water): same shift as Yang lookup
function fsMountainTrigramTien(deg){
  return fsMountainTrigramDi(deg - 7.5);
}
function fsYinYangMatch(facingDeg, waterDeg){
  return fsMountainYangDi(facingDeg) === fsMountainYangTien(waterDeg);
}

// ── Hex slot lookup: deg → slot info ─────────────────────────────
function fsSlotForDeg(deg){
  const d = ((deg % 360) + 360) % 360;
  let off = (d - 180 + 360) % 360;
  let idx = Math.floor(off / 5.625);
  if (idx < 0) idx = 0;
  if (idx > 63) idx = 63;
  const hexNum = FS_SEQ[idx];
  const startDeg = (180 + idx*5.625) % 360;
  return {idx, hexNum, startDeg,
          endDeg:    (startDeg + 5.625) % 360,
          centerDeg: (startDeg + 2.8125) % 360,
          ...fsQiYun(hexNum)};
}

// Build all 64 slots once (degrees normalized to 0-360 range)
const FS_SLOTS = FS_SEQ.map((h, i) => {
  const qy = fsQiYun(h);
  const startDeg = (180 + i*5.625) % 360;
  return {idx: i, hexNum: h, qi: qy.qi, yun: qy.yun,
          startDeg,
          endDeg:    (startDeg + 5.625) % 360,
          centerDeg: (startDeg + 2.8125) % 360};
});

// Water max angular distance from facing (strict directional constraint)
const FS_WATER_MAX_DEG = 70;

function fsAngularDist(a, b){
  let d = Math.abs(a - b) % 360;
  if (d > 180) d = 360 - d;
  return d;
}

// ═══════════════════════════════════════════════════════════════
//  Luopan visual rendering
// ═══════════════════════════════════════════════════════════════
const FS_LUOPAN_IMG = new Image();

function buildFengShuiView(){
  const view = document.getElementById('fengshui-view');
  if (!view || view.dataset.built === '1') return;
  view.dataset.built = '1';
  view.innerHTML = `
    <div style="max-width:480px;margin:0 auto;font-family:serif;color:#1a1008;">

      <!-- ═══ HOUSE PROFILES (🏠) — DOMINANT, AT TOP ═══ -->
      <div id="fs-house-profiles" style="background:#e8f5e9;border:2px solid #4caf50;border-radius:8px;padding:10px;margin-bottom:12px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;gap:8px;">
          <span style="font-size:14px;font-weight:bold;color:#2e7d32;">🏠 HOUSE PROFILES</span>
          <button onclick="fsAddNewHouse()" style="background:#2e7d32;color:#fff;border:none;border-radius:5px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">+ Add a new house</button>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap;">
          <button onclick="fsExportBackup()" title="Download a .json backup of all houses, persons and settings" style="background:#fff;color:#2e7d32;border:1px solid #2e7d32;border-radius:5px;padding:5px 10px;font-size:11px;font-weight:bold;cursor:pointer;">⬇ Backup</button>
          <button onclick="document.getElementById('fs-restore-input').click()" title="Restore everything from a .json backup file" style="background:#fff;color:#2e7d32;border:1px solid #2e7d32;border-radius:5px;padding:5px 10px;font-size:11px;font-weight:bold;cursor:pointer;">⬆ Restore</button>
          <input type="file" id="fs-restore-input" accept="application/json,.json" style="display:none;" onchange="fsImportBackup(this)">
          <button onclick="fsHouseDB()" title="All saved houses: show, hide or delete them permanently" style="background:#fff;color:#2e7d32;border:1px solid #2e7d32;border-radius:5px;padding:5px 10px;font-size:11px;font-weight:bold;cursor:pointer;">🗄 Houses DB</button>
          <button onclick="if(window.XKDGDigestSetup)XKDGDigestSetup.open()" title="Settings for the daily email (hours + Feng Shui dates of these houses)" style="background:#fff;color:#4a148c;border:1px solid #4a148c;border-radius:5px;padding:5px 10px;font-size:11px;font-weight:bold;cursor:pointer;">📧 Daily email</button>
        </div>
        <div id="fs-house-person-label" style="font-size:11px;color:#666;margin-bottom:6px;"></div>
        <div style="font-size:11px;color:#888;font-style:italic;margin-bottom:8px;">Pick a house to edit its chart and settings. New house → press “+ Add a new house”, then fill the Flying Stars data and read the luopan below.</div>
        <!-- ACTIVE HOUSE DETAIL (cards + placements + Add buttons) — now lives INSIDE House Profiles, at the very top -->
        <div id="fs-house-detail" style="font-size:12px;"></div>
      </div>

      <!-- ═══ FLYING STARS (玄空飛星) — FIRST ═══ -->
      <div id="fs-flying-stars-block" style="background:#fff8e1;border:1px solid #c9a84c;border-radius:6px;padding:8px;margin-bottom:10px;">
        <div style="font-size:11px;color:#8a6a1f;font-weight:bold;margin-bottom:6px;">⭐ FLYING STARS (玄空飛星)</div>
        <div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap;">
          <div style="flex:0 0 140px;min-width:120px;">
            <label style="font-size:11px;color:#666;display:block;">House Facing (°)</label>
            <input type="number" id="fs-house-facing" min="0" max="360" step="0.1" placeholder="e.g. 180"
                   style="width:100%;padding:6px;border:1px solid #8a6a1f;border-radius:4px;font-size:14px;"
                   oninput="fsRedraw()">
          </div>
          <div style="min-width:90px;">
            <label style="font-size:11px;color:#666;display:block;">Period (1-9)</label>
            <input type="number" id="fs-period" min="1" max="9" step="1" placeholder="8"
                   style="width:100%;padding:6px;border:1px solid #8a6a1f;border-radius:4px;font-size:14px;"
                   oninput="fsRedraw()">
          </div>
          <button id="fs-stars-toggle" onclick="fsToggleStars()" style="background:#aaa;color:#fff;border:none;border-radius:4px;padding:8px 12px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">⭐ Show Stars</button>
          <button id="fs-manual-toggle" onclick="fsOpenManualStars()" title="Compile the flying stars chart by hand" style="background:#fff;color:#8a6a1f;border:1px solid #8a6a1f;border-radius:4px;padding:8px 12px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">⭐ Manual</button>
          <button id="fs-replacement-toggle" onclick="fsToggleReplacement()" title="Switch this chart to its 替卦 Replacement version (兼向, near a mountain boundary) — off by default, a practitioner's judgment call" style="background:#fff;color:#e65100;border:1px solid #e65100;border-radius:4px;padding:8px 12px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">替卦 Off</button>
          <button onclick="(typeof FSChartFinder!=='undefined') ? FSChartFinder.open() : alert('fs-chart-finder.js not loaded')" title="Find charts by star position" style="background:#fff;color:#1565c0;border:1px solid #1565c0;border-radius:4px;padding:8px 10px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">🔍 Charts</button>
          <button id="fs-save-house-top" onclick="fsSaveHouse()" title="Save this house profile" style="margin-left:auto;background:#558b2f;color:#fff;border:none;border-radius:4px;padding:8px 12px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">💾 SAVE</button>
        </div>
        <div id="fs-stars-center" style="margin-top:6px;font-size:13px;color:#666;text-align:center;min-height:18px;"></div>
        <div id="fs-manual-badge" style="display:none;margin-top:6px;text-align:center;"></div>
        <div id="fs-manual-editor" style="display:none;margin-top:8px;"></div>
      </div>

      <!-- ═══ XKDG DOOR (🚪) — SECOND ═══ -->
      <div style="background:#fdf6e3;border:1px solid #c9a84c;border-radius:6px;padding:8px;margin-bottom:10px;">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;font-size:12px;">
          <span style="font-size:11px;color:#c9a84c;font-weight:bold;">② 🚪 Internal Door Facing</span>
          <span style="color:#666;font-size:11px;">PERIOD:</span>
          <button id="fs-period-btn" onclick="fsTogglePeriod()" style="background:#8a6a1f;color:#fff;border:none;border-radius:4px;padding:4px 10px;font-size:11px;cursor:pointer;font-weight:bold;">NOW → 2044</button>
          <span id="fs-period-lbl" style="font-style:italic;color:#8a6a1f;font-size:11px;">Zheng Shen = 6-9</span>
        </div>
        <div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap;">
          <div style="flex:1;min-width:120px;">
            <label style="font-size:11px;color:#666;display:block;">Door Facing (°) · 正神 ZS</label>
            <input type="number" id="fs-facing" min="0" max="360" step="0.1" placeholder="e.g. 180"
                   style="width:100%;padding:6px;border:1px solid #c9a84c;border-radius:4px;font-size:14px;"
                   oninput="fsRedraw()" onchange="fsCheckFacingZS()">
            <button onclick="fsFacingFromMap('fs-facing')" title="Measure door facing from satellite map (magnetic)"
                    style="margin-top:4px;width:100%;background:#fff;color:#c9a84c;border:1px solid #c9a84c;border-radius:4px;padding:5px;font-size:11px;font-weight:bold;cursor:pointer;">📍 Measure facing</button>
          </div>
          <div style="flex:1;min-width:120px;">
            <label style="font-size:11px;color:#666;display:block;">Water (°) · 零神 LS</label>
            <div style="display:flex;gap:4px;">
              <input type="number" id="fs-water" min="0" max="360" step="0.1" placeholder="optional"
                     style="flex:1;padding:6px;border:1px solid #4a9ead;border-radius:4px;font-size:14px;"
                     oninput="fsRedraw()" onchange="fsCheckWaterLS()">
              <button onclick="fsSuggestWater()" title="Suggest closest favorable Water position" style="background:#4a9ead;color:#fff;border:none;border-radius:4px;padding:0 10px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">💡 Suggest</button>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══ LUOPAN MODE TOGGLE ═══ -->
      <div style="display:flex;gap:6px;justify-content:center;align-items:center;flex-wrap:wrap;margin-bottom:10px;">
        <button id="fs-mode-fs" onclick="fsSetLuopanMode('fs')" style="background:#8a6a1f;color:#fff;border:none;border-radius:4px;padding:6px 14px;font-size:11px;font-weight:bold;cursor:pointer;">⭐ FS only</button>
        <button id="fs-mode-xkdg" onclick="fsSetLuopanMode('xkdg')" style="background:#aaa;color:#fff;border:none;border-radius:4px;padding:6px 14px;font-size:11px;font-weight:bold;cursor:pointer;">🚪 XKDG only</button>
        <button id="fs-mode-both" onclick="fsSetLuopanMode('both')" style="background:#aaa;color:#fff;border:none;border-radius:4px;padding:6px 14px;font-size:11px;font-weight:bold;cursor:pointer;">⭐🚪 Both</button>
        <span style="width:1px;height:18px;background:#ddd;margin:0 2px;"></span>
        <button id="fs-mode-floorplan" onclick="fsToggleFloorplanView()" title="Show the saved floor plan in place of the luopan" style="background:#5d4037;color:#fff;border:none;border-radius:4px;padding:6px 14px;font-size:11px;font-weight:bold;cursor:pointer;">🏠 Floorplan</button>
        <button id="fs-hexfilter-btn" onclick="fsToggleHexFilterPanel()" title="Show on the luopan only the hexagrams you select (multiple choice)" style="background:#fff;color:#6a1b9a;border:1px solid #6a1b9a;border-radius:4px;padding:6px 14px;font-size:11px;font-weight:bold;cursor:pointer;">🔍 Filter</button>
      </div>
      <div id="fs-hexfilter-panel" style="display:none;background:#faf5ff;border:1px solid #ce93d8;border-radius:8px;padding:8px 10px;margin:-4px auto 10px;max-width:760px;font-size:12px;"></div>

      <div id="fs-canvas-wrap" style="position:relative;width:100%;aspect-ratio:1100/1130;max-width:760px;margin:0 auto 10px;">
        <canvas id="fs-canvas" width="1100" height="1130" style="width:100%;height:100%;"></canvas>
        <div id="fs-cardview-html" style="display:none;position:absolute;inset:0;align-items:center;justify-content:center;overflow:auto;padding:10px;box-sizing:border-box;"></div>
        <button id="fs-orient-toggle" onclick="fsToggleLuopanOrient()" title="Rotate the luopan so the house facing is at the top" style="position:absolute;top:8px;right:8px;z-index:6;background:#0d47a1;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.3);">⤴ Facing up</button>
        <button id="fs-sunmoon-toggle" onclick="(typeof SunMoonMountain!=='undefined') ? SunMoonMountain.toggle() : alert('sun-moon.js not loaded')" title="Show where the Sun ☀️ and Moon 🌙 currently sit on the 24-mountain wheel, and their trine (三合, ±8 mountains) partners" style="position:absolute;top:8px;left:8px;z-index:6;background:#fff;color:#4527a0;border:1px solid #4527a0;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.3);">☀️🌙 Time</button>
        <button id="fs-cardview-toggle" onclick="fsToggleCardView()" title="Flat Flying Stars card (facing/period already selected)" style="position:absolute;bottom:8px;right:8px;z-index:6;background:#fff;color:#6a1b9a;border:1px solid #6a1b9a;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.3);">📄 Card</button>
        <!-- Session 26 (Edu): the four corner buttons are replaced by ONE drop-down.
             The buttons themselves are KEPT in the DOM, only hidden: every module that
             drives them keeps working untouched (floorplan-daliuren.js creates and styles
             its own DLR button, fsToggleCardView/fsToggleLuopanOrient rewrite their
             labels). The menu is a thin façade that clicks them and reads their state. -->
        <style>
          #fs-canvas-wrap > #fs-sunmoon-toggle,
          #fs-canvas-wrap > #fs-orient-toggle,
          #fs-canvas-wrap > #fs-cardview-toggle,
          #fs-canvas-wrap > #fs-dlr-toggle { display: none !important; }
        </style>
        <!-- Session 32 (Edu): the dice moved to the main CHARTS button. -->
        <button id="fs-luopan-size" onclick="fsToggleLuopanSize()"
          title="Full-size luopan / compact"
          style="position:absolute;bottom:8px;right:8px;z-index:31;background:#fff;
                 color:#4527a0;border:1px solid #4527a0;border-radius:6px;padding:8px 6px;font-size:15px;
                 font-weight:bold;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.3);line-height:1;">\u2922</button>
        <button type="button" id="fs-luopan-menu" onclick="fsLuopanMenuOpen(event)"
          title="Luopan views and overlays"
          style="position:absolute;top:8px;right:8px;z-index:31;background:#fff;color:#4527a0;
                 border:1px solid #4527a0;border-radius:6px;padding:6px 2px;font-size:16px;
                 font-weight:bold;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.3);width:46px;
                 min-width:46px;text-align:center;line-height:1.2;">\u2630</button>
        <img id="fs-floorplan-view" alt="Saved floor plan" style="display:none;position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff;border-radius:8px;">
        <button id="fs-floorplan-back" onclick="_fsRestoreLuopanView()" title="Back to the luopan" style="display:none;position:absolute;top:8px;right:8px;z-index:6;background:#5d4037;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.3);">↩ Luopan</button>
        <button id="fs-floorplan-del" onclick="fsRemoveActiveFloorplan()" title="Remove this floor plan" style="display:none;position:absolute;top:8px;left:8px;z-index:6;background:#c62828;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.3);">🗑 Remove plan</button>
      </div>

      <!-- (Active house detail moved UP into the green HOUSE PROFILES box.) -->
      <!-- (Generic water-feature scan moved DOWN into the ⚡ OPERATIVE area.) -->

      <div id="fs-legend" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:10px;font-size:11px;"></div>

      <!-- Date-selection controls (DIRECTION / Purpose / SCAN) intentionally removed:
           the Feng Shui setup must not mix the date-selection wing. Dates appear only
           as answers to a query (e.g. the Bed / Desk SCAN buttons). -->

      <!-- Qimen-hours & Find-charts buttons relocated next to ⭐ Manual in the
           Flying Stars block (main sector). -->

      <!-- ═══ 🚪 XKDG buttons ═══ -->
      <div style="font-size:11px;font-weight:bold;color:#c9a84c;margin-bottom:4px;">🚪 XKDG</div>

      <div id="fs-xkdg-detail" style="font-size:12px;margin-bottom:8px;"></div>

      <div style="display:flex;gap:8px;margin-bottom:10px;justify-content:center;flex-wrap:wrap;">
        <button onclick="fsFindDates()" style="background:#1565c0;color:#fff;border:none;border-radius:6px;padding:6px 14px;font-weight:bold;font-size:12px;cursor:pointer;">🔎 Find matching dates</button>
        <button class="fs-recall-fs-btn" onclick="fsRecallFlyingStars()" style="background:#fff;color:#8a6a1f;border:1px solid #8a6a1f;border-radius:6px;padding:6px 14px;font-weight:bold;font-size:12px;cursor:pointer;">⭐ Recall Flying Stars</button>
      </div>

      <div id="fs-results-area"></div>

      <!-- ═══ ⚡ ACTIVATION (dynamic) — AT THE BOTTOM ═══ -->
      <div id="fs-operative" style="background:#ede7f6;border:2px solid #5e35b1;border-radius:8px;padding:10px;margin-top:18px;">
        <div style="font-size:14px;font-weight:bold;color:#4527a0;margin-bottom:4px;">⚡ ACTIVATION</div>
        <div style="font-size:11px;color:#666;font-style:italic;margin-bottom:10px;">Setup lives above in House Profiles. Here you pick a <strong>quadrant</strong> and a <strong>Purpose</strong>, then scan for future dates/hours that carry <strong>both</strong> the Main Purpose conditions (XKDG) <strong>and</strong> the Feng Shui activation conditions (Qimen door). Dates appear only as answers.</div>

        <!-- Current context (date / person analysis) — moved here from the top -->
        <div id="fs-context" style="background:#fff8e1;border:1px solid #c9a84c;border-radius:8px;padding:10px;margin:0 0 10px;font-size:13px;line-height:1.5;"></div>

        <!-- ⚡ PURPOSE ACTIVATION — pick a Purpose → scan future dates/hours.
             Mode A (default): quadrant free → all 8 palaces.
             Mode B (💧 Water palaces only): same purpose, restricted to the water
             palaces of the active house (from House Profiles). -->
        <div id="fs-purpact-block" style="background:#e0f2f1;border:1px solid #00897b;border-radius:8px;padding:10px;margin:0 0 10px;">
          <div style="font-size:12px;font-weight:bold;color:#00695c;margin-bottom:8px;">🎯 PURPOSE ACTIVATION</div>
          <div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap;">
            <div style="flex:1;min-width:170px;">
              <label style="font-size:11px;color:#666;display:block;margin-bottom:2px;">Purpose <button type="button" onclick="openPurposeGuide(document.getElementById('fs-purpact-purpose').value)" title="What this purpose looks for (a good date + Feng Shui activation)" style="background:#ede7f6;border:1px solid #b39ddb;color:#4527a0;cursor:pointer;font-size:11px;font-weight:700;padding:1px 8px;border-radius:11px;vertical-align:middle;margin-left:4px;">📖 Guide</button></label>
              <select id="fs-purpact-purpose" style="width:100%;padding:6px;border:1px solid #00897b;border-radius:4px;font-size:14px;">
                <option value="health">🏥 Health · Rest 休</option>
                <option value="career">💼 Career · Open 開 / View 景</option>
                <option value="wealth">💰 Wealth · Birth 生 (+Wu 戊)</option>
                <option value="relationship">❤️ Relationship · Rest 休</option>
                <option value="journey">✈️ Journey · Rest 休</option>
                <option value="speak">🎤 Speak · View 景</option>
                <option value="legal">⚖️ Legal · Shocking 驚 +San Qi</option>
              </select>
            </div>
            <div style="flex:1;min-width:150px;">
              <label style="font-size:11px;color:#666;display:block;">House</label>
              <select id="fs-purpact-house" onmousedown="_fsPurpactPopulateHouses()" onchange="_fsPurpactPopulateTarget()" style="width:100%;padding:6px;border:1px solid #00897b;border-radius:4px;font-size:14px;">
                <option value="">— active —</option>
              </select>
            </div>
            <div style="flex:0 0 80px;">
              <label style="font-size:11px;color:#666;display:block;">Days</label>
              <input type="number" id="fs-purpact-days" min="1" max="120" value="30" style="width:100%;padding:6px;border:1px solid #00897b;border-radius:4px;font-size:14px;">
            </div>
            <button onclick="fsPurposeActivationScan()" style="background:linear-gradient(135deg,#00897b,#26a69a);color:#fff;font-weight:bold;font-size:14px;padding:10px 16px;border:none;border-radius:8px;cursor:pointer;white-space:nowrap;">🔎 SCAN</button>
          </div>
          <div style="margin-top:8px;">
            <label style="font-size:11px;color:#666;display:block;margin-bottom:2px;">Target (where to look)</label>
            <select id="fs-purpact-target" style="width:100%;padding:6px;border:1px solid #00897b;border-radius:4px;font-size:13px;">
              <option value="">All quadrants (free) — search all 8 palaces</option>
            </select>
            <span id="fs-purpact-hint" style="font-size:11px;color:#777;font-style:italic;display:block;margin-top:4px;"></span>
          </div>
          <div style="margin-top:6px;">
            <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:bold;color:#5d4037;cursor:pointer;">
              <input type="checkbox" id="fs-purpact-zsls" onchange="fsPurposeActivationScan()">
              🧭 + Zheng Shen / Ling Shen (XKDG) — also check the house's main door facing/water
            </label>
          </div>
          <div style="font-size:11px;color:#777;font-style:italic;margin-top:6px;">Pick a <b>Target</b>: <b>All quadrants</b> searches everywhere and reports where the purpose's door appears; <b>Water palaces</b> restricts to your placed water features; or pick a specific <b>向星 Water star</b> / <b>山星 Mountain star</b> of the saved chart to scan the palace where that star sits (some purposes work better on a specific mountain star). Either way the result combines the Qimen door (Feng Shui) with the matching Main Purpose (XKDG). Check <b>Zheng Shen / Ling Shen</b> to ALSO fold in the same door-facing + water compatibility check used in House Profiles' own 🔎 SCAN.</div>
          <div id="fs-purpact-results" style="margin-top:10px;"></div>
          <div id="fs-purpact-chart" style="margin-top:10px;"></div>
          <!-- 🔧 Fine-tune (advanced) — free choice of star on the general chart -->
          <div id="fs-op-finetune" style="border-top:1px dashed #80cbc4;padding-top:8px;margin-top:10px;">
            <button onclick="fsQimenStimulate(null)" style="background:#fff;color:#00695c;border:1px solid #4db6ac;border-radius:4px;padding:3px 10px;font-size:10px;font-weight:bold;cursor:pointer;" title="Free choice of target star on the general chart — advanced use">🔧 Fine-tune target (advanced)</button>
            <span style="font-size:10px;color:#999;font-style:italic;margin-left:6px;">Free choice of star on the general chart — for advanced students.</span>
          </div>
        </div>

        <!-- 💧 Add a generic water feature → scan good dates/hours to activate it (XKDG + Qimen) -->
        <div id="fs-wateract-block" style="background:#e0f2f1;border:1px solid #00897b;border-radius:8px;padding:10px;margin:0 0 10px;">
          <div style="font-size:12px;font-weight:bold;color:#00695c;margin-bottom:8px;">① 💧 General water feature (aquarium / fountain) — by palace</div>
          <div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap;">
            <div style="flex:1;min-width:150px;">
              <label style="font-size:11px;color:#666;display:block;">Palace</label>
              <select id="fs-wateract-dir" style="width:100%;padding:6px;border:1px solid #00897b;border-radius:4px;font-size:14px;">
                <option value="">— select —</option>
                <option value="N">N 坎</option><option value="NE">NE 艮</option><option value="E">E 震</option><option value="SE">SE 巽</option>
                <option value="S">S 離</option><option value="SW">SW 坤</option><option value="W">W 兌</option><option value="NW">NW 乾</option>
              </select>
            </div>
            <div style="flex:0 0 80px;">
              <label style="font-size:11px;color:#666;display:block;">Days</label>
              <input type="number" id="fs-wateract-days" min="1" max="120" value="7" style="width:100%;padding:6px;border:1px solid #00897b;border-radius:4px;font-size:14px;">
            </div>
            <button onclick="fsWaterActivationScan()" style="background:linear-gradient(135deg,#00897b,#26a69a);color:#fff;font-weight:bold;font-size:14px;padding:10px 16px;border:none;border-radius:8px;cursor:pointer;white-space:nowrap;">🔎 SCAN dates</button>
            <button onclick="fsGenWaterSaveToHouse()" title="Save this water feature into the active house" style="background:#fff;color:#00695c;border:1px solid #00695c;font-weight:bold;font-size:12px;padding:9px 14px;border-radius:8px;cursor:pointer;white-space:nowrap;">💾 Save to house</button>
          </div>
          <div style="margin-top:6px;">
            <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:bold;color:#5d4037;cursor:pointer;">
              <input type="checkbox" id="fs-wateract-zsls" onchange="fsWaterActivationScan()">
              🧭 + Zheng Shen / Ling Shen (XKDG) — also check the house's main door facing/water
            </label>
          </div>
          <div id="fs-wateract-results" style="margin-top:10px;"></div>
        </div>

        <!-- 🎯 "Activate a setting" — replaced by the PURPOSE ACTIVATION block above.
             Kept hidden (not deleted) because the saved-settings "🔎 Scan dates"
             button still uses this engine to derive the target star and open QFS. -->
        <div id="fs-op-activate" style="display:none;"></div>
      </div>
    </div>`;

  // Inject legend
  const lg = document.getElementById('fs-legend');
  lg.innerHTML = `
    <span><span style="display:inline-block;width:12px;height:12px;background:rgba(180,40,40,0.25);border:1px solid #c9a84c;vertical-align:middle;"></span> 正神</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:rgba(40,80,180,0.25);border:1px solid #c9a84c;vertical-align:middle;"></span> 零神</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:rgba(0,220,80,0.6);vertical-align:middle;"></span> ✓ Door Facing for date</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:rgba(0,200,255,0.6);vertical-align:middle;"></span> Water for facing</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:rgba(255,200,0,0.8);vertical-align:middle;"></span> Selected facing</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:rgba(0,200,255,0.45);border:1px solid rgba(0,100,180,0.7);vertical-align:middle;"></span> Water ±70° zone</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:rgba(255,30,30,0.8);vertical-align:middle;"></span> Invalid water</span>`;

  // Load image
  if (!FS_LUOPAN_IMG.src){
    FS_LUOPAN_IMG.onload = () => fsRedraw();
    FS_LUOPAN_IMG.src = "icons/luopan.jpg";
  }
}

function fsTogglePeriod(){
  FS_POST_2044 = !FS_POST_2044;
  document.getElementById('fs-period-btn').textContent = FS_POST_2044 ? 'POST 2044' : 'NOW → 2044';
  document.getElementById('fs-period-lbl').textContent = FS_POST_2044 ? 'Zheng Shen = 1-4' : 'Zheng Shen = 6-9';
  fsRedraw();
}

// ── Flying Stars (玄空飛星) toggle state ───────────────────────────
let FS_STARS_ON = true;
// Compact luopan is the DEFAULT (Edu, session 26). Remembered per device.
let _fsLuopanCompact = true;
try { _fsLuopanCompact = (localStorage.getItem('xkdg_luopan_full') !== '1'); } catch (e) {}
// ── Luopan orientation ───────────────────────────────────────────────────────
// 'regular' = South at top (DEFAULT — the app's absolute display rule, never
//             changes the maths). 'top' = the whole luopan (image + stars +
//             arrows) is rotated so the HOUSE FACING sits at the top; the star
//             numbers and arrow labels stay upright.
// _fsLuopanRot holds the degrees added to every luopan angle. It is 0 in
// 'regular', so Regular is byte-for-byte identical to the previous behaviour.
var _fsLuopanOrient = 'regular';
var _fsLuopanRot = 0;
// 替卦 (Replacement chart) toggle — off by default. NOT automatic: even when the
// house facing sits near a mountain boundary (兼向), whether to read it as a
// Replacement chart is a practitioner's judgment call, not a rule the app applies
// on its own. Shared by the main Water luopan (fsDrawFlyingStars) and the
// Bed/Desk section luopan (fsDrawSectionLuopan) — both read this same flag.
var _fsReplacementOn = false;
// Card view (Edu, session 23): flat, non-Luopan Flying Stars chart for the
// facing/period ALREADY selected in the panel (or the manual override chart,
// same one FS_STARS_ON's Luopan mode already respects). Renderer only, no
// new calculation.
//
// HTML table, NOT canvas — Edu pointed out the app already has the right
// visual format for this kind of chart: showQimenChart()'s table just above
// (title bar, green borders, per-cell layout). This reuses that exact
// grammar with Flying Stars fields (山/向/運) in place of QMDJ's (deity/
// door/stems), instead of a bespoke canvas drawing.
var _fsCardViewOn = false;
function flyingStarsChartHtml(chart, boxW){
  if (!chart) return '';
  var GREEN = '#0d5e2c';
  var DIR_LBL = ['SE','S','SW','E','','W','NE','N','NW'];   // same idx scheme as flying-stars.js (South-top)
  var luoshu = FlyingStars.LUOSHU_BASE;
  var sittingIdx = FlyingStars.DIR_TO_INDEX[chart.sittingDirection];

  // Proportional sizing (session 23 fix): the card used to have a hardcoded
  // max-width:480px and fixed px font sizes, so on the wrap's real ~760px it
  // rendered small and centred in a lot of empty space — it never filled the
  // area the Luopan does. Same approach the (now-removed) canvas renderer
  // used: every size is a FRACTION of the actual available width, so the
  // card fills #fs-canvas-wrap exactly like the Luopan canvas does.
  var W = (boxW > 200) ? boxW : 480;
  var cell = W / 3;
  var fTitle = Math.round(W * 0.034);
  var fDirLbl = Math.round(cell * 0.11);
  var fLuoshu = Math.round(cell * 0.13);
  var fStar = Math.round(cell * 0.22);
  var fBase = Math.round(cell * 0.30);
  var fFooter = Math.round(W * 0.026);
  var padCell = Math.max(4, Math.round(cell * 0.05));

  function cellHtml(idx){
    var isSitting = (idx === sittingIdx);
    var bg = isSitting ? '#fff3b0' : '#fff';
    var border = isSitting ? '3px solid #f9a825' : '1px solid ' + GREEN;
    var dirTxt = DIR_LBL[idx] || '';
    return '<td style="background:'+bg+';padding:'+padCell+'px;border:'+border+';width:33%;height:1px;">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-start;">'
      +   '<span style="color:#666;font-size:'+fDirLbl+'px;font-weight:bold;">'+dirTxt+'</span>'
      +   '<span style="color:#999;font-size:'+fLuoshu+'px;">'+luoshu[idx]+'</span>'
      + '</div>'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:2px;">'
      +   '<span style="color:#0a6e1f;font-weight:bold;font-size:'+fStar+'px;">'+chart.sittingStars[idx]+'</span>'
      +   '<span style="color:#cc0000;font-weight:bold;font-size:'+fStar+'px;">'+chart.facingStars[idx]+'</span>'
      + '</div>'
      + '<div style="text-align:center;font-weight:bold;color:#1a1a2e;font-size:'+fBase+'px;margin-top:2px;">'+chart.baseStars[idx]+'</div>'
      + '</td>';
  }

  var fPos = FlyingStars.getMountainPosition(chart.facingMountain);
  var sPos = FlyingStars.getMountainPosition(chart.sittingMountain);
  var fDeg = fPos ? Math.round(FlyingStars.mountainDegree(fPos.direction, fPos.position)) : null;
  var sDeg = sPos ? Math.round(FlyingStars.mountainDegree(sPos.direction, sPos.position)) : null;
  var fLabel = fPos ? (fPos.direction + fPos.position) : '?';
  var sLabel = sPos ? (sPos.direction + sPos.position) : '?';
  var fPy = FlyingStars.MOUNTAIN_PINYIN[chart.facingMountain] || '';
  var sPy = FlyingStars.MOUNTAIN_PINYIN[chart.sittingMountain] || '';
  var replBadge = chart.replacement
    ? ' <span style="background:#fff3e0;color:#e65100;border:1px solid #ffb74d;border-radius:4px;padding:1px 6px;font-size:'+Math.round(fFooter*0.9)+'px;font-weight:bold;">替卦 Repl</span>'
    : '';

  var html = '<div style="width:100%;max-width:'+W+'px;margin:0 auto;border-radius:8px;overflow:hidden;background:'+GREEN+';">';
  html += '<div style="background:#fff;color:'+GREEN+';padding:'+Math.round(W*0.02)+'px '+Math.round(W*0.03)+'px;font-weight:bold;font-size:'+fTitle+'px;text-align:center;border-bottom:2px solid '+GREEN+';">'
       +   '\u2b50 Period ' + chart.period + ' Flying Stars' + replBadge
       + '</div>';
  html += '<table style="width:100%;border-collapse:collapse;background:'+GREEN+';">';
  html += '<tr>' + cellHtml(0) + cellHtml(1) + cellHtml(2) + '</tr>';
  html += '<tr>' + cellHtml(3) + cellHtml(4) + cellHtml(5) + '</tr>';
  html += '<tr>' + cellHtml(6) + cellHtml(7) + cellHtml(8) + '</tr>';
  html += '</table>';
  html += '<div style="background:#fff;color:#444;padding:'+Math.round(W*0.015)+'px '+Math.round(W*0.03)+'px;text-align:center;font-size:'+fFooter+'px;border-top:2px solid '+GREEN+';">'
       +   'FACING ' + (fDeg != null ? fDeg + '\u00b0' : '?') + ' \u00b7 ' + fLabel + ' ' + chart.facingMountain + ' ' + fPy
       +   '<br>SITTING ' + (sDeg != null ? sDeg + '\u00b0' : '?') + ' \u00b7 ' + sLabel + ' ' + chart.sittingMountain + ' ' + sPy
       + '</div>';
  html += '</div>';
  return html;
}
function fsRenderCardView(){
  var box = document.getElementById('fs-cardview-html');
  if (!box) return;
  if (typeof FlyingStars === 'undefined') { box.innerHTML = ''; return; }
  var chart = null;
  if (window._fsManualChart) {
    chart = window._fsManualChart;
  } else {
    var hfInput = document.getElementById('fs-house-facing');
    var pInput  = document.getElementById('fs-period');
    if (!hfInput || !pInput) { box.innerHTML = ''; return; }
    var hfDeg = parseFloat(hfInput.value);
    var period = parseInt(pInput.value, 10);
    if (isNaN(hfDeg) || isNaN(period) || period < 1 || period > 9) {
      box.innerHTML = '<div style="color:#aaa;text-align:center;padding:20px;font-size:12px;">Enter House Facing (\u00b0) and Period (1-9) first</div>';
      return;
    }
    var mountainChar = fsMountainCharFromDeg(hfDeg);
    try { chart = FlyingStars.calculate(period, mountainChar, _fsReplacementOn); }
    catch (e) { box.innerHTML = '<div style="color:#c00;text-align:center;padding:20px;font-size:12px;">\u26a0 ' + e.message + '</div>'; return; }
  }
  try {
    var wrapEl = document.getElementById('fs-canvas-wrap');
    var W = (wrapEl && wrapEl.clientWidth > 0) ? wrapEl.clientWidth : (box.clientWidth || 480);
    // Session 26 (Edu): the card filled the whole wrap and read far too large. Every size
    // inside flyingStarsChartHtml is a fraction of the width it is given, so handing it two
    // thirds shrinks the card as a whole — cells, fonts and gaps stay in proportion.
    // It stays centred because #fs-cardview-html is a centring flex box.
    box.innerHTML = flyingStarsChartHtml(chart, Math.round(W * 2 / 3));
  }
  catch (e) { console.warn('flyingStarsChartHtml', e); box.innerHTML = ''; }
}

// ── Luopan drop-down (session 26) ────────────────────────────────────────
// One menu instead of four corner buttons. Every entry acts by CLICKING the real
// button, so the existing handlers, state and styling stay the single source of
// truth — nothing here duplicates their logic.
// Session 28 (Edu): ONLY "QMDJ any date" goes back to where it was before session 26 -
// its own dice button in the BOTTOM-LEFT corner. It is a single action, so it is a plain
// button rather than a drop-down, and it calls fsLuopanMenuAct like everything else, so
// the behaviour is unchanged. Everything else, the two annual charts included, stays in
// the hamburger.
var FS_LUOPAN_MENU = [
  // Session 33 (Edu): the view-mode row moved into this ☰ (one menu, at the right).
  // Session 34 (Edu): no ✓ prefix — the native radio on the right already shows the choice,
  // and the prefix misaligned the first three rows.
  { v: 'm-fs',   btn: 'fs-mode-fs',   label: function () { return '\u2b50 FS only' + (_fsLuopanMode === 'fs' ? ' \u00b7 ON' : ''); } },
  { v: 'm-xkdg', btn: 'fs-mode-xkdg', label: function () { return '\ud83d\udeaa XKDG only' + (_fsLuopanMode === 'xkdg' ? ' \u00b7 ON' : ''); } },
  { v: 'm-both', btn: 'fs-mode-both', label: function () { return '\u2b50\ud83d\udeaa Both' + (_fsLuopanMode === 'both' ? ' \u00b7 ON' : ''); } },
  { v: 'm-filter', btn: 'fs-hexfilter-btn', label: function (b) { return '\ud83d\udd0d Filter hexagrams' + (b && /\(\d+\)/.test(b.textContent) ? ' ' + b.textContent.match(/\(\d+\)/)[0] : ''); } },
  // Session 34 (Edu: "non vedo la cura"): the Cure filter straight from the ☰ (it is also in Filter hexagrams).
  { v: 'm-cure', btn: null, label: function () { return '\ud83c\udf3f Cure' + (window._fsHexFilter && window._fsHexFilter.cure ? ' \u00b7 ON' : ''); } },
  // Session 35 (Edu: "non vedo water"): the 💧 Water-for-facing filter straight from the ☰ —
  // shows the valid waters for the active facing (e.g. the Bed picked below in FACING).
  { v: 'm-wat', btn: null, label: function () { return '\ud83d\udca7 Water for facing' + (window._fsHexFilter && window._fsHexFilter.wat ? ' \u00b7 ON' : ''); } },
  { v: 'm-plan', btn: 'fs-mode-floorplan', label: function () { return '\ud83c\udfe0 Floorplan'; } },
  { v: 'orient',   btn: 'fs-orient-toggle',   label: function (b) { return b ? b.textContent.trim() : '\u2934 Facing up'; } },
  { chart: true, v: 'time',     btn: 'fs-sunmoon-toggle',  label: function () { return '\u2600\ufe0f\ud83c\udf19 Sun & Moon formula'; } },
  // Session 43 (Edu): Tai Sui / Sui Po / Five Yellow / San Sha / Wu Ji of the main calendar date (time-afflictions.js).
  { chart: true, v: 'sha', btn: null, label: function () {
      return '\ud83e\udded Tai Sui \u00b7 Sha (year)' + (window.XKDGAfflictions && XKDGAfflictions.isOn() ? ' \u00b7 ON' : ''); } },
  { chart: true, v: 'card',     btn: 'fs-cardview-toggle', label: function (b) {
      var on = b && b.textContent.indexOf('Luopan') >= 0;
      return on ? '\ud83e\udded Back to Luopan' : '\u25a6 Flying star chart'; } },
  { chart: true, v: 'qmdj',     btn: null, label: function () {
      return (window.FlyingStarsQimen && window.FlyingStarsQimen.isAnnualOn && window.FlyingStarsQimen.isAnnualOn())
        ? '\u2733\ufe0f QMDJ annual chart \u00b7 ON' : '\u2733\ufe0f QMDJ annual chart'; } },
  { chart: true, v: 'qmdjring', btn: null, label: function () {
      return (window.QMDJAnnual && window.QMDJAnnual.isRingOn && window.QMDJAnnual.isRingOn()
              && !(window.QMDJAnnual.ringSrc && window.QMDJAnnual.ringSrc() === 'liqi'))
        ? '\u2733\ufe0f QMDJ annual chart \u00b7 ring ON' : '\u2733\ufe0f QMDJ annual chart \u00b7 ring'; } },
  // Session 58 (Edu): the QMDJ Li Qi chart, its eight cells set around the luopan.
  { chart: true, v: 'liqiring', btn: null, label: function () {
      return (window.QMDJAnnual && window.QMDJAnnual.isRingOn && window.QMDJAnnual.isRingOn()
              && window.QMDJAnnual.ringSrc && window.QMDJAnnual.ringSrc() === 'liqi')
        ? '\ud83c\udfe0 QMDJ Li Qi \u00b7 ring ON' : '\ud83c\udfe0 QMDJ Li Qi \u00b7 ring'; } },
  { chart: true, v: 'dlr',      btn: 'fs-dlr-toggle', label: function (b) {
      var on = b && /\bON\b/.test(b.textContent);
      return '\ud83c\udc04 DLR annual chart' + (on ? ' ON' : ''); } }
  // Session 32 (Edu): 'DLR any date' moved to the main CHARTS button.
];

// ── 🧭 Facing sub-menu (session 34, Edu) ─────────────────────────────────
// "quando parliamo di facing si dovrebbe includere anche door facing (external or
// internal), bed, desk or item … selezionabili … e poi posso visualizzare il resto sul
// Luopan". The facings of the ACTIVE floor are listed in the luopan ☰; picking one copies
// its facing (and its water / fountain / yang source, or nothing) into the Facing / Water
// inputs, so the luopan and every filter that uses the facing (💧 Water for facing,
// ☯ Pure Yin/Yang, Good today) follow it. Bed: facing = sitting + 180 (as in the Bed section).
function _fsFacingSources(){
  var out = [];
  try {
    var ref = (typeof _fsActiveHouseRef === 'function') ? _fsActiveHouseRef() : null;
    var f = ref && ref.floor;
    var num = function(x){ var n = parseFloat(x); return isNaN(n) ? null : n; };
    // Session 49 (Edu): the House facing first - it is the default
    var hfv = num((document.getElementById('fs-house-facing') || {}).value);
    if (hfv != null) out.push({ label: '\ud83c\udfe0 House', facing: hfv, water: null, house: true });
    if (f){
      (f.doors || []).forEach(function(d){
        if (d.facing == null) return;
        var ic = d.kind === 'item' ? '\ud83d\udd36' : '\ud83d\udeaa';
        var kind = d.kind === 'item' ? 'item' : d.kind === 'internal' ? 'internal' : 'external';
        out.push({ label: ic + ' ' + d.name + ' (' + kind + ')', facing: num(d.facing), water: num(d.water) });
      });
      var st = f.settings || {};
      (st.bed || []).forEach(function(b){
        var sit = num(b.bedSitting); if (sit == null) return;
        out.push({ label: '\ud83d\udecf ' + (b.name || 'Bed'), facing: (sit + 180) % 360, water: num(b.bedWater) });
      });
      (st.desk || []).forEach(function(k){
        var fc = num(k.deskFacing); if (fc == null) return;
        out.push({ label: '\ud83e\ude91 ' + (k.name || 'Desk'), facing: fc, water: num(k.deskWater) });
      });
    }
    // The Bed / Desk being set up now (not saved yet)
    var bs = num((document.getElementById('fs-bed-sitting') || {}).value);
    if (bs != null) out.push({ label: '\ud83d\udecf Bed (current)', facing: (bs + 180) % 360, water: num((document.getElementById('fs-bed-water') || {}).value) });
    var dk = num((document.getElementById('fs-desk-facing') || {}).value);
    if (dk != null) out.push({ label: '\ud83e\ude91 Desk (current)', facing: dk, water: num((document.getElementById('fs-desk-water') || {}).value) });
  } catch (e) {}
  return out;
}
// Session 49 (Edu: "come lo vedo che è stata selezionata la facciata della porta"): the saved
// facing in use = the one picked from the ☰ FACING list; with no pick, every saved facing whose
// degrees equal the Facing input. Used for the caption on the luopan and to lighten the colours.
function _fsFacingInUse(){
  var cur = parseFloat((document.getElementById('fs-facing') || {}).value);
  if (isNaN(cur)) return null;
  var list = [], names = [];
  try { list = _fsFacingSources(); } catch (e) {}
  var same = list.filter(function(it){ return it.facing != null && Math.abs(cur - it.facing) < 0.05; });
  var pk = window._fsFacingPick, pd = window._fsFacingPickDeg;
  if (pk && pd != null && Math.abs(cur - pd) < 0.05) names = [pk];
  else names = same.map(function(it){ return it.label; });
  // houseOnly: the facing in use is just the House facing (the default) - the luopan keeps all its colours
  var houseOnly = names.length > 0 && names.every(function(n){ return list.some(function(it){ return it.house && it.label === n; }); });
  return { deg: cur, names: names.map(function(n){ return _fsLmText(n); }), picked: names.length > 0, houseOnly: houseOnly };
}
function _fsFacingCaption(){
  var wrap = document.getElementById('fs-canvas-wrap'); if (!wrap) return;
  var el = document.getElementById('fs-facing-caption'), u = _fsFacingInUse();
  if (!u || !u.picked) { if (el) el.remove(); _fsFacingChooser(false); return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'fs-facing-caption';
    // top-left of the luopan area (the bottom-left is used by the Tai Sui legend)
    el.style.cssText = 'position:absolute;left:2px;top:0;max-width:80%;font-size:11px;line-height:1.25;color:#7a4a00;background:rgba(255,248,225,0.94);border:1px solid #e0c080;border-radius:6px;padding:2px 7px;z-index:3;';
    wrap.appendChild(el);
  }
  var slot = (typeof fsSlotForDeg === 'function') ? fsSlotForDeg(u.deg) : null;
  var txt = '\ud83e\udded Facing in use: ' + u.names.join(' \u00b7 ') + ' \u2014 ' + (+u.deg.toFixed(1)) + '\u00b0' + (slot ? ' \u00b7 Hex ' + slot.hexNum : '');
  if (el._txt !== txt) {
    el._txt = txt;
    el.innerHTML = '';
    el.appendChild(document.createTextNode(txt + ' '));
    var a = document.createElement('span');
    a.textContent = 'change';
    a.style.cssText = 'color:#1565c0;text-decoration:underline;cursor:pointer;font-weight:bold;white-space:nowrap;';
    a.onclick = function(ev){ ev.stopPropagation(); _fsFacingChooser(!document.getElementById('fs-facing-chooser')); };
    el.appendChild(a);
  }
}
// "change": the saved facings of the active floor (doors, beds, desks) - tap one to use it.
function _fsFacingChooser(show){
  var old = document.getElementById('fs-facing-chooser'); if (old) old.remove();
  if (!show) return;
  var wrap = document.getElementById('fs-canvas-wrap'), cap = document.getElementById('fs-facing-caption');
  if (!wrap || !cap) return;
  var list = _fsFacingSources(); window._fsFacingList = list;
  var u = _fsFacingInUse(), box = document.createElement('div');
  box.id = 'fs-facing-chooser';
  box.style.cssText = 'position:absolute;left:2px;top:' + (cap.offsetHeight + 3) + 'px;min-width:210px;max-width:92%;background:#fff;border:1px solid #c9a84c;border-radius:8px;box-shadow:0 4px 14px rgba(0,0,0,0.2);z-index:6;font-size:12px;overflow:hidden;';
  list.forEach(function(it, i){
    if (it.facing == null) return;
    var name = _fsLmText(it.label), on = !!(u && u.names.indexOf(name) >= 0 && Math.abs(u.deg - it.facing) < 0.05);
    var row = document.createElement('div');
    row.style.cssText = 'padding:6px 10px;border-bottom:1px solid #f0e6cc;cursor:pointer;display:flex;justify-content:space-between;gap:10px;' + (on ? 'background:#fff8e1;font-weight:bold;' : '');
    var l = document.createElement('span'); l.textContent = name;
    var r = document.createElement('span'); r.textContent = (+it.facing.toFixed(1)) + '\u00b0'; r.style.color = '#888';
    row.appendChild(l); row.appendChild(r);
    row.onclick = function(ev){ ev.stopPropagation(); _fsFacingChooser(false); fsPickFacingSource(i); };
    box.appendChild(row);
  });
  wrap.appendChild(box);
  setTimeout(function(){
    document.addEventListener('click', function once(){ document.removeEventListener('click', once); _fsFacingChooser(false); });
  }, 0);
}
function _fsFacingOptionsHTML(){
  var list = _fsFacingSources();
  window._fsFacingList = list;
  if (!list.length) return '';
  var cur = parseFloat((document.getElementById('fs-facing') || {}).value);
  var esc = function(t){ return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;'); };
  return '<optgroup label="\ud83e\udded Facing">' + list.map(function(it, i){
    var on = !isNaN(cur) && Math.abs(cur - it.facing) < 0.05;
    if (on && window._fsFacingPick && window._fsFacingPickDeg != null && Math.abs(cur - window._fsFacingPickDeg) < 0.05) on = (it.label === window._fsFacingPick);   // session 49: only the picked one
    return '<option value="fc:' + i + '" style="text-align:left;font-size:12px;">' + esc(it.label) + ' ' + (+it.facing.toFixed(1)) + '\u00b0' + (on ? ' \u00b7 ON' : '') + '</option>';
  }).join('') + '</optgroup>';
}
function fsPickFacingSource(i){
  try {
    var it = (window._fsFacingList || [])[i]; if (!it) return;
    window._fsFacingPick = it.label;
    window._fsFacingPickDeg = (+it.facing.toFixed(1));
    var fi = document.getElementById('fs-facing'), wi = document.getElementById('fs-water');
    if (fi) fi.value = (+it.facing.toFixed(1));
    if (wi) wi.value = (it.water != null ? it.water : '');
    if (typeof fsCheckFacingZS === 'function') { try { fsCheckFacingZS(); } catch (e) {} }
    if (typeof _fsRenderHexFilterPanel === 'function') _fsRenderHexFilterPanel();
    if (typeof fsRedraw === 'function') fsRedraw();
  } catch (e) { console.warn('fsPickFacingSource', e); }
}

// Session 34 (Edu: "allinea e riduci i caratteri avvicinando le righe"): the native
// <select> list could not be styled (big font, tall rows, emoji widths misaligned the
// text). It is now our own compact drop-down: text only, all left-aligned, "ON" on the
// right, the 🧭 Facing entries under a small grey heading. Entries still act through
// fsLuopanMenuAct, so nothing else changed.
function _fsLmText(t){
  t = String(t || '').replace(/\s*·\s*ON\b.*$/, '').replace(/\s+ON$/, '');
  return t.replace(/^[^A-Za-z0-9(]+/, '').trim();
}
function _fsLmOn(t){ return /·\s*ON\b|\sON$/.test(String(t || '')); }
function _fsLmRow(v, text, on){
  var esc = String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  return '<button type="button" onclick="event.stopPropagation();fsLuopanMenuClose();fsLuopanMenuAct(\'' + v + '\')" '
    + 'style="display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:none;border:none;'
    + 'border-bottom:1px solid #f0eef7;padding:6px 12px;font-size:13px;line-height:1.25;color:#222;cursor:pointer;">'
    + '<span style="flex:1;">' + esc + '</span>'
    + (on ? '<span style="font-size:10px;font-weight:bold;color:#fff;background:#4527a0;border-radius:8px;padding:1px 6px;">ON</span>' : '')
    + '</button>';
}
function fsLuopanMenuBuild(){
  var h = '';
  FS_LUOPAN_MENU.forEach(function (it) {
    if (it.chart) return;                     // session 32: charts live in the CHARTS tab
    var b = it.btn ? document.getElementById(it.btn) : null;
    if (it.btn && !b) return;                 // its module has not created it yet
    var t = it.label(b);
    h += _fsLmRow(it.v, _fsLmText(t), _fsLmOn(t));
  });
  var list = _fsFacingSources();
  window._fsFacingList = list;
  if (list.length){
    var cur = parseFloat((document.getElementById('fs-facing') || {}).value);
    var pick = window._fsFacingPick;
    h += '<div style="padding:6px 12px 3px;font-size:10px;font-weight:bold;color:#888;letter-spacing:.5px;background:#faf9fd;border-bottom:1px solid #eee;">FACING</div>';
    list.forEach(function (it, i) {
      var same = !isNaN(cur) && Math.abs(cur - it.facing) < 0.05;
      var on = same && (pick == null || pick === it.label);
      h += _fsLmRow('fc:' + i, _fsLmText(it.label) + ' — ' + (+it.facing.toFixed(1)) + '°', on);
    });
  }
  return h;
}
function fsLuopanMenuClose(){
  var dd = document.getElementById('fs-luopan-dd'); if (dd) dd.style.display = 'none';
}
function fsLuopanMenuOpen(ev){
  try {
    if (ev) ev.stopPropagation();
    var btn = document.getElementById('fs-luopan-menu'); if (!btn) return;
    var dd = document.getElementById('fs-luopan-dd');
    if (dd && dd.style.display !== 'none') { fsLuopanMenuClose(); return; }
    if (!dd){
      dd = document.createElement('div');
      dd.id = 'fs-luopan-dd';
      dd.addEventListener('click', function (e) { e.stopPropagation(); });
      document.body.appendChild(dd);
      document.addEventListener('click', fsLuopanMenuClose);
      window.addEventListener('scroll', fsLuopanMenuClose, true);
    }
    var r = btn.getBoundingClientRect();
    dd.style.cssText = 'position:fixed;z-index:100001;top:' + Math.round(r.bottom + 4) + 'px;right:' + Math.max(8, Math.round(window.innerWidth - r.right)) + 'px;'
      + 'background:#fff;border:1px solid #b39ddb;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25);'
      + 'min-width:210px;max-width:86vw;max-height:' + Math.max(200, Math.round(window.innerHeight - r.bottom - 16)) + 'px;overflow:auto;';
    dd.innerHTML = fsLuopanMenuBuild();
  } catch (e) { /* the menu must never break the luopan */ }
}
// Kept for the callers that refresh the menu: rebuild only when it is open.
function fsLuopanMenuSync(){
  try {
    var dd = document.getElementById('fs-luopan-dd');
    if (dd && dd.style.display !== 'none') dd.innerHTML = fsLuopanMenuBuild();
  } catch (e) {}
}

// Switches the DLR ring off if it is up, through its own module so its button, its
// styling and its floor-plan state all stay in step. No-op when it is already off.
// A card view (Flying stars, QMDJ annual) fills #fs-cardview-html and HIDES the canvas.
// While one is open, every canvas overlay \u2014 DLR, annual ring, Sun & Moon \u2014 draws
// underneath it, invisibly, which is why one had to go "back to Luopan" first (Edu,
// session 26). Now picking a canvas view closes whichever card is open.
function _fsCloseAnyCard(){
  try {
    if (window.__qmdjAnnualOpen && window.QMDJAnnual && typeof QMDJAnnual.close === 'function') {
      QMDJAnnual.close();
    }
  } catch (e) {}
  try {
    if (typeof _fsCardViewOn !== 'undefined' && _fsCardViewOn && typeof fsToggleCardView === 'function') {
      fsToggleCardView();          // its own handler restores the canvas and its label
    }
  } catch (e) {}
}

function _fsTurnOffDlrRing(){
  try {
    if (window.FloorPlanDLR && typeof window.FloorPlanDLR.isRingOn === 'function'
        && window.FloorPlanDLR.isRingOn() && typeof window.FloorPlanDLR.toggleRing === 'function') {
      window.FloorPlanDLR.toggleRing();
    }
  } catch (e) {}
}

function fsLuopanMenuAct(v){
  try {
    var sel = document.getElementById('fs-luopan-menu');
    if (sel) sel.value = '';                    // snap back to the "Views" label
    if (!v || v === '_sep') return;
    // Anything that lives on the canvas needs the canvas visible.
    if (v === 'time' || v === 'orient' || v === 'dlr' || v === 'qmdjring' || v === 'liqiring' || v === 'sha') _fsCloseAnyCard();
    if (v === 'sha'){
      if (window.XKDGAfflictions) XKDGAfflictions.toggle(); else alert('time-afflictions.js is not loaded.');
      setTimeout(fsLuopanMenuSync, 60);
      return;
    }
    if (v === 'qmdjtool'){
      try {
        openQmdjChartPanel();
        // Session 28 (Edu): the dice follows the MAIN calendar - its date and its time -
        // so moving the calendar moves the chart. It never forces the manual mode, and it
        // opens on Rotating, already drawn.
        setTimeout(function () {
          try {
            var cb = document.getElementById('qmdj-tool-manual');
            if (cb && cb.checked) { cb.checked = false; _qmdjManualToggle(); }
            var rot = document.querySelector('input[name="qmdj-tool-mode"][value="rotating"]');
            if (rot && !rot.checked) rot.checked = true;
            _qmdjSyncToMain();
            if (typeof qmdjChartShow === 'function') qmdjChartShow();
          } catch (e2) {}
        }, 80);
      } catch (e) {}
      return;
    }

    if (v === 'liqiring'){
      if (!window.QMDJAnnual || typeof window.QMDJAnnual.toggleRing !== 'function' || typeof window.qmdjLiQiRing !== 'function'){
        alert('QMDJ Li Qi ring not available.');
        return;
      }
      if (!window.QMDJAnnual.isRingOn()) _fsTurnOffDlrRing();
      window.QMDJAnnual.toggleRing('liqi');
      return;
    }
    if (v === 'qmdjring'){
      if (!window.QMDJAnnual || typeof window.QMDJAnnual.toggleRing !== 'function'){
        alert('qmdj-annual.js is not loaded \u2014 add it to index.html.');
        return;
      }
      // Edu, session 26: around the luopan the QMDJ annual ring and the DLR ring are
      // MUTUALLY EXCLUSIVE \u2014 with the annual ring up the luopan must carry the Flying
      // Stars chart and nothing else. Switching one on switches the other off.
      if (!window.QMDJAnnual.isRingOn()) _fsTurnOffDlrRing();
      window.QMDJAnnual.toggleRing();
      return;
    }
    if (v === 'qmdj'){
      // Both cards share #fs-cardview-html: close the Flying Stars one first, or its
      // state flag stays on and its label keeps offering "back to Luopan".
      try {
        if (!window.__qmdjAnnualOpen && typeof _fsCardViewOn !== 'undefined' && _fsCardViewOn) fsToggleCardView();
      } catch (e) {}
      if (!window.QMDJAnnual || typeof window.QMDJAnnual.toggle !== 'function'){
        alert('qmdj-annual.js is not loaded \u2014 add it to index.html.');
        return;
      }
      window.QMDJAnnual.toggle();
      setTimeout(fsLuopanMenuSync, 60);
      return;
    }
    // Flying Stars card: close the annual card first, same shared container.
    if (v === 'card') {
      try {
        if (window.__qmdjAnnualOpen && window.QMDJAnnual && typeof QMDJAnnual.close === 'function') QMDJAnnual.close();
      } catch (e) {}
    }
    // ...and the other way round: the DLR takes over the luopan, so the annual ring goes.
    if (v === 'dlr' && window.QMDJAnnual && typeof window.QMDJAnnual.isRingOn === 'function'
        && window.QMDJAnnual.isRingOn()) {
      try { window.QMDJAnnual.toggleRing(window.QMDJAnnual.ringSrc ? window.QMDJAnnual.ringSrc() : 'annual'); } catch (e) {}
    }
    if (v.indexOf('fc:') === 0){ fsPickFacingSource(parseInt(v.slice(3), 10)); setTimeout(fsLuopanMenuSync, 60); return; }
    if (v === 'm-cure' || v === 'm-wat'){
      var fk = v === 'm-cure' ? 'cure' : 'wat';
      if (!window._fsHexFilter) window._fsHexFilter = {};
      fsHexFilterToggle(fk);                     // redraws the luopan + the panel
      var hp = document.getElementById('fs-hexfilter-panel');
      if (window._fsHexFilter[fk] && hp && hp.style.display === 'none') fsToggleHexFilterPanel();   // show the cure list / notes
      setTimeout(fsLuopanMenuSync, 60);
      return;
    }
    var it = FS_LUOPAN_MENU.filter(function (x) { return x.v === v; })[0];
    if (!it || !it.btn) return;
    var b = document.getElementById(it.btn);
    if (b) { b.click(); }
    else if (v === 'dlr' && window.FloorPlanDLR && typeof window.FloorPlanDLR.toggleRing === 'function'){
      window.FloorPlanDLR.toggleRing();          // DLR button not built yet
    }
    setTimeout(fsLuopanMenuSync, 60);            // let the handler rewrite its label first
  } catch (e) { /* never block the luopan */ }
}

// The DLR button is created by floorplan-daliuren.js some time after this panel is
// built, so the menu refreshes itself for a while after load and whenever it is opened.
try {
  var _fsMenuTries = 0;
  var _fsMenuTimer = setInterval(function () {
    fsLuopanMenuSync();
    if (++_fsMenuTries > 40) clearInterval(_fsMenuTimer);   // ~20 s, then stop
  }, 500);
} catch (e) {}

// Compact \u2194 full-size luopan (session 26, Edu). Compact is the default; the choice is
// remembered per device. Only the SCALE changes: every angle, every ring and every star
// keeps its place, because the whole geometry is derived from the same factor.
function fsIsLuopanCompact(){ return !!_fsLuopanCompact; }

// The legend explains the HEXAGRAM layer (\u6b63\u795e / \u96f6\u795e bands, door facing, water
// zones), and hexagrams only come into play in XKDG. Edu, session 26: a plain placement
// inside a 45\u00b0 palace works on the flying stars alone, so the legend there just confuses.
// It therefore follows the XKDG LAYER ITSELF, not the section: shown exactly when that
// layer is drawn on the wheel. If a water placement is one day set up with XKDG, the
// legend will appear there too, with no further change here.
function fsSyncLegend(on){
  try {
    var lg = document.getElementById('fs-legend');
    if (!lg) return;
    if (typeof on !== 'boolean') on = !!window._fsXkdgLayerOn;
    window._fsXkdgLayerOn = on;
    lg.style.display = on ? '' : 'none';
  } catch (e) {}
}

function fsToggleLuopanSize(){
  _fsLuopanCompact = !_fsLuopanCompact;
  try { localStorage.setItem('xkdg_luopan_full', _fsLuopanCompact ? '0' : '1'); } catch (e) {}
  var b = document.getElementById('fs-luopan-size');
  if (b) {
    b.textContent = _fsLuopanCompact ? '\u2922' : '\u2921';
    b.title = _fsLuopanCompact ? 'Show the full-size luopan' : 'Back to the compact luopan';
    b.style.background = _fsLuopanCompact ? '#fff' : '#4527a0';
    b.style.color = _fsLuopanCompact ? '#4527a0' : '#fff';
  }
  try { if (window.QMDJAnnual && QMDJAnnual.invalidate) QMDJAnnual.invalidate(); } catch (e) {}
  try { fsRedraw(); } catch (e) {}
}

function fsToggleCardView(){
  _fsCardViewOn = !_fsCardViewOn;
  var btn = document.getElementById('fs-cardview-toggle');
  if (btn){
    btn.textContent = _fsCardViewOn ? '\ud83e\udded Luopan' : '\ud83d\udcc4 Card';
    btn.title = _fsCardViewOn ? 'Back to the circular Luopan view'
                               : 'Flat Flying Stars card (facing/period already selected)';
    btn.style.background = _fsCardViewOn ? '#6a1b9a' : '#fff';
    btn.style.color = _fsCardViewOn ? '#fff' : '#6a1b9a';
  }
  var canvas = document.getElementById('fs-canvas');
  var box = document.getElementById('fs-cardview-html');
  if (canvas) canvas.style.display = _fsCardViewOn ? 'none' : 'block';
  if (box) box.style.display = _fsCardViewOn ? 'flex' : 'none';
  if (_fsCardViewOn) fsRenderCardView();
  else if (typeof fsRedraw === 'function') fsRedraw();
}
function fsToggleReplacement(){
  _fsReplacementOn = !_fsReplacementOn;
  var btn = document.getElementById('fs-replacement-toggle');
  if (btn){
    btn.textContent = _fsReplacementOn ? '替卦 On' : '替卦 Off';
    btn.style.background = _fsReplacementOn ? '#e65100' : '#fff';
    btn.style.color = _fsReplacementOn ? '#fff' : '#e65100';
  }
  if (typeof fsRedraw === 'function') fsRedraw();
}
function fsToggleLuopanOrient(){
  _fsLuopanOrient = (_fsLuopanOrient === 'top') ? 'regular' : 'top';
  var btn = document.getElementById('fs-orient-toggle');
  if (btn){
    var top = (_fsLuopanOrient === 'top');
    btn.textContent = top ? '⤺ South up' : '⤴ Facing up';
    btn.title = top ? 'Rotate back so South is at the top'
                    : 'Rotate the luopan so the house facing is at the top';
    btn.style.background = top ? '#1565c0' : '#0d47a1';
  }
  if (typeof fsRedraw === 'function') fsRedraw();
}

// Luopan display mode: 'fs' = Flying Stars only, 'xkdg' = XKDG Door only, 'both' = combined
var _fsLuopanMode = 'fs';
function fsSetLuopanMode(mode){
  _fsLuopanMode = mode;
  try { _fsRestoreLuopanView(); } catch(e){}   // picking a luopan mode returns to the luopan
  ['fs','xkdg','both'].forEach(function(m){
    var btn = document.getElementById('fs-mode-' + m);
    if (btn){
      btn.style.background = (m === mode) ? (m === 'fs' ? '#8a6a1f' : m === 'xkdg' ? '#c9a84c' : '#00695c') : '#aaa';
    }
  });
  fsRedraw();
}

// ── 🔍 Luopan hexagram filter (session 33, Edu) ─────────────────────────────
// Multiple choice. Zheng Shen and Ling Shen are alternatives (either one); every
// other chip must ALSO be true. Hexagrams that do not pass are faded on the luopan.
var FS_HEXFILTERS = [
  { k: 'zs',   label: '正 Zheng Shen',       tip: 'Zheng Shen hexagrams (facing / door / bed / desk)' },
  { k: 'ls',   label: '零 Ling Shen',        tip: 'Ling Shen hexagrams (water)' },
  { k: 'yy',   label: '☯ Pure Yin/Yang',     tip: 'Same Pure Yin / Pure Yang as the Facing set above (or as the Water, if only the Water is set)' },
  { k: 'cure', label: '🌿 Cure',             tip: 'Remedy hexagrams (A main or B family) for the loaded Person A / B' },
  { k: 'bl',   label: '🔗 Person family',    tip: 'Hexagrams of the same family (Blood Link) as the year pillar of Person A / B' },
  { k: 'day',  label: '📅 Good today',       tip: 'Zheng Shen hexagrams that communicate with the day of the date in the main calendar' },
  { k: 'wat',  label: '💧 Water for facing', tip: 'Ling Shen, within ±70° of the Facing, communicating with it' }
];
window._fsHexFilter = window._fsHexFilter || {};

function fsToggleHexFilterPanel(){
  var p = document.getElementById('fs-hexfilter-panel');
  if (!p) return;
  var open = p.style.display === 'none';
  // Session 34 (Edu): the panel opens right UNDER the luopan (it used to sit above it,
  // off-screen, where the old button row was) and scrolls into view.
  var wrap = document.getElementById('fs-canvas-wrap');
  if (wrap && wrap.parentNode && p.previousElementSibling !== wrap) {
    wrap.parentNode.insertBefore(p, wrap.nextSibling);
    p.style.cssText = 'display:none;background:#faf5ff;border:1px solid #ce93d8;border-radius:8px;padding:8px 10px;margin:0 auto 10px;max-width:760px;font-size:12px;';
  }
  p.style.display = open ? 'block' : 'none';
  if (!document.getElementById('fs-hf-body')) p.innerHTML = '<div id="fs-hf-body"></div><div id="fs-hf-dates"></div>';
  if (open) {
    _fsRenderHexFilterPanel();
    setTimeout(function(){ try { p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch(e){} }, 60);
  }
}
// Tap a hexagram in the filter list → its matching dates right under the panel.
function fsHexFilterScan(idx){
  try {
    var sl = FS_SLOTS[idx]; if (!sl) return;
    var box = document.getElementById('fs-hf-dates'); if (!box) return;
    window._fsHexScanIdx = idx;
    if (window._fsHexFilter && window._fsHexFilter.cure) window._fsCureActive = true;   // came for the cure → show the cure dates
    var matches = fsFindMatchingDatesForSetup(sl, null);
    if (matches === null) return;
    window._fsLastRescan = function(){ fsHexFilterScan(idx); };
    fsRenderMatchingDatesTable(sl, null, matches, 'fs-hf-dates');
    _fsRenderHexFilterPanel();
    setTimeout(function(){ try { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch(e){} }, 60);
  } catch (e) { console.warn('fsHexFilterScan', e); }
}

function fsHexFilterToggle(k){
  if (k === '_clear') window._fsHexFilter = {};
  else window._fsHexFilter[k] = !window._fsHexFilter[k];
  _fsRenderHexFilterPanel();
  fsRedraw();
}
function _fsHexFilterActive(){ return Object.keys(window._fsHexFilter || {}).filter(function(k){ return window._fsHexFilter[k]; }); }

// Remedy hexagrams for the loaded persons → { hexNum: 'A main' ... }
function _fsCureHexMap(){
  var out = {};
  try {
    if (typeof _xkdgCurePersons !== 'function') return out;
    _xkdgCurePersons().forEach(function(p){
      FS_SLOTS.forEach(function(sl){
        var jz = (typeof _xkdgJzOfHex === 'function' ? _xkdgJzOfHex(sl.hexNum) : null) || {};
        var kind = _xkdgRemedyKind(p.g, p.P, { qi: sl.qi, yun: sl.yun, hex: sl.hexNum, stem: jz.stem, branch: jz.branch }, p.fams);
        if (kind) out[sl.hexNum] = (out[sl.hexNum] ? out[sl.hexNum] + ', ' : '') + p.who + (kind === 'main' ? ' ★' : ' family')
          + (xkdgCureVoid(p.g, p.P, { hex: sl.hexNum, branch: jz.branch }, null) ? ' ⚠ void' : '');
      });
    });
  } catch (e) {}
  return out;
}
function _fsPersonFamilies(){
  var f = [];
  try {
    [typeof _personAPillars !== 'undefined' ? _personAPillars : null, typeof _personBPillars !== 'undefined' ? _personBPillars : null].forEach(function(P){
      if (P && P.year && P.year.stem) getJiaZiFamilies(P.year.stem, P.year.branch).forEach(function(x){ if (f.indexOf(x) < 0) f.push(x); });
    });
  } catch (e) {}
  return f;
}

// Evaluate the active filter: returns { active, pass:Set(idx), notes:[] }
function fsHexFilterEval(){
  var act = _fsHexFilterActive();
  var res = { active: act.length > 0, pass: new Set(), notes: [] };
  if (!res.active) return res;
  var on = function(k){ return act.indexOf(k) >= 0; };
  var fDeg = parseFloat((document.getElementById('fs-facing') || {}).value);
  var wDeg = parseFloat((document.getElementById('fs-water') || {}).value);
  var fSlot = isNaN(fDeg) ? null : fsSlotForDeg(fDeg), wSlot = isNaN(wDeg) ? null : fsSlotForDeg(wDeg);
  var cure = on('cure') ? _fsCureHexMap() : {};
  var fams = on('bl') ? _fsPersonFamilies() : [];
  var valid = (on('day') || on('wat')) ? fsComputeValid() : null;
  if (on('yy') && !fSlot && !wSlot) res.notes.push('☯ needs a Facing (or a Water) degree above.');
  if (on('cure') && !Object.keys(cure).length) res.notes.push((typeof _personAYear !== 'undefined' && (_personAYear || _personBYear)) ? '🌿 Elements and Periods: the loaded person has no gap in communication — no cure needed.' : '🌿 load Person A or B first.');
  if (on('bl') && !fams.length) res.notes.push('🔗 load Person A or B first.');
  if (on('wat') && !fSlot) res.notes.push('💧 needs a Facing degree above.');
  FS_SLOTS.forEach(function(sl){
    if (on('zs') || on('ls')) {
      var okZL = (on('zs') && fsIsZhengShen(sl.yun)) || (on('ls') && fsIsLingShen(sl.yun));
      if (!okZL) return;
    }
    if (on('yy')) {
      var yy = fSlot ? fsYinYangMatch(fSlot.startDeg + 2.8125, sl.centerDeg) : (wSlot ? fsYinYangMatch(sl.centerDeg, wSlot.centerDeg) : false);
      if (!yy) return;
    }
    if (on('cure') && !cure[sl.hexNum]) return;
    if (on('bl')) { var hf = getHexFamilies(sl.hexNum) || []; if (!hf.some(function(x){ return fams.indexOf(x) >= 0; })) return; }
    if (on('day') && !(valid && valid.facings.has(sl.idx))) return;
    if (on('wat') && !(valid && valid.waters.has(sl.idx))) return;
    res.pass.add(sl.idx);
  });
  res.cure = cure;
  return res;
}

function _fsRenderHexFilterPanel(){
  var p0 = document.getElementById('fs-hexfilter-panel');
  if (!p0 || p0.style.display === 'none') return;
  if (!document.getElementById('fs-hf-body')) p0.innerHTML = '<div id="fs-hf-body"></div><div id="fs-hf-dates"></div>';
  var p = document.getElementById('fs-hf-body');
  var act = _fsHexFilterActive();
  var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">'
        + '<b style="color:#6a1b9a;">🔍 Show on the luopan only…</b>'
        + '<span><button onclick="fsHexFilterToggle(\'_clear\')" style="background:#fff;color:#666;border:1px solid #ccc;border-radius:10px;padding:2px 9px;font-size:11px;cursor:pointer;">✕ Clear</button> '
        + '<button onclick="fsToggleHexFilterPanel()" title="Close (the filter stays on)" style="background:#9c27b0;color:#fff;border:none;border-radius:10px;padding:3px 11px;font-size:12px;font-weight:bold;cursor:pointer;">✕</button></span></div>';
  h += '<div style="display:flex;flex-wrap:wrap;gap:6px;">';
  FS_HEXFILTERS.forEach(function(f){
    var a = act.indexOf(f.k) >= 0;
    h += '<span onclick="fsHexFilterToggle(\'' + f.k + '\')" title="' + f.tip + '" style="cursor:pointer;user-select:none;padding:4px 10px;border-radius:14px;font-weight:bold;border:1px solid ' + (a ? '#6a1b9a' : '#ce93d8') + ';background:' + (a ? '#6a1b9a' : '#fff') + ';color:' + (a ? '#fff' : '#6a1b9a') + ';">' + f.label + '</span>';
  });
  h += '</div>';
  var ev = fsHexFilterEval();
  if (ev.active) {
    var list = [];
    FS_SLOTS.forEach(function(sl){ if (ev.pass.has(sl.idx)) list.push('<span onclick="fsHexFilterScan(' + sl.idx + ')" title="Tap: matching dates for this hexagram" style="white-space:nowrap;cursor:pointer;border-bottom:1px dotted #6a1b9a;' + (window._fsHexScanIdx === sl.idx ? 'background:#e1bee7;border-radius:4px;padding:0 3px;' : '') + '">' + sl.hexNum + ' <span style="color:#888;">' + sl.centerDeg.toFixed(1) + '°</span>' + (ev.cure && ev.cure[sl.hexNum] ? ' 🌿' : '') + '</span>'); });
    h += '<div style="margin-top:6px;color:#333;"><b>' + ev.pass.size + '</b> hexagram' + (ev.pass.size === 1 ? '' : 's') + (list.length ? ': ' + list.join(' · ') : '') + '</div>';
    if (ev.notes.length) h += '<div style="margin-top:4px;color:#c0392b;">' + ev.notes.join('<br>') + '</div>';
    // ⌂ Session 49 (Edu): with 🌿 Cure, the PALACE cure of each loaded person (Zheng Shen / Ling Shen hexagrams).
    if (act.indexOf('cure') >= 0 && typeof xkdgPalaceCureHtml === 'function') {
      try {
        [['person-name', 'Person A', typeof _personAPillars !== 'undefined' ? _personAPillars : null],
         ['person-name-b', 'Person B', typeof _personBPillars !== 'undefined' ? _personBPillars : null]].forEach(function(x){
          if (!x[2] || !x[2].year) return;
          h += xkdgPalaceCureHtml(x[2], (document.getElementById(x[0]) || {}).value || x[1], true);
        });
      } catch (ePal) {}
    }
    h += '<div style="margin-top:4px;color:#888;font-size:10px;">Tap a hexagram to see its matching dates below. Zheng Shen + Ling Shen together = either one; every other chip must also be true.</div>';
  }
  p.innerHTML = h;
  var btn = document.getElementById('fs-hexfilter-btn');
  if (btn) { btn.style.background = act.length ? '#6a1b9a' : '#fff'; btn.style.color = act.length ? '#fff' : '#6a1b9a'; btn.textContent = '🔍 Filter' + (act.length ? ' (' + act.length + ')' : ''); }
}

// ── Saved floor plan, shown IN PLACE OF the luopan ──────────────────────────
// Toggle button (🏠 Floorplan) swaps the luopan canvas for the active floor's
// saved floor-plan image. Any luopan-mode button or a house switch restores it.
var _fsFloorplanShown = false;
function fsToggleFloorplanView(){
  try {
    var canvas = document.getElementById('fs-canvas');
    var img    = document.getElementById('fs-floorplan-view');
    var btn    = document.getElementById('fs-mode-floorplan');
    if (!canvas || !img) return;
    if (_fsFloorplanShown){ _fsRestoreLuopanView(); return; }
    var ctx = (typeof _fsActiveHouseFloorCtx === 'function') ? _fsActiveHouseFloorCtx() : null;
    var fp  = ctx && ctx.floor && ctx.floor.floorplan;
    if (!fp || !fp.imgData){
      alert('No saved floor plan for the active house/floor yet.\n\nImport one from the house card (\uD83D\uDCD0 Import a floorplan), set it up, then \uD83D\uDCBE Save to house.');
      return;
    }
    var wrap = document.getElementById('fs-canvas-wrap');
    // Present the plan LARGE: break out of the square luopan box so a landscape
    // plan uses the full width with its natural height.
    function _present(src){
      img.src = src;
      img.style.position = 'relative';
      img.style.inset = 'auto';
      img.style.width = '100%';
      img.style.height = 'auto';
      img.style.maxHeight = '82vh';
      img.style.display = 'block';
      if (wrap){ wrap.style.aspectRatio = 'auto'; wrap.style.maxWidth = '100%'; }
      canvas.style.display = 'none';
      var back = document.getElementById('fs-floorplan-back');
      if (back) back.style.display = 'block';
      var orb0 = document.getElementById('fs-orient-toggle'); if (orb0) orb0.style.display = 'none';
      var smb0 = document.getElementById('fs-sunmoon-toggle'); if (smb0) smb0.style.display = 'none';
      var cvb0 = document.getElementById('fs-cardview-toggle'); if (cvb0) cvb0.style.display = 'none';
      var mn0 = document.getElementById('fs-luopan-menu'); if (mn0) mn0.style.display = 'none'; fsLuopanMenuClose();
      var dc0 = document.getElementById('fs-qimen-dice'); if (dc0) dc0.style.display = 'none';
      var delB = document.getElementById('fs-floorplan-del'); if (delB) delB.style.display = 'block';
      _fsFloorplanShown = true;
      if (btn) btn.style.background = '#1b8a3f';
    }
    if (fp.starsImg){
      _present(fp.starsImg);                       // composite already baked (new saves)
    } else if (window.FloorPlanStars && typeof FloorPlanStars.renderComposite === 'function'){
      // Legacy plan saved before the stars snapshot — render the stars NOW from
      // its saved geometry (same facing/period/center as the luopan), show it, and
      // cache the result so it persists and is instant next time. The bare plan
      // never replaces the luopan; the chart does.
      _present(fp.imgData);                        // instant: bare plan while rendering
      FloorPlanStars.renderComposite(fp, function(url){
        if (!_fsFloorplanShown) return;            // user already switched away
        if (url && url !== fp.imgData){
          img.src = url;
          try { fp.starsImg = url; if (ctx && ctx.all) _fsHousesSave(ctx.all); } catch(e){}
        }
      });
    } else {
      _present(fp.imgData);
    }
  } catch(e){}
}
function _fsRestoreLuopanView(){
  try {
    if (!_fsFloorplanShown) return;
    var canvas = document.getElementById('fs-canvas');
    var img    = document.getElementById('fs-floorplan-view');
    var btn    = document.getElementById('fs-mode-floorplan');
    var wrap   = document.getElementById('fs-canvas-wrap');
    if (img){
      img.style.display = 'none';
      img.style.position = 'absolute'; img.style.inset = '0';
      img.style.width = '100%'; img.style.height = '100%'; img.style.maxHeight = '';
    }
    if (wrap){ wrap.style.aspectRatio = ''; wrap.style.maxWidth = ''; }
    var back = document.getElementById('fs-floorplan-back');
    if (back) back.style.display = 'none';
    var orb1 = document.getElementById('fs-orient-toggle'); if (orb1) orb1.style.display = 'block';
    var smb1 = document.getElementById('fs-sunmoon-toggle'); if (smb1) smb1.style.display = 'block';
    var cvb1 = document.getElementById('fs-cardview-toggle'); if (cvb1) cvb1.style.display = 'block';
    var mn1 = document.getElementById('fs-luopan-menu'); if (mn1) { mn1.style.display = 'block'; }
    var dc1 = document.getElementById('fs-qimen-dice'); if (dc1) dc1.style.display = 'block';
    var delB = document.getElementById('fs-floorplan-del'); if (delB) delB.style.display = 'none';
    if (canvas) canvas.style.display = 'block';
    _fsFloorplanShown = false;
    if (btn) btn.style.background = '#5d4037';
  } catch(e){}
}

// Remove the active floor's saved plan from INSIDE the floor-plan view, then
// fall back to the luopan. Same effect as the card's 🗑 Plan button.
function fsRemoveActiveFloorplan(){
  try {
    if (!confirm('Remove the saved floor plan for this floor?')) return;
    var ctx = (typeof _fsActiveHouseFloorCtx === 'function') ? _fsActiveHouseFloorCtx() : null;
    if (!ctx || !ctx.floor){ alert('No active house/floor.'); return; }
    if (!ctx.floor.floorplan){ alert('There is no saved floor plan on this floor.'); return; }
    delete ctx.floor.floorplan;
    try { if (ctx.all) _fsHousesSave(ctx.all); }
    catch (e){ alert('Could not remove the floor plan \u2014 storage error (' + ((e && e.name) || e) + ').'); return; }
    try { _fsRestoreLuopanView(); } catch(e){}
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
  } catch (e){ alert('Remove failed: ' + ((e && e.message) || e)); }
}
// Header "🖼 Floor plan": make this house active, then show its saved plan (with
// flying stars) large, in place of the luopan. Edit stays on the ✏ button (modal).
function fsViewFloorplanInPlace(personName, hi){
  try {
    if (typeof fsSetActiveHouse === 'function') fsSetActiveHouse(personName, hi);
    try { _fsRestoreLuopanView(); } catch(e){}   // start from the luopan, then show the plan
    if (typeof fsToggleFloorplanView === 'function') fsToggleFloorplanView();
    var wrap = document.getElementById('fs-canvas-wrap');
    if (wrap && wrap.scrollIntoView) wrap.scrollIntoView({ behavior:'smooth', block:'center' });
  } catch(e){ console.warn('fsViewFloorplanInPlace', e); }
}

window._fsStarsVisible = false;
function _fsSyncStarsToggleLabel(visible){
  window._fsStarsVisible = !!visible;
  const btn = document.getElementById('fs-stars-toggle');
  if (!btn) return;
  btn.textContent = visible ? '⭐ Hide Stars' : '⭐ Show Stars';
  btn.style.background = visible ? '#8a6a1f' : '#aaa';
}
function fsToggleStars(){
  // A button must always show the available ACTION, not the state.
  // If stars are currently visible, the action is Hide; otherwise Show.
  if (window._fsStarsVisible) FS_STARS_ON = false;
  else FS_STARS_ON = true;
  fsRedraw(); // fsDrawFlyingStars() refreshes the label via _fsSyncStarsToggleLabel
}

// ── Get current date day pillar + person year hex from calendar state ──
function fsGetCurrentContext(){
  // Day pillar — from analyzeXkdg input via the current calculation
  let dayHex = null, dayQi = null, dayYun = null, dayLabel = null;
  if (typeof _currentDayXkdg !== 'undefined' && _currentDayXkdg) {
    dayHex = _currentDayXkdg.hex;
    dayQi  = _currentDayXkdg.qi;
    dayYun = _currentDayXkdg.yun;
    dayLabel = (_currentDayXkdg.stem||'') + (_currentDayXkdg.branch||'');
  }
  // Person A year hex
  let pAHex = null, pAQi = null, pAYun = null, pALabel = null;
  if (typeof _personAYear !== 'undefined' && _personAYear) {
    pAHex = _personAYear.hex;  pAQi = _personAYear.qi;  pAYun = _personAYear.yun;
    pALabel = (_personAYear.stem||'') + (_personAYear.branch||'');
  }
  // Person B
  let pBHex = null, pBQi = null, pBYun = null, pBLabel = null;
  if (typeof _personBYear !== 'undefined' && _personBYear) {
    pBHex = _personBYear.hex;  pBQi = _personBYear.qi;  pBYun = _personBYear.yun;
    pBLabel = (_personBYear.stem||'') + (_personBYear.branch||'');
  }
  return { dayHex, dayQi, dayYun, dayLabel, pAHex, pAQi, pAYun, pALabel, pBHex, pBQi, pBYun, pBLabel };
}

function fsRenderContext(){
  const c = fsGetCurrentContext();
  const ctxBox = document.getElementById('fs-context');
  if (!ctxBox) return;
  let html = '<strong>Current context:</strong><br>';
  if (c.dayHex){
    html += `Day pillar ${c.dayLabel} — hex ${c.dayHex}, qi ${c.dayQi}, yun ${c.dayYun}<br>`;
    html += `<span style="font-size:11px;color:#1565c0;">Facings: ZS, yun-rule vs day (+ Family). Waters: LS, ±70°, yun-rule vs facing (+ Family). Score: ☯ Yin/Yang match (Di Pan facing ↔ Tien Pan +7.5° water) + ★ qi-line bonus.</span><br>`;
  } else {
    html += '<span style="color:#999;">No date selected — pick a date first.</span><br>';
  }
  if (c.pAHex) html += `Person A year ${c.pALabel} — hex ${c.pAHex}, qi ${c.pAQi}, yun ${c.pAYun}<br>`;
  if (c.pBHex) html += `Person B year ${c.pBLabel} — hex ${c.pBHex}, qi ${c.pBQi}, yun ${c.pBYun}<br>`;
  ctxBox.innerHTML = html;
  try { if (typeof _fsPurpactPopulateHouses === 'function') _fsPurpactPopulateHouses(); } catch(e){}
  try { if (typeof _fsPurpactPopulateTarget === 'function') _fsPurpactPopulateTarget(); } catch(e){}
}

function openFengShui(){
  buildFengShuiView();
  fsRenderContext();
  fsRenderHouseProfiles();
  if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
  if (typeof fsRenderOperativeActivate === 'function') fsRenderOperativeActivate();
  if (typeof fsRenderOperativeActivate === 'function') fsRenderOperativeActivate();
  // Auto-load active house for current person (covers app startup / view switch)
  var person = fsGetActivePersonForHouse();
  if (person) fsAutoLoadHouse(person.name);
  else fsRedraw();
  // No house profile? Restore the last hand-composed (global) manual chart.
  try {
    if (!_fsActiveHouseFloorCtx() && !window._fsManualChart){
      _fsRestoreManualChartForHouse(null);
      if (typeof fsRedraw === 'function') fsRedraw();
    }
  } catch(e){}
}

// Called from the 🧭 FS button next to CALCULATE — switches mode + scrolls.
function openFengShuiFromTop(){
  setMode('fengshui');
  setTimeout(() => {
    const v = document.getElementById('fengshui-view');
    if (v) v.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 50);
}

// ── Compute valid facings for current date + valid waters for selected facing ──
function fsComputeValid(){
  const c = fsGetCurrentContext();
  const settings = fsGetDateSettings();
  // Valid facings: Zheng Shen + 5-rule match with day pillar (gated by date settings)
  const facings = new Set();
  if (c.dayHex){
    FS_SLOTS.forEach(s => {
      if (!fsIsZhengShen(s.yun)) return;
      const labels = hexDateConnectionLabels(s.hexNum, s.qi, s.yun, c.dayHex, c.dayQi, c.dayYun, settings);
      if (labels.length) facings.add(s.idx);
    });
  }
  // Valid waters for the chosen facing — must be Ling Shen AND ±70° AND yun-line Hetu/Adding (or Family path)
  const fDeg = parseFloat(document.getElementById('fs-facing').value);
  let waters = new Set(), facingSlot = null;
  if (!isNaN(fDeg)){
    facingSlot = fsSlotForDeg(fDeg);
    const facingCenter = facingSlot.startDeg + 2.8125;
    FS_SLOTS.forEach(s => {
      if (!fsIsLingShen(s.yun)) return;
      if (fsAngularDist(facingCenter, s.centerDeg) > FS_WATER_MAX_DEG) return;
      const labels = fsWaterMatchVsFacing(facingSlot, s);
      if (labels.length) waters.add(s.idx);
    });
  }
  return { facings, waters, facingSlot, ctx: c };
}

// ── Compute all (facing, water) compatible pairs for current date ──
function fsComputePairs(){
  const c = fsGetCurrentContext();
  if (!c.dayHex) return [];
  const settings = fsGetDateSettings();
  const pairs = [];
  FS_SLOTS.forEach(fs => {
    if (!fsIsZhengShen(fs.yun)) return;
    const fLbls = hexDateConnectionLabels(fs.hexNum, fs.qi, fs.yun, c.dayHex, c.dayQi, c.dayYun, settings);
    if (fLbls.length === 0) return;
    const facingCenter = fs.startDeg + 2.8125;
    FS_SLOTS.forEach(ws => {
      if (!fsIsLingShen(ws.yun)) return;
      if (fsAngularDist(facingCenter, ws.centerDeg) > FS_WATER_MAX_DEG) return;
      const wLbls = fsWaterMatchVsFacing(fs, ws);
      if (wLbls.length === 0) return;
      const score = fsWaterScore(fs, ws);
      pairs.push({ facing: fs, water: ws, facingLabels: fLbls, waterLabels: wLbls, score });
    });
  });
  // Sort by score descending, then by facing degree, then by water degree
  pairs.sort((a,b) => b.score - a.score
                   || a.facing.startDeg - b.facing.startDeg
                   || a.water.centerDeg - b.water.centerDeg);
  return pairs;
}

// ── Render the (facing, water) pairs table ──
function fsRenderPairsTable(){
  const box = document.getElementById('fs-pairs-table');
  if (!box) return;
  const pairs = fsComputePairs();
  if (!pairs.length){
    const c = fsGetCurrentContext();
    box.innerHTML = c.dayHex
      ? '<div style="text-align:center;color:#888;padding:10px;font-size:12px;">No facing/water combinations available for this date.</div>'
      : '';
    return;
  }
  // Current inputs (for highlighting the active row)
  const fIn = parseFloat(document.getElementById('fs-facing').value);
  const wIn = parseFloat(document.getElementById('fs-water').value);
  const activeFIdx = !isNaN(fIn) ? fsSlotForDeg(fIn).idx : -1;
  const activeWIdx = !isNaN(wIn) ? fsSlotForDeg(wIn).idx : -1;

  let html = `<div style="font-size:12px;font-weight:bold;margin:10px 0 4px;color:#1a1008;">Compatible facing / water pairs (${pairs.length}) — sorted by score (☯ + ★ bonuses):</div>`;
  html += '<div style="overflow-x:auto;border:1px solid #c9a84c;border-radius:6px;">';
  html += '<table style="width:100%;border-collapse:collapse;font-size:11px;">';
  html += '<thead><tr style="background:#fff8e1;">';
  html += '<th style="text-align:left;padding:6px 8px;border-bottom:1px solid #c9a84c;color:#c0392b;">Door Facing 正神</th>';
  html += '<th style="text-align:left;padding:6px 8px;border-bottom:1px solid #c9a84c;color:#1565c0;">Water 零神</th>';
  html += '<th style="text-align:center;padding:6px 4px;border-bottom:1px solid #c9a84c;color:#8a6a1f;">Score</th>';
  html += '</tr></thead><tbody>';
  pairs.forEach(p => {
    const fc = (p.facing.startDeg + 2.8125) % 360;
    const wc = p.water.centerDeg;
    const isActive = (p.facing.idx === activeFIdx && p.water.idx === activeWIdx);
    const bg = isActive ? '#fff3a8' : '#fff';
    const yyOk = fsYinYangMatch(fc, wc);
    const qiStars = p.score - (yyOk ? 3 : 0);  // back out the YY bonus to show qi-only stars
    const yySymbol = yyOk ? '<span title="Yin/Yang mountain match" style="color:#c0392b;font-size:14px;">☯</span>' : '<span style="color:#ccc;font-size:14px;">☯</span>';
    const stars = '★'.repeat(qiStars) + '<span style="color:#ddd;">' + '★'.repeat(2-qiStars) + '</span>';
    html += `<tr onclick="fsSelectPair(${fc.toFixed(3)},${wc.toFixed(3)})" `
         +  `style="cursor:pointer;background:${bg};border-bottom:1px solid #eee;" `
         +  `onmouseover="this.style.background='${isActive?'#fff3a8':'#f7eedb'}'" `
         +  `onmouseout="this.style.background='${bg}'">`;
    html += `<td style="padding:6px 8px;">`
         +  `<strong>Hex ${p.facing.hexNum}</strong> · ${fc.toFixed(1)}°`
         +  `<br><span style="color:#888;">qi ${p.facing.qi} · yun ${p.facing.yun} · ${fsMountainYangDi(fc) ? 'Yang' : 'Yin'}</span>`
         +  `</td>`;
    html += `<td style="padding:6px 8px;">`
         +  `<strong>Hex ${p.water.hexNum}</strong> · ${wc.toFixed(1)}°`
         +  `<br><span style="color:#888;">qi ${p.water.qi} · yun ${p.water.yun} · ${fsMountainYangTien(wc) ? 'Yang' : 'Yin'}</span>`
         +  `</td>`;
    html += `<td style="padding:6px 4px;text-align:center;color:#c9a84c;font-size:13px;white-space:nowrap;">${yySymbol} ${stars}</td>`;
    html += '</tr>';
  });
  html += '</tbody></table></div>';
  box.innerHTML = html;
}

// ── Click a pair row → set both inputs, redraw, scroll back to compass ──
function fsSelectPair(facingDeg, waterDeg){
  document.getElementById('fs-facing').value = facingDeg.toFixed(3);
  document.getElementById('fs-water').value  = waterDeg.toFixed(3);
  fsRedraw();
  const wrap = document.getElementById('fs-canvas-wrap');
  if (wrap) wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ── Canvas redraw — photo + overlays ─────────────────────────────
function fsRedraw(){
  const canvas = document.getElementById('fs-canvas');
  if (!canvas) return;
  // Bed/Desk sections draw their OWN luopan (their data, not the Water flow).
  if (window._fsActiveZone === 'bed' || window._fsActiveZone === 'desk'){
    if (typeof fsDrawSectionLuopan === 'function') fsDrawSectionLuopan();
    if (typeof _fsUpdateLuopanVis === 'function') _fsUpdateLuopanVis();
    try { _fsZoneBadge(window._fsActiveZone); } catch(e){}
    return;
  }
  try { _fsZoneBadge(null); } catch(e){}
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0,0,W,H);
  // Transparent background — the page/wrap background shows through (no more beige frame around the luopan).

  // ── Luopan size (session 26, Edu) ───────────────────────────────────────
  // The wheel used to fill the canvas edge to edge, leaving no room outside it and
  // showing rings that are rarely needed. COMPACT is now the default: the same wheel
  // drawn at two thirds, centred, which frees a wide outer band for the star blocks
  // and the overlay rings. The \u2922 button restores the full size.
  // At scale 1 every number below is exactly what it was before.
  const _S = _fsLuopanCompact ? (2 / 3) : 1;
  const IMG_W = Math.round(900 * _S), IMG_H = Math.round(930 * _S);
  const PADX = Math.round((W - IMG_W) / 2), PADY = Math.round((H - IMG_H) / 2);
  const cx = PADX + Math.round(450 * _S), cy = PADY + Math.round(464 * _S);
  const outerR = Math.round(447 * _S), rHexOut = Math.round(360 * _S), rHexIn = Math.round(295 * _S);

  // ── Luopan orientation ──────────────────────────────────────────────────
  // Regular (default): ROT = 0 → every angle below is IDENTICAL to before.
  // 'top': rotate the whole luopan so the house facing sits at the top
  //        (ROT = 180 − facing). Text is never rotated (numbers stay upright).
  const _hfForRot = parseFloat((document.getElementById('fs-house-facing') || {}).value);
  const ROT = (_fsLuopanOrient === 'top' && !isNaN(_hfForRot)) ? (180 - _hfForRot) : 0;
  _fsLuopanRot = ROT;                                  // read by fsDrawFlyingStars → drawOnLuopan
  const _ang = (deg) => (deg - 270 + ROT) * Math.PI / 180;

  if (FS_LUOPAN_IMG.complete && FS_LUOPAN_IMG.naturalWidth>0){
    if (ROT){
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ROT * Math.PI / 180);
      ctx.translate(-cx, -cy);
      ctx.drawImage(FS_LUOPAN_IMG, PADX, PADY, IMG_W, IMG_H);
      ctx.restore();
    } else {
      ctx.drawImage(FS_LUOPAN_IMG, PADX, PADY, IMG_W, IMG_H);
    }
  }

  const fDeg = parseFloat(document.getElementById('fs-facing').value);
  const wDeg = parseFloat(document.getElementById('fs-water').value);
  const fd = isNaN(fDeg) ? null : fDeg;
  const wd = isNaN(wDeg) ? null : wDeg;

  // House Facing for FS arrow
  const hfDeg = parseFloat((document.getElementById('fs-house-facing') || {}).value);
  const hfd = isNaN(hfDeg) ? null : hfDeg;

  const showXKDG = (_fsLuopanMode === 'xkdg' || _fsLuopanMode === 'both');
  const showFS   = (_fsLuopanMode === 'fs'   || _fsLuopanMode === 'both') || (!!window._fsActiveZone && !!window._fsFSRecalled);

  const { facings, waters, facingSlot, ctx: dctx } = fsComputeValid();
  const fInput = fd !== null ? fsSlotForDeg(fd) : null;
  const wInput = wd !== null ? fsSlotForDeg(wd) : null;

  function paintCell(slot, color){
    const aS = _ang(slot.startDeg);
    const aE = _ang(slot.endDeg);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rHexOut, aS, aE);
    ctx.arc(cx, cy, rHexIn,  aE, aS, true);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  // Pass 1: Zheng/Ling tint (only in XKDG or Both mode)
  // Session 49 (Edu: "troppi esagrammi"): while a saved facing (door / bed / desk) is in use, the
  // Zheng/Ling tint is fainter and the green "facings for the date" are not painted - only the
  // gold facing and its waters stand out.
  let _inUse = null; try { _inUse = _fsFacingInUse(); } catch (e) {}
  const _quiet = !!(_inUse && _inUse.picked && !_inUse.houseOnly);
  if (showXKDG) {
  FS_SLOTS.forEach(s => {
    paintCell(s, fsIsZhengShenStrict(s.yun) ? 'rgba(180,40,40,' + (_quiet ? '0.07' : '0.18') + ')' : 'rgba(40,80,180,' + (_quiet ? '0.07' : '0.18') + ')');
  });

  // Pass 1b: when a facing is set, draw subtle ±70° water-zone band just outside hex ring
  if (fInput){
    const facingCenter = fInput.startDeg + 2.8125;
    const aMid = _ang(facingCenter);
    const halfW = FS_WATER_MAX_DEG * Math.PI / 180;
    const rZoneIn  = rHexOut + 4;
    const rZoneOut = rHexOut + 16;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rZoneOut, aMid - halfW, aMid + halfW);
    ctx.arc(cx, cy, rZoneIn,  aMid + halfW, aMid - halfW, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,200,255,0.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,100,180,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Pass 2: valid facings for current date — green tint
  if (!_quiet) facings.forEach(i => paintCell(FS_SLOTS[i], 'rgba(0,220,80,0.55)'));

  // Pass 3: valid waters for current facing — cyan tint (only when facing input given)
  waters.forEach(i => paintCell(FS_SLOTS[i], 'rgba(0,200,255,0.55)'));

  // Pass 4: explicit user inputs
  if (fInput) paintCell(fInput, 'rgba(255,200,0,0.80)'); // gold = your facing
  if (wInput){
    const ok = facingSlot && waters.has(wInput.idx);
    paintCell(wInput, ok ? 'rgba(0,255,200,0.85)' : 'rgba(255,30,30,0.85)');
  }
  } // end if (showXKDG)

  // 🔍 Hexagram filter (session 33): fade every hexagram that does not pass, ring the ones that do.
  try {
    const _hf = fsHexFilterEval();
    if (_hf.active) {
      FS_SLOTS.forEach(s => { if (!_hf.pass.has(s.idx)) paintCell(s, 'rgba(255,255,255,0.82)'); });
      ctx.save();
      ctx.strokeStyle = '#6a1b9a'; ctx.lineWidth = 3;
      FS_SLOTS.forEach(s => {
        if (!_hf.pass.has(s.idx)) return;
        const aS = _ang(s.startDeg), aE = _ang(s.endDeg);
        ctx.beginPath(); ctx.arc(cx, cy, rHexOut, aS, aE); ctx.arc(cx, cy, rHexIn, aE, aS, true); ctx.closePath(); ctx.stroke();
        if (_hf.cure && _hf.cure[s.hexNum]) {
          const am = _ang(s.centerDeg), rr = rHexOut + 12;
          ctx.font = Math.round(16 * _S) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🌿', cx + Math.cos(am) * rr, cy + Math.sin(am) * rr);
        }
      });
      ctx.restore();
    }
    _fsRenderHexFilterPanel();
  } catch (eHF) {}

  // Cell boundaries
  ctx.save();
  ctx.strokeStyle = 'rgba(180,140,40,0.35)';
  ctx.lineWidth = 0.6;
  FS_SLOTS.forEach(s => {
    const aS = _ang(s.startDeg);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(aS)*rHexIn,  cy + Math.sin(aS)*rHexIn);
    ctx.lineTo(cx + Math.cos(aS)*rHexOut, cy + Math.sin(aS)*rHexOut);
    ctx.stroke();
  });
  ctx.restore();

  // Arrows
  // When Flying Stars are ON, shorten the arrow so its tip stops at the
  // INNER edge of the star box (and push the label OUTSIDE the box).
  // When OFF, use the original layout.
  function drawArrow(deg, color, label, dashed){
    const a = _ang(deg);
    let tipR, labelR;
    if (FS_STARS_ON){
      tipR   = outerR + 15;
      labelR = outerR + 110;
    } else {
      tipR   = outerR + 75;
      labelR = tipR + 22;
    }
    const tipX = cx + Math.cos(a)*tipR;
    const tipY = cy + Math.sin(a)*tipR;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 4;
    if (dashed) ctx.setLineDash([14, 8]);
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(tipX,tipY);
    ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
    ctx.setLineDash([]);
    const perpX = Math.cos(a+Math.PI/2)*18, perpY = Math.sin(a+Math.PI/2)*18;
    const bx = tipX - Math.cos(a)*36, by = tipY - Math.sin(a)*36;
    ctx.beginPath(); ctx.moveTo(tipX,tipY);
    ctx.lineTo(bx+perpX, by+perpY); ctx.lineTo(bx-perpX, by-perpY);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    ctx.restore();
    if (label){
      ctx.save();
      ctx.font = 'bold 16px serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillStyle = color;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
      // Compute label position and clamp inside canvas (avoid overflow on E/W/N/S extremes)
      let lx = cx + Math.cos(a) * labelR;
      let ly = cy + Math.sin(a) * labelR;
      const pad = 35;     // half label width + small margin
      const padV = 14;    // half label height + small margin
      lx = Math.max(pad, Math.min(W - pad, lx));
      ly = Math.max(padV, Math.min(H - padV, ly));
      ctx.strokeText(label, lx, ly);
      ctx.fillText(label,   lx, ly);
      ctx.restore();
    }
  }
  // Arrows — mode-aware
  // Session 35 (Edu): a facing picked from the ☰ FACING list (bed, desk, door…) must move
  // the arrow in EVERY view mode, so the filters can be read against it — also in FS mode,
  // where the Door/Water arrows were hidden. Label = the picked source's short name.
  // While a pick is active the House arrow stays visible but DASHED (Edu).
  const _pk = window._fsFacingPick, _pkDeg = window._fsFacingPickDeg;
  const _picked = !!_pk && fd !== null && _pkDeg != null && Math.abs(fd - _pkDeg) < 0.05;
  if (showFS && hfd !== null)  drawArrow(hfd, '#8B0000', 'House', _picked);
  let _pkName = _picked ? (_fsLmText(_pk).replace(/\s*\(.*$/, '') || 'Facing') : 'Door';
  try { if (!_picked && _inUse && _inUse.picked) _pkName = _inUse.names[0].replace(/\s*\(.*$/, '') || 'Facing'; _fsFacingCaption(); } catch (e) {}
  if ((showXKDG || _picked) && fd !== null) drawArrow(fd,  _fsLuopanMode === 'both' || (!showXKDG) ? '#cc6600' : '#cc0000', _pkName);
  if ((showXKDG || _picked) && wd !== null) drawArrow(wd,  '#0a8c2c', 'Water', true);

  // Center pin
  ctx.save();
  ctx.beginPath(); ctx.arc(cx,cy,7,0,Math.PI*2); ctx.fillStyle='#1a1008'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx,cy,3.5,0,Math.PI*2); ctx.fillStyle='#ffd24a'; ctx.fill();
  ctx.restore();

  // ═══ FLYING STARS (玄空飛星) overlay ═══
  fsDrawFlyingStars(ctx, cx, cy, outerR);

  // ═══ SUN/MOON MOUNTAIN overlay (additive, isolated module) ═══
  try {
    if (window.SunMoonMountain && typeof window.SunMoonMountain.drawIfOn === 'function') {
      window.SunMoonMountain.drawIfOn(ctx, cx, cy, outerR, ROT);
    }
  } catch (e) { console.warn('SunMoonMountain overlay', e); }
  try { if (window.XKDGAfflictions) window.XKDGAfflictions.drawIfOn(ctx, cx, cy, outerR, ROT); } catch (e) {}

  // ═══ DA LIU REN annual ring overlay (additive, isolated module) ═══
  try {
    if (window.FloorPlanDLR && typeof window.FloorPlanDLR.drawIfOn === 'function') {
      window.FloorPlanDLR.drawIfOn(ctx, cx, cy, outerR, ROT);
    }
    // QMDJ Feng Shui annual ring (session 26) — same contract as the DLR overlay:
    // draws last, on absolute coordinates, and does nothing while it is switched off.
    if (window.QMDJAnnual && typeof window.QMDJAnnual.drawIfOn === 'function') {
      window.QMDJAnnual.drawIfOn(ctx, cx, cy, outerR, ROT);
    }
    try { fsSyncLegend(showXKDG); } catch (e) {}
  } catch (e) { console.warn('FloorPlanDLR overlay', e); }

  // ═══ SETTING ICONS (🚪 doors · 🛏 bed · 🪑 desk · 💧 fountains) ═══
  // Drawn last so the icons sit on top of every other ring/overlay.
  // Session 35 (Edu: "non serve l'icona… confonde soltanto"): icons no longer drawn on the luopan.
  // try { fsDrawSettingIcons(ctx, cx, cy, outerR, ROT); } catch (e) { console.warn('fsDrawSettingIcons', e); }

  // Render detail panel
  fsRenderDetail(fInput, wInput, facingSlot, waters, facings, dctx);
  // Live XKDG detail panel — always visible when facing/water entered
  fsRenderXkdgDetail(fInput, wInput, facingSlot);
  fsRenderPairsTable();
  if (typeof _fsUpdateLuopanVis === 'function') _fsUpdateLuopanVis();
}

// ═══ SETTING ICONS overlay (session 24) ═══════════════════════════════
// Draws, automatically, a BIG icon on the luopan at the degree of every saved /
// live setting, so you can see at a glance what you are working on and where:
//   🚪 external door · 🚪 internal door · 🛏 bed · 🪑 desk   (at their facing/sitting °)
//   💧 fountain for each of them — OPTIONAL, drawn only when a degree was entered.
// Doors come from the active house profile; bed/desk from the live zone panels.
// Purely additive: wrapped in try/catch, never blocks the rest of the redraw.
function fsDrawSettingIcons(ctx, cx, cy, outerR, ROT){
  try {
    if (!ctx) return;
    var items = [];
    var num = function(v){ var n = parseFloat(v); return isFinite(n) ? n : null; };

    // ── 1) Doors of the active house / floor (external + internal) ──
    try {
      var ref = (typeof _fsSettingRef === 'function') ? _fsSettingRef() : null;
      var floor = ref && ref.floor;
      if (floor && floor.doors && floor.doors.length){
        floor.doors.forEach(function(d){
          if (!d) return;
          var isInt = (d.kind === 'internal');
          var fdeg = num(d.facing);
          var isItm = (d.kind === 'item');
          if (fdeg !== null) items.push({ deg: fdeg, icon: isItm ? '\uD83D\uDD36' : '\uD83D\uDEAA', color: isItm ? '#6d4c41' : isInt ? '#8e6a3f' : '#c9a84c', tag: (isItm ? 'Item' : isInt ? 'Int door' : 'Ext door'), role: 'ZS', name: d.name });
          var wdeg = num(d.water);
          if (wdeg !== null) items.push({ deg: wdeg, icon: '\uD83D\uDCA7', color: '#4db6ac', tag: isItm ? 'Yang source' : 'Fountain', role: 'LS', name: (d.name || '') + (isItm ? ' source' : ' fountain') });
        });
      }
    } catch(e){}

    // ── 2) Live zone panels (bed / desk) — fountain optional ──
    var g = function(id){ var el = document.getElementById(id); return el ? num(el.value) : null; };
    var PAL_DEG_L = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
    // The BED has TWO independent facts (Edu, session 24): the PALACE says WHERE it
    // stands, the sitting degree says WHICH WAY the headboard looks. A bed can sit
    // in SE and still face East — walls are square. The icon therefore goes on the
    // PALACE; the sitting degree is reported in the caption (and already drawn as
    // the "Sitting" arrow by the section luopan). Placing the icon at the sitting
    // degree, as before, put a SE bed in the East palace.
    var bedPal = (document.getElementById('fs-bed-palace') || {}).value || '';
    var bedSit = g('fs-bed-sitting');
    if (bedPal && PAL_DEG_L[bedPal] != null) {
      items.push({ deg: PAL_DEG_L[bedPal], icon: '\uD83D\uDECF', color: '#9c27b0',
                   tag: 'Bed ' + bedPal + (bedSit !== null ? (' \u00b7 sit ' + bedSit.toFixed(0) + '\u00b0') : ''),
                   name: 'Bed', noDeg: true, big: true, orient: bedSit, orientLbl: 'sitting' });
    } else if (bedSit !== null) {
      // no palace chosen yet → fall back to the sitting direction, clearly labelled
      items.push({ deg: bedSit, icon: '\uD83D\uDECF', color: '#9c27b0', tag: 'Bed sitting', name: 'Bed' });
    }
    var bedW = g('fs-bed-water');
    if (bedW !== null) items.push({ deg: bedW, icon: '\uD83D\uDCA7', color: '#4db6ac', tag: 'Bed fountain', role: 'LS', name: 'Bed fountain', src: 'fs-bed-water' });
    // Desk: same distinction as the bed — the palace is WHERE it stands, the
    // facing is WHICH WAY it looks. Icon on the palace, facing in the caption.
    var deskPal = (document.getElementById('fs-desk-palace') || {}).value || '';
    var deskF = g('fs-desk-facing');
    if (deskPal && PAL_DEG_L[deskPal] != null) {
      items.push({ deg: PAL_DEG_L[deskPal], icon: '\uD83E\uDE91', color: '#6a1b9a',
                   tag: 'Desk ' + deskPal + (deskF !== null ? (' \u00b7 face ' + deskF.toFixed(0) + '\u00b0') : ''),
                   name: 'Desk', noDeg: true, big: true, orient: deskF, orientLbl: 'facing' });
    } else if (deskF !== null) {
      items.push({ deg: deskF, icon: '\uD83E\uDE91', color: '#6a1b9a', tag: 'Desk facing', name: 'Desk' });
    }
    var deskW = g('fs-desk-water');
    if (deskW !== null) items.push({ deg: deskW, icon: '\uD83D\uDCA7', color: '#4db6ac', tag: 'Desk fountain', role: 'LS', name: 'Desk fountain', src: 'fs-desk-water' });

    // ── 3) SAVED settings stored by PALACE (water / bed / desk) ──
    // ON DEMAND ONLY (Edu, session 24): a saved setting is drawn just when you click
    // its underlined name in House Profiles — otherwise the wheel fills up with every
    // setting at once. Clicking again hides it. The icon goes at the palace centre.
    try {
      var hl = window._fsHighlightSaved || null;
      if (hl) {
        var refS = (typeof _fsSettingRef === 'function') ? _fsSettingRef() : null;
        var flS = refS && refS.floor;
        var PAL_DEG = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
        var ZI = { water: '\uD83D\uDCA7', bed: '\uD83D\uDECF', desk: '\uD83E\uDE91' };
        var ZC = { water: '#4db6ac', bed: '#9c27b0', desk: '#6a1b9a' };
        var st = flS && flS.settings && flS.settings[hl.zone] && flS.settings[hl.zone][hl.idx];
        // Each zone stores its position under a DIFFERENT key: water uses `palace`,
        // bed uses `bedPalace`, desk uses `deskPalace`. Checking only `palace` (as
        // before) meant bed and desk settings drew nothing at all. (Edu, session 24)
        var pKey = (hl.zone === 'bed') ? 'bedPalace' : (hl.zone === 'desk') ? 'deskPalace' : 'palace';
        var pName = st && (st[pKey] || st.palace);
        if (st && pName) {
          var pd = PAL_DEG[pName];
          // orientation, when the setting carries one
          var orient = (hl.zone === 'bed') ? st.bedSitting : (hl.zone === 'desk') ? st.deskFacing : null;
          var oTxt = (orient !== undefined && orient !== null && orient !== '')
                     ? (' \u00b7 ' + (hl.zone === 'bed' ? 'sit ' : 'face ') + parseFloat(orient).toFixed(0) + '\u00b0') : '';
          var oNum = (orient !== undefined && orient !== null && orient !== '') ? parseFloat(orient) : null;
          if (pd != null) items.push({ deg: pd, icon: ZI[hl.zone], color: ZC[hl.zone],
                                       tag: (st.name || hl.zone) + ' ' + pName + oTxt,
                                       role: (hl.zone === 'water') ? 'LS' : null,
                                       name: st.name || hl.zone, big: true, noDeg: true,
                                       orient: (isFinite(oNum) ? oNum : null),
                                       orientLbl: (hl.zone === 'bed') ? 'sitting' : 'facing' });
        }
      }
    } catch(e){}

    if (!items.length) { window._fsSettingAdvice = []; fsRenderSettingAdvice(); return; }

    // Zheng Shen / Ling Shen verdict per item (only where a role applies).
    var advice = [];
    items.forEach(function(it){
      if (!it.role) return;                       // no ZS/LS rule declared for this type
      var v = fsSettingZsLsCheck(it.deg, it.role);
      if (!v) return;
      it.bad = !v.ok;                             // drives the RED icon below
      if (!v.ok) advice.push({ name: it.name, tag: it.tag, deg: it.deg, role: it.role, slot: v.slot, better: v.better, src: it.src });
    });
    window._fsSettingAdvice = advice;
    fsRenderSettingAdvice();

    // Draw inside the ring so the icons never collide with the outer arrows/labels.
    var R = outerR * 0.70;
    items.forEach(function(it){
      var a = (it.deg - 270 + ROT) * Math.PI / 180;
      var x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      var col = it.bad ? '#c62828' : it.color;      // RED when ZS/LS says the spot is wrong
      var R0 = it.big ? 40 : 26;                    // highlighted (panel open) = bigger
      // ── Link the piece to the hexagram it sits/faces (Edu, session 24) ──
      // The icon says WHERE the bed is; on its own you still could not tell WHICH
      // hexagram it sits on. So we paint that hexagram cell in the same colour and
      // draw a thread from the icon to it: position and orientation, seen together.
      if (it.orient !== undefined && it.orient !== null && isFinite(it.orient)) {
        var rIn = outerR * 0.660, rOut = outerR * 0.805;      // the hexagram ring
        var cellW = 360 / 64;                                  // 5.625° per hexagram
        var c0 = Math.floor(((it.orient % 360) + 360) % 360 / cellW) * cellW;
        var a0 = (c0 - 270 + ROT) * Math.PI / 180, a1 = (c0 + cellW - 270 + ROT) * Math.PI / 180;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rOut, a0, a1);
        ctx.arc(cx, cy, rIn, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = col; ctx.globalAlpha = 0.42; ctx.fill();
        ctx.globalAlpha = 1; ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.stroke();
        // Leader routed OUTSIDE the wheel (Edu, session 24): a straight chord across
        // the luopan was unreadable over all the rings. So: out from the icon to a
        // ring beyond the wheel, around it to the sitting angle, then back in to the
        // hexagram cell, ending on a black dot.
        var aM = (c0 + cellW / 2 - 270 + ROT) * Math.PI / 180;
        var mx = cx + Math.cos(aM) * (rIn + rOut) / 2, my = cy + Math.sin(aM) * (rIn + rOut) / 2;
        var rRing = outerR * 1.045;                       // the detour ring, just outside
        var aI = (it.deg - 270 + ROT) * Math.PI / 180;    // where the icon sits
        // shortest way round
        var d = aM - aI; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(cx + Math.cos(aI) * rRing, cy + Math.sin(aI) * rRing);     // out
        ctx.arc(cx, cy, rRing, aI, aI + d, d < 0);                            // around
        ctx.lineTo(mx, my);                                                   // back in
        ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.globalAlpha = 0.9;
        ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        // black dot landing on the hexagram cell
        ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#000'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
        // ── Valid FOUNTAIN cells for this piece (Edu, session 24) ──────────
        // Same engine as the Bed/Desk section view: water is 零神 Ling Shen within
        // ±FS_WATER_MAX_DEG of the FACING (never the sitting — that is the wall).
        // Shown here too, so the main luopan answers "where can the fountain go?"
        // without having to open the section panel.
        try {
          var faceDeg = (it.orientLbl === 'sitting') ? ((it.orient + 180) % 360) : it.orient;
          var faceSlot = fsSlotForDeg(faceDeg);
          if (faceSlot && fsIsZhengShen(faceSlot.yun) && typeof _fsDeskWaterList === 'function') {
            var pers = (typeof _fsDeskPerson === 'function') ? _fsDeskPerson() : null;
            _fsDeskWaterList(faceSlot, pers).forEach(function (w) {
              var wc0 = Math.floor((((w.slot.centerDeg % 360) + 360) % 360) / cellW) * cellW;
              var wa0 = (wc0 - 270 + ROT) * Math.PI / 180, wa1 = (wc0 + cellW - 270 + ROT) * Math.PI / 180;
              ctx.beginPath();
              ctx.arc(cx, cy, rOut, wa0, wa1);
              ctx.arc(cx, cy, rIn, wa1, wa0, true);
              ctx.closePath();
              ctx.fillStyle = 'rgba(0,200,255,0.55)'; ctx.fill();
              ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,120,180,0.9)'; ctx.stroke();
            });
            // little legend next to the piece
            ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            var lg = '\uD83D\uDCA7 fountain options (\u96F6\u795E)';
            var lgx = x, lgy = y + R0 + 24;
            ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 3;
            ctx.strokeText(lg, lgx, lgy); ctx.fillStyle = '#0277bd'; ctx.fillText(lg, lgx, lgy);
          }
        } catch (eW) {}
        // label on the cell
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 3;
        var oc = (it.orientLbl || 'sitting') + ' ' + it.orient.toFixed(0) + '\u00b0';
        var lx2 = cx + Math.cos(aM) * (rOut + 16), ly2 = cy + Math.sin(aM) * (rOut + 16);
        ctx.strokeText(oc, lx2, ly2); ctx.fillStyle = col; ctx.fillText(oc, lx2, ly2);
        ctx.restore();
      }
      ctx.save();
      if (it.big) {                                 // attention ring around the open one
        ctx.beginPath(); ctx.arc(x, y, R0 + 7, 0, Math.PI * 2);
        ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 5;
      ctx.beginPath(); ctx.arc(x, y, R0, 0, Math.PI * 2);
      ctx.fillStyle = it.bad ? 'rgba(255,235,235,0.95)' : 'rgba(255,255,255,0.92)'; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = it.bad ? 4 : 3; ctx.strokeStyle = col; ctx.stroke();
      ctx.font = (it.big ? 44 : 30) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000';
      ctx.fillText(it.icon, x, y + 1);
      // Small caption + degree (+ warning mark), so you know which section you are in.
      ctx.font = 'bold ' + (it.big ? 12 : 10) + 'px sans-serif';
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
      var cap = (it.bad ? '\u26a0 ' : '') + it.tag + (it.noDeg ? '' : (' ' + it.deg.toFixed(0) + '\u00b0'));
      ctx.strokeText(cap, x, y + R0 + 9);
      ctx.fillText(cap, x, y + R0 + 9);
      ctx.restore();
    });
  } catch(e){ console.warn('fsDrawSettingIcons', e); }
}

// Text panel under the luopan listing every setting that FAILS its Zheng Shen /
// Ling Shen rule, with the nearest correct slot proposed and a "Use" button that
// writes it straight into the field (bed/desk fountains) — door degrees are edited
// from House Profiles, so those get the number to copy.
function fsRenderSettingAdvice(){
  try {
    var box = document.getElementById('fs-setting-advice');
    if (!box){
      var anchor = document.getElementById('fs-stars-center');
      if (!anchor || !anchor.parentNode) return;
      box = document.createElement('div');
      box.id = 'fs-setting-advice';
      box.style.cssText = 'margin:8px 0;';
      anchor.parentNode.insertBefore(box, anchor.nextSibling);
    }
    var adv = window._fsSettingAdvice || [];
    if (!adv.length){ box.innerHTML = ''; return; }
    var html = '<div style="background:#fff3e0;border:1px solid #ffb74d;border-radius:8px;padding:8px 10px;">'
      + '<div style="font-size:12px;font-weight:bold;color:#e65100;margin-bottom:5px;">\u26a0 Position check (\u6b63\u795e / \u96f6\u795e)</div>';
    adv.forEach(function(a){
      var roleTxt = (a.role === 'LS') ? 'water must be \u96f6\u795e Ling Shen' : 'facing must be \u6b63\u795e Zheng Shen';
      html += '<div style="font-size:11px;line-height:1.55;padding:3px 0;border-top:1px dotted #ffcc80;">';
      var slotLbl = function(s){ return s ? ('hex ' + s.hexNum + ', yun ' + s.yun) : ''; };
      html += '<strong>' + (a.name || a.tag) + '</strong> at <strong>' + a.deg.toFixed(1) + '\u00b0</strong>'
           + (a.slot ? ' (' + slotLbl(a.slot) + ')' : '')
           + ' \u2014 <span style="color:#c62828;">not valid</span>: ' + roleTxt + '.';
      if (a.better){
        var bd = a.better.centerDeg;
        html += ' <span style="color:#2e7d32;">Nearest valid: <strong>' + bd.toFixed(1) + '\u00b0</strong>'
             + ' (' + slotLbl(a.better) + ')</span>';
        if (a.src){
          html += ' <button onclick="document.getElementById(\'' + a.src + '\').value=' + bd.toFixed(1) + ';fsRedraw();" '
               + 'style="background:#2e7d32;color:#fff;border:none;border-radius:5px;padding:2px 9px;font-size:10px;font-weight:bold;cursor:pointer;margin-left:4px;">Use</button>';
        } else {
          html += ' <span style="color:#888;font-size:10px;">(edit in House Profiles)</span>';
        }
      } else {
        html += ' <span style="color:#888;">No valid alternative found.</span>';
      }
      html += '</div>';
    });
    html += '</div>';
    box.innerHTML = html;
  } catch(e){ console.warn('fsRenderSettingAdvice', e); }
}

// Draws Flying Stars on the Luopan if toggle is ON and inputs are valid.
// Also updates the text under the canvas with the center stars.
// When the DLR ring is ON the luopan switches to "DLR format": the Flying Stars
// blocks shrink and move in, freeing the outer band for the 12 Double-Mountain
// sectors and their bigger boxes. Returns the options for FlyingStars.drawOnLuopan.
function _fsStarOpts(rot){
  var o = { rotateDeg: rot };
  try {
    if (window.FloorPlanDLR && typeof FloorPlanDLR.isRingOn === 'function' && FloorPlanDLR.isRingOn()){
      o.blockSize = 32;        // was 80 — shrunk to free the outer band
      o.radiusOffset = 18;     // was 55 — tucked close to the wheel
    }
    // Session 26, Edu: the QMDJ boxes are the chart's own cells and must keep their format,
    // so it is the STARS that give way — smaller blocks, tucked in, leaving the outer band
    // to the qimen palaces.
    if (window.QMDJAnnual && typeof QMDJAnnual.isRingOn === 'function' && QMDJAnnual.isRingOn()){
      o.blockSize = 46;
      o.radiusOffset = 30;
    }
  } catch(e){}
  return o;
}

function fsDrawFlyingStars(ctx, cx, cy, outerR){
  const centerBox = document.getElementById('fs-stars-center');
  // Current luopan rotation (set by fsRedraw); 0 in Regular orientation.
  const _fsRot = (typeof _fsLuopanRot === 'number') ? _fsLuopanRot : 0;
  if (!FS_STARS_ON){
    if (centerBox) centerBox.innerHTML = '';
    _fsSyncStarsToggleLabel(false);
    return;
  }
  // Manual override takes precedence over the auto calculation
  if (window._fsManualChart && typeof FlyingStars !== 'undefined'){
    try {
      FlyingStars.drawOnLuopan(ctx, window._fsManualChart, cx, cy, outerR, _fsStarOpts(_fsRot));
      if (centerBox) centerBox.innerHTML =
        '<span style="color:#8a6a1f;font-weight:bold;">⭐ Manual</span> &nbsp;|&nbsp; Center: ' +
        FlyingStars.getCenterStarsHTML(window._fsManualChart);
      _fsSyncStarsToggleLabel(true);
    } catch(e){
      if (centerBox) centerBox.innerHTML = '<span style="color:#c00;">⚠ ' + e.message + '</span>';
      _fsSyncStarsToggleLabel(false);
    }
    return;
  }
  const hfInput = document.getElementById('fs-house-facing');
  const pInput  = document.getElementById('fs-period');
  if (!hfInput || !pInput){ _fsSyncStarsToggleLabel(false); return; }
  const hfDeg = parseFloat(hfInput.value);
  const period = parseInt(pInput.value, 10);
  if (isNaN(hfDeg) || isNaN(period) || period < 1 || period > 9){
    if (centerBox) centerBox.innerHTML =
      '<span style="color:#aaa;">Enter House Facing (°) and Period (1-9) to display Flying Stars</span>';
    _fsSyncStarsToggleLabel(false);
    return;
  }
  if (typeof FlyingStars === 'undefined'){
    if (centerBox) centerBox.innerHTML =
      '<span style="color:#c00;">⚠ flying-stars.js not loaded</span>';
    _fsSyncStarsToggleLabel(false);
    return;
  }

  const mountainChar = fsMountainCharFromDeg(hfDeg);
  let chart;
  try {
    chart = FlyingStars.calculate(period, mountainChar, _fsReplacementOn);
  } catch (err){
    if (centerBox) centerBox.innerHTML =
      '<span style="color:#c00;">⚠ ' + err.message + '</span>';
    _fsSyncStarsToggleLabel(false);
    return;
  }

  FlyingStars.drawOnLuopan(ctx, chart, cx, cy, outerR, _fsStarOpts(_fsRot));

  // Update center stars line below the canvas
  if (centerBox){
    const replBadge = _fsReplacementOn
      ? ' <span style="background:#fff3e0;color:#e65100;border:1px solid #ffb74d;border-radius:4px;padding:1px 6px;font-size:11px;font-weight:bold;">替卦 Repl</span>'
      : '';
    centerBox.innerHTML =
      '<span style="color:#8a6a1f;font-weight:bold;">第' + period + '運 · ' +
      chart.facingMountain + '山' + chart.sittingMountain + '向</span>' + replBadge +
      ' &nbsp;|&nbsp; Center: ' + FlyingStars.getCenterStarsHTML(chart);
  }
  _fsSyncStarsToggleLabel(true);
}

function fsRenderDetail(fInput, wInput, facingSlot, waters, facings, dctx){
  const box = document.getElementById('fs-detail');
  if (!box) return;
  let html = '';
  // FS page now supports BOTH flows:
  //   1. Default (entered from MAIN): date → compatible facing/water pairs
  //      (rendered by fsRenderPairsTable below — the big table).
  //   2. On-demand (FIND MATCHING DATES): facing/water → matching dates
  //      (rendered by fsRenderMatchingDatesTable when the user clicks).
  // This detail panel validates whatever the user has entered (Facing/Water
  // degrees) and shows compatibility with the loaded date if present.
  if (fInput){
    const isZS = fsIsZhengShen(fInput.yun);
    html += `<div style="background:#fff8e1;border:1px solid #c9a84c;padding:8px;border-radius:4px;margin-bottom:6px;font-size:12px;">`;
    html += `<strong>Door Facing:</strong> hex ${fInput.hexNum}, qi ${fInput.qi}, yun ${fInput.yun} `;
    html += isZS ? (fsIsZhengShenStrict(fInput.yun) ? '<span style="color:#c0392b;font-weight:bold;">[正神 ✓]</span>' : '<span style="color:#c0392b;font-weight:bold;">[✓ period ' + fInput.yun + ' · always good (1/9)]</span>')
                 : '<span style="color:#c0392b;font-weight:bold;">[NOT Zheng Shen ✗ — pick a Zheng Shen facing]</span>';
    html += `</div>`;
  }
  if (wInput){
    const fSlot = facingSlot;
    const isLS = fsIsLingShen(wInput.yun);
    const lbls = fSlot ? fsWaterMatchVsFacing(fSlot, wInput) : [];
    const dist = fSlot ? fsAngularDist(fSlot.startDeg + 2.8125, wInput.centerDeg) : null;
    const distOk = dist === null || dist <= FS_WATER_MAX_DEG;
    const valid = isLS && distOk && lbls.length > 0;
    html += `<div style="background:${valid?'#e8f5e9':'#ffebee'};border:1px solid ${valid?'#0a8c2c':'#c0392b'};padding:8px;border-radius:4px;margin-bottom:6px;font-size:12px;">`;
    html += `<strong>Water:</strong> hex ${wInput.hexNum}, qi ${wInput.qi}, yun ${wInput.yun} `;
    html += isLS ? '<span style="color:#1565c0;font-weight:bold;">[零神 ✓]</span>'
                 : '<span style="color:#c0392b;font-weight:bold;">[NOT Ling Shen ✗]</span>';
    if (dist !== null){
      html += `<br>Distance from facing: ${dist.toFixed(1)}° `;
      html += distOk ? '<span style="color:#0a8c2c;font-weight:bold;">[within ±'+FS_WATER_MAX_DEG+'° ✓]</span>'
                     : '<span style="color:#c0392b;font-weight:bold;">[exceeds ±'+FS_WATER_MAX_DEG+'° ✗]</span>';
    }
    html += `<br>vs Facing: ${lbls.length ? lbls.join(' · ') : '<span style="color:#888;">no connection</span>'}`;
    html += `<br><strong>Verdict: ${valid ? '✓ COMPATIBLE — click FIND MATCHING DATES to scan' : '✗ NOT COMPATIBLE'}</strong>`;
    html += `</div>`;
  }
  box.innerHTML = html;
}

// ── Live XKDG detail — shows hex/qi/yun/ZS/LS/PureYY for entered facing+water ──
function fsRenderXkdgDetail(fInput, wInput, facingSlot){
  var box = document.getElementById('fs-xkdg-detail');
  if (!box) return;
  if (!fInput && !wInput){ box.innerHTML = ''; return; }

  var html = '';

  // Door Facing info
  if (fInput){
    var isZS = fsIsZhengShen(fInput.yun);
    var zsHtml = isZS
      ? (fsIsZhengShenStrict(fInput.yun) ? '<span style="color:#2e7d32;font-weight:bold;">[正神 Zheng Shen ✓]</span>' : '<span style="color:#2e7d32;font-weight:bold;">[✓ period ' + fInput.yun + ' · always good (1/9)]</span>')
      : '<span style="color:#c0392b;font-weight:bold;">[NOT Zheng Shen ✗]</span>';
    html += '<div style="background:#fff8e1;border:1px solid #c9a84c;padding:6px 8px;border-radius:4px;margin-bottom:4px;">';
    html += '<strong>🚪 Door Facing:</strong> Hex ' + fInput.hexNum + ', qi ' + fInput.qi + ', yun ' + fInput.yun + ' ' + zsHtml;
    html += '</div>';
  }

  // Water info
  if (wInput){
    var isLS = fsIsLingShen(wInput.yun);
    var lsHtml = isLS
      ? '<span style="color:#1565c0;font-weight:bold;">[零神 Ling Shen ✓]</span>'
      : '<span style="color:#c0392b;font-weight:bold;">[NOT Ling Shen ✗]</span>';
    html += '<div style="background:#e3f2fd;border:1px solid #4a9ead;padding:6px 8px;border-radius:4px;margin-bottom:4px;">';
    html += '<strong>🌊 Water:</strong> Hex ' + wInput.hexNum + ', qi ' + wInput.qi + ', yun ' + wInput.yun + ' ' + lsHtml;

    // Distance + connection labels vs facing
    if (facingSlot){
      var dist = fsAngularDist(facingSlot.startDeg + 2.8125, wInput.centerDeg);
      var distOk = dist <= FS_WATER_MAX_DEG;
      html += '<br>Distance: ' + dist.toFixed(1) + '° ';
      html += distOk
        ? '<span style="color:#2e7d32;">[±' + FS_WATER_MAX_DEG + '° ✓]</span>'
        : '<span style="color:#c0392b;">[exceeds ±' + FS_WATER_MAX_DEG + '° ✗]</span>';
      var lbls = fsWaterMatchVsFacing(facingSlot, wInput);
      html += '<br>vs Door: ' + (lbls.length ? '<strong>' + lbls.join(' · ') + '</strong>' : '<span style="color:#888;">no connection</span>');
    }
    html += '</div>';
  }

  // Pure Yin/Yang analysis (needs both facing and water)
  if (fInput && wInput){
    var fDeg = fInput.startDeg + 2.8125;
    var fTri = (typeof fsMountainTrigramDi === 'function') ? fsMountainTrigramDi(fDeg) : null;
    var wTri = (typeof fsMountainTrigramTien === 'function') ? fsMountainTrigramTien(wInput.centerDeg) : null;
    if (fTri && wTri){
      var starInfo = fsPureYYStarInfo(fTri, wTri);
      var yyMatch = (typeof fsYinYangMatch === 'function') ? fsYinYangMatch(fDeg, wInput.centerDeg) : false;
      var starColor = starInfo.auspicious ? '#2e7d32' : '#c0392b';
      var starIcon  = starInfo.auspicious ? '✓' : '✗';
      html += '<div style="background:#f3e5f5;border:1px solid #9c27b0;padding:6px 8px;border-radius:4px;">';
      html += '<strong>☯ Pure YY:</strong> <span style="color:' + starColor + ';font-weight:bold;">' + starInfo.name + ' ' + starIcon + '</span>';
      html += ' &nbsp;|&nbsp; Yin/Yang match: ' + (yyMatch ? '<span style="color:#2e7d32;font-weight:bold;">✓</span>' : '<span style="color:#c0392b;">✗</span>');
      html += '</div>';
    }
  }

  box.innerHTML = html;
}
function fsFindDirections(){
  const area = document.getElementById('fs-results-area');
  if (!area) return;
  // Create the result containers
  area.innerHTML = '<div id="fs-detail" style="font-size:12px;color:#333;"></div>' +
                   '<div id="fs-pairs-table" style="margin-top:8px;"></div>';
  window._fsShowingMatching = false;
  // Trigger a full redraw which will populate fs-detail and fs-pairs-table
  fsRedraw();
  // Scroll to results
  area.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Flow B: Find matching dates given facing/water ────────────────
function fsFindDates(){
  window._fsLastRescan = fsFindDates;
  const fDeg = parseFloat(document.getElementById('fs-facing').value);
  const wDeg = parseFloat(document.getElementById('fs-water').value);
  if (isNaN(fDeg)){ alert('Set a facing degree first.'); return; }
  const fSlot = fsSlotForDeg(fDeg);
  if (!fsIsZhengShen(fSlot.yun)){
    alert('Facing hex (yun '+fSlot.yun+') is NOT Zheng Shen. Pick a Zheng Shen facing first.'); return;
  }
  let wSlot = null;
  if (!isNaN(wDeg)){
    wSlot = fsSlotForDeg(wDeg);
    if (!fsIsLingShen(wSlot.yun)){
      alert('Water hex (yun '+wSlot.yun+') is NOT Ling Shen. Pick a Ling Shen water.'); return;
    }
    const facingCenter = fSlot.startDeg + 2.8125;
    const dist = fsAngularDist(facingCenter, wSlot.centerDeg);
    if (dist > FS_WATER_MAX_DEG){
      alert('Water is '+dist.toFixed(1)+'° from facing — exceeds the ±'+FS_WATER_MAX_DEG+'° limit.'); return;
    }
    const lbls = fsWaterMatchVsFacing(fSlot, wSlot);
    if (lbls.length === 0){
      alert('Water hex does not communicate with facing hex via any rule. Pick a compatible water.'); return;
    }
  }
  // Set up result containers in the results area
  const area = document.getElementById('fs-results-area');
  if (area) area.innerHTML = '<div id="fs-detail" style="font-size:12px;color:#333;"></div>' +
                             '<div id="fs-pairs-table" style="margin-top:8px;"></div>';
  // Compute and render matching dates for this Facing (+Water) setup.
  // Uses the FROM/DAYS range from the main scan inputs.
  const matches = fsFindMatchingDatesForSetup(fSlot, wSlot);
  if (matches === null) return; // alert already shown
  window._fsShowingMatching = true; // suppress auto reverse-logic render
  fsRenderMatchingDatesTable(fSlot, wSlot, matches);
  // Scroll to results so the user sees them immediately
  const box = document.getElementById('fs-pairs-table');
  if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Scan the FROM/DAYS range (or window._fsRangeDays override) and return all
//    dates whose Day pillar connects to the given Facing (and Water if
//    provided). Normal connection rule: Hetu (yun), Adding=5/10/15, shared
//    Family at noon. Additionally scans the 12 hour pillars of each day for
//    Full Blood Link matches in the TARGET FAMILIES (= families of the Facing
//    hex ∪ families of the Water hex). A BL date is the #1 combination in
//    every sense, so it gets a +20 score boost and is auto-pinned to the top
//    of BEST sort. Returns an unsorted array — the render function sorts.
function fsFindMatchingDatesForSetup(fSlot, wSlot){
  const startDate = (document.getElementById('scan-start') && document.getElementById('scan-start').value)
                 || (document.getElementById('start-date') && document.getElementById('start-date').value);
  if (!startDate){
    alert('Set a FROM date and DAYS in the toolbar first (the matching scan uses the same range).'); return null;
  }
  // Range: prefer window._fsRangeDays (set by range buttons), else scan-days input
  const days = (typeof window._fsRangeDays === 'number' && window._fsRangeDays > 0)
             ? window._fsRangeDays
             : (parseInt((document.getElementById('scan-days') || {}).value) || 60);
  const lon  = parseFloat(document.getElementById('longitude').value);
  const utc  = parseFloat(document.getElementById('utc-offset').value);
  if (isNaN(lon) || isNaN(utc)){
    alert('Longitude / UTC offset not set.'); return null;
  }
  const offsetMin = (lon - utc * 15) * 4 - (_dstOn ? 60 : 0);
  const start = new Date(startDate + 'T00:00:00');

  // Person A star data (optional, used to enrich + boost scoring)
  const pDayStem   = _personADayStem   || null;
  const pDayBranch = _personADayBranchXkdg || _personADayBranch || null;
  const pMthBranch = _personAMonthBranch || null;
  const pNoble = pDayStem   ? (NOBLE_BRANCHES[pDayStem]   || []) : [];
  const pLu    = pDayStem   ? (LU_BRANCH[pDayStem]        || null) : null;
  const pHV    = pMthBranch ? (HEAVEN_VIRTUE[pMthBranch]  || null) : null;
  const pBV    = pDayBranch ? (BRANCH_VIRTUE[pDayBranch]  || null) : null;
  const pMV    = pMthBranch ? (MONTH_VIRTUE[pMthBranch]   || null) : null;
  const pTY    = pDayStem   ? (TIAN_YI[pDayStem]          || null) : null;

  // Target families for Full BL detection: union of Facing/Water hex families.
  // Any Full BL date in a target family is auto-promoted to the top of results.
  const fFams = (fSlot && typeof getHexFamilies === 'function') ? (getHexFamilies(fSlot.hexNum) || []) : [];
  const wFams = (wSlot && typeof getHexFamilies === 'function') ? (getHexFamilies(wSlot.hexNum) || []) : [];
  const targetFams = new Set([...fFams, ...wFams]);

  const matches = [];
  for (let d = 0; d < days; d++){
    const dayDate = new Date(start.getTime() + d * 86400000);
    const midDay  = new Date(dayDate); midDay.setHours(12, 0, 0, 0);
    let dGan, dZhi, yGan, yZhi, mGan, mZhi, hGanNoon, hZhiNoon;
    const _Pn = (function(){ try {
        if (typeof XKDGSolarTime === 'undefined') return null;
        const lt = XKDGSolarTime.currentLonTz(); if (!isFinite(lt.lonDeg)) return null;
        return XKDGSolarTime.pillarsFromCivil(dayDate.getFullYear(), dayDate.getMonth()+1, dayDate.getDate(), 12, 0, 0, lt.lonDeg, lt.tzOffsetMin);
    } catch(e){ return null; } })();
    if (_Pn) {
        dGan=_Pn.day.charAt(0); dZhi=_Pn.day.charAt(1);
        yGan=_Pn.year.charAt(0); yZhi=_Pn.year.charAt(1);
        mGan=_Pn.month.charAt(0); mZhi=_Pn.month.charAt(1);
        hGanNoon=_Pn.hour.charAt(0); hZhiNoon=_Pn.hour.charAt(1);
    } else {
        const ec = Solar.fromDate(new Date(midDay.getTime() + offsetMin * 60000)).getLunar().getEightChar();
        dGan = ec.getDayGan(); dZhi = ec.getDayZhi();
        yGan = ec.getYearGan(); yZhi = ec.getYearZhi();
        mGan = ec.getMonthGan(); mZhi = ec.getMonthZhi();
        hGanNoon = ec.getTimeGan(); hZhiNoon = ec.getTimeZhi();
    }
    const dData = getXkdgData(dGan, dZhi);
    if (!dData) continue;
    const { strong: ss, growing: sg } = getJieqiSeason(midDay);

    // Family detection at noon (used by the normal connection rule below).
    // For Full BL detection we scan all 12 hour pillars further down.
    let dayFamilies = [];
    try {
      const pillars = buildResolvedPillars(yGan, yZhi, mGan, mZhi, dGan, dZhi, hGanNoon, hZhiNoon);
      const analysisRes = analyzeXkdg(pillars, ss, sg);
      dayFamilies = (analysisRes.items || [])
        .filter(i => i.tag === 'family' && i.text)
        .map(i => i.text.replace(/\s+Family$/, '').trim());
    } catch (e) { /* fall through with empty families */ }

    // Person A year stem/branch — needed by calcHourScore for the match
    // multiplier (when Person A's year connects to the day pillar, scoreA
    // jumps from 1 to 4, multiplying the score significantly).
    const pYStem = (typeof _personAStem !== 'undefined') ? _personAStem : null;
    const pYBranch = (typeof _personABranch !== 'undefined') ? _personABranch : null;

    // Normal FS connection check (date → Facing/Water via Hetu/Adding/Family)
    // — kept as the primary FILTER for "is this date a match at all".
    const fLbls = fsConnectionLabelsForDay(fSlot.hexNum, fSlot.yun, dData.hexNum, dData.yun, dayFamilies);
    let wLbls = [];
    if (wSlot){
      wLbls = fsConnectionLabelsForDay(wSlot.hexNum, wSlot.yun, dData.hexNum, dData.yun, dayFamilies);
    }
    
    // Calculate Pure YY star for this facing/water pair
    const fTri = (typeof fsMountainTrigramDi === 'function') ? fsMountainTrigramDi(fSlot.startDeg + 2.8125) : null;
    // BUGFIX (session 23, found while testing fsScanDoorDates with no water set —
    // a legitimate, supported case: fsFindDates() itself allows an empty Water
    // field). wSlot can be null here; every OTHER read of wSlot.centerDeg nearby
    // already guards for it (e.g. "wSlot ? wSlot.centerDeg : null") — this one
    // didn't, and threw whenever a door/facing had no water at all.
    const wTri = (wSlot && typeof fsMountainTrigramTien === 'function') ? fsMountainTrigramTien(wSlot.centerDeg) : null;
    const pureYYStarInfo = (typeof fsPureYYStarInfo === 'function') ? fsPureYYStarInfo(fTri, wTri) : { name: '', auspicious: null };
        const hasNormalMatch = fLbls.length > 0 && (!wSlot || wLbls.length > 0);

    // Cheap BL pre-filter: do Y, M, D pillars share any target family?
    // (If not, no hour can produce a target-family Full BL.)
    let couldBeBL = false;
    if (targetFams.size > 0) {
      const yFams = (typeof getJiaZiFamilies === 'function') ? (getJiaZiFamilies(yGan, yZhi) || []) : [];
      const mFams = (typeof getJiaZiFamilies === 'function') ? (getJiaZiFamilies(mGan, mZhi) || []) : [];
      const dFams = (typeof getJiaZiFamilies === 'function') ? (getJiaZiFamilies(dGan, dZhi) || []) : [];
      couldBeBL = [...targetFams].some(f => yFams.includes(f) && mFams.includes(f) && dFams.includes(f));
    }

    // Skip days that have neither a FS connection nor BL potential.
    if (!hasNormalMatch && !couldBeBL) continue;

    // ── Unified hourly scan ──────────────────────────────────────────
    // Compute calcHourScore for each of the 12 hour pillars (SAME formula
    // as BEST/LIST views) and track the best-scoring hour. Detect target-
    // family Full BL in the same pass. Person ↔ date match is folded into
    // calcHourScore as a multiplier on qualityScore.
    let bestHourScore = -999;
    let bestHGan = '', bestHZhi = '', bestHourIdx = -1;
    let blInfo = null;
    const hourScores = [];   // session 33: every hour's score (fountain plans by day / night)

    for (let h = 0; h < 12; h++) {
      const hs = HOUR_STARTS[h];
      let bd = new Date(dayDate);
      if (hs === 23) bd = new Date(dayDate.getTime() - 86400000);
      bd.setHours(hs, 30, 0, 0);
      const ecH = Solar.fromDate(new Date(bd.getTime() + (offsetMin + ((typeof XKDGSolarTime !== 'undefined') ? XKDGSolarTime.equationOfTimeMinutes(midDay) : 0)) * 60000)).getLunar().getEightChar();
      const hGanH = ecH.getTimeGan(), hZhiH = ecH.getTimeZhi();

      let scoreH = 0;
      try {
        const hPillarsH = buildResolvedPillars(yGan, yZhi, mGan, mZhi, dGan, dZhi, hGanH, hZhiH);
        const { items: itemsH } = analyzeXkdg(hPillarsH, ss, sg);
        const hourSpiritH = (typeof getSpiritForHour === 'function') ? getSpiritForHour(dZhi, hZhiH) : null;
        scoreH = calcHourScore(
          dGan, dZhi, hGanH, hZhiH, mGan, mZhi, yGan, yZhi,
          itemsH, hourSpiritH, ss, sg,
          (typeof _personAYear !== 'undefined' ? _personAYear : null), pYStem, pYBranch,
          pNoble, pLu, pHV, pBV, pMV, pTY,
          hPillarsH
        );
        // Target-family Full BL detection (reuses the items[] we just computed)
        if (!blInfo && couldBeBL) {
          const blFams = itemsH.filter(i => i.tag === 'family' && i.text)
                                .map(i => i.text.replace(/\s+Family$/, '').trim());
          const blFam = blFams.find(f => targetFams.has(f));
          if (blFam) {
            blInfo = { hourIndex: h, hourStart: hs, family: blFam, hGan: hGanH, hZhi: hZhiH };
          }
        }
      } catch (e) { scoreH = 0; }
      hourScores.push({ idx: h, hGan: hGanH, hZhi: hZhiH, score: scoreH });

      if (scoreH > bestHourScore) {
        bestHourScore = scoreH;
        bestHourIdx = h;
        bestHGan = hGanH;
        bestHZhi = hZhiH;
      }
    }

    // Person ↔ Day match level — captured for the tooltip so the user can
    // see WHY a score is high (e.g. "Family match ×4 multiplier").
    let personMatchLvl = 0;
    if (typeof _personAYear !== 'undefined' && _personAYear && dData) {
      try { personMatchLvl = getMatchScore(_personAYear, pYStem, pYBranch, dData, dGan, dZhi); } catch (e) {}
    }

    // Final date score: best-hour calcHourScore. Target-family Full BL adds a
    // small +5 nudge on top (calcHourScore already gives Full BL a floor of 8
    // via relationFloor, so generic BL dates already rank high; +5 keeps
    // *target-family* BL above other Full BL dates).
    let score = Math.max(bestHourScore, 0);
    if (blInfo) score += 5;

    matches.push({
      date: dayDate,
      isoDate: localISODate(dayDate),
      dGan, dZhi, mGan, mZhi, yGan, yZhi,
      dayHex: dData.hexNum, dayQi: dData.qi, dayYun: dData.yun,
      facingLabels: fLbls,
      waterLabels: wLbls,
      facingTri: fTri,
      waterTri: wTri,
      pureYYStarInfo,
      score,
      bestHour: bestHourIdx >= 0 ? { idx: bestHourIdx, hGan: bestHGan, hZhi: bestHZhi } : null,
      hourScores,
      personMatchLvl,
      isBL: !!blInfo,
      cure: (typeof xkdgCureForDate === 'function') ? xkdgCureLabel(xkdgCureForDate(yGan, yZhi, dGan, dZhi)) : '',   // session 33
      blInfo
    });
  }

  return matches; // render function handles sort based on window._fsSortMode
}

// Internal helper: standalone version of hexDateConnectionLabels that takes
// the day's family list directly rather than reading global state. Lets the
// scan stay correct across many days without mutating _currentDayAnalysis.
function fsConnectionLabelsForDay(srcHex, srcYun, dayHex, dayYun, dayFamilies){
  const out = [];
  if (isHetuPair(srcYun, dayYun))      out.push('Hetu (yun)');
  const ys = srcYun + dayYun;
  if ([5,10,15].includes(ys))          out.push('Adding yun=' + ys);
  if (dayFamilies && dayFamilies.length){
    const srcFams = getHexFamilies(srcHex);
    const shared = srcFams.filter(f => dayFamilies.includes(f));
    if (shared.length) out.push('Family: ' + shared.join(','));
  }
  return out;
}

// Render the matching-dates list into the FS results panel. When Person A
// is NOT loaded, surface a prominent CTA tag that scrolls the user back to
// the Person A input box so they can complete the setup. Adds a toolbar with
// a Sort toggle (BEST/LIST) and Range buttons (1m..5y) that override the
// main scan-days input for this scan only. BL dates are pinned to the top
// in BEST mode and highlighted in yellow with a Family Blood Link badge.
function fsRenderMatchingDatesTable(fSlot, wSlot, matches, containerId){
  // OPTIONAL containerId (session 23, Edu: "nella stessa sezione ci deve essere
  // un pulsante SCAN" — House Profiles needs its OWN results spot, not the
  // Luopan screen's #fs-pairs-table). Defaults to the original ID so the
  // existing fsFindDates() caller is completely unaffected.
  const box = document.getElementById(containerId || 'fs-pairs-table');
  if (!box) return;
  window._fsLastContainerId = containerId || 'fs-pairs-table';

  // Cache last context so the Sort toggle can re-render without rescanning.
  window._fsLastMatches = matches;
  window._fsLastFSlot = fSlot;
  window._fsLastWSlot = wSlot;
  window._fsQimenAnnotated = false; // reset on new scan
  const sortMode = window._fsSortMode || 'best';

  // If already in qimen mode, auto-annotate the new matches
  if (window._fsQimenActive && typeof window.QMDJWaterScanner !== 'undefined') {
    fsAnnotateQimenHits(matches, fSlot, wSlot);
    window._fsQimenAnnotated = true;
  }

  // Sort logic — combines two independent controls:
  //   _fsSortMode  ('best' or 'list')  — primary sort within tier
  //   _fsQimenActive (boolean)         — when true, Qimen-matched dates float to top
  let sorted = matches.slice();
  const qimenActive = !!window._fsQimenActive;
  const primaryAsc  = (sortMode === 'list'); // chronological

  function primaryCmp(a, b){
    if (primaryAsc) return a.date - b.date;
    if (a.isBL !== b.isBL) return a.isBL ? -1 : 1;
    const aScore = a.score + (a._qimenBonus || 0);
    const bScore = b.score + (b._qimenBonus || 0);
    if (bScore !== aScore) return bScore - aScore;
    return a.date - b.date;
  }

  if (qimenActive) {
    sorted.sort((a, b) => {
      // Tier 1: Qimen-matched dates first
      const aHasQ = (a._qimenF || a._qimenW) ? 1 : 0;
      const bHasQ = (b._qimenF || b._qimenW) ? 1 : 0;
      if (aHasQ !== bHasQ) return bHasQ - aHasQ;
      // Tier 2 (within Qimen group): FW > single F or W
      if (aHasQ && bHasQ) {
        const aq = a._qimenFW ? 2 : 1;
        const bq = b._qimenFW ? 2 : 1;
        if (aq !== bq) return bq - aq;
      }
      // Tier 3: primary sort (BEST or chronological)
      return primaryCmp(a, b);
    });
  } else {
    sorted.sort(primaryCmp);
  }
  // Session 33 (Edu): 🌿 CURE toggle — keep only the dates that carry a remedy for the loaded person.
  const cureActive = !!window._fsCureActive;
  if (cureActive) sorted = sorted.filter(m => !!m.cure);

  const aLoaded = !!_personAYear;
  const bLoaded = !!_personBYear;
  let personCTA = '';
  if (!aLoaded || !bLoaded) {
    const tagA = aLoaded
      ? '<span style="background:#e8f5e9;border:1px solid #2e7d32;color:#2e7d32;padding:4px 10px;border-radius:14px;font-size:12px;font-weight:bold;">✓ Person A loaded</span>'
      : '<span onclick="fsScrollToPerson(\'a\')" style="background:#fff;border:1px dashed #2e7d32;color:#2e7d32;padding:4px 10px;border-radius:14px;font-size:12px;font-weight:bold;cursor:pointer;">+ Add Person A</span>';
    const tagB = bLoaded
      ? '<span style="background:#f3e5f5;border:1px solid #7b1fa2;color:#7b1fa2;padding:4px 10px;border-radius:14px;font-size:12px;font-weight:bold;">✓ Person B loaded</span>'
      : '<span onclick="fsScrollToPerson(\'b\')" style="background:#fff;border:1px dashed #7b1fa2;color:#7b1fa2;padding:4px 10px;border-radius:14px;font-size:12px;font-weight:bold;cursor:pointer;">+ Add Person B</span>';
    personCTA = `
    <div style="margin:8px 0 12px;padding:10px 12px;background:#fff3e0;border:1px solid #ff9800;border-radius:6px;font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <span style="color:#5d4037;">💡 Adding birth data surfaces personal stars (Noble · Lu · HV · BV · MV · TY) on each matching date and refines the ranking.</span>
      <span style="display:flex;gap:6px;flex-wrap:wrap;">${tagA} ${tagB}</span>
    </div>`;
  }

  // Toolbar: Sort toggle + Range buttons (1m..5y).
  // Range buttons set window._fsRangeDays and re-run fsFindDates without
  // touching the main scan-days input. Sort toggle just re-renders.
  const currentRange = (typeof window._fsRangeDays === 'number' && window._fsRangeDays > 0)
                     ? window._fsRangeDays
                     : (parseInt((document.getElementById('scan-days') || {}).value) || 60);
  const rangeBtn = (label, days) => {
    const active = (window._fsRangeDays === days);
    const bg = active ? '#1565c0' : '#fff';
    const fg = active ? '#fff'    : '#1565c0';
    const bd = active ? '#1565c0' : '#90caf9';
    return `<button onclick="fsSetRange(${days})" style="background:${bg};color:${fg};border:1px solid ${bd};padding:5px 9px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">${label}</button>`;
  };
  const sortBtn = (label, mode) => {
    const active = (sortMode === mode);
    const bg = active ? '#8a6a1f' : '#fff';
    const fg = active ? '#fff'    : '#8a6a1f';
    const bd = active ? '#8a6a1f' : '#d4b96f';
    return `<button onclick="fsSetSortMode('${mode}')" style="background:${bg};color:${fg};border:1px solid ${bd};padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">${label}</button>`;
  };
  const resetBtn = (typeof window._fsRangeDays === 'number')
    ? '<button onclick="fsSetRange(null)" style="background:#fff;color:#666;border:1px solid #ccc;padding:5px 9px;border-radius:6px;font-size:11px;cursor:pointer;">✕ Reset</button>'
    : '';
  // Session 33 (Edu): the options sit behind a ☰ button next to the title; the active ones show as small badges.
  const _optOpen = !!window._fsDatesOptsOpen;
  const _hfClose = (containerId === 'fs-hf-dates') ? '<div style="text-align:right;"><button onclick="window._fsHexScanIdx=null;document.getElementById(\'fs-hf-dates\').innerHTML=\'\';_fsRenderHexFilterPanel();" style="background:#fff;color:#666;border:1px solid #ccc;border-radius:10px;padding:2px 9px;font-size:11px;cursor:pointer;margin-top:6px;">✕ Close dates</button></div>' : '';
  const _badge = (t, c) => `<span style="font-size:10px;font-weight:bold;color:#fff;background:${c};border-radius:8px;padding:1px 7px;margin-left:4px;">${t}</span>`;
  const optBadges = (sortMode === 'list' ? _badge('LIST', '#8a6a1f') : _badge('BEST', '#8a6a1f'))
                  + (window._fsQimenActive ? _badge('☆ QIMEN', '#00695c') : '')
                  + (cureActive ? _badge('🌿 CURE', '#2e7d32') : '')
                  + (typeof window._fsRangeDays === 'number' ? _badge(currentRange + ' d', '#1565c0') : '');
  const optBtn = `<button onclick="window._fsDatesOptsOpen=!window._fsDatesOptsOpen;fsRenderMatchingDatesTable(window._fsLastFSlot,window._fsLastWSlot,window._fsLastMatches,window._fsLastContainerId)" title="Options: sort, Qimen, cure, range" style="float:right;background:${_optOpen?'#8a6a1f':'#fff'};color:${_optOpen?'#fff':'#8a6a1f'};border:1px solid #8a6a1f;border-radius:6px;padding:2px 10px;font-size:16px;line-height:1.2;cursor:pointer;margin-left:6px;">☰</button>`;
  const toolbar = !_optOpen ? '' : `
    <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin:8px 0 10px;padding:8px 10px;background:#fafafa;border:1px solid #d4b96f;border-radius:6px;">
      <div style="display:flex;gap:6px;align-items:center;">
        <span style="font-size:11px;color:#666;font-weight:bold;">Sort:</span>
        ${sortBtn('BEST', 'best')}
        ${sortBtn('LIST', 'list')}
        ${typeof window.QMDJWaterScanner !== 'undefined' ? (() => {
          const active = !!window._fsQimenActive;
          const bg = active ? '#00695c' : '#fff';
          const fg = active ? '#fff'    : '#00695c';
          const bd = active ? '#00695c' : '#80cbc4';
          const sym = active ? '★ ON' : '☆ OFF';
          return '<span style="margin-left:6px;border-left:1px solid #ccc;padding-left:8px;"><button onclick="fsToggleQimen()" style="background:' + bg + ';color:' + fg + ';border:1px solid ' + bd + ';padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">☆ QIMEN ' + sym + '</button></span>';
        })() : ''}
        <span style="margin-left:6px;border-left:1px solid #ccc;padding-left:8px;"><button onclick="fsToggleCure()" title="Only dates that carry a cure (remedy) for the loaded person" style="background:${cureActive?'#2e7d32':'#fff'};color:${cureActive?'#fff':'#2e7d32'};border:1px solid ${cureActive?'#2e7d32':'#66bb6a'};padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">🌿 CURE ${cureActive?'ON':'OFF'}</button></span>
      </div>
      <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
        <span style="font-size:11px;color:#666;font-weight:bold;">Range:</span>
        ${rangeBtn('1m', 30)}
        ${rangeBtn('3m', 90)}
        ${rangeBtn('6m', 180)}
        ${rangeBtn('1y', 365)}
        ${rangeBtn('2y', 730)}
        ${rangeBtn('5y', 1825)}
        ${resetBtn}
      </div>
    </div>`;

  // Enhanced summary with trigrammi and Pure YY star info
  const fTri_h = (typeof fsMountainTrigramDi === 'function') ? fsMountainTrigramDi(fSlot.startDeg + 2.8125) : null;
  const wTri_h = (typeof fsMountainTrigramTien === 'function') ? fsMountainTrigramTien(wSlot ? wSlot.centerDeg : 0) : null;
  const fTriName = fTri_h && FS_TRIGRAM_ZH ? (FS_TRIGRAM_ZH[fTri_h] || '') : '';
  const wTriName = wTri_h && FS_TRIGRAM_ZH ? (FS_TRIGRAM_ZH[wTri_h] || '') : '';
  const fTriSym = fTri_h && FS_TRIGRAM_SYM ? (FS_TRIGRAM_SYM[fTri_h] || '') : '';
  const wTriSym = wTri_h && FS_TRIGRAM_SYM ? (FS_TRIGRAM_SYM[wTri_h] || '') : '';
  
  let yyStarDisplay = '';
  if (wSlot && fTri_h && wTri_h && typeof fsPureYYStarInfo === 'function') {
    const yyInfo = fsPureYYStarInfo(fTri_h, wTri_h);
    if (yyInfo.name) {
      const yyIcon = yyInfo.auspicious === true ? '✓' : yyInfo.auspicious === false ? '✗' : '';
      yyStarDisplay = ` · Pure YY: ${yyIcon} ${yyInfo.name}`;
    }
  }
  
  const fSummary = `${(containerId === 'fs-hf-dates') ? 'Hexagram' : 'Facing hex'} ${fSlot.hexNum} (qi ${fSlot.qi}, yun ${fSlot.yun})${fTriSym ? ` ${fTriSym} ${fTriName}` : ''}`
                 + (wSlot ? ` · Water hex ${wSlot.hexNum} (qi ${wSlot.qi}, yun ${wSlot.yun})${wTriSym ? ` ${wTriSym} ${wTriName}` : ''}` : ((containerId === 'fs-hf-dates') ? '' : ' · no water set'))
                 + yyStarDisplay;
  const blCount = sorted.filter(m => m.isBL).length;

  if (!sorted.length){
    box.innerHTML = _hfClose + `
      <div style="font-weight:bold;font-size:13px;margin:10px 0 4px;color:#1a1008;">${optBtn}Matching dates for this setup${optBadges}</div>
      <div style="font-size:11px;color:#666;margin-bottom:8px;">${fSummary} · range ${currentRange} days</div>
      ${toolbar}
      ${personCTA}
      <div style="text-align:center;color:#888;padding:15px;font-size:12px;background:#fafafa;border:1px dashed #ccc;border-radius:6px;">${cureActive ? ((_personAYear || _personBYear) ? 'No date in this range carries a 🌿 cure for this setup. Try a wider range above, or switch 🌿 CURE off.' : 'Load Person A or B to see the dates with a 🌿 cure.') : `No dates in this range connect to this Facing${wSlot?'+Water':''} setup. Try a wider range above.`}</div>`;
    return;
  }

  const qimenCount = (qimenActive) ? sorted.filter(m => m._qimenF || m._qimenW).length : 0;
  const qimenNote = (qimenActive)
    ? ` · <span style="color:#00695c;">☆ ${qimenCount} with Qimen</span>`
    : '';
  let html = `<div style="font-weight:bold;font-size:13px;margin:10px 0 4px;color:#1a1008;">${optBtn}
    Matching dates for this setup: <span style="color:#1b5e20;">${sorted.length} found</span>${blCount ? ` · <span style="color:#b8860b;">🔗 ${blCount} Full BL</span>` : ''}${qimenNote}${optBadges}
  </div>`;
  html += `<div style="font-size:11px;color:#666;margin-bottom:8px;">${fSummary} · range ${currentRange} days</div>`;
  html += toolbar;
  html += personCTA;

  html += '<div style="border:1px solid #c9a84c;border-radius:6px;overflow-x:auto;background:#fff;">';
  html += '<table style="width:100%;border-collapse:collapse;font-size:11px;">';
  
  // Qimen column only when scanner is loaded
  const _qimenAvail = (typeof window.QMDJWaterScanner !== 'undefined');
  let _fPalace = null, _wPalace = null;
  if (_qimenAvail) {
    const scanner = window.QMDJWaterScanner;
    const _fDeg = fSlot ? (fSlot.startDeg + 2.8125) : null;
    const _wDeg = wSlot ? wSlot.centerDeg : null;
    _fPalace = (_fDeg != null) ? scanner.degToPalace(_fDeg) : null;
    _wPalace = (_wDeg != null) ? scanner.degToPalace(_wDeg) : null;
  }

  // Table header
  html += '<thead>';
  html += '<tr style="background:#fff8e1;">';
  html += '<th style="text-align:center;padding:6px 4px;border-bottom:1px solid #c9a84c;color:#1565c0;width:18%;">Date</th>';
  html += '<th style="text-align:center;padding:6px 4px;border-bottom:1px solid #c9a84c;color:#880e4f;width:10%;">Hour</th>';
  html += '<th style="text-align:left;padding:6px 8px;border-bottom:1px solid #c9a84c;color:#8a6a1f;width:auto;">XKDG Relations</th>';
  if (_qimenAvail) html += '<th style="text-align:center;padding:6px 4px;border-bottom:1px solid #c9a84c;color:#00695c;">☆ Qimen</th>';
  html += '<th style="text-align:center;padding:6px 4px;border-bottom:1px solid #c9a84c;color:#8a6a1f;width:14%;">Pure YY Star</th>';
  html += '<th style="text-align:center;padding:6px;border-bottom:1px solid #c9a84c;color:#8a6a1f;width:10%;">Score</th>';
  html += '</tr>';
  html += '</thead>';
  
  html += '<tbody>';
  const _matchLabels = ['', 'Hetu/Adding', 'Pure Hetu/Adding', 'Pure Qi', 'Family'];
  const _matchColors = ['', '#0277bd', '#0277bd', '#1565c0', '#1b5e20'];
  const _colSpan = _qimenAvail ? 6 : 5;
  let _qimenSepInserted = false;
  
  sorted.forEach((m, i) => {
    const dateLabel = m.date.toLocaleDateString('en-GB', { weekday:'short', day:'2-digit', month:'short', year:'numeric' });
    const hasQimen = !!(m._qimenF || m._qimenW);

    // In QIMEN mode: insert separator row between Qimen and non-Qimen dates
    if (qimenActive && !hasQimen && !_qimenSepInserted) {
      _qimenSepInserted = true;
      html += '<tr><td colspan="' + _colSpan + '" style="padding:6px 12px;background:#f5f5f5;border-top:2px solid #80cbc4;border-bottom:1px solid #ddd;font-size:11px;color:#666;font-weight:bold;">── Other XKDG dates (no Qimen match) ──</td></tr>';
    }
    
    // Star styling
    const starColor = m.pureYYStarInfo && m.pureYYStarInfo.auspicious === true  ? '#1b5e20'
                    : m.pureYYStarInfo && m.pureYYStarInfo.auspicious === false ? '#c0392b'
                    : '#8a6a1f';
    const starIcon  = m.pureYYStarInfo && m.pureYYStarInfo.auspicious === true  ? '✓ '
                    : m.pureYYStarInfo && m.pureYYStarInfo.auspicious === false ? '✗ '
                    : '';
    
    // XKDG Relations — facing labels on first line, water on second if present
    const xkdgHtml = '<div style="font-size:11px;color:#c0392b;font-weight:bold;">' + (m.facingLabels.length ? m.facingLabels.join(' · ') : '—') + '</div>'
                   + (wSlot ? '<div style="font-size:11px;color:#1565c0;font-weight:bold;">' + (m.waterLabels.length ? m.waterLabels.join(' · ') : '—') + '</div>' : '');
    
    // Qimen palace cards
    let qimenCell = '';
    if (_qimenAvail) {
      const _PALACE_INFO = {
        1:{tri:'Kan',han:'坎',dir:'N'},  2:{tri:'Kun',han:'坤',dir:'SW'},
        3:{tri:'Zhen',han:'震',dir:'E'}, 4:{tri:'Xun',han:'巽',dir:'SE'},
        6:{tri:'Qian',han:'乾',dir:'NW'},7:{tri:'Dui',han:'兌',dir:'W'},
        8:{tri:'Gen',han:'艮',dir:'NE'}, 9:{tri:'Li',han:'離',dir:'S'}
      };
      const _qTagColors = {
        door:  { bg:'#e8f5e9', fg:'#2e7d32' },
        qi:    { bg:'#e3f2fd', fg:'#1565c0' },
        zhi:   { bg:'#fff3e0', fg:'#e65100' },
        combo: { bg:'#fce4ec', fg:'#c62828' },
        dun:   { bg:'#e0f2f1', fg:'#00695c' },
        zha:   { bg:'#f3e5f5', fg:'#6a1b9a' },
        jia:   { bg:'#efebe9', fg:'#5d4037' },
        pen:   { bg:'#fff3cd', fg:'#856404' }
      };
      const _qSymbol = { dun:'☆', zha:'✦', jia:'◆', pen:'⚠' };

      function renderPalaceCard(result, palaceNum, label, accentColor, hourLabel, onClickStr) {
        if (!result || !result.hits || !result.hits.length) return '';
        const pi = _PALACE_INFO[palaceNum] || {};
        const cl = result.cell || {};

        var specialHits = [], penHits = [];
        result.hits.forEach(function(hit){
          if (hit.cat === 'dun' || hit.cat === 'zha' || hit.cat === 'jia') specialHits.push(hit);
          else if (hit.cat === 'pen') penHits.push(hit);
        });

        var doorColor = ['Open','Rest','Birth','View'].indexOf(cl.door)!==-1 ? '#2e7d32' : '#c62828';
        var clickAttr = onClickStr ? ' onclick="' + onClickStr + '" title="Tap to view full Qimen chart"' : '';

        var h = '<div style="border:1px solid ' + accentColor + ';border-radius:4px;margin:2px auto;background:#fff;overflow:hidden;width:88px;display:inline-block;vertical-align:top;cursor:' + (onClickStr ? 'pointer' : 'default') + ';"' + clickAttr + '>';

        // Header — just Facing or Water
        h += '<div style="background:' + accentColor + ';color:#fff;padding:2px 4px;font-size:9px;font-weight:bold;text-align:center;">'
           + label + '</div>';

        // Square cell body
        h += '<div style="padding:2px 4px;">';
        // Deity
        h += '<div style="text-align:center;color:#666;font-size:9px;font-weight:bold;line-height:1.2;">' + (cl.deity||'') + '</div>';
        // Tian stem (left) + Star (right)
        h += '<div style="display:flex;justify-content:space-between;align-items:center;">'
           + '<span style="color:#c62828;font-weight:bold;font-size:13px;">' + (cl.tiH||'') + '</span>'
           + '<span style="color:#555;font-size:8px;">' + (cl.star||'') + '</span>'
           + '</div>';
        // Door (center, bold)
        h += '<div style="text-align:center;font-weight:bold;color:' + doorColor + ';font-size:11px;line-height:1.3;">' + (cl.door||'') + '</div>';
        // Di stem + palace number
        var diExtra = (cl.zhiFu && cl.jiaName) ? '<div style="font-size:7px;color:#e65100;font-weight:bold;line-height:1;">' + cl.jiaName + '</div>' : '';
        h += '<div style="display:flex;justify-content:space-between;align-items:flex-end;">'
           + '<div><span style="color:#bf6c00;font-weight:bold;font-size:13px;">' + (cl.diH||'') + '</span>' + diExtra + '</div>'
           + '<span style="color:#999;font-weight:bold;font-size:10px;">' + palaceNum + '</span>'
           + '</div>';
        h += '</div>';

        // Config name (below cell)
        if (specialHits.length) {
          h += '<div style="border-top:1px solid ' + accentColor + '40;padding:1px 2px;background:#f8fffe;text-align:center;">';
          specialHits.forEach(function(sp){
            var sc = _qTagColors[sp.cat] || {bg:'#f5f5f5',fg:'#333'};
            var sym = _qSymbol[sp.cat] || '';
            h += '<div style="background:' + sc.bg + ';color:' + sc.fg + ';padding:1px 3px;border-radius:4px;font-size:8px;font-weight:bold;margin:1px 0;cursor:pointer;border:1px solid ' + sc.fg + '40;" onclick="event.stopPropagation();showQimenPopup(\'' + (sp.label||'').replace(/'/g,"\\'") + '\')">' + sym + ' ' + (sp.label||'') + '</div>';
          });
          h += '</div>';
        }
        if (penHits.length) {
          h += '<div style="text-align:center;padding:1px 2px;">';
          penHits.forEach(function(pn){ h += '<span style="font-size:7px;color:#856404;">⚠' + (pn.label||'') + '</span>'; });
          h += '</div>';
        }

        h += '</div>';
        return h;
      }

      let qContent = '—';
      const _hourLabel = m.bestHour ? (m.bestHour.hGan + m.bestHour.hZhi) : '';
      if (m._qimenF || m._qimenW) {
        const _hourBase = m.bestHour ? "'" + m.isoDate + "','" + m.bestHour.hGan + "','" + m.bestHour.hZhi + "'" : null;
        const _clickF = _hourBase ? "event.stopPropagation();showQimenChart(" + _hourBase + "," + _fPalace + ")" : '';
        const _clickW = _hourBase ? "event.stopPropagation();showQimenChart(" + _hourBase + "," + _wPalace + ")" : '';
        qContent = '';
        if (m._qimenF) qContent += renderPalaceCard(m._qimenF, _fPalace, 'Facing', '#00695c', _hourLabel, _clickF);
        if (m._qimenW) qContent += renderPalaceCard(m._qimenW, _wPalace, 'Water', '#1565c0', _hourLabel, _clickW);
      }
      qimenCell = '<td style="padding:4px 3px;text-align:center;border-bottom:1px solid #eee;vertical-align:top;">' + qContent + '</td>';
    }

    // Row background: Qimen-matched rows get teal tint in QIMEN mode, BL stays yellow
    let rowBg, rowBorder;
    if (m.isBL) {
      rowBg = '#fff8b0';
      rowBorder = 'border-left:4px solid #b8860b;';
    } else if (qimenActive && hasQimen) {
      rowBg = (i % 2 === 0) ? '#e0f2f1' : '#ecf7f6';
      rowBorder = 'border-left:4px solid #00695c;';
    } else {
      rowBg = (i % 2 === 0) ? '#fffaf0' : '#fff';
      rowBorder = '';
    }

    // Date label: add ☆ prefix for Qimen-matched dates in QIMEN mode
    const datePrefix = (qimenActive && hasQimen) ? '☆ ' : '';
    
    html += '<tr style="background:' + rowBg + ';' + rowBorder + 'cursor:pointer;" onclick="loadDateIntoMain(\'' + m.isoDate + '\', 6)">';
    html += '<td style="padding:6px 4px;text-align:center;color:#1565c0;font-weight:bold;border-bottom:1px solid #eee;">' + datePrefix + dateLabel
          + (m.cure ? '<div>' + (typeof xkdgCureBadge === 'function' ? xkdgCureBadge(m.cure) : m.cure) + '</div>' : '') + '</td>';
    // Hour cell: bestHour pillar + time range
    // Hour cell: bestHour pillar + REAL clock window (true solar time, DST-adjusted — as in BEST/LIST)
    const _BR_SOLAR = {'子':23,'丑':1,'寅':3,'卯':5,'辰':7,'巳':9,'午':11,'未':13,'申':15,'酉':17,'戌':19,'亥':21};
    const hLabel = m.bestHour ? (m.bestHour.hGan + '<br>' + m.bestHour.hZhi) : (m.dGan + '<br>' + m.dZhi);
    let hTimeTxt = '';
    if (m.bestHour && _BR_SOLAR[m.bestHour.hZhi] != null) {
      try {
        const _lon = parseFloat(document.getElementById('longitude').value);
        const _utc = parseFloat(document.getElementById('utc-offset').value);
        if (!isNaN(_lon) && !isNaN(_utc)) {
          const _off = (_lon - _utc * 15) * 4 - (_dstOn ? 60 : 0) + ((typeof _eotAt === 'function') ? _eotAt(m.isoDate) : 0);   // solar = clock + off (true solar: + EoT)
          let _s = (((_BR_SOLAR[m.bestHour.hZhi] * 60 - _off) % 1440) + 1440) % 1440;
          let _e = (_s + 120) % 1440;
          const _f = v => { v = Math.round(((v % 1440) + 1440) % 1440); const H = Math.floor(v / 60), M = v % 60; return (H < 10 ? '0' : '') + H + ':' + (M < 10 ? '0' : '') + M; };
          hTimeTxt = _f(_s) + '\u2013' + _f(_e);
        }
      } catch (e) {}
      if (!hTimeTxt) {
        const _civ = {'子':'23-01','丑':'01-03','寅':'03-05','卯':'05-07','辰':'07-09','巳':'09-11','午':'11-13','未':'13-15','申':'15-17','酉':'17-19','戌':'19-21','亥':'21-23'};
        hTimeTxt = _civ[m.bestHour.hZhi] || '';
      }
    }
    const hTime = hTimeTxt ? '<div style="font-size:9px;color:#666;margin-top:1px;">' + hTimeTxt + '</div>' : '';
    html += '<td style="padding:6px 4px;text-align:center;color:#880e4f;font-weight:bold;font-size:12px;line-height:1.1;border-bottom:1px solid #eee;">' + hLabel + hTime + '</td>';
    html += '<td style="padding:6px 8px;text-align:left;border-bottom:1px solid #eee;">' + xkdgHtml + '</td>';
    html += qimenCell;
    html += '<td style="padding:6px 4px;text-align:center;border-bottom:1px solid #eee;font-size:11px;color:' + starColor + ';font-weight:bold;">' + (m.pureYYStarInfo && m.pureYYStarInfo.name ? starIcon + m.pureYYStarInfo.name : '—') + '</td>';
    const combinedScore = m.score + (m._qimenBonus || 0);
    const scoreLabel = (m._qimenBonus > 0)
      ? combinedScore + '<div style="font-size:8px;color:#00695c;font-weight:normal;">(+' + m._qimenBonus + ' ☆)</div>'
      : '' + combinedScore;
    html += '<td style="padding:6px;text-align:center;font-weight:bold;font-size:14px;color:' + (m.isBL ? '#b8860b' : '#8a6a1f') + ';border-bottom:1px solid #eee;">' + scoreLabel + '</td>';
    html += '</tr>';
  });
  
  html += '</tbody>';
  html += '</table></div>';

  box.innerHTML = _hfClose + html;
}

// Range button handler. Pass a positive integer to override scan-days for the
// FS matching scan; pass null to clear and revert to the main scan-days input.
// Re-runs fsFindDates with the same Facing/Water already entered.
function fsSetRange(days){
  window._fsRangeDays = (typeof days === 'number' && days > 0) ? days : null;
  (window._fsLastRescan || fsFindDates)();
}

// BEST/LIST toggle — primary sort within tier (score-priority or chronological).
// Does NOT affect QIMEN toggle.
function fsSetSortMode(mode){
  window._fsSortMode = (mode === 'list') ? 'list' : 'best';
  if (window._fsLastMatches && window._fsLastFSlot) {
    fsRenderMatchingDatesTable(window._fsLastFSlot, window._fsLastWSlot, window._fsLastMatches, window._fsLastContainerId);
  }
}

// 🌿 CURE toggle (session 33) — re-renders the last list keeping only dates with a cure.
function fsToggleCure(){
  window._fsCureActive = !window._fsCureActive;
  if (window._fsLastMatches && window._fsLastFSlot) {
    fsRenderMatchingDatesTable(window._fsLastFSlot, window._fsLastWSlot, window._fsLastMatches, window._fsLastContainerId);
  }
}

// QIMEN toggle — independent of BEST/LIST.
// When ON: Qimen-matched dates float to top (within tier, BEST/LIST applies).
// When OFF: all dates sorted purely by BEST/LIST.
function fsToggleQimen(){
  window._fsQimenActive = !window._fsQimenActive;
  if (window._fsLastMatches && window._fsLastFSlot) {
    // Lazy annotation: run once on first activation per dataset
    if (window._fsQimenActive && !window._fsQimenAnnotated) {
      fsAnnotateQimenHits(window._fsLastMatches, window._fsLastFSlot, window._fsLastWSlot);
      window._fsQimenAnnotated = true;
    }
    fsRenderMatchingDatesTable(window._fsLastFSlot, window._fsLastWSlot, window._fsLastMatches, window._fsLastContainerId);
  }
}

// ═══════════════════════════════════════════════════════════════════
//  QIMEN DUNJIA ANNOTATION — extension for QMDJ Water Scanner
//
//  Annotates matching dates with QMDJ Water activation hits for the
//  Facing and Water palaces. Each match's bestHour is tested against
//  both palaces via QMDJWaterScanner.checkHourAtPalace().
//
//  Sets on each match object:
//    _qimenF   : {matched, hits, score} for Facing palace
//    _qimenW   : {matched, hits, score} for Water palace
//    _qimenFW  : true when BOTH palaces matched (convenience flag)
//
//  Called lazily on first QIMEN tab click, or auto when sort is
//  already 'qimen' and new matches arrive.
// ═══════════════════════════════════════════════════════════════════

function fsAnnotateQimenHits(matches, fSlot, wSlot){
  if (typeof window.QMDJWaterScanner === 'undefined') return;
  const scanner = window.QMDJWaterScanner;

  // Degrees → palace
  const fDeg = fSlot ? (fSlot.startDeg + 2.8125) : null;
  const wDeg = wSlot ? wSlot.centerDeg : null;
  const fPalace = (fDeg != null) ? scanner.degToPalace(fDeg) : null;
  const wPalace = (wDeg != null) ? scanner.degToPalace(wDeg) : null;

  if (!fPalace && !wPalace) return; // nothing to test

  matches.forEach(function(m){
    m._qimenF  = null;
    m._qimenW  = null;
    m._qimenFW = false;
    m._qimenBonus = 0;
    if (!m.bestHour) return;

    // Extract solar date from the Date object stored in m.date
    const Y = m.date.getFullYear(), M = m.date.getMonth() + 1, D = m.date.getDate();
    const hGan = m.bestHour.hGan;   // Chinese character (甲)
    const hZhi = m.bestHour.hZhi;   // Chinese character (子)

    if (fPalace) {
      const res = scanner.checkHourAtPalace(Y, M, D, hGan, hZhi, fPalace);
      if (res && res.matched) m._qimenF = res;
    }
    if (wPalace) {
      const res = scanner.checkHourAtPalace(Y, M, D, hGan, hZhi, wPalace);
      if (res && res.matched) m._qimenW = res;
    }
    if (m._qimenF && m._qimenW) m._qimenFW = true;

    // Compute Qimen score bonus:
    //   +15 per sector matched (F or W)
    //   +5 extra if BOTH sectors matched (F+W)
    //   + raw Qimen hit score (typically 2-5 pts per sector)
    var bonus = 0;
    if (m._qimenF) bonus += 15 + (m._qimenF.score || 0);
    if (m._qimenW) bonus += 15 + (m._qimenW.score || 0);
    if (m._qimenFW) bonus += 5;
    m._qimenBonus = bonus;
  });
}

// ── Qimen configuration popup ──
var _qimenDescriptions = {
  // ═══ NINE DUN (九遁 Escapes) ═══
  'Heaven Dun 天遁':
    'Configuration: The Marvel Bing (丙) on the Heavenly Plate meets the Sheng Gate (生 Life) and the Spirit Zhi Fu (值符 Commander) or the Earth element.\n\nMeaning: The highest energy of visibility and heavenly protection. Excellent for launching new businesses, making proposals, expanding, or seeking support from mentors and authority figures.',

  'Earth Dun 地遁':
    'Configuration: The Marvel Yi (乙) on the Heavenly Plate meets the Kai Gate (开 Open) and the Spirit Jiu Di (九地 Nine Earths).\n\nMeaning: Offers stability, protection, and grounding. Ideal for accumulating wealth, purchasing real estate, signing long-term contracts, or hiding/keeping a low profile.',

  'Human Dun 人遁':
    'Configuration: The Marvel Ding (丁) on the Heavenly Plate meets the Xiu Gate (休 Rest) and the Spirit Tai Yin (太阴 Great Shadow).\n\nMeaning: Governs human relationships and harmony. Perfect for negotiating, finding allies, resolving conflicts, taking exams, or meeting business and romantic partners.',

  'Deity Dun 神遁':
    'Configuration: The Marvel Bing (丙) meets the Sheng Gate (生 Life) and the Spirit Jiu Tian (九天 Nine Heavens).\n\nMeaning: Connects to higher forces. The best structure for spiritual development, meditation, visualization and manifestation, or for actions requiring strong inspiration and intuition.',

  'Ghost Dun 鬼遁':
    'Configuration: The Stem Ding (丁) meets the Du Gate (杜 Delusion/Closed) and the Spirit Jiu Di (九地 Nine Earths) (or variants with the Death Gate Si Mian).\n\nMeaning: Linked to total concealment and indirect strategies. Excellent for industrial espionage, secret market research, catching adversaries by surprise, or acting behind the scenes unnoticed.',

  'Wind Dun 風遁':
    'Configuration: The Stem Yi (乙) meets a specific combination of Gates (often Kai or Jing of Fire) in the Wind Palace (Xun 4).\n\nMeaning: Harnesses speed and information diffusion. Useful for viral marketing campaigns, impactful public speaking, or making your ideas spread rapidly.',

  'Cloud Dun 云遁':
    'Configuration: The Stem Yi (乙) meets the Kai Gate (Open) and the Spirit Liu He (六合 Six Harmonies) or configurations with the Water element.\n\nMeaning: Represents fluidity and adaptability. Excellent for blending into ambiguous situations, waiting for the right moment, and accumulating resources before a decisive move.',

  'Dragon Dun 龍遁':
    'Configuration: The Marvel Yi (乙) or Gui (癸) combined with the Xiu Gate (Rest) or Sheng Gate (Life) in Palace Kan 1 (Water) or Zhen 3 (Wood/Dragon).\n\nMeaning: Represents the power of the dragon rising from the waters. Excellent for gaining leadership, winning legal contests, dominating a market, or launching technological or maritime projects.',

  'Tiger Dun 虎遁':
    'Configuration: The Stem Xin (辛) or Geng (庚) with the Sheng Gate (Life) or Shang Gate (Injury) in Palace Gen 8 or Dui 7 (Metal/Tiger).\n\nMeaning: Martial, aggressive, and defensive energy. Excellent for overcoming difficult obstacles, winning disputes, intimidating competitors, or protecting your business/personal boundaries with determination.',

  // ═══ THREE PRETENSES (三诈) ═══
  'Real Pretenses 真詐':
    'TRUE PRETENSE (Zhen Zha 真诈)\nConfiguration: A Lucky Door (Sheng, Kai, or Xiu) + One of the Three Marvels (Yi, Bing, or Ding) + the Spirit Tai Yin (太阴 Grand Shade).\n\nTai Yin provides deep shade, secrecy, and hidden assistance. The ultimate "stealth" structure.\n\nBest for: Designing secret strategies, planning behind closed doors, corporate planning, or actions where you do not want competitors to see you coming. Allows flawless execution because the opposition remains completely in the dark.\n\n⚠️ WARNING: Use ONLY for the intended purpose described above, or it can even be harmful.',

  'Rest Pretenses 休詐':
    'EARTH PRETENSE (Di Zha 地诈)\nConfiguration: A Lucky Door (Sheng, Kai, or Xiu) + One of the Three Marvels (Yi, Bing, or Ding) + the Spirit Jiu Di (九地 Nine Earths).\n\nJiu Di represents Earth, stability, hiding, and low-profile growth.\n\nBest for: Concealing assets, burying a situation, defensive strategies, or setting up traps/ambushes (metaphorically in business or negotiations). Highly effective for quietly acquiring real estate, signing long-term confidentiality agreements, or waiting out a storm in complete safety.\n\n⚠️ WARNING: Use ONLY for the intended purpose described above, or it can even be harmful.',

  'Multiple Pretenses 重詐':
    'DIVINE PRETENSE (Shen Zha 神诈)\nConfiguration: A Lucky Door (Sheng, Kai, or Xiu) + One of the Three Marvels (Yi, Bing, or Ding) + the Spirit Liu He (六合 Six Harmonies).\n\nLiu He represents partnerships, public relations, and universal connection. In a Pretense structure, it means using optics, alignment, and social leverage to your advantage.\n\nBest for: Psychological warfare, blending in with a crowd, using a "front" or proxy to achieve a goal, negotiation, and making peace offerings that secretly benefit your position. Excellent for "pretending" to align with someone while quietly maintaining your own agenda.\n\n⚠️ WARNING: Use ONLY for the intended purpose described above, or it can even be harmful.',

  // ═══ FIVE BORROWS (五假) ═══
  'Heaven Borrows 天假':
    'HEAVEN BORROW (Tian Jia 天假)\nConfiguration: The Marvel Ding (丁) + the Jing Gate (景 Scenery) + the Spirit Jiu Tian (九天 Nine Heavens).\n\nYou are borrowing the majestic, high-profile power of the Heavens to project absolute authority.\n\nBest for: Submitting proposals to high-level executives, publishing manifestos, public speaking, issuing corporate decrees, or making demands. Even if you lack real power, you will appear immensely authoritative, and others will comply out of respect or awe.\n\n⚠️ WARNING: Use ONLY for the intended purpose described above, or it can even be harmful.',

  'Earth Borrows 地假':
    'EARTH BORROW (Di Jia 地假)\nConfiguration: The Marvel Gui (癸) + the Du Gate (杜 Hidden) + the Spirit Jiu Di (九地 Nine Earths).\n\nYou are borrowing the secretive, sheltering power of the Earth to disappear or build up resources.\n\nBest for: Finding a safe haven during a crisis, quietly moving assets, corporate restructuring behind the scenes, or escaping an unfavorable contract. Allows you to use the environment to shield you from harm when you are too weak to fight.\n\n⚠️ WARNING: Use ONLY for the intended purpose described above, or it can even be harmful.',

  'Human Borrows 人假':
    'MAN BORROW (Ren Jia 人假)\nConfiguration: The Stem Ren (壬) + the Spirit Jiu Di (九地 Nine Earths) + the Jing Gate (景 Scenery).\n\nYou are borrowing human compliance, public sentiment, or the cooperation of the masses.\n\nBest for: Catching fugitives, recruiting talent when your company is unknown, winning over a hostile audience, or negotiating with people who initially don\'t trust you. Temporarily creates a bridge of human connection and compliance that you didn\'t previously possess.\n\n⚠️ WARNING: Use ONLY for the intended purpose described above, or it can even be harmful.',

  'Deity Borrows 神假':
    'DEITY BORROW (Shen Jia 神假)\nConfiguration: The Marvel Bing (丙) + the Jing Gate (景 Scenery) + the Spirit Zhi Fu (值符 Chief).\n\nYou are borrowing divine authority, spiritual luck, or upper-class elite status.\n\nBest for: Suppressing evil, handling corrupt situations, managing highly toxic disputes, or dealing with lawsuits where you are the underdog. Wraps you in an aura of untouchable righteousness, forcing the opposition to back down.\n\n⚠️ WARNING: Use ONLY for the intended purpose described above, or it can even be harmful.',

  'Ghost Borrows 鬼假':
    'GHOST BORROW (Gui Jia 鬼假)\nConfiguration: The Marvel Ding (丁) + the Du Gate (杜 Hidden) + the Spirit Jiu Di (九地 Nine Earths). Often forming when the Palace interacts with specific Grave/Tomb branches.\n\nYou are borrowing the hidden, unseen, or "spectral" forces of the shadow world.\n\nBest for: Stealth maneuvers, psychological warfare, planting rumors to confuse an opponent, conducting secret audits, or executing a strategy where you want competitors to chase ghosts while you take the prize.\n\n⚠️ WARNING: Use ONLY for the intended purpose described above, or it can even be harmful.'
};
// Chart coordinates of the hit whose card is open, so the button can draw the
// very chart the configuration was found on. Null when the caller gave none.
var _qimenPopupCtx = null;
function showQimenPopup(label, ctx){
  var old = document.getElementById('qimen-popup-overlay');
  if(old) old.remove();
  old = document.getElementById('qimen-popup');
  if(old) old.remove();
  var desc = _qimenDescriptions[label] || '';
  if(!desc) return;
  _qimenPopupCtx = (ctx && ctx.iso && ctx.hGan && ctx.hZhi) ? ctx : null;
  var chartBtn = '';
  if(_qimenPopupCtx){
    var _isRot = (_qimenPopupCtx.mode === 'rotating');
    chartBtn = '<button onclick="showQimenChartFromPopup()" style="background:#5e35b1;color:#fff;border:none;padding:5px 14px;'
      + 'border-radius:6px;font-size:11px;cursor:pointer;margin-right:6px;">\ud83c\udfb2 '
      + (_isRot ? '\u8f49\u76e4 Rotating' : '\u98db\u76e4 Flying') + ' chart</button>';
  }
  var overlay = document.createElement('div');
  overlay.id = 'qimen-popup-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.3);z-index:9998;';
  var div = document.createElement('div');
  div.id = 'qimen-popup';
  div.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#fff;border:2px solid #00695c;border-radius:10px;padding:14px 18px;max-width:300px;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.3);';
  div.innerHTML = '<div style="font-weight:bold;color:#00695c;font-size:14px;margin-bottom:6px;">' + label + '</div>'
    + (_qimenPopupCtx ? ('<div style="font-size:11px;color:#666;margin-bottom:6px;">' + _qimenPopupCtx.iso + ' \u00b7 '
        + _qimenPopupCtx.hGan + _qimenPopupCtx.hZhi + ' hour'
        + (_qimenPopupCtx.dir ? (' \u00b7 palace ' + _qimenPopupCtx.palace + ' ' + _qimenPopupCtx.dir) : '') + '</div>') : '')
    + '<div style="color:#333;font-size:12px;line-height:1.5;white-space:pre-line;">' + desc + '</div>'
    + '<div style="background:#fff3e0;border:1px solid #ff9800;border-radius:6px;padding:8px;margin-top:10px;font-size:11px;color:#e65100;line-height:1.4;">\u26a0\ufe0f <strong>IMPORTANT:</strong> Your intended action MUST align with this configuration\'s expertise. Using it for a different purpose will not produce the desired result, or can even be harmful.</div>'
    + '<div style="text-align:right;margin-top:10px;">' + chartBtn + '<button onclick="document.getElementById(\'qimen-popup\').remove();document.getElementById(\'qimen-popup-overlay\').remove()" style="background:#00695c;color:#fff;border:none;padding:5px 16px;border-radius:6px;font-size:11px;cursor:pointer;">OK</button></div>';
  overlay.onclick = function(){ div.remove(); overlay.remove(); };
  document.body.appendChild(overlay);
  document.body.appendChild(div);
}

// Draw the chart the open configuration card was found on. The stems come from the
// scan itself, so no date/hour is recomputed here — no chance of landing on the
// neighbouring hour pillar. The palace that produced the hit is highlighted.
function showQimenChartFromPopup(){
  var c = _qimenPopupCtx;
  if(!c || typeof showQimenChart !== 'function') return;
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(ch){
    return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[ch]; }); }
  var isRot = (c.mode === 'rotating');
  var html = '';
  try { html = showQimenChart(c.iso, c.hGan, c.hZhi, c.palace || null, { mode: (isRot ? 'rotating' : undefined), returnHtml: true }) || ''; }
  catch(e){ html = ''; }
  var prev = document.getElementById('qimen-popup-chart');
  if(prev) prev.remove();
  var ov = document.createElement('div');
  ov.id = 'qimen-popup-chart';
  ov.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(20,8,30,.6);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto;';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
  ov.innerHTML = '<div style="background:#fff;border-radius:12px;max-width:780px;width:100%;padding:14px;box-shadow:0 12px 44px rgba(0,0,0,.35);">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">'
    +   '<div style="font-size:15px;font-weight:bold;color:#5e35b1;">'
    +     (isRot ? '\u8f49\u76e4 Rotating' : '\u98db\u76e4 Flying') + ' \u00b7 ' + esc(c.label || '') + '</div>'
    +   '<button onclick="document.getElementById(\'qimen-popup-chart\').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#888;line-height:1;">\u2715</button>'
    + '</div>'
    + '<div style="font-size:11px;color:#666;margin-bottom:10px;">'
    +   esc(c.iso) + ' \u00b7 ' + esc(String(c.hGan) + String(c.hZhi)) + ' hour'
    +   (c.palace ? (' \u00b7 palace ' + c.palace + ' ' + esc(c.dir || '')) : '')
    +   ' \u00b7 ' + (isRot ? 'human directional actions' : 'Feng Shui stimulators')
    +   '. South is at the top.</div>'
    + (html || '<div style="color:#c0392b;font-size:12px;">Cannot draw this chart.</div>')
    + '</div>';
  document.body.appendChild(ov);
}

// ── Jia hiding (六甲遁) and Zhi Fu/Zhi Shi popups ──
// ── DIRECTION CALCULATOR (🧭) ─────────────────────────────────────
// Computes compass direction from origin to destination.
// When set, acts as a FILTER in Purpose scans: only hours with a
// matching rotating-chart config at the target palace are shown.

var _fsActionPalace = null;   // target palace (1-9) for directional filter
var _fsActionDir    = null;   // direction label (N, NE, etc.)
var _DIR_TO_PALACE  = {N:1,NE:8,E:3,SE:4,S:9,SW:2,W:7,NW:6};

// Sync clone Purpose select with main one (bidirectional)
function fsSyncPurpose(val){
  var main = document.getElementById('purpose-select');
  if(main && main.value !== val){ main.value = val; if(typeof onPurposeChange === 'function') onPurposeChange(); }
}
function fsSyncPurposeAndScan(){
  var clone = document.getElementById('fs-purpose-clone');
  if(clone) fsSyncPurpose(clone.value);
  if(typeof runAll === 'function') runAll();
}
// Update clone when main changes (called from onPurposeChange hook)
function fsUpdatePurposeClone(){
  var main = document.getElementById('purpose-select');
  var clone = document.getElementById('fs-purpose-clone');
  if(main && clone && clone.value !== main.value) clone.value = main.value;
  // Update direction filter indicator
  var indicator = document.getElementById('fs-dir-active');
  if(indicator){
    if(_fsActionDir){
      indicator.textContent = '🧭 →' + _fsActionDir + ' (Palace ' + _fsActionPalace + ')';
      indicator.style.display = 'inline';
    } else {
      indicator.style.display = 'none';
    }
  }
}

function _fsBearing(lat1, lng1, lat2, lng2){
  // Loxodromic (rhumb-line) bearing: constant heading A->B, regardless of the
  // curvature in between — consistent with the Travel Planner's direction model.
  // (Previously great-circle initial bearing; changed for consistency.)
  var toR = Math.PI / 180;
  var dpsi = Math.log(Math.tan(Math.PI/4 + lat2*toR/2) / Math.tan(Math.PI/4 + lat1*toR/2));
  var dl = (lng2 - lng1) * toR;
  if (Math.abs(dl) > Math.PI) dl = dl > 0 ? -(2*Math.PI - dl) : (2*Math.PI + dl);
  return (Math.atan2(dl, dpsi) * 180 / Math.PI + 360) % 360;
}
function _fsBearingToDir8(deg){
  var dirs = ['N','NE','E','SE','S','SW','W','NW'];
  return dirs[Math.round(deg / 45) % 8];
}
var _fsDirectionArrows = {N:'↑',NE:'↗',E:'→',SE:'↘',S:'↓',SW:'↙',W:'←',NW:'↖'};
var _fsDirReturn = null;
function fsCloseDirectionCalc(){
  var p = document.getElementById('dir-calc-popup'); if(p) p.remove();
  var o = document.getElementById('dir-calc-overlay'); if(o) o.remove();
  if(typeof _fsDirReturn === 'function'){ var f = _fsDirReturn; _fsDirReturn = null; try { f(); } catch(e){} }
}

function fsOpenDirectionCalc(onClose){
  _fsDirReturn = (typeof onClose === 'function' ? onClose : null);
  var old = document.getElementById('dir-calc-overlay');
  if(old) old.remove();
  old = document.getElementById('dir-calc-popup');
  if(old) old.remove();

  // Origin defaults to the Main page's CURRENT location (the GPS / NOW location set
  // on the first page). The Main's visible Longitude field is authoritative for the
  // longitude; the latitude comes from the most recent GPS fix the Main recorded.
  var defLat = '', defLng = '';
  var lonEl = document.getElementById('longitude');
  if (lonEl && lonEl.value) defLng = lonEl.value;                       // Main longitude (what you see)
  // Latitude from the freshest GPS fix (this session first, then the saved one).
  if (window._lastGpsLat != null) defLat = String(window._lastGpsLat);
  else { try { var _g = JSON.parse(localStorage.getItem('xkdg_gps') || 'null'); if (_g && _g.lat != null) defLat = String(_g.lat); } catch(e){} }
  // If the Main longitude was empty, fall back to the GPS longitude so the pair stays consistent.
  if (!defLng){
    if (window._lastGpsLng != null) defLng = String(window._lastGpsLng);
    else { try { var _g2 = JSON.parse(localStorage.getItem('xkdg_gps') || 'null'); if (_g2 && _g2.lng != null) defLng = String(_g2.lng); } catch(e){} }
  }

  var overlay = document.createElement('div');
  overlay.id = 'dir-calc-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.4);z-index:9998;';

  var popup = document.createElement('div');
  popup.id = 'dir-calc-popup';
  popup.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#fff;border:2px solid #1565c0;border-radius:12px;padding:18px;max-width:400px;width:92%;z-index:9999;box-shadow:0 8px 32px rgba(0,0,0,0.3);max-height:90vh;overflow-y:auto;';

  popup.innerHTML = ''
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">'
    + '<span style="font-weight:bold;color:#1565c0;font-size:16px;">🧭 Direction Calculator</span>'
    + '<button onclick="fsCloseDirectionCalc()" style="background:#888;color:#fff;border:none;border-radius:4px;padding:4px 12px;font-size:12px;cursor:pointer;">✕</button>'
    + '</div>'

    // ORIGIN
    + '<div style="background:#e3f2fd;border-radius:6px;padding:10px;margin-bottom:10px;">'
    + '<div style="font-size:12px;font-weight:bold;color:#1565c0;margin-bottom:6px;">📍 ORIGIN (your location)</div>'
    + '<div style="margin-bottom:6px;"><label style="font-size:10px;color:#666;">Address or City</label>'
    + '<div style="display:flex;gap:4px;">'
    + '<input type="text" id="dir-orig-addr" placeholder="e.g. Dubai, UAE" style="flex:1;padding:5px;border:1px solid #90caf9;border-radius:4px;font-size:13px;">'
    + '<button onclick="fsDirectionGeocodeOrigin()" style="background:#1565c0;color:#fff;border:none;border-radius:4px;padding:6px 10px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">🔍 Find</button>'
    + '</div></div>'
    + '<div style="display:flex;gap:6px;align-items:end;flex-wrap:wrap;">'
    + '<div style="flex:1;min-width:80px;"><label style="font-size:10px;color:#666;">Latitude</label>'
    + '<input type="number" id="dir-orig-lat" step="any" placeholder="e.g. 48.2082" value="' + defLat + '" style="width:100%;padding:5px;border:1px solid #90caf9;border-radius:4px;font-size:13px;"></div>'
    + '<div style="flex:1;min-width:80px;"><label style="font-size:10px;color:#666;">Longitude</label>'
    + '<input type="number" id="dir-orig-lng" step="any" placeholder="e.g. 16.3738" value="' + defLng + '" style="width:100%;padding:5px;border:1px solid #90caf9;border-radius:4px;font-size:13px;"></div>'
    + '<button onclick="fsDirectionGPS()" style="background:#1565c0;color:#fff;border:none;border-radius:4px;padding:6px 10px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">📡 GPS</button>'
    + '</div></div>'

    // DESTINATION
    + '<div style="background:#fff3e0;border-radius:6px;padding:10px;margin-bottom:10px;">'
    + '<div style="font-size:12px;font-weight:bold;color:#e65100;margin-bottom:6px;">🎯 DESTINATION</div>'
    + '<div style="margin-bottom:6px;"><label style="font-size:10px;color:#666;">Address or City</label>'
    + '<div style="display:flex;gap:4px;">'
    + '<input type="text" id="dir-dest-addr" placeholder="e.g. Milano, Italy" style="flex:1;padding:5px;border:1px solid #ffcc80;border-radius:4px;font-size:13px;">'
    + '<button onclick="fsDirectionGeocode()" style="background:#e65100;color:#fff;border:none;border-radius:4px;padding:6px 10px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">🔍 Find</button>'
    + '</div></div>'
    + '<div style="display:flex;gap:6px;align-items:end;">'
    + '<div style="flex:1;min-width:80px;"><label style="font-size:10px;color:#666;">Latitude</label>'
    + '<input type="number" id="dir-dest-lat" step="any" placeholder="—" style="width:100%;padding:5px;border:1px solid #ffcc80;border-radius:4px;font-size:13px;"></div>'
    + '<div style="flex:1;min-width:80px;"><label style="font-size:10px;color:#666;">Longitude</label>'
    + '<input type="number" id="dir-dest-lng" step="any" placeholder="—" style="width:100%;padding:5px;border:1px solid #ffcc80;border-radius:4px;font-size:13px;"></div>'
    + '</div>'
    + '<div id="dir-geocode-status" style="font-size:10px;color:#888;margin-top:4px;"></div>'
    + '</div>'

    // PURPOSE (session 23, Edu: "non ho capito dove sta, non hai fatto un menù a
    // discesa dentro il Tab DIRECTIONS?"). The real Purpose control (#purpose-select)
    // lives on the MAIN page, and this popup's full-screen overlay hides it completely
    // while open — the earlier evalPalace fix was correctly WIRED but practically
    // UNREACHABLE. This duplicate reads/writes the SAME element (single source of
    // truth, no new state), so it's usable right here without closing the popup.
    + '<div style="background:#f3e5f5;border-radius:6px;padding:10px;margin-bottom:10px;">'
    + '<div style="font-size:12px;font-weight:bold;color:#6a1b9a;margin-bottom:6px;">🎯 PURPOSE for this direction</div>'
    + '<select id="dir-purpose-select" onchange="_fsDirPurposeSync()" style="width:100%;padding:6px 8px;border-radius:4px;border:1px solid #6a1b9a;font-size:12px;font-weight:bold;color:#6a1b9a;">'
    + '<option value="">— Any —</option>'
    + '<option value="health">🏥 Health</option>'
    + '<option value="career">💼 Career</option>'
    + '<option value="wealth">💰 Wealth</option>'
    + '<option value="relationship">❤️ Relationship</option>'
    + '<option value="journey">✈️ Journey</option>'
    + '<option value="speak">🎤 Speak</option>'
    + '<option value="legal">⚖️ Legal</option>'
    + '</select>'
    + '<div style="font-size:10px;color:#888;margin-top:4px;">Sets the same PURPOSE used by BEST/LIST scans — pick it here, then run the scan from the main page.</div>'
    + '</div>'

    // CALCULATE BUTTON
    + '<button onclick="fsDirectionCalc()" style="width:100%;background:#2e7d32;color:#fff;border:none;border-radius:6px;padding:12px;font-size:16px;font-weight:bold;cursor:pointer;margin-bottom:8px;">🧭 CALCULATE DIRECTION</button>'

    // ONE-TAP: calculate direction + set Journey + 7-day window + run BEST scan
    + '<button onclick="fsDirectionScanFlights()" style="width:100%;background:#1565c0;color:#fff;border:none;border-radius:6px;padding:12px;font-size:15px;font-weight:bold;cursor:pointer;margin-bottom:10px;">🔭 SCAN flight dates</button>'

    // RESULT
    + '<div id="dir-calc-result" style="text-align:center;min-height:40px;"></div>';

  overlay.onclick = function(e){ if(e.target === overlay){ fsCloseDirectionCalc(); } };
  document.body.appendChild(overlay);
  document.body.appendChild(popup);
  try { _fsDirRestore(); } catch(e){}
  // Initialise the in-popup Purpose select from the SAME source of truth.
  try {
    var _mainSel = document.getElementById('purpose-select');
    var _popSel = document.getElementById('dir-purpose-select');
    if (_mainSel && _popSel) _popSel.value = _mainSel.value || '';
  } catch(e){}
}
// Bidirectional sync (session 23): the popup's Purpose select writes DIRECTLY to
// #purpose-select — bypassing onPurposeChange()'s birth-data reset check, which
// exists for the DATE-scan use case and has nothing to do with directions (no
// person data is needed to check a palace's door against a purpose).
function _fsDirPurposeSync(){
  try {
    var _popSel = document.getElementById('dir-purpose-select');
    var _mainSel = document.getElementById('purpose-select');
    if (_popSel && _mainSel) _mainSel.value = _popSel.value;
  } catch(e){}
}

// Persist / restore the Direction Calculator origin+destination so the user
// doesn't have to re-enter them every time the panel (or page) is reopened.
function _fsDirSave(){
  try {
    var g = function(id){ var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    var route = {
      oAddr: g('dir-orig-addr'), oLat: g('dir-orig-lat'), oLng: g('dir-orig-lng'),
      dAddr: g('dir-dest-addr'), dLat: g('dir-dest-lat'), dLng: g('dir-dest-lng')
    };
    localStorage.setItem('xkdg_dir_route', JSON.stringify(route));
    // Keep the flight-search route in sync too (used by the 🔎 buttons).
    if (route.dAddr){ window._fsFlightDest = route.dAddr; localStorage.setItem('xkdg_flight_dest', route.dAddr); }
    if (route.oAddr){ window._fsFlightOrigin = route.oAddr; localStorage.setItem('xkdg_flight_orig', route.oAddr); }
  } catch(e){}
}
function _fsDirRestore(){
  try {
    var route = JSON.parse(localStorage.getItem('xkdg_dir_route') || 'null');
    if (!route) return;
    var set = function(id, v){ var e = document.getElementById(id); if (e && v) e.value = v; };
    // Destination: always restore (it has no other default source).
    set('dir-dest-addr', route.dAddr); set('dir-dest-lat', route.dLat); set('dir-dest-lng', route.dLng);
    // Origin: restore the city name; keep the live Main/GPS coordinates if already
    // filled (so origin still reflects "where I am now"), else use the saved ones.
    set('dir-orig-addr', route.oAddr);
    var ol = document.getElementById('dir-orig-lat'), og = document.getElementById('dir-orig-lng');
    if (ol && !ol.value && route.oLat) ol.value = route.oLat;
    if (og && !og.value && route.oLng) og.value = route.oLng;
  } catch(e){}
}

function fsDirectionGPS(){
  if(!navigator.geolocation){ alert('GPS not available'); return; }
  var status = document.getElementById('dir-geocode-status');
  if(status) status.textContent = 'Getting GPS position...';
  navigator.geolocation.getCurrentPosition(function(pos){
    document.getElementById('dir-orig-lat').value = pos.coords.latitude.toFixed(6);
    document.getElementById('dir-orig-lng').value = pos.coords.longitude.toFixed(6);
    window._lastGpsLat = pos.coords.latitude;
    window._lastGpsLng = pos.coords.longitude;
    try { localStorage.setItem('xkdg_gps', JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude })); } catch(e){}
    if(status) status.textContent = 'GPS position acquired.';
  }, function(err){
    if(status) status.textContent = 'GPS error: ' + err.message;
  }, {enableHighAccuracy: true, timeout: 10000});
}

function fsDirectionGeocodeOrigin(){
  var addr = document.getElementById('dir-orig-addr').value.trim();
  if(!addr){ alert('Enter an origin address or city name.'); return; }
  var status = document.getElementById('dir-geocode-status');
  if(status) status.textContent = 'Searching origin...';
  fetch('https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(addr) + '&format=json&limit=1', {
    headers: {'Accept-Language': 'en'}
  })
  .then(function(r){ return r.json(); })
  .then(function(data){
    if(!data || !data.length){
      if(status) status.textContent = 'Origin not found. Try a different query.';
      return;
    }
    var place = data[0];
    document.getElementById('dir-orig-lat').value = parseFloat(place.lat).toFixed(6);
    document.getElementById('dir-orig-lng').value = parseFloat(place.lon).toFixed(6);
    if(status) status.textContent = '✓ Origin: ' + place.display_name.substring(0, 80);
    try { _fsDirSave(); } catch(e){}
  })
  .catch(function(err){
    if(status) status.textContent = 'Origin geocoding error: ' + err.message;
  });
}

function fsDirectionGeocode(){
  var addr = document.getElementById('dir-dest-addr').value.trim();
  if(!addr){ alert('Enter an address or city name.'); return; }
  var status = document.getElementById('dir-geocode-status');
  if(status) status.textContent = 'Searching...';
  fetch('https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(addr) + '&format=json&limit=1', {
    headers: {'Accept-Language': 'en'}
  })
  .then(function(r){ return r.json(); })
  .then(function(data){
    if(!data || !data.length){
      if(status) status.textContent = 'Address not found. Try a different query.';
      return;
    }
    var place = data[0];
    document.getElementById('dir-dest-lat').value = parseFloat(place.lat).toFixed(6);
    document.getElementById('dir-dest-lng').value = parseFloat(place.lon).toFixed(6);
    if(status) status.textContent = '✓ Found: ' + place.display_name.substring(0, 80);
    try { _fsDirSave(); } catch(e){}
  })
  .catch(function(err){
    if(status) status.textContent = 'Geocoding error: ' + err.message;
  });
}

function fsDirectionCalc(){
  var lat1 = parseFloat(document.getElementById('dir-orig-lat').value);
  var lng1 = parseFloat(document.getElementById('dir-orig-lng').value);
  var lat2 = parseFloat(document.getElementById('dir-dest-lat').value);
  var lng2 = parseFloat(document.getElementById('dir-dest-lng').value);
  if(isNaN(lat1)||isNaN(lng1)){ alert('Enter Origin coordinates or use GPS.'); return; }
  if(isNaN(lat2)||isNaN(lng2)){ alert('Enter Destination address and click Find.'); return; }
  try { _fsDirSave(); } catch(e){}

  var degTrue = _fsBearing(lat1, lng1, lat2, lng2);
  // Directions are MAGNETIC (Edu), like the Travel Planner and the compass:
  // magnetic = true − declination (WMM, East positive), declination at the origin.
  var decl = 0;
  try { if (window.XKDGGeoMag && typeof window.XKDGGeoMag.declination === 'function') decl = window.XKDGGeoMag.declination(lat1, lng1, new Date()) || 0; } catch(e){ decl = 0; }
  var deg = ((degTrue - decl) % 360 + 360) % 360;
  var dir = _fsBearingToDir8(deg);
  var arrow = _fsDirectionArrows[dir] || '→';

  var box = document.getElementById('dir-calc-result');
  if(!box) return;

  // Set global filter
  _fsActionDir = dir;
  _fsActionPalace = _DIR_TO_PALACE[dir] || null;

  box.innerHTML = ''
    + '<div style="font-size:48px;line-height:1;">' + arrow + '</div>'
    + '<div style="font-size:28px;font-weight:bold;color:#1565c0;margin:6px 0;">Direction: ' + dir + ' (Palace ' + _fsActionPalace + ')</div>'
    + '<div style="font-size:13px;color:#666;">Magnetic bearing: ' + deg.toFixed(1) + '° <span style="color:#999;">(true ' + degTrue.toFixed(1) + '°, declination ' + (decl >= 0 ? '+' : '') + decl.toFixed(1) + '°)</span></div>'
    + '<div style="margin-top:10px;padding:8px;background:#e8f5e9;border-radius:6px;font-size:12px;color:#2e7d32;">'
    + '✓ <strong>Direction filter active!</strong> Purpose scans will now show ONLY hours with a matching Qimen configuration towards ' + dir + '.'
    + '</div>'
    + '<div style="margin-top:8px;text-align:center;">'
    + '<button onclick="fsClearDirectionFilter()" style="background:#c62828;color:#fff;border:none;border-radius:4px;padding:6px 16px;font-size:12px;cursor:pointer;">✕ Clear Direction Filter</button>'
    + '</div>';
  fsUpdatePurposeClone();
}

function fsClearDirectionFilter(){
  _fsActionPalace = null;
  _fsActionDir = null;
  var box = document.getElementById('dir-calc-result');
  if(box) box.innerHTML = '<div style="color:#888;font-size:12px;">Direction filter cleared. Purpose scans will show all qualifying hours.</div>';
  fsUpdatePurposeClone();
}

// One-tap flight scan: validate inputs, compute the (loxodromic) direction and
// activate the filter, force Purpose = Journey, ensure a scan window (today + 7
// days if none set), close the popup, and run the BEST scan. The BEST scan then
// lists the day/hours whose score >= 8 AND whose Qimen direction gate (San Qi +
// favourable door) passes toward the flight direction — best first.
function fsDirectionScanFlights(){
  var lat1 = parseFloat(document.getElementById('dir-orig-lat').value);
  var lng1 = parseFloat(document.getElementById('dir-orig-lng').value);
  var lat2 = parseFloat(document.getElementById('dir-dest-lat').value);
  var lng2 = parseFloat(document.getElementById('dir-dest-lng').value);
  if(isNaN(lat1)||isNaN(lng1)){ alert('Enter the ORIGIN city (🔍 Find) or use GPS.'); return; }
  if(isNaN(lat2)||isNaN(lng2)){ alert('Enter the DESTINATION city and click 🔍 Find.'); return; }

  // 1) Compute the direction + activate the filter.
  fsDirectionCalc();
  if(!_fsActionPalace){ return; }

  // 2) Force Purpose = Journey.
  var psel = document.getElementById('purpose-select');
  if(psel){ psel.value = 'journey'; if(typeof onPurposeChange === 'function') onPurposeChange(); }
  if(typeof getPurpose === 'function' && getPurpose() !== 'journey'){
    alert('Load Person A/B (or enable Test Mode) first — a person is needed to score the dates.');
    return;
  }

  // 3) Ensure a scan window (default: today + 7 days; expandable by the user).
  var ss = document.getElementById('scan-start');
  if(ss && !ss.value){
    var t = new Date();
    ss.value = t.getFullYear() + '-' + String(t.getMonth()+1).padStart(2,'0') + '-' + String(t.getDate()).padStart(2,'0');
  }
  var sd = document.getElementById('scan-days');
  if(sd && (!sd.value || parseInt(sd.value) < 1)){ sd.value = '7'; }

  // 4) Close the popup. (This path runs the scan in Main on purpose — no hub return.)
  _fsDirReturn = null;
  var p = document.getElementById('dir-calc-popup'); if(p) p.remove();
  var o = document.getElementById('dir-calc-overlay'); if(o) o.remove();

  // Capture origin/destination for the ✈ flight-search buttons (CAL + LIST).
  // Prefer the typed city names; fall back to coordinates if no city given.
  try {
    var _oa = document.getElementById('dir-orig-addr');
    var _da = document.getElementById('dir-dest-addr');
    var _olat = document.getElementById('dir-orig-lat'), _olng = document.getElementById('dir-orig-lng');
    var _dlat = document.getElementById('dir-dest-lat'), _dlng = document.getElementById('dir-dest-lng');
    window._fsFlightOrigin = (_oa && _oa.value.trim()) ? _oa.value.trim()
        : ((_olat && _olng && _olat.value && _olng.value) ? (_olat.value + ',' + _olng.value) : '');
    window._fsFlightDest = (_da && _da.value.trim()) ? _da.value.trim()
        : ((_dlat && _dlng && _dlat.value && _dlng.value) ? (_dlat.value + ',' + _dlng.value) : '');
  } catch(e){}

  // 5) Scan the CURRENT month (today → end of month) and show it on the calendar
  //    with ✈ favourable-hour badges. Navigating months (+1m/+2m/…) re-scans that
  //    whole month. A future month is scanned in full; the current month starts today.
  if (typeof _fsScanMonthForFlights === 'function'){
    var _tn = new Date();
    _fsScanMonthForFlights(_tn.getFullYear(), _tn.getMonth() + 1);
  } else if (typeof runScanner === 'function'){
    runScanner();
    if (typeof setMode === 'function' && typeof buildCalView === 'function'){
      setMode('cal');
      window._fsFlightCalMode = true;
      buildCalView();
    }
  }
  else { alert('Scanner not available on this page.'); }
}

function showJiaPopup(jiaName){
  var explanations = {
    '甲子戊': 'Jia Zi hiding as Wu (戊). The Commander 甲 conceals himself in the Wu stem.',
    '甲戌己': 'Jia Xu hiding as Ji (己). The Commander 甲 conceals himself in the Ji stem.',
    '甲申庚': 'Jia Shen hiding as Geng (庚). The Commander 甲 conceals himself in the Geng stem.',
    '甲午辛': 'Jia Wu hiding as Xin (辛). The Commander 甲 conceals himself in the Xin stem.',
    '甲辰壬': 'Jia Chen hiding as Ren (壬). The Commander 甲 conceals himself in the Ren stem.',
    '甲寅癸': 'Jia Yin hiding as Gui (癸). The Commander 甲 conceals himself in the Gui stem.'
  };
  var desc = explanations[jiaName] || 'The Six Jia (六甲) are the leaders of the 60 Jia Zi cycle, each hiding under a different stem during their Xun (10-day cycle).';
  _showInfoPopup('六甲遁 · ' + jiaName, desc);
}
function showZhiPopup(which){
  if(which === 'zhiFu'){
    _showInfoPopup('直符 Zhi Fu (Commander)',
      'The Zhi Fu (直符) is the palace where the active Commander stem 甲 is hidden. It carries the highest authority and is the most auspicious palace for matters of leadership, official affairs, and important decisions.');
  } else {
    _showInfoPopup('直使 Zhi Shi (Door of the Commander)',
      'The Zhi Shi (直使) is the palace where the active Door of the Commander resides. It represents the active force and is auspicious for taking action, movement, and decisive deeds.');
  }
}
function _showInfoPopup(title, desc){
  var old = document.getElementById('info-popup-overlay');
  if(old) old.remove();
  old = document.getElementById('info-popup');
  if(old) old.remove();
  var overlay = document.createElement('div');
  overlay.id = 'info-popup-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.4);z-index:9998;';
  var div = document.createElement('div');
  div.id = 'info-popup';
  div.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#fff;border:2px solid #e65100;border-radius:10px;padding:14px 18px;max-width:320px;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.3);';
  div.innerHTML = '<div style="font-weight:bold;color:#e65100;font-size:14px;margin-bottom:6px;">' + title + '</div>'
    + '<div style="color:#333;font-size:12px;line-height:1.5;">' + desc + '</div>'
    + '<div style="text-align:right;margin-top:10px;"><button onclick="document.getElementById(\'info-popup\').remove();document.getElementById(\'info-popup-overlay\').remove()" style="background:#e65100;color:#fff;border:none;padding:5px 16px;border-radius:6px;font-size:11px;cursor:pointer;">OK</button></div>';
  overlay.onclick = function(){ div.remove(); overlay.remove(); };
  document.body.appendChild(overlay);
  document.body.appendChild(div);
}

// ── Full Qimen Hour Chart display ──
// Called when user taps a Qimen card. Renders the complete 9-palace
// flying chart at the bottom of the results area.
function _ctrOff(){ try { return localStorage.getItem('xkdg_qmdj_ctr_official') === '1'; } catch (e) { return false; } }
// Toggle the Yang Dun option and redraw THIS chart in place (any caller).
function xkdgCtrOfficial(cb){
  try { localStorage.setItem('xkdg_qmdj_ctr_official', cb.checked ? '1' : '0'); } catch (e) {}
  var box = cb.closest('#qimen-full-chart'), a = box && window._qcArgs && window._qcArgs[(+box.getAttribute('data-qc')) - 1];
  if (!a) return;
  var o = Object.assign({}, a[4] || {}, { returnHtml: true });
  var h = showQimenChart(a[0], a[1], a[2], a[3], o);
  if (h) box.outerHTML = h;
}
function showQimenChart(isoDate, hGan, hZhi, highlightPalace, opts){
  if (!isoDate || !hGan || !hZhi) return;
  if (typeof window.QMDJWaterScanner === 'undefined') return;
  opts = opts || {};
  var isRot = (opts.mode === 'rotating' && typeof window.QMDJWaterScanner.getRotatingHourChart === 'function');
  var parts = isoDate.split('-');
  var Y = parseInt(parts[0]), M = parseInt(parts[1]), D = parseInt(parts[2]);
  // opts.bjInstant (Beijing-naive {y,mo,d,h,mi,s}) lets the engine decide Jie Qi / Jú at
  // INSTANT level in TST, not just day granularity. Optional: callers without a clock instant
  // (e.g. the dice tool, which only has a date) simply omit it — day-granular as before.
  // opts.forceJuDun {ju,dun} (session 26) — the QMDJ Feng Shui ANNUAL chart has no date:
  // its Ju is the Flying-Stars period we are in and its hour comes from the house facing.
  // Passing it makes THIS renderer draw that chart, so the annual view is pixel-identical
  // to the 🎲 dice chart instead of being a second, look-alike table.
  var chart = isRot
    ? window.QMDJWaterScanner.getRotatingHourChart(Y, M, D, hGan, hZhi, opts.bjInstant, opts.forceJuDun)
    : window.QMDJWaterScanner.getHourChart(Y, M, D, hGan, hZhi, opts.bjInstant, opts.forceJuDun);
  if (!chart) { if (opts.returnHtml) return ''; alert('Cannot load chart for ' + isoDate + ' ' + hGan + hZhi); return; }
  // opts.dipanDeities {palace: name} (session 32, QMDJ Li Qi): the Di Pan spirit of each
  // palace. Session 57 (Edu): it sits at the BOTTOM of the cell, beside the Di Pan stem it
  // belongs to (it used to be under the heaven spirit). Absent for every other chart.
  function _dpDeity(p){
    var n = opts.dipanDeities && opts.dipanDeities[p];
    return n ? '<span style="color:#8d6e63;font-size:11px;line-height:1.1;font-style:italic;white-space:nowrap;">' + n + '</span>' : '';
  }

  // Direction info (label, hanzi, di-pan trigram)
  var DIR = {
    4:{dir:'SE',han:'巽',tri:'☴'}, 9:{dir:'S',han:'離',tri:'☲'}, 2:{dir:'SW',han:'坤',tri:'☷'},
    3:{dir:'E',han:'震',tri:'☳'},  5:{dir:'C',han:'',tri:''},     7:{dir:'W',han:'兌',tri:'☱'},
    8:{dir:'NE',han:'艮',tri:'☶'}, 1:{dir:'N',han:'坎',tri:'☵'},  6:{dir:'NW',han:'乾',tri:'☰'}
  };
  // Traditional QMDJ stem colors
  function stemColor(stem){
    if(!stem) return '#333';
    if(stem==='甲'||stem==='乙') return '#2e7d32'; // wood: green
    if(stem==='丙'||stem==='丁') return '#c62828'; // fire: red
    if(stem==='戊'||stem==='己') return '#bf6c00'; // earth: brown
    if(stem==='庚'||stem==='辛') return '#424242'; // metal: dark gray
    if(stem==='壬'||stem==='癸') return '#1565c0'; // water: blue
    return '#333';
  }
  var FAV = ['Open','Rest','Birth','View'];
  var GREEN = '#0d5e2c';  // dark forest green like the reference
  var gridOrder = [4,9,2, 3,5,7, 8,1,6]; // SE,S,SW, E,C,W, NE,N,NW

  // Voids of the DAY decade (Edu, session 41): those palaces are lightly shaded. A void branch
  // clashed by the day branch is filled. opts.voidDay = day pillar when the date is not real.
  var _voidPal = {}, _voidTxt = '';
  try {
    var _S = '甲乙丙丁戊己庚辛壬癸', _B = '子丑寅卯辰巳午未申酉戌亥', _dp = opts.voidDay || '';
    if (!_dp && isoDate !== '2000-01-01' && window.Solar) { var _lu = Solar.fromYmd(Y, M, D).getLunar(); _dp = _lu.getDayGan() + _lu.getDayZhi(); }
    if (_dp.length === 2) {
      var _s = _S.indexOf(_dp[0]), _b = _B.indexOf(_dp[1]);
      if (_s >= 0 && _b >= 0) {
        var _BP = { '子':1, '丑':8, '寅':8, '卯':3, '辰':4, '巳':4, '午':9, '未':2, '申':2, '酉':7, '戌':6, '亥':6 };
        var _v1 = ((_b - _s + 10) % 12 + 12) % 12, _vs = [_B[_v1], _B[(_v1 + 1) % 12]];
        _voidTxt = _vs.join('');
        // opts.voidRule 'dipan' (session 61, QMDJ Life chart, Edu 22/11 + 7/12/2026): a corner
        // palace (two branches) is void only if its Di Pan stem has the polarity of the void
        // branch (yin+yin, yang+yang); one-branch palaces are always void; no clash filling.
        // Same rule as qmdj-life-reading.js, so the grey matches the written reading.
        if (opts.voidRule === 'dipan') {
          var _PN = { 1:1, 3:1, 7:1, 9:1 };
          _vs.forEach(function (v) {
            var pp = _BP[v], cd = chart.palaces[pp], st = cd && cd.diH;
            if (_PN[pp] || (st && _S.indexOf(st) % 2 === _B.indexOf(v) % 2)) _voidPal[pp] = true;
          });
        } else
        _vs.forEach(function (v) { if (_B.indexOf(v) !== (_b + 6) % 12) _voidPal[_BP[v]] = true; });
      }
    }
  } catch (eV) {}
  // Rotating: Fowl and the centre Tien Pan stem travel with Rice (or Official, option) and are drawn there.
  var _ctrMoves = isRot;

  function cellHtml(p){
    var d = chart.palaces[p];
    var di = DIR[p];
    if(!d){
      return '<td style="background:#fff;padding:6px;text-align:center;color:#aaa;border:1px solid '+GREEN+';">—</td>';
    }
    var doorTxt = d.doorName || d.door || '';
    var doorColor = FAV.indexOf(doorTxt)!==-1 ? '#1b5e20' : '#c62828';
    var isHighlight = (highlightPalace && p === highlightPalace);
    var bg = isHighlight ? '#fff3b0' : (_voidPal[p] ? '#e9e9e9' : '#fff');
    var border = isHighlight ? '3px solid #f9a825' : '1px solid ' + GREEN;

    // Mark Zhi Shi only (Zhi Fu is visible via Commander deity already)
    var zMark = '';
    if(d.zhiShi) zMark = '<div onclick="event.stopPropagation();showZhiPopup(\'zhiShi\')" style="display:inline-block;font-size:10px;color:#e65100;font-weight:bold;line-height:1.2;cursor:pointer;background:#fff8e1;border:1px solid #ffb74d;border-radius:3px;padding:1px 5px;margin-top:2px;">Zhi Shi ℹ</div>';
    var jia = ''; // Jia hiding name removed per user request

    // Center palace: deity on top, star/heaven-stem centred, di-pan stem at the bottom.
    if(p === 5){
      return '<td style="background:'+bg+';padding:8px 7px;text-align:center;border:'+border+';width:33%;height:1px;">'
        + '<div style="display:flex;flex-direction:column;height:100%;min-height:90px;">'
        +   '<div style="color:#222;font-size:13px;font-weight:bold;">' + (d.deity||'Center') + '</div>'
        +   '<div style="flex:1;display:flex;flex-direction:column;justify-content:center;">'
        +     (_ctrMoves ? '' : '<div style="color:'+stemColor(d.tiH)+';font-weight:bold;font-size:18px;">' + (d.tiH||'') + '</div>')
        +     (_ctrMoves ? '' : '<div style="color:#444;font-size:12px;">' + (d.star||'') + '</div>')
        +   '</div>'
        +   '<div style="color:'+stemColor(d.diH)+';font-weight:bold;font-size:18px;">' + (d.diH||'')
        +     (_dpDeity(5) ? ' <span style="font-weight:normal;vertical-align:middle;">' + _dpDeity(5) + '</span>' : '') + '</div>'
        + '</div>'
        + '</td>';
    }

    return '<td style="background:'+bg+';padding:6px 7px;border:'+border+';width:33%;height:1px;">'
      + '<div style="display:flex;flex-direction:column;height:100%;min-height:90px;">'
      +   '<div style="text-align:center;color:#222;font-size:13px;font-weight:bold;line-height:1.2;">' + (d.deity||'') + '</div>'
      +   '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:3px;">'
      +     '<span style="color:'+stemColor(d.tiH)+';font-weight:bold;font-size:17px;">' + (d.tiH||'')
      +       (_ctrMoves && d.ti2H ? '<span style="color:'+stemColor(d.ti2H)+';font-size:14px;margin-left:3px;">' + d.ti2H + '</span>' : '') + '</span>'
      +     '<span style="color:#444;font-size:12px;text-align:right;line-height:1.15;">' + (d.star||'')
      +       (_ctrMoves && d.star2 ? '<br><span style="font-size:11px;color:#666;">' + d.star2 + '</span>' : '') + '</span>'
      +   '</div>'
      +   '<div style="text-align:center;font-weight:bold;color:'+doorColor+';font-size:16px;margin:4px 0;">' + doorTxt + '</div>'
      +   '<div style="margin-top:auto;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">'
      +     '<span style="color:'+stemColor(d.diH)+';font-weight:bold;font-size:17px;">' + (d.diH||'')
      +       (_ctrMoves && d.di2H ? '<span style="color:'+stemColor(d.di2H)+';font-size:14px;margin-left:3px;">' + d.di2H + '</span>' : '') + '</span>' + _dpDeity(d.palace || p) + jia + zMark
      +   '</div>'
      + '</div>'
      + '</td>';
  }

  // opts.cellsOnly (session 26) — hand back the nine cells one by one, exactly as they
  // are drawn inside the chart. The QMDJ annual ring places them around the luopan, so
  // the palaces on the wheel ARE the chart's own boxes, not a look-alike redrawn by hand.
  if (opts.cellsOnly) {
    var _cells = {};
    [1,2,3,4,5,6,7,8,9].forEach(function(_p){ _cells[_p] = cellHtml(_p); });
    return { cells: _cells, chart: chart };
  }

  // Branch labels around the perimeter (each side has 3 cells)
  // Top row of branches:    SE→巳  S→午  SW→未
  // Right col of branches:  SW→申  W→酉  NW→戌
  // Bottom row of branches: NW→亥  N→子  NE→丑
  // Left col of branches:   NE→寅  E→卯  SE→辰
  var labelStyle = 'color:#fff;font-weight:bold;font-size:14px;text-align:center;background:'+GREEN+';';
  var triStyle   = 'color:#cfe8d4;font-size:12px;text-align:center;background:'+GREEN+';width:18px;';
  var brStyle    = 'color:#fff;font-size:13px;text-align:center;background:'+GREEN+';width:18px;';
  var cornerStyle= 'color:#fff;font-weight:bold;font-size:10px;text-align:center;background:'+GREEN+';width:18px;';

  // Build the full table layout (5 rows × 5 cols)
  var html = '<div id="qimen-full-chart" style="margin:16px auto;max-width:480px;border-radius:8px;overflow:hidden;background:'+GREEN+';">';

  // Title bar
  html += '<div style="background:#fff;color:'+GREEN+';padding:8px 12px;font-weight:bold;font-size:14px;text-align:center;border-bottom:2px solid '+GREEN+';">'
       + '📅 QMDJ • Hour ' + (isRot ? 'Rotating' : 'Flying') + ' Chart'
       + '<span onclick="document.getElementById(\'qimen-full-chart\').remove()" style="float:right;cursor:pointer;font-size:18px;color:#666;">✕</span>'
       + '</div>';

  // Main table
  html += '<table style="width:100%;border-collapse:collapse;background:'+GREEN+';">';

  // Row 1: corner | SE label+branch | S label+branch | SW label+branch | corner
  html += '<tr>'
       + '<td style="'+cornerStyle+'padding:4px;">SE</td>'
       + '<td style="'+labelStyle+'padding:4px;">'+DIR[4].tri+' 巳</td>'
       + '<td style="'+labelStyle+'padding:4px;">'+DIR[9].tri+' S 午</td>'
       + '<td style="'+labelStyle+'padding:4px;">未 '+DIR[2].tri+'</td>'
       + '<td style="'+cornerStyle+'padding:4px;">SW</td>'
       + '</tr>';

  // Row 2: 辰 | P4 | P9 | P2 | 申
  html += '<tr>'
       + '<td style="'+brStyle+'padding:6px 2px;">辰</td>'
       + cellHtml(4) + cellHtml(9) + cellHtml(2)
       + '<td style="'+brStyle+'padding:6px 2px;">申</td>'
       + '</tr>';

  // Row 3: E+卯 | P3 | P5 | P7 | 酉+W
  html += '<tr>'
       + '<td style="'+labelStyle+'padding:6px 2px;line-height:1.3;">E<br>'+DIR[3].tri+'<br>卯</td>'
       + cellHtml(3) + cellHtml(5) + cellHtml(7)
       + '<td style="'+labelStyle+'padding:6px 2px;line-height:1.3;">W<br>'+DIR[7].tri+'<br>酉</td>'
       + '</tr>';

  // Row 4: 寅 | P8 | P1 | P6 | 戌
  html += '<tr>'
       + '<td style="'+brStyle+'padding:6px 2px;">寅</td>'
       + cellHtml(8) + cellHtml(1) + cellHtml(6)
       + '<td style="'+brStyle+'padding:6px 2px;">戌</td>'
       + '</tr>';

  // Row 5: NE | NE-丑 | N-子 | 亥-NW | NW
  html += '<tr>'
       + '<td style="'+cornerStyle+'padding:4px;">NE</td>'
       + '<td style="'+labelStyle+'padding:4px;">'+DIR[8].tri+' 丑</td>'
       + '<td style="'+labelStyle+'padding:4px;">'+DIR[1].tri+' N 子</td>'
       + '<td style="'+labelStyle+'padding:4px;">亥 '+DIR[6].tri+'</td>'
       + '<td style="'+cornerStyle+'padding:4px;">NW</td>'
       + '</tr>';

  html += '</table>';

  // Footer with date/hour
  html += '<div style="background:#fff;color:#444;padding:6px 12px;text-align:center;font-size:12px;border-top:2px solid '+GREEN+';">'
       + isoDate + ' · ' + hGan + hZhi
       + ' <span style="color:#888;">(' + chart.dun + ' dun, ju ' + chart.ju + ')</span>'
       + (_voidTxt ? ' <span style="color:#757575;">· voids ' + _voidTxt + '</span>' : '')
       + (isRot && chart.dun === 'yang' ? '<div style="margin-top:3px;font-size:11px;"><label><input type="checkbox" onchange="xkdgCtrOfficial(this)"' + (_ctrOff() ? ' checked' : '') + '> Fowl and centre stem travel with Official (Yang Dun)</label></div>' : '')
       + '</div>';

  html += '</div>';

  window._qcLastArgs = [isoDate, hGan, hZhi, highlightPalace, opts];
  html = html.replace('<div id="qimen-full-chart"', '<div id="qimen-full-chart" data-qc="' + (window._qcArgs = window._qcArgs || []).push([isoDate, hGan, hZhi, highlightPalace, opts]) + '"');
  // Allow callers (e.g. travel planner) to embed the chart wherever they want
  if (opts.returnHtml) return html;

  // Remove previous chart if any
  var old = document.getElementById('qimen-full-chart');
  if(old) old.remove();

  // Insert at the bottom of the results area
  var area = document.getElementById('fs-results-area');
  if(area) area.insertAdjacentHTML('beforeend', html);
  // Scroll to it
  var el = document.getElementById('qimen-full-chart');
  if(el) el.scrollIntoView({behavior:'smooth', block:'start'});
}

// ═══════════════════════════════════════════════════════════════════
// QMDJ CHART TOOL — a standalone panel so anyone can view a Qimen chart
// (Rotating 轉盤 or Flying 飛盤) for any date + 時辰, without scanning.
// Reuses showQimenChart (renderer) + QMDJWaterScanner.hourPillarsForDate.
// ═══════════════════════════════════════════════════════════════════
function _qmdjChartPopulateHours(selectCurrent){
  var dEl = document.getElementById('qmdj-tool-date');
  var sel = document.getElementById('qmdj-tool-hour');
  if(!dEl || !sel) return;
  if(!window.QMDJWaterScanner || typeof QMDJWaterScanner.hourPillarsForDate !== 'function'){
    sel.innerHTML = '<option value="">scanner not loaded</option>'; return;
  }
  var parts = String(dEl.value || '').split('-');
  if(parts.length !== 3){ sel.innerHTML = '<option value="">(set a valid date)</option>'; return; }
  var hp = QMDJWaterScanner.hourPillarsForDate(+parts[0], +parts[1], +parts[2]);
  if(!hp){ sel.innerHTML = '<option value="">(could not compute the day)</option>'; return; }
  var prev = sel.value;
  sel.innerHTML = hp.map(function(p, i){
    return '<option value="' + i + '" data-gan="' + p.stemHan + '" data-zhi="' + p.branchHan + '">'
         + p.branchHan + '\u6642 ' + (p.time || '') + ' \u00b7 ' + p.stemHan + p.branchHan + '</option>';
  }).join('');
  if(selectCurrent){
    // Session 28 (Edu): the current 時辰 must be read in TRUE SOLAR TIME, as everywhere
    // else in the app. Deriving it from the civil clock, as this did, put the chart in
    // the neighbouring double-hour for the whole width of the solar offset - about an
    // hour and a quarter at Tuoro - so "the chart of the moment" was often the wrong one.
    var _bi = null;
    try {
      var _lt = (typeof XKDGSolarTime !== 'undefined' && XKDGSolarTime.currentLonTz) ? XKDGSolarTime.currentLonTz() : null;
      if (_lt && isFinite(_lt.lonDeg) && typeof XKDGSolarTime.hourPillarFromCivil === 'function') {
        var _n = new Date();
        var _p = XKDGSolarTime.hourPillarFromCivil(_n.getFullYear(), _n.getMonth() + 1, _n.getDate(),
                   _n.getHours(), _n.getMinutes(), 0, _lt.lonDeg, _lt.tzOffsetMin);
        if (_p && _p.zhi) {
          for (var _k = 0; _k < sel.options.length; _k++) {
            if (sel.options[_k].getAttribute('data-zhi') === _p.zhi) { _bi = _k; break; }
          }
        }
      }
    } catch (e3) { /* fall back to the civil clock below */ }
    if (_bi == null) { var h = new Date().getHours(); _bi = Math.floor(((h + 1) % 24) / 2); }
    sel.value = String(_bi);
  } else if(prev){ sel.value = prev; }
}
// ── Manual Jú / day / hour for the 🎲 chart tool (session 26, Edu) ─────────
// The two engines use the date ONLY to look up dun + Jú, so once the user states them
// there is nothing left to read from the calendar. The day stem is not an engine input
// either: it decides the hour STEM through the Five Rats (五鼠遞), exactly as in the
// printed 1080-Jú tables. So: Jú -> which chart set, day+hour -> which of the 60.
var _QMDJ_STEMS = ['\u7532','\u4e59','\u4e19','\u4e01','\u620a','\u5df1','\u5e9a','\u8f9b','\u58ec','\u7678'];
var _QMDJ_BR = ['\u5b50','\u4e11','\u5bc5','\u536f','\u8fb0','\u5df3','\u5348','\u672a','\u7533','\u9149','\u620c','\u4ea5'];
var _QMDJ_BR_PY = ['Zi','Chou','Yin','Mao','Chen','Si','Wu','Wei','Shen','You','Xu','Hai'];
// Five Rats: the stem that opens the \u5b50 hour, per day stem.
var _QMDJ_ZI = { '\u7532':'\u7532', '\u5df1':'\u7532', '\u4e59':'\u4e19', '\u5e9a':'\u4e19',
                 '\u4e19':'\u620a', '\u8f9b':'\u620a', '\u4e01':'\u5e9a', '\u58ec':'\u5e9a',
                 '\u620a':'\u58ec', '\u7678':'\u58ec' };
// The five day-stem GROUPS, as the reference tables label them.
var _QMDJ_GROUPS = [['\u7532','\u5df1','Jia-Ji'], ['\u4e59','\u5e9a','Yi-Geng'],
                    ['\u4e19','\u8f9b','Bing-Xin'], ['\u4e01','\u58ec','Ding-Ren'],
                    ['\u620a','\u7678','Wu-Gui']];

function _qmdjManualToggle(){
  var on = !!(document.getElementById('qmdj-tool-manual') || {}).checked;
  var row = document.getElementById('qmdj-tool-manual-row');
  if (row) row.style.display = on ? 'flex' : 'none';
  if (on) _qmdjManualFill();
  try { qmdjChartShow(); } catch (e) {}
}

function _qmdjManualFill(){
  var ju = document.getElementById('qmdj-man-ju');
  if (ju && !ju.options.length) {
    var h = '';
    ['yang','yin'].forEach(function (d) {
      for (var n = 1; n <= 9; n++) {
        h += '<option value="' + d + ':' + n + '"' + (d === 'yang' && n === 9 ? ' selected' : '') + '>' +
             (d === 'yang' ? 'Yang' : 'Yin') + ' J\u00fa ' + n + '</option>';
      }
    });
    ju.innerHTML = h;
  }
  var day = document.getElementById('qmdj-man-day');
  if (day && !day.options.length) {
    day.innerHTML = _QMDJ_GROUPS.map(function (g) {
      return '<option value="' + g[0] + '">' + g[0] + '/' + g[1] + ' \u00b7 ' + g[2] + '</option>';
    }).join('');
  }
  _qmdjManualHours();
}

// The 12 hours of the chosen day group, each with its own stem from the Five Rats.
function _qmdjManualHours(){
  var day = document.getElementById('qmdj-man-day');
  var hr = document.getElementById('qmdj-man-hour');
  if (!day || !hr) return;
  var ds = day.value || '\u7532';
  var zi = _QMDJ_ZI[ds]; if (!zi) return;
  var si = _QMDJ_STEMS.indexOf(zi);
  var keep = hr.value;
  hr.innerHTML = _QMDJ_BR.map(function (b, i) {
    var st = _QMDJ_STEMS[(si + i) % 10];
    return '<option value="' + st + '|' + b + '">' + st + b + ' \u00b7 ' + _QMDJ_BR_PY[i] + '</option>';
  }).join('');
  if (keep) hr.value = keep;
}

// What qmdjChartShow() needs: null when manual entry is off.
function _qmdjManualPick(){
  try {
    if (!(document.getElementById('qmdj-tool-manual') || {}).checked) return null;
    var ju = (document.getElementById('qmdj-man-ju') || {}).value || '';
    var hv = (document.getElementById('qmdj-man-hour') || {}).value || '';
    var p = ju.split(':'), q = hv.split('|');
    if (p.length !== 2 || q.length !== 2) return null;
    var day = (document.getElementById('qmdj-man-day') || {}).value || '';
    var grp = _QMDJ_GROUPS.filter(function (g) { return g[0] === day; })[0];
    return { dun: p[0], ju: parseInt(p[1], 10), hGan: q[0], hZhi: q[1],
             dayStem: day, dayGroup: grp ? grp[2] : '' };
  } catch (e) { return null; }
}

// Session 28 (Edu). Two jobs, both about "the chart of the moment":
//  _qmdjSyncToMain  - copies the MAIN calendar's date and time into the chart panel, so
//                     the dice shows whatever instant the calendar is sitting on. The
//                     double-hour is resolved in TRUE SOLAR TIME, never off the civil clock.
//  qmdjChartStep    - the two arrows: one Chinese hour forward or back without going near
//                     the hour menu, rolling over to the next or previous day at the ends.
function _qmdjSyncToMain(){
  try {
    var dEl = document.getElementById('qmdj-tool-date');
    var sel = document.getElementById('qmdj-tool-hour');
    if (!dEl || !sel) return;
    var mainD = (document.getElementById('date') || {}).value || '';
    var mainT = (document.getElementById('time') || {}).value || '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(mainD)) return;
    dEl.value = mainD;
    _qmdjChartPopulateHours(false);
    var bi = null;
    try {
      var lt = (typeof XKDGSolarTime !== 'undefined' && XKDGSolarTime.currentLonTz) ? XKDGSolarTime.currentLonTz() : null;
      var hm = /^(\d{1,2}):(\d{2})$/.exec(mainT);
      if (lt && isFinite(lt.lonDeg) && hm && typeof XKDGSolarTime.hourPillarFromCivil === 'function') {
        var dp = mainD.split('-');
        var pk = XKDGSolarTime.hourPillarFromCivil(+dp[0], +dp[1], +dp[2], +hm[1], +hm[2], 0, lt.lonDeg, lt.tzOffsetMin);
        if (pk && pk.zhi) {
          for (var k = 0; k < sel.options.length; k++) {
            if (sel.options[k].getAttribute('data-zhi') === pk.zhi) { bi = k; break; }
          }
        }
      }
      if (bi == null && hm) bi = Math.floor(((+hm[1] + 1) % 24) / 2);
    } catch (e) {}
    if (bi != null) sel.value = String(bi);
  } catch (e) { /* the panel must never break */ }
}

function qmdjChartStep(delta){
  try {
    var dEl = document.getElementById('qmdj-tool-date');
    var sel = document.getElementById('qmdj-tool-hour');
    if (!dEl || !sel) return;
    var man = document.getElementById('qmdj-tool-manual');
    if (man && man.checked) {                       // in manual mode the hour menu owns the state
      var mh = document.getElementById('qmdj-man-hour');
      if (mh && mh.options.length) {
        mh.selectedIndex = (mh.selectedIndex + delta + mh.options.length) % mh.options.length;
      }
      if (typeof qmdjChartShow === 'function') qmdjChartShow();
      return;
    }
    var i = parseInt(sel.value, 10); if (!isFinite(i)) i = 0;
    var n = sel.options.length || 12;
    var next = i + delta;
    if (next < 0 || next >= n) {                    // past either end: roll the day over
      var dp = String(dEl.value).split('-');
      var d = new Date(+dp[0], +dp[1] - 1, +dp[2]);
      d.setDate(d.getDate() + (next < 0 ? -1 : 1));
      dEl.value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
                + '-' + String(d.getDate()).padStart(2, '0');
      _qmdjChartPopulateHours(false);
      n = sel.options.length || 12;
      next = (next < 0) ? (n - 1) : 0;
    }
    sel.value = String(next);
    if (typeof qmdjChartShow === 'function') qmdjChartShow();
  } catch (e) {}
}

function qmdjChartShow(){
  var dEl = document.getElementById('qmdj-tool-date');
  var sel = document.getElementById('qmdj-tool-hour');
  var box = document.getElementById('qmdj-tool-chart');
  if(!dEl || !sel || !box) return;
  var opt = sel.options[sel.selectedIndex];
  if(!opt || !opt.getAttribute('data-gan')){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">Pick an hour.</div>'; return; }
  var hGan = opt.getAttribute('data-gan'), hZhi = opt.getAttribute('data-zhi');
  var modeEl = document.querySelector('input[name="qmdj-tool-mode"]:checked');
  var rotating = !!(modeEl && modeEl.value === 'rotating');
  // Manual entry (session 26): the stated J\u00fa and hour win over the date entirely.
  var _man = (typeof _qmdjManualPick === 'function') ? _qmdjManualPick() : null;
  _qmdjBaziBox(null);
  if (_man) {
    var _h = window.showQimenChart('2000-01-01', _man.hGan, _man.hZhi, null,
      { mode: (rotating ? 'rotating' : undefined), returnHtml: true,
        forceJuDun: { ju: _man.ju, dun: _man.dun } });
    box.innerHTML =
      '<div style="text-align:center;font:600 12px system-ui;color:#4527a0;margin-bottom:6px;">' +
      (_man.dun === 'yang' ? 'Yang' : 'Yin') + ' J\u00fa ' + _man.ju +
      ' \u00b7 Day ' + _man.dayStem + (_man.dayGroup ? (' (' + _man.dayGroup + ')') : '') +
      ' \u00b7 Hour ' + _man.hGan + _man.hZhi +
      ' \u00b7 ' + (rotating ? 'Rotating \u8f49\u76e4' : 'Flying \u98db\u76e4') +
      '<br><span style="font-weight:400;color:#888;">set by hand \u2014 the date above is ignored</span></div>' +
      (_h || '<div style="color:#c0392b;font-size:12px;">No chart for this J\u00fa / hour.</div>');
    return;
  }
  if(typeof showQimenChart !== 'function'){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">Chart renderer not available.</div>'; return; }
  var html = '';
  try {
    // House rule (Edu): the Jú / Jie Qi must be decided in TRUE SOLAR TIME at the
    // hour's own instant — never at day granularity, never civil, never Beijing.
    // Without this, on a day where a solar term enters mid-day the chart stayed on
    // the previous term's Jú (e.g. 己酉 on 2026-07-07 wrongly showed 阴9 夏至 instead
    // of 阴8 小暑, putting the 值符 on the wrong palace). We build the TST hour instant
    // exactly like qimen-div-finder (hourPillarFromCivil → hp.tst date + hp.bj instant)
    // and pass hp.bj so the engine reads Jie Qi / Jú at the hour, in local TST.
    var _opts = { mode:(rotating ? 'rotating' : undefined), returnHtml:true };
    var _iso = dEl.value, _g = hGan, _z = hZhi;
    try {
      var _lt = (typeof XKDGSolarTime !== 'undefined' && XKDGSolarTime.currentLonTz) ? XKDGSolarTime.currentLonTz() : null;
      var _bi = parseInt(sel.value, 10);   // selected branch index (子=0 … 亥=11)
      if (_lt && isFinite(_lt.lonDeg) && isFinite(_bi) && typeof XKDGSolarTime.hourPillarFromCivil === 'function') {
        var _dp = String(dEl.value).split('-');
        var _hCiv = (_bi * 2) % 24;        // civil hour at the branch centre
        var _hp = XKDGSolarTime.hourPillarFromCivil(+_dp[0], +_dp[1], +_dp[2], _hCiv, 30, 0, _lt.lonDeg, _lt.tzOffsetMin);
        if (_hp && _hp.tst && _hp.bj) {
          _iso = _hp.tst.y + '-' + String(_hp.tst.mo).padStart(2, '0') + '-' + String(_hp.tst.d).padStart(2, '0');
          _g = _hp.gan; _z = _hp.zhi;      // stems from the same TST computation (kept consistent)
          _opts.bjInstant = _hp.bj;
          try { _qmdjBaziBox(XKDGSolarTime.pillarsFromCivil(+_dp[0], +_dp[1], +_dp[2], _hCiv, 30, 0, _lt.lonDeg, _lt.tzOffsetMin)); } catch (e3) {}
        }
      }
    } catch (e2) { /* no TST/longitude available → fall back to selector values */ }
    html = showQimenChart(_iso, _g, _z, null, _opts);
  }
  catch(e){ html = ''; }
  box.innerHTML = html || '<div style="color:#c0392b;font-size:12px;">Cannot load chart for ' + dEl.value + ' ' + hGan + hZhi + '.</div>';
}
// Session 32 (Edu): the Bazi of the chart's moment, small, top-right of the QMDJ panel.
// Same four pillars as the app (true solar time, year/month at the Jie Qi instant).
// Empty in manual mode, where there is no real date.
function _qmdjBaziBox(p){
  var el = document.getElementById('qmdj-tool-bazi');
  if (!el) return;
  if (!p || !p.hour) { el.innerHTML = ''; return; }
  var EL = { '甲':'w','乙':'w','寅':'w','卯':'w',
             '丙':'f','丁':'f','巳':'f','午':'f',
             '戊':'e','己':'e','辰':'e','戌':'e','丑':'e','未':'e',
             '庚':'m','辛':'m','申':'m','酉':'m',
             '壬':'a','癸':'a','亥':'a','子':'a' };
  var COL = { w:'#2e7d32', f:'#c62828', e:'#bf6c00', m:'#424242', a:'#1565c0' };
  function c(ch){ return COL[EL[ch]] || '#333'; }
  var cols = [['時', p.hour], ['日', p.day], ['月', p.month], ['年', p.year]];
  var h = '<div title="Bazi of this moment (true solar time)" style="display:flex;gap:2px;'
        + 'border:1px solid #d1c4e9;border-radius:6px;padding:2px 4px;background:#faf8ff;">';
  cols.forEach(function (x, i){
    var gz = x[1] || '';
    h += '<div style="text-align:center;min-width:20px;' + (i === 1 ? 'background:#ede7f6;border-radius:4px;' : '') + '">'
      +  '<div style="font:9px system-ui;color:#999;line-height:1.2;">' + x[0] + '</div>'
      +  '<div style="font:700 15px serif;line-height:1.1;color:' + c(gz.charAt(0)) + ';">' + gz.charAt(0) + '</div>'
      +  '<div style="font:700 15px serif;line-height:1.1;color:' + c(gz.charAt(1)) + ';">' + gz.charAt(1) + '</div>'
      +  '</div>';
  });
  el.innerHTML = h + '</div>';
}

// Session 32 (Edu): the CHARTS button next to FENG SHUI opens a tab with every chart:
// the two "any date" tools (QMDJ, Da Liu Ren) and the luopan charts that used to be in
// the luopan's ☰ menu. A luopan chart switches to FENG SHUI first, then acts through
// fsLuopanMenuAct, exactly as the menu did.
function xkdgChartsToggle(){
  var ov = document.getElementById('charts-overlay');
  if (!ov){
    ov = document.createElement('div');
    ov.id = 'charts-overlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(20,8,30,.55);display:flex;'
      + 'align-items:flex-start;justify-content:center;padding:20px;overflow:auto;';
    ov.addEventListener('click', function (e){ if (e.target === ov) ov.style.display = 'none'; });
    document.body.appendChild(ov);
  }
  var BTN = 'display:block;width:100%;text-align:left;border:none;border-radius:8px;padding:12px 14px;'
          + 'margin-bottom:8px;font-size:15px;font-weight:bold;color:#fff;cursor:pointer;';
  function sect(t){ return '<div style="font:600 11px system-ui;color:#888;text-transform:uppercase;'
                         + 'letter-spacing:1px;margin:12px 0 6px;">' + t + '</div>'; }
  // Edu 06/12/2026: Na Yin audio frequencies, experimental (app-bazi.js xkdgNayinAllowed), checked each time the menu opens.
  var _nyOk = false; try { _nyOk = !!(window.openNayinAudio && window.xkdgNayinAllowed && window.xkdgNayinAllowed()); } catch (e) {}
  var h = '<div style="background:#fff;border-radius:12px;max-width:440px;width:100%;padding:16px;'
        + 'box-shadow:0 12px 44px rgba(0,0,0,.32);">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;">'
        + '<div style="font-size:17px;font-weight:bold;color:#5e35b1;">📊 Charts</div>'
        + '<button onclick="document.getElementById(\'charts-overlay\').style.display=\'none\'" '
        + 'style="background:none;border:none;font-size:20px;cursor:pointer;color:#888;line-height:1;">✕</button></div>'
        + sect('Any date · follows the main calendar')
        + '<button onclick="xkdgChartsPick(\'qmdjtool\')" style="' + BTN + 'background:#4527a0;">🎲 QMDJ chart</button>'
        + '<button onclick="xkdgChartsPick(\'dlrtool\')" style="' + BTN + 'background:#5d4037;">🀄 Da Liu Ren chart</button>'
        + '<button onclick="xkdgChartsPick(\'qmdjday\')" style="' + BTN + 'background:#283593;">📆 QMDJ Day chart</button>'
        + '<button onclick="xkdgChartsPick(\'qmdjmonth\')" style="' + BTN + 'background:#1a237e;">🗓 QMDJ Month chart</button>'
        + '<button onclick="xkdgChartsPick(\'qmdjmulti\')" style="' + BTN + 'background:#311b92;">🧩 QMDJ Multiple charts</button>'
        + ((_nyOk && window.openXkdgAudio) ? '<button onclick="xkdgChartsPick(\'xkdgaudio\')" style="' + BTN + 'background:#283593;">♫ XKDG Frequencies 玄空大卦</button>' : '')   // Edu 06/12/2026: experimental, Edu only
        // Session 58 (Edu): the charts of a person's birth have their own section.
        + ((window.openQmdjLifeChart || window.openHeluoLishu || _nyOk) ? sect('Birth charts') : '')
        + (window.openQmdjLifeChart ? '<button onclick="xkdgChartsPick(\'qmdjlife\')" style="' + BTN + 'background:#4527a0;">👤 QMDJ Life chart</button>' : '')   // session 58
        + (window.openHeluoLishu ? '<button onclick="xkdgChartsPick(\'heluo\')" style="' + BTN + 'background:#00695c;">☯ He Luo Li Shu 河洛理數</button>' : '')   // session 53: Edu only for now
        + (_nyOk ? '<button onclick="xkdgChartsPick(\'nayin\')" style="' + BTN + 'background:#00897b;">♫ Na Yin Frequencies 納音</button>' : '')   // Edu 06/12/2026: experimental, Edu only
        + sect('On the luopan · current house')
        + '<button onclick="xkdgChartsPick(\'liqi\')" style="' + BTN + 'background:#8a6a1f;">\ud83c\udfe0 QMDJ Li Qi \u00b7 Flying Pan</button>';
  try {
    FS_LUOPAN_MENU.forEach(function (it){
      if (!it.chart) return;
      var b = it.btn ? document.getElementById(it.btn) : null;
      h += '<button onclick="xkdgChartsPick(\'' + it.v + '\')" style="' + BTN + 'background:#8a6a1f;">'
         + it.label(b) + '</button>';
    });
  } catch (e) {}
  ov.innerHTML = h + '</div>';
  ov.style.display = 'flex';
}
// New name (session 32): index.html reloads the page if it does not find it, which
// happens when a fresh index.html meets a cached, older app-fengshui.js.
window.xkdgOpenChartsTab = xkdgChartsToggle;
function xkdgChartsPick(v){
  var ov = document.getElementById('charts-overlay'); if (ov) ov.style.display = 'none';
  if (v === 'qmdjtool') { xkdgOpenQmdjChart(); return; }
  if (v === 'dlrtool')  { xkdgOpenDlrChart();  return; }
  if (v === 'qmdjday')   { if (window.openQmdjDayChart) openQmdjDayChart(); return; }
  if (v === 'qmdjmonth') { if (window.openQmdjMonthChart) openQmdjMonthChart(); return; }
  if (v === 'qmdjmulti') { if (window.openQmdjMultiChart) openQmdjMultiChart(); return; }
  if (v === 'qmdjlife')  { if (window.openQmdjLifeChart) openQmdjLifeChart(); return; }
  if (v === 'heluo')     { if (window.openHeluoLishu) openHeluoLishu(); return; }
  if (v === 'nayin')     { if (window.openNayinAudio) openNayinAudio(); return; }
  if (v === 'xkdgaudio') { if (window.openXkdgAudio) openXkdgAudio(); return; }
  if (v === 'liqi')     { if (window.openLiQiPanel) openLiQiPanel(); return; }
  try {
    var fv = document.getElementById('fengshui-view');
    if (!fv || fv.style.display === 'none') { if (typeof setMode === 'function') setMode('fengshui'); }
  } catch (e) {}
  setTimeout(function (){
    try { if (typeof _fsRestoreLuopanView === 'function') _fsRestoreLuopanView(); } catch (e) {}
    try { fsLuopanMenuAct(v); } catch (e) {}
    try { var w = document.getElementById('fs-canvas-wrap'); if (w) w.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  }, 150);
}
function xkdgOpenQmdjChart(){
  try { fsLuopanMenuAct('qmdjtool'); } catch (e) { try { openQmdjChartPanel(); } catch (e2) {} }
}
// Civil wall clock → {iso, hb} of the TRUE SOLAR double-hour at the GPS position.
function _dlrTstFromCivil(y, mo, d, h, mi){
  try {
    var ST = window.XKDGSolarTime; if (!ST) return null;
    var lt = ST.currentLonTz(); var lon = isFinite(lt.lonDeg) ? lt.lonDeg : 12.1;
    var hp = ST.hourPillarFromCivil(y, mo, d, h, mi, 0, lon, lt.tzOffsetMin);
    if (!hp || !hp.tst) return null;
    var t = hp.tst;
    return { iso: t.y + '-' + String(t.mo).padStart(2, '0') + '-' + String(t.d).padStart(2, '0'),
             hb: _DLR_BR.indexOf(hp.zhi) };
  } catch (e) { return null; }
}
function xkdgOpenDlrChart(){
  try {
    openDlrChartPanel();
    // Follow the main calendar, like the QMDJ chart does.
    var mainD = (document.getElementById('date') || {}).value || '';
    var mainT = (document.getElementById('time') || {}).value || '';
    var dEl = document.getElementById('dlr-tool-date');
    if (dEl && /^\d{4}-\d{2}-\d{2}$/.test(mainD)) dEl.value = mainD;
    var hm = /^(\d{1,2}):(\d{2})$/.exec(mainT);
    var hs = document.getElementById('dlr-tool-hour');
    if (hs && hm) hs.value = String(Math.floor(((+hm[1] + 1) % 24) / 2));
    // Always TRUE SOLAR TIME of the GPS position (Edu): read the double-hour in TST.
    if (hm && /^\d{4}-\d{2}-\d{2}$/.test(mainD)) {
      var q = mainD.split('-'), ts = _dlrTstFromCivil(+q[0], +q[1], +q[2], +hm[1], +hm[2]);
      if (ts && ts.hb >= 0) { if (dEl) dEl.value = ts.iso; if (hs) hs.value = String(ts.hb); }
    }
    dlrChartShow();
  } catch (e) {}
}
// ── DLR chart for ANY date (session 26, Edu) ─────────────────────────────
// Same shape as the \uD83C\uDFB2 QMDJ chart tool: a floating panel with its own
// selectors. The engine (XKDGDaLiuRen.buildChartFromInstant) already casts any
// moment \u2014 the app simply had no door to it outside the annual chart.
var _DLR_BR = ['\u5b50','\u4e11','\u5bc5','\u536f','\u8fb0','\u5df3','\u5348','\u672a','\u7533','\u9149','\u620c','\u4ea5'];
var _DLR_PY = ['Zi','Chou','Yin','Mao','Chen','Si','Wu','Wei','Shen','You','Xu','Hai'];
var _DLR_HOURS = ['23:30','01:30','03:30','05:30','07:30','09:30','11:30','13:30','15:30','17:30','19:30','21:30'];

function openDlrChartPanel(){
  var box = document.getElementById('dlr-tool-panel');
  if (box){ box.style.display = 'block'; return; }
  box = document.createElement('div');
  box.id = 'dlr-tool-panel';
  // full screen (Edu, s.32): the chart uses the whole display
  box.style.cssText = 'position:fixed;inset:0;z-index:10050;overflow:auto;background:#fffdf7;padding:12px 14px;box-sizing:border-box;';
  var today = new Date();
  var iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' +
            String(today.getDate()).padStart(2, '0');
  var hopts = _DLR_BR.map(function (b, i) {
    return '<option value="' + i + '">' + b + ' ' + _DLR_PY[i] + ' \u00b7 ' + _DLR_HOURS[i] + '</option>';
  }).join('');
  box.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">'
    +   '<div style="font-size:16px;font-weight:bold;color:#5d4037;flex:1;">\uD83C\uDC04 Da Liu Ren chart</div>'
    +   '<button onclick="dlrChartClose()" style="background:#5d4037;color:#fff;border:none;border-radius:6px;'
    +   'padding:4px 10px;cursor:pointer;font-weight:bold;">\u2715</button></div>'
    + '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-bottom:10px;">'
    +   '<div><label style="font-size:11px;color:#666;display:block;">Date</label>'
    +     '<input type="date" id="dlr-tool-date" value="' + iso + '" style="padding:6px;border:1px solid #cbb;border-radius:5px;font-size:13px;"></div>'
    +   '<div><label style="font-size:11px;color:#666;display:block;">Hour \u6642\u8fb0</label>'
    +     '<select id="dlr-tool-hour" style="padding:6px;border:1px solid #cbb;border-radius:5px;font-size:13px;">' + hopts + '</select></div>'
    +   '<button onclick="dlrChartShow()" style="background:#5d4037;color:#fff;border:none;border-radius:6px;'
    +   'padding:8px 16px;font-weight:bold;cursor:pointer;font-size:13px;">Draw chart</button>'
    + '</div>'
    + '<div id="dlr-tool-chart"></div>';
  document.body.appendChild(box);
  try {
    var now = new Date(), hb = Math.floor(((now.getHours() + 1) % 24) / 2);
    var hsel = document.getElementById('dlr-tool-hour'); if (hsel) hsel.value = String(hb);
    var ts0 = _dlrTstFromCivil(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes());
    if (ts0 && ts0.hb >= 0) {
      if (hsel) hsel.value = String(ts0.hb);
      var del0 = document.getElementById('dlr-tool-date'); if (del0) del0.value = ts0.iso;
    }
  } catch (e) {}
  dlrChartShow();
}
function dlrChartClose(){
  var b = document.getElementById('dlr-tool-panel'); if (b) b.style.display = 'none';
}

function dlrChartShow(){
  var out = document.getElementById('dlr-tool-chart');
  if (!out) return;
  var API = window.XKDGDaLiuRen;
  if (!API || typeof API.buildChartFromPrimitives !== 'function'){
    out.innerHTML = '<div style="color:#c0392b;font-size:12px;">daliuren.js is not loaded.</div>'; return;
  }
  var d = (document.getElementById('dlr-tool-date') || {}).value || '';
  var hi = parseInt((document.getElementById('dlr-tool-hour') || {}).value, 10);
  if (!d || !isFinite(hi)){ out.innerHTML = '<div style="color:#c0392b;font-size:12px;">Pick a date and an hour.</div>'; return; }
  var p = d.split('-');
  var hh = parseInt(_DLR_HOURS[hi].split(':')[0], 10), mm = 30;
  var local = new Date(+p[0], +p[1] - 1, +p[2], hh, mm, 0);   // 23:30 belongs to the date shown
  // Date + hour menu are TRUE SOLAR TIME of the GPS position (Edu: always TST). Turn that
  // moment into the real instant: pillars from TST, solar terms / month general at the instant.
  var tstP = null, bjDate = null;
  try {
    var ST = window.XKDGSolarTime;
    if (ST) {
      var lt = ST.currentLonTz(), lonT = isFinite(lt.lonDeg) ? lt.lonDeg : 12.1;
      var wc = ST.wallClockFromTST(+p[0], +p[1], +p[2], hh, mm, lonT, lt.tzOffsetMin);
      tstP = ST.pillarsFromCivil(wc.y, wc.mo, wc.d, wc.h, wc.mi, 0, lonT, lt.tzOffsetMin);
      if (tstP && tstP.meta && tstP.meta.beijing) {
        var bj = tstP.meta.beijing;
        bjDate = new Date(bj.y, bj.mo - 1, bj.d, bj.h, bj.mi, 0);
      }
    }
  } catch (eT) { tstP = null; }
  var lon = 12.1;
  try {
    var lel = document.getElementById('longitude');
    if (lel && lel.value !== '') lon = parseFloat(String(lel.value).replace(',', '.'));
  } catch (e) {}
  // buildChartFromInstant() needs XKDGJieQiGMT, which no file in the app defines, so it
  // always fails. The annual chart never used it: it computes the month general itself
  // (XKDGDaLiuRenFS.monthGeneralFor) and calls buildChartFromPrimitives. Same road here.
  var r = null;
  try {
    var FSAPI = window.XKDGDaLiuRenFS;
    var mg = (FSAPI && typeof FSAPI.monthGeneralFor === 'function')
      ? (bjDate ? FSAPI.monthGeneralFor(bjDate, true) : FSAPI.monthGeneralFor(local)) : null;
    if (!mg) { r = { error: 'month general unavailable (daliuren-fengshui.js not loaded)' }; }
    else {
      var L = window.Lunar && window.Solar
        ? window.Solar.fromYmdHms(local.getFullYear(), local.getMonth() + 1, local.getDate(),
            local.getHours(), local.getMinutes(), 0).getLunar()
        : null;
      if (!L) { r = { error: 'lunar-javascript not loaded' }; }
      else {
        var dayGz = L.getDayInGanZhi(), hourGz = L.getTimeInGanZhi();
        var monGz = '', yeaGz = '';
        try { monGz = L.getMonthInGanZhiExact(); } catch (e4) { try { monGz = L.getMonthInGanZhi(); } catch (e5) { monGz = ''; } }
        try { yeaGz = L.getYearInGanZhiExact(); }  catch (e6) { try { yeaGz = L.getYearInGanZhi(); }  catch (e7) { yeaGz = ''; } }
        if (tstP) { dayGz = tstP.day; hourGz = tstP.hour; monGz = tstP.month; yeaGz = tstP.year; }
        // Season = the solar term in force at this instant (Beijing-naive instant = jieqi frame)
        var seasonCn = '';
        try {
          var Ls = bjDate ? window.Solar.fromYmdHms(bjDate.getFullYear(), bjDate.getMonth() + 1, bjDate.getDate(), bjDate.getHours(), bjDate.getMinutes(), 0).getLunar() : L;
          var pj = Ls.getPrevJieQi(false); seasonCn = pj ? pj.getName() : '';
        } catch (eS) { seasonCn = ''; }
        r = API.buildChartFromPrimitives(dayGz.charAt(0), dayGz.charAt(1),
                                         hourGz.charAt(1), mg, hourGz.charAt(0));
        if (r && !r.error) {
          r.monthGeneral = mg;
          var _JQ = { '立春':'Spring Begins','雨水':'Rain Water','惊蛰':'Insects Awaken','驚蟄':'Insects Awaken','春分':'Spring Equinox','清明':'Clear and Bright','谷雨':'Grain Rain','穀雨':'Grain Rain',
                      '立夏':'Summer Begins','小满':'Grain Buds','小滿':'Grain Buds','芒种':'Grain in Ear','芒種':'Grain in Ear','夏至':'Summer Solstice','小暑':'Minor Heat','大暑':'Major Heat',
                      '立秋':'Autumn Begins','处暑':'End of Heat','處暑':'End of Heat','白露':'White Dew','秋分':'Autumn Equinox','寒露':'Cold Dew','霜降':'Frost Falls',
                      '立冬':'Winter Begins','小雪':'Minor Snow','大雪':'Major Snow','冬至':'Winter Solstice','小寒':'Minor Cold','大寒':'Major Cold',
                      'DONG_ZHI':'Winter Solstice','XIAO_HAN':'Minor Cold','DA_HAN':'Major Cold','LI_CHUN':'Spring Begins','YU_SHUI':'Rain Water','JING_ZHE':'Insects Awaken','DA_XUE':'Major Snow' };
          r.season = _JQ[seasonCn] || seasonCn;
          r.source = { dayPillar: dayGz, hourPillar: hourGz, monthPillar: monGz, yearPillar: yeaGz };
          // Gods and Devils: same spirit list as the annual chart, keyed on THIS
          // day pillar. Heaven/Month Virtue from the month BRANCH 月支 (Edu, s.27).
          try {
            r.spirits = (FSAPI && typeof FSAPI.spiritsForChart === 'function')
              ? FSAPI.spiritsForChart(r, monGz ? monGz.charAt(1) : null) : null;
          } catch (e8) { r.spirits = null; }
        }
      }
    }
  } catch (e) { r = { error: e.message }; }
  if (!r || r.error){
    out.innerHTML = '<div style="color:#c0392b;font-size:12px;">\u26a0 ' + ((r && r.error) || 'chart failed') + '</div>'; return;
  }
  out.innerHTML = dlrChartHtml(r, d, hi, lon);
}

// ── naming tables for the readable (English) chart ────────────────────────────
var _DLR_STEM = {
  '\u7532': ['Jia', '+Wood'],  '\u4e59': ['Yi', '-Wood'],
  '\u4e19': ['Bing', '+Fire'], '\u4e01': ['Ding', '-Fire'],
  '\u620a': ['Wu', '+Earth'],  '\u5df1': ['Ji', '-Earth'],
  '\u5e9a': ['Geng', '+Metal'],'\u8f9b': ['Xin', '-Metal'],
  '\u58ec': ['Ren', '+Water'], '\u7678': ['Gui', '-Water']
};
var _DLR_BRINFO = {
  '\u5b50': ['Zi', 'Rat', '+Water'],   '\u4e11': ['Chou', 'Ox', '-Earth'],
  '\u5bc5': ['Yin', 'Tiger', '+Wood'], '\u536f': ['Mao', 'Rabbit', '-Wood'],
  '\u8fb0': ['Chen', 'Dragon', '+Earth'], '\u5df3': ['Si', 'Snake', '-Fire'],
  '\u5348': ['Wu', 'Horse', '+Fire'],  '\u672a': ['Wei', 'Goat', '-Earth'],
  '\u7533': ['Shen', 'Monkey', '+Metal'], '\u9149': ['You', 'Rooster', '-Metal'],
  '\u620c': ['Xu', 'Dog', '+Earth'],   '\u4ea5': ['Hai', 'Pig', '-Water']
};
// The twelve generals in their fixed order, with the stem each one carries —
// that stem is what makes the general Yang or Yin.
var _DLR_GEN_YY = {
  '\u8cb4\u4eba': ['Nobleman', '\u5df1', 'Yin'],
  '\u87a3\u86c7': ['Flying Snake', '\u4e01', 'Yin'],
  '\u6731\u96c0': ['Red Bird', '\u4e19', 'Yang'],
  '\u516d\u5408': ['Six Harmonies', '\u4e59', 'Yin'],
  '\u52fe\u9673': ['Polaris', '\u620a', 'Yang'],
  '\u9752\u9f8d': ['Green Dragon', '\u7532', 'Yang'],
  '\u5929\u7a7a': ['Empty Sky', '\u620a', 'Yang'],
  '\u767d\u864e': ['White Tiger', '\u5e9a', 'Yang'],
  '\u592a\u5e38': ['Supreme Norm', '\u5df1', 'Yin'],
  '\u7384\u6b66': ['Black Warrior', '\u7678', 'Yin'],
  '\u592a\u9670': ['Moon', '\u8f9b', 'Yin'],
  '\u5929\u540e': ['Heaven Queen', '\u58ec', 'Yang']
};
var _DLR_GEN_ORDER = ['\u8cb4\u4eba','\u87a3\u86c7','\u6731\u96c0','\u516d\u5408','\u52fe\u9673','\u9752\u9f8d',
                      '\u5929\u7a7a','\u767d\u864e','\u592a\u5e38','\u7384\u6b66','\u592a\u9670','\u5929\u540e'];

// Same visual language as the QMDJ chart: dark-green frame, white cells.
function dlrChartHtml(r, dateIso, hourIdx, lon){
  var G = '#0d5e2c';
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>]/g, function(c){
    return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;' })[c]; }); }
  function stemTxt(s){ var v = _DLR_STEM[s]; return v ? (v[0] + ' ' + v[1]) : ''; }
  function brTxt(b){ var v = _DLR_BRINFO[b]; return v ? (v[0] + ' ' + v[1] + ' ' + v[2]) : ''; }
  function brShort(b){ var v = _DLR_BRINFO[b]; return v ? (v[0] + ' ' + v[1]) : ''; }
  function brElem(b){ var v = _DLR_BRINFO[b]; return v ? v[2] : ''; }
  function genTxt(g){ return g ? (g.cn + ' ' + g.en) : '\u2014'; }
  function relTxt(x){ return (x && x.relation) ? x.relation.en : '\u2014'; }

  var src = r.source || {};
  var TH = 'font:600 10px system-ui;color:#fff;background:' + G + ';padding:3px 4px;text-align:left;';
  var TD = 'font:11px system-ui;color:#333;padding:3px 4px;border-bottom:1px solid #e2e8e2;';
  function sect(t){ return '<div style="font:700 11px system-ui;color:' + G
    + ';margin:12px 0 4px;letter-spacing:.4px;text-transform:uppercase;">' + t + '</div>'; }

  var head = '<div style="text-align:center;font:600 13px system-ui;color:' + G + ';margin-bottom:2px;">'
    + '\u5927\u516d\u58ec \u00b7 Da Liu Ren</div>'
    + '<div style="text-align:center;font:11px system-ui;color:#555;margin-bottom:8px;">'
    + esc(dateIso) + ' \u00b7 ' + esc(_DLR_HOURS[hourIdx]) + ' \u00b7 '
    + esc(_DLR_BR[hourIdx]) + ' ' + esc(_DLR_PY[hourIdx]) + ' hour'
    + '<br>\u6708\u5c07 month general ' + esc(r.monthGeneral || '') + ' '
    + esc(brShort(r.monthGeneral)) + ' \u00b7 longitude ' + lon + '\u00b0'
    + ' \u00b7 ' + esc((r.generals && r.generals.dayNight) || '') + '</div>';

  // ── the four pillars: hour · day · month · year ──
  var pill = [['Hour', src.hourPillar], ['Day', src.dayPillar],
              ['Month', src.monthPillar], ['Year', src.yearPillar]];
  var pillHtml = '<div style="display:flex;gap:4px;justify-content:center;">';
  pill.forEach(function (x){
    var gz = x[1] || '', s = gz.charAt(0), b = gz.charAt(1);
    pillHtml += '<div style="flex:1;border:1px solid ' + G + ';border-radius:6px;padding:4px 2px;text-align:center;background:#fff;">'
      + '<div style="font:600 9px system-ui;color:#888;text-transform:uppercase;">' + x[0] + '</div>'
      + '<div style="font:700 17px serif;color:' + G + ';line-height:1.1;">' + esc(s) + '</div>'
      + '<div style="font:9px system-ui;color:#555;">' + esc(stemTxt(s)) + '</div>'
      + '<div style="height:1px;background:#e2e8e2;margin:3px 4px;"></div>'
      + '<div style="font:700 17px serif;color:#7a5a2a;line-height:1.1;">' + esc(b) + '</div>'
      + '<div style="font:9px system-ui;color:#555;">' + esc(brShort(b)) + '</div>'
      + '<div style="font:9px system-ui;color:#555;">' + esc(brElem(b)) + '</div>'
      + '</div>';
  });
  pillHtml += '</div>';

  // ── Session 32 (Edu): Three Messages / Four Readings / Plate drawn like the reference
  //    chart: short English general names, relation, the 旬 stem hidden in each branch,
  //    four readings in columns 4th→1st, the 12 palaces as a ring with Season / Month
  //    General / Day Void in the centre, each palace numbered from the DAY branch (= 1).
  var GEN_EN = { '貴人':'Nobleman','螣蛇':'Snake','朱雀':'Bird','六合':'Harmony','勾陳':'Polaris','青龍':'Dragon',
                 '天空':'EmptySky','白虎':'Tiger','太常':'Norm','玄武':'Warrior','太陰':'Moon','天后':'Queen' };
  function gShort(g){ return g ? (GEN_EN[g.cn] || g.en || g.cn || '') : ''; }
  var BR12 = '子丑寅卯辰巳午未申酉戌亥', ST10 = '甲乙丙丁戊己庚辛壬癸';
  var STPY = ['Jia','Yi','Bing','Ding','Wu','Ji','Geng','Xin','Ren','Gui'];
  var BRPY = ['Zi','Chou','Yin','Mao','Chen','Si','Wu','Wei','Shen','You','Xu','Hai'];
  function brPy(b){ var i = BR12.indexOf(b); return i < 0 ? '' : (BRPY[i] + ' ' + b); }
  var dGz = src.dayPillar || '', dS = ST10.indexOf(dGz.charAt(0)), dB = BR12.indexOf(dGz.charAt(1));
  var xunHead = (dS >= 0 && dB >= 0) ? ((dB - dS + 12) % 12) : -1;     // branch of 甲 in this 旬
  function xunStem(b){ var i = BR12.indexOf(b); if (i < 0 || xunHead < 0) return ''; var k = (i - xunHead + 12) % 12; return k < 10 ? (STPY[k] + ' ' + ST10[k]) : ''; }
  var voids = (xunHead >= 0) ? [BR12[(xunHead + 10) % 12], BR12[(xunHead + 11) % 12]] : [];
  var METH = { '元首':'Controlling: Head of State', '重審':'Controlling: Re-examination', '比用':'Comparing',
               '涉害':'Wading through Harm', '蒿矢':'Remote: Arrow', '彈射':'Remote: Shooting', '昴星':'Pleiades',
               '別責':'Separate Duty', '八專':'Eight Specials', '伏吟':'Hidden Chant (Fu Yin)', '返吟':'Return Chant (Fan Yin)' };
  var mRaw = (r.transmission && r.transmission.method) || '';
  var MANC = { '元首':'yuanshou','重審':'chongshen','比用':'biyong','涉害':'shehai','蒿矢':'yaoke','彈射':'yaoke','昴星':'maoxing',
               '別責':'biezhe','八專':'bazhuan','伏吟':'fuyin','返吟':'fanyin' };
  var mParts = mRaw.split(/[·・]/).map(function (x){ return x.trim(); }).filter(Boolean);
  var mAnchor = MANC[mParts[mParts.length - 1]] || MANC[mParts[0]] || '';
  var mTxt = mRaw.split(/[·・]/).map(function (x){ x = x.trim(); return METH[x] || x; }).filter(Boolean).join(' · ');
  var HB = '#353b45', TEAL = '#17a2b8', GOLD = '#fdc010', LG = '#f5f6f8';
  var cellC = 'border:2px solid #fff;background:' + LG + ';text-align:center;padding:4px 4px;font:500 16px system-ui;color:#222;line-height:1.35;';
  var dim = 'color:#888;font-weight:400;';
  var bold = 'font-weight:600;color:#111;';
  var head2 = function (txt){ return '<div style="background:' + HB + ';color:#fff;text-align:center;font:600 15px system-ui;padding:7px;margin-top:12px;">' + txt + '</div>'; };

  var t = (r.transmission && r.transmission.threeDetailed) || null;
  var three = '';
  if (t){
    three = head2('Three Messages') + '<table style="border-collapse:collapse;width:100%;table-layout:fixed;">';
    [['Initial<br>Message', t.chu], ['Middle<br>Message', t.zhong], ['Final<br>Message', t.mo]].forEach(function (x){
      var v = x[1] || {};
      three += '<tr><td style="' + cellC + 'background:' + TEAL + ';color:#fff;font-style:italic;">' + x[0] + '</td>'
        + '<td style="' + cellC + '"><div style="' + dim + '">' + esc(gShort(v.general)) + '</div><div style="' + bold + '">' + esc(relTxt(v)) + '</div></td>'
        + '<td style="' + cellC + '"><div style="' + dim + '">' + esc(xunStem(v.branch)) + '&nbsp;</div><div style="' + bold + '">' + esc(brPy(v.branch))
        + (voids.indexOf(v.branch) >= 0 ? ' <span style="color:#c62828;">空</span>' : '') + '</div></td></tr>';
    });
    three += '</table>';
  }

  var four = '';
  if (r.fourLessons && r.fourLessons.length){
    var L4 = r.fourLessons.slice(0, 4).reverse();               // 4th, 3rd, 2nd, 1st
    var lbl = ['4th', '3rd Ke', '2nd', '1st'];
    var yc = cellC + 'background:' + GOLD + ';color:#555;';
    var cellB = cellC + 'font-weight:600;color:#111;';      // data rows in bold, like the reference
    var row = function (f, style){ return '<tr>' + L4.map(function (Ls, i){ return '<td style="' + (style || cellB) + '">' + f(Ls, i) + '</td>'; }).join('') + '</tr>'; };
    four = head2('Four Readings') + '<table style="border-collapse:collapse;width:100%;table-layout:fixed;">'
      + row(function (Ls){ return esc(gShort((Ls.top || {}).general)); }, yc)
      + row(function (Ls){ return esc(relTxt(Ls.top || {})); })
      + row(function (Ls){ var b = (Ls.top || {}).branch; return esc(brPy(b)) + (voids.indexOf(b) >= 0 ? ' <span style="color:#c62828;">空</span>' : ''); })
      // earth row: the 1st reading stands on the DAY STEM (shown as the stem, as in the reference chart)
      + row(function (Ls, i){ if (i === 3 && dS >= 0) return esc(STPY[dS] + ' ' + ST10[dS]); var b = Ls.bottom || ''; var si = ST10.indexOf(b); return esc(si >= 0 ? (STPY[si] + ' ' + b) : brPy(b)); })
      + row(function (Ls, i){ return lbl[i]; }, yc)
      + '<tr><td colspan="4" style="' + cellC + 'background:' + GOLD + ';"><a href="guides/dlr-methods.html#' + esc(mAnchor) + '" target="_blank" rel="noopener" style="color:#1565c0;text-decoration:underline;">' + esc(mTxt || mRaw) + '</a></td></tr>'
      + '</table>';
  }

  // the 12 palaces as a ring (earth branch fixed: 巳午未申 on top)
  var POS = { '巳':[0,0], '午':[0,1], '未':[0,2], '申':[0,3], '酉':[1,3], '戌':[2,3], '亥':[3,3], '子':[3,2], '丑':[3,1], '寅':[3,0], '卯':[2,0], '辰':[1,0] };
  var grid = [[null,null,null,null],[null,'C','C',null],[null,'C','C',null],[null,null,null,null]];
  ((r.generals && r.generals.palaces) || []).forEach(function (p){
    var q = POS[p.earth]; if (!q) return;
    var n = (dB >= 0) ? ((BR12.indexOf(p.earth) - dB + 12) % 12) + 1 : '';
    grid[q[0]][q[1]] = '<td style="border:1px solid #999;background:#fff;text-align:center;padding:7px 2px;font:500 16px system-ui;color:#111;line-height:1.75;">'
      + '<div>' + esc(gShort(p.general)) + '</div><div>' + esc(brPy(p.heaven)) + '</div>'
      + '<div>' + esc(brPy(p.earth)) + ' ' + n + '</div></td>';
  });
  var cen = '<td colspan="2" rowspan="2" style="border:1px solid #999;padding:0;background:#fff;vertical-align:top;">'
    + [['Season', r.season || '—'], ['Month General', brPy(r.monthGeneral)], ['Day Void', voids.map(brPy).join(' - ')]].map(function (x){
        return '<div style="background:' + TEAL + ';color:#fff;text-align:center;font:15px system-ui;padding:5px;">' + x[0] + '</div>'
             + '<div style="text-align:center;font:15px system-ui;padding:6px;">' + esc(x[1]) + '</div>'; }).join('') + '</td>';
  var tbl = '<table style="border-collapse:collapse;width:100%;table-layout:fixed;margin-top:12px;">';
  for (var gi = 0; gi < 4; gi++){
    tbl += '<tr>';
    for (var gj = 0; gj < 4; gj++){
      var cv = grid[gi][gj];
      if (cv === 'C'){ if (gi === 1 && gj === 1) tbl += cen; continue; }
      tbl += cv || '<td style="border:1px solid #999;"></td>';
    }
    tbl += '</tr>';
  }
  tbl += '</table><div style="text-align:center;font:10px system-ui;color:#888;margin-top:4px;">each palace: general · heaven branch · earth branch + number (day branch = 1)</div>';

  // ── the twelve Heaven Generals ──
  var byCn = {};
  ((r.generals && r.generals.palaces) || []).forEach(function (p){
    if (p.general && p.general.cn) byCn[p.general.cn] = p;
  });
  var gens = sect('12 Heaven Generals \u5341\u4e8c\u5929\u5c07')
    + '<table style="border-collapse:collapse;width:100%;">'
    + '<tr><th style="' + TH + '">General</th><th style="' + TH + '">Yang/Yin</th>'
    + '<th style="' + TH + '">Heaven</th><th style="' + TH + '">Earth</th></tr>';
  _DLR_GEN_ORDER.forEach(function (cn){
    var meta = _DLR_GEN_YY[cn] || ['', '', ''], p = byCn[cn] || {};
    var yy = meta[2];
    gens += '<tr><td style="' + TD + '"><b style="color:' + G + ';">' + esc(cn) + '</b> ' + esc(meta[0]) + '</td>'
      + '<td style="' + TD + 'color:' + (yy === 'Yang' ? '#b7791f' : '#4a148c') + ';">' + esc(yy)
      + ' <span style="color:#999;">' + esc(meta[1]) + '</span></td>'
      + '<td style="' + TD + '"><b style="font:700 13px serif;">' + esc(p.heaven || '\u2014') + '</b> '
      + esc(brShort(p.heaven)) + '</td>'
      + '<td style="' + TD + '"><b style="font:700 13px serif;color:#7a5a2a;">' + esc(p.earth || '\u2014') + '</b></td></tr>';
  });
  gens += '</table>';

  // ── Gods and Devils ──
  var gd = '';
  if (r.spirits && r.spirits.length){
    gd = sect('Gods and Devils')
      + '<table style="border-collapse:collapse;width:100%;">'
      + '<tr><th style="' + TH + '">\u5929\u76e4 \u00b7 sector</th>'
      + '<th style="' + TH + '">Spirits</th></tr>';
    r.spirits.forEach(function (s){
      var dot = '';
      if (s.net === 'green')        dot = '<span style="color:#2e7d32;">\u25cf</span> ';
      else if (s.net === 'red')     dot = '<span style="color:#c62828;">\u25cf</span> ';
      else if (s.net === 'green_hollow') dot = '<span style="color:#2e7d32;">\u25cb</span> ';
      var list = [];
      s.greens.forEach(function (g){ list.push('<span style="color:#2e7d32;">\u25cf ' + esc(g) + '</span>'); });
      s.reds.forEach(function (g){ list.push('<span style="color:#c62828;">\u25cf ' + esc(g) + '</span>'); });
      s.context.forEach(function (g){ list.push('<span style="color:#777;">' + esc(g) + '</span>'); });
      gd += '<tr><td style="' + TD + 'white-space:nowrap;">' + dot
        + '<b style="font:700 14px serif;color:' + G + ';">' + esc(s.heaven) + '</b> '
        + esc(brShort(s.heaven))
        + '<div style="font:9px system-ui;color:#7a5a2a;">over ' + esc(s.earth) + ' '
        + esc((_DLR_BRINFO[s.earth] || [''])[0]) + '</div></td>'
        + '<td style="' + TD + '">' + (list.length ? list.join(' \u00b7 ') : '<span style="color:#bbb;">\u2014</span>') + '</td></tr>';
    });
    gd += '</table>'
      + '<div style="font:10px system-ui;color:#888;margin-top:3px;">'
      + '\u25cf green = favourable \u00b7 \u25cf red = unfavourable \u00b7 \u25cb hollow = a green sharing the sector with a red.'
      + '<br>Big branch = \u5929\u76e4 tianpan \u2014 the general and the spirits are read on it.'
      + '<br>\u201cover \u2026\u201d = \u5730\u76e4 dipan, the sector it lands on.'
      + '<br>Heaven Virtue and Month Virtue are read from the month branch \u6708\u652f '
      + esc(String(src.monthPillar || '').charAt(1)) + '.</div>';
  }

  return head + pillHtml + three + four + tbl + gens + gd;
}

function openQmdjChartPanel(){
  var ov = document.getElementById('qmdj-tool-overlay');
  if(ov){ ov.style.display = 'flex'; _qmdjChartPopulateHours(true); return; }
  ov = document.createElement('div');
  ov.id = 'qmdj-tool-overlay';
  ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(20,8,30,.55);display:flex;align-items:flex-start;justify-content:center;padding:20px;overflow:auto;';
  ov.addEventListener('click', function(e){ if(e.target === ov) ov.style.display = 'none'; });
  var today = new Date().toISOString().slice(0,10);
  ov.innerHTML =
      '<div style="background:#fff;border-radius:12px;max-width:780px;width:100%;padding:16px;box-shadow:0 12px 44px rgba(0,0,0,.32);">'
    +   '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">'
    +     '<div style="font-size:16px;font-weight:bold;color:#5e35b1;">\ud83c\udfb2 QMDJ Chart</div>'
    +     '<div id="qmdj-tool-bazi" style="margin-left:auto;margin-right:12px;"></div>'
    +     '<button onclick="document.getElementById(\'qmdj-tool-overlay\').style.display=\'none\'" style="background:none;border:none;font-size:20px;cursor:pointer;color:#888;line-height:1;">\u2715</button>'
    +   '</div>'
    +   '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:8px;">'
    +     '<div><label style="font-size:11px;color:#666;display:block;margin-bottom:2px;">Date</label>'
    +       '<input type="date" id="qmdj-tool-date" value="' + today + '" onchange="_qmdjChartPopulateHours()" style="padding:6px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;"></div>'
    +     '<div><label style="font-size:11px;color:#666;display:block;margin-bottom:2px;">Hour \u6642\u8fb0</label>'
    +       '<select id="qmdj-tool-hour" style="padding:6px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;"></select></div>'
    +     '<div><label style="font-size:11px;color:#666;display:block;margin-bottom:2px;">Chart</label>'
    +       '<label style="font-size:13px;margin-right:10px;cursor:pointer;"><input type="radio" name="qmdj-tool-mode" value="flying"> Flying \u98db\u76e4</label>'
    +       '<label style="font-size:13px;cursor:pointer;"><input type="radio" name="qmdj-tool-mode" value="rotating" checked> Rotating \u8f49\u76e4</label></div>'
    +     '<button onclick="qmdjChartShow()" style="background:#5e35b1;color:#fff;border:none;border-radius:6px;padding:8px 18px;font-weight:bold;cursor:pointer;font-size:13px;">Show chart</button>'
    +   '</div>'
    +   '<div style="border-top:1px dashed #d1c4e9;padding-top:8px;margin-bottom:8px;">'
    +     '<label style="font-size:13px;cursor:pointer;font-weight:bold;color:#4527a0;">'
    +       '<input type="checkbox" id="qmdj-tool-manual" onchange="_qmdjManualToggle()"> Set J\u00fa / day / hour by hand</label>'
    +     '<div style="font-size:11px;color:#888;margin:2px 0 6px;">Ignores the date above and draws the chart you ask for \u2014 both Flying and Rotating.</div>'
    +     '<div id="qmdj-tool-manual-row" style="display:none;gap:12px;flex-wrap:wrap;align-items:flex-end;">'
    +       '<div><label style="font-size:11px;color:#666;display:block;margin-bottom:2px;">J\u00fa \u5c40</label>'
    +         '<select id="qmdj-man-ju" style="padding:6px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;"></select></div>'
    +       '<div><label style="font-size:11px;color:#666;display:block;margin-bottom:2px;">Day stem \u65e5\u5e72</label>'
    +         '<select id="qmdj-man-day" onchange="_qmdjManualHours()" style="padding:6px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;"></select></div>'
    +       '<div><label style="font-size:11px;color:#666;display:block;margin-bottom:2px;">Hour \u6642\u8fb0</label>'
    +         '<select id="qmdj-man-hour" style="padding:6px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;"></select></div>'
    +     '</div>'
    +   '</div>'
    +   '<div style="font-size:11px;color:#888;font-style:italic;margin-bottom:10px;">Rotating \u8f49\u76e4 = human directional actions &amp; divination. Flying \u98db\u76e4 = Feng Shui stimulators. South is at the top.</div>'
    +   '<div id="qmdj-tool-chart"></div>'
    // Session 28 (Edu): step one Chinese hour at a time without opening the hour menu.
    // Placed UNDER the chart so it stays reachable however tall the chart grows.
    +   '<div style="display:flex;justify-content:center;align-items:center;gap:14px;margin-top:10px;">'
    +     '<button onclick="qmdjChartStep(-1)" title="Previous Chinese hour"'
    +       ' style="background:#ede7f6;color:#4527a0;border:1px solid #b39ddb;border-radius:6px;'
    +              'padding:6px 16px;font-size:16px;font-weight:bold;cursor:pointer;line-height:1;">\u25c0</button>'
    +     '<span style="font-size:11px;color:#888;">1 \u6642\u8fb0</span>'
    +     '<button onclick="qmdjChartStep(1)" title="Next Chinese hour"'
    +       ' style="background:#ede7f6;color:#4527a0;border:1px solid #b39ddb;border-radius:6px;'
    +              'padding:6px 16px;font-size:16px;font-weight:bold;cursor:pointer;line-height:1;">\u25b6</button>'
    +   '</div>'
    + '</div>';
  document.body.appendChild(ov);
  _qmdjChartPopulateHours(true);
  try { qmdjChartShow(); } catch(e){}   // show "now" immediately
}
function _injectQmdjChartLauncher(){
  try {
    if(document.getElementById('qmdj-tool-launcher')) return;
    var b = document.createElement('button');
    b.id = 'qmdj-tool-launcher';
    b.type = 'button';
    b.title = 'QMDJ Chart (Rotating / Flying)';
    b.textContent = '\ud83c\udfb2';   // 🎲 — distinct from the 🧭 directional compass and the 🌀 water/Qimen spiral
    // Session 26 (Edu): the floating dice is gone — the chart tool is a Views entry now.
    // The button itself stays (hidden) so everything that opens it keeps working.
    b.onclick = openQmdjChartPanel;
    // Circular FAB sitting right beside the compass FAB (compass is at left:14, width 46).
    b.style.cssText = 'position:fixed;left:70px;bottom:14px;z-index:99994;width:46px;height:46px;border:0;border-radius:50%;background:#5e35b1;color:#fff;font-size:21px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.3);';
    // Session 26 (Edu): the floating dice is gone — the chart tool is a Views entry.
    // Hidden AFTER cssText, which would otherwise wipe the rule. Kept in the DOM so
    // anything that opens it keeps working.
    b.style.display = 'none';
    document.body.appendChild(b);
  } catch(e){}
}
if(typeof document !== 'undefined'){
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _injectQmdjChartLauncher);
  else _injectQmdjChartLauncher();
}

// ── Internal/External door helpers: Zheng Shen facing + Ling Shen water ──
function fsNearestZhengShen(deg){
  if (!isFinite(deg)) return null;
  var best = null, bestD = 999;
  for (var i = 0; i < FS_SLOTS.length; i++){
    var s = FS_SLOTS[i];
    if (!fsIsZhengShen(s.yun)) continue;
    var d = fsAngularDist(deg, s.centerDeg);
    if (d < bestD){ bestD = d; best = s; }
  }
  return best;
}
// Nearest Ling Shen (零神) slot to a degree — mirror of fsNearestZhengShen,
// used to suggest a better fountain/water position.
function fsNearestLingShen(deg){
  if (!isFinite(deg)) return null;
  var best = null, bestD = 999;
  for (var i = 0; i < FS_SLOTS.length; i++){
    var s = FS_SLOTS[i];
    if (!fsIsLingShen(s.yun)) continue;
    var d = fsAngularDist(deg, s.centerDeg);
    if (d < bestD){ bestD = d; best = s; }
  }
  return best;
}

// Zheng Shen / Ling Shen verdict for one setting degree.
//   role 'ZS' → a facing (door facing) must sit on a 正神 slot
//   role 'LS' → water / fountain must sit on a 零神 slot
// Returns null when the degree is unusable, else {ok, role, slot, better}.
function fsSettingZsLsCheck(deg, role){
  try {
    if (!isFinite(deg)) return null;
    var slot = (typeof fsSlotForDeg === 'function') ? fsSlotForDeg(deg) : null;
    if (!slot) return null;
    var ok = (role === 'LS') ? fsIsLingShen(slot.yun) : fsIsZhengShen(slot.yun);
    var better = null;
    if (!ok) better = (role === 'LS') ? fsNearestLingShen(deg) : fsNearestZhengShen(deg);
    return { ok: ok, role: role, slot: slot, better: better };
  } catch(e){ return null; }
}

// Open the satellite "measure facing" tool and write the MAGNETIC facing into targetId.
function fsFacingFromMap(targetId){
  try {
    if (typeof XKDGFacingMap === 'undefined'){ alert('facing-map.js not loaded — add it (and Leaflet) in index.html.'); return; }
    // Use the ACTIVE house's address (the tool geocodes it). Houses store an
    // address string, not coordinates, so we hand the address to the map.
    var addr = '';
    try { if (window._fsLoadedHouse && window._fsLoadedHouse.address) addr = String(window._fsLoadedHouse.address).trim(); } catch(e){}
    if (!addr){
      var e1 = document.getElementById('dir-orig-addr'); if (e1) addr = String(e1.value || '').trim();
    }
    var lat = NaN, lng = NaN;
    if (!addr){
      // No address at all → at least open near the last GPS fix so the map isn't blank.
      try { var gps = JSON.parse(localStorage.getItem('xkdg_gps') || 'null'); if (gps && isFinite(gps.lat)){ lat = gps.lat; lng = gps.lng; } } catch(e){}
    }
    XKDGFacingMap.open({
      lat: lat, lng: lng, address: addr, target: targetId,
      onResult: function(deg){
        var inp = document.getElementById(targetId);
        if (!inp) return;
        inp.value = (Math.round(deg * 10) / 10).toFixed(1);
        inp.dispatchEvent(new Event('input',  { bubbles: true }));   // → fsRedraw()
        inp.dispatchEvent(new Event('change', { bubbles: true }));   // → fsCheckFacingZS() for the door field
      }
    });
  } catch(e){ alert('Map facing error: ' + e.message); }
}
function fsCheckFacingZS(){
  try {
    var el = document.getElementById('fs-facing');
    var v = parseFloat((el || {}).value);
    if (!isFinite(v)) return;
    var slot = fsSlotForDeg(v);
    if (slot && fsIsZhengShen(slot.yun)) return;            // OK — it's Zheng Shen
    var near = fsNearestZhengShen(v);
    var msg = '\u26A0 This Door Facing (' + v.toFixed(1) + '\u00B0) is NOT on a \u6B63\u795E Zheng Shen hexagram'
            + (slot ? ' (hex ' + slot.hexNum + ', yun ' + slot.yun + ').' : '.');
    if (near){
      msg += '\n\nNearest \u6B63\u795E facing: ' + near.centerDeg.toFixed(1) + '\u00B0 (hex ' + near.hexNum + ', yun ' + near.yun + ').'
           + '\n\nPress OK to use it, or Cancel to keep your value.';
      if (confirm(msg)){
        el.value = near.centerDeg.toFixed(2);
        if (typeof fsRedraw === 'function') fsRedraw();
      }
    } else { alert(msg); }
  } catch(e){ console.warn('fsCheckFacingZS', e); }
}
function fsCheckWaterLS(){
  try {
    var v = parseFloat((document.getElementById('fs-water') || {}).value);
    if (!isFinite(v)) return;
    var slot = fsSlotForDeg(v);
    if (slot && fsIsLingShen(slot.yun)) return;             // OK — it's Ling Shen
    alert('\u26A0 This Water position (' + v.toFixed(1) + '\u00B0) is NOT on a \u96F6\u795E Ling Shen hexagram'
        + (slot ? ' (hex ' + slot.hexNum + ', yun ' + slot.yun + ').' : '.')
        + '\n\nUse \uD83D\uDCA1 Suggest to get the closest favorable \u96F6\u795E Water.');
  } catch(e){ console.warn('fsCheckWaterLS', e); }
}
function fsGenWaterSaveToHouse(){
  try {
    var ref = (typeof _fsSettingRef === 'function') ? _fsSettingRef() : null;
    if (!ref){ alert('Load a person and a saved house first — settings are stored inside the active house.'); return; }
    var pal = (document.getElementById('fs-wateract-dir') || {}).value || '';
    if (!pal){ alert('Select a Palace first.'); return; }
    var name = prompt('Name for this water feature (e.g. "Aquarium ' + pal + '"):', 'Water ' + pal);
    if (!name || !name.trim()) return;
    if (!ref.floor.settings.water) ref.floor.settings.water = [];
    ref.floor.settings.water.push({ name: name.trim(), kind: 'general', palace: pal, ts: Date.now() });
    _fsHousesSave(ref.all);
    if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
    alert('Saved "' + name.trim() + '" (palace ' + pal + ') to the house.');
  } catch(e){ console.warn('fsGenWaterSaveToHouse', e); alert('Save failed.'); }
}

// ── Saved settings (Water/Bed/Desk) — view / edit / scan / remove from the card ──
// Toggle the inline view-edit panel under a saved setting chip.
// Door details / aquarium list on the house card open from the ☰ menu (s.32).
function fsToggleDoorDetail(hi, di){ fsToggleEl('fs-dd-' + hi + '-' + di); }
function fsToggleEl(id){
  var el = document.getElementById(id); if (!el) return;
  var open = (!el.style.display || el.style.display === 'none');
  el.style.display = open ? 'block' : 'none';
  if (open) try { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch(e){}
}
function fsToggleSavedEdit(hi, zone, idx){
  try {
    var el = document.getElementById('fs-set-edit-' + hi + '-' + zone + '-' + idx);
    if (!el) return;
    var opening = (!el.style.display || el.style.display === 'none');
    el.style.display = opening ? 'block' : 'none';
    // Session 24: opening a saved setting highlights it on the luopan (bigger icon
    // + ring), so you can see WHERE it sits instead of only reading its name.
    window._fsHighlightSaved = opening ? { zone: zone, idx: idx } : null;
    if (typeof fsRedraw === 'function') fsRedraw();
  } catch(e){ console.warn('fsToggleSavedEdit', e); }
}

// Persist edits (name, and palace for a general water feature) made inline.
function fsSaveSavedSetting(personName, hi, zone, idx){
  try {
    var all = _fsHousesLoad();
    var houses = all[personName] || [];
    var house = houses[hi]; if (!house) return;
    var floor = _fsActiveFloor(house);
    var arr = (floor.settings && floor.settings[zone]) || [];
    var s = arr[idx]; if (!s) return;
    var nameEl = document.getElementById('fs-setname-' + hi + '-' + zone + '-' + idx);
    if (nameEl && nameEl.value.trim()) s.name = nameEl.value.trim();
    var palEl = document.getElementById('fs-setpal-' + hi + '-' + zone + '-' + idx);
    if (palEl && palEl.value) s.palace = palEl.value;
    _fsHousesSave(all);
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
    if (typeof fsRenderOperativeActivate === 'function') fsRenderOperativeActivate();
  } catch(e){ console.warn('fsSaveSavedSetting', e); }
}

// Jump from a saved setting straight to its ⚡ Operative activation (house + task
// pre-selected) AND auto-start the SCAN. No need to re-enter "Add Water".
function fsActivateSavedSetting(personName, hi, zone, idx){
  try {
    if (typeof _fsActiveHouseSet === 'function') _fsActiveHouseSet(personName, hi);
    if (typeof fsLoadHouse === 'function') fsLoadHouse(personName, hi);   // load chart so the target star can be derived
    window._fsOpTaskKey = zone + '|' + idx;
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
    if (typeof fsRenderOperativeActivate === 'function') fsRenderOperativeActivate();  // derives window._fsOpStar from the placement
    var box = document.getElementById('fs-op-activate');
    if (box) box.scrollIntoView({ behavior:'smooth', block:'center' });
    // Auto-start the scan once the render has settled and QFS is ready.
    setTimeout(function(){
      try {
        window._fsOpTaskKey = zone + '|' + idx;          // re-assert in case a re-render reset it
        if (typeof fsOpScan === 'function') fsOpScan();
      } catch(e){ console.warn('fsActivateSavedSetting/auto-scan', e); }
    }, 220);
  } catch(e){ console.warn('fsActivateSavedSetting', e); }
}

// Open a snapshot-type setting (Water-by-degrees / Bed / Desk) back in its zone
// editor, pre-filled, so its geometry can be modified.
function fsOpenSavedForEdit(personName, hi, zone, idx){
  try {
    if (typeof fsSetActiveHouse === 'function') fsSetActiveHouse(personName, hi);
    if (typeof fsOpenZoneForHouse === 'function') fsOpenZoneForHouse(personName, hi, zone);
    if (typeof fsLoadZoneSetting === 'function') fsLoadZoneSetting(idx);
  } catch(e){ console.warn('fsOpenSavedForEdit', e); }
}

// Remove a saved Water/Bed/Desk setting from a house floor.
function fsDeleteSavedSetting(personName, hi, zone, idx){
  try {
    var all = _fsHousesLoad();
    var houses = all[personName] || [];
    var house = houses[hi]; if (!house) return;
    var floor = _fsActiveFloor(house);
    var arr = (floor.settings && floor.settings[zone]) || [];
    var s = arr[idx]; if (!s) return;
    if (!confirm('Remove saved ' + zone + ' "' + (s.name || '') + '" from this house?')) return;
    arr.splice(idx, 1);
    _fsHousesSave(all);
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
    if (typeof fsRenderOperativeActivate === 'function') fsRenderOperativeActivate();
  } catch(e){ console.warn('fsDeleteSavedSetting', e); }
}

// ── Suggest closest favorable Water position ──
// Searches all 64 hex slots for Water positions that:
//   (1) are Ling Shen (valid),
//   (2) are within FS_WATER_MAX_DEG of facing,
//   (3) have at least one XKDG connection with facing (Hetu/Adding/Pure Qi/Family/Inverse),
//   (4) have an auspicious Pure YY star (Fu Bi, Wu Qu, Tan Lang, or Ju Men).
// Among valid candidates, picks the one closest to the current Water (or facing if none).
function fsSuggestWater(){
  const fIn = parseFloat(document.getElementById('fs-facing').value);
  if (!isFinite(fIn)) { alert('Please set Facing first.'); return; }
  const fSlot = fsSlotForDeg(fIn);
  const fCenter = fSlot.centerDeg;
  const fTri = (typeof fsMountainTrigramTien === 'function') ? fsMountainTrigramTien(fCenter) : null;
  if (!fTri) { alert('Cannot compute Facing trigram.'); return; }

  const curWaterIn = parseFloat(document.getElementById('fs-water').value);
  const refDeg = isFinite(curWaterIn) ? curWaterIn : fCenter; // distance reference

  // Scan all 64 slots
  const candidates = [];
  for (let i = 0; i < FS_SLOTS.length; i++){
    const s = FS_SLOTS[i];
    if (s.hexNum === fSlot.hexNum) continue;
    if (!fsIsLingShen(s.yun)) continue;
    const distFromFacing = fsAngularDist(fCenter, s.centerDeg);
    if (distFromFacing > FS_WATER_MAX_DEG) continue;
    const lbls = fsWaterMatchVsFacing(fSlot, s);
    if (!lbls.length) continue;
    const wTri = fsMountainTrigramTien(s.centerDeg);
    const pyy  = fsPureYYStarInfo(fTri, wTri);
    if (pyy.auspicious !== true) continue;
    candidates.push({
      slot: s,
      distFromCurrent: fsAngularDist(refDeg, s.centerDeg),
      labels: lbls,
      pyy: pyy,
      yy: (typeof fsYinYangMatch === 'function') ? !!fsYinYangMatch(fCenter, s.centerDeg) : false
    });
  }

  if (!candidates.length){
    alert('No favorable Water position found for this Facing.\n\nTry a different Facing or check Ling Shen rules.');
    return;
  }

  // Pure Yin / Pure Yang (facing ↔ water mountain match) counts WHEN AVAILABLE (Edu,
  // session 32): if any candidate has it, those come first; then distance.
  candidates.sort((a, b) => (a.yy !== b.yy ? (a.yy ? -1 : 1) : a.distFromCurrent - b.distFromCurrent));
  const best = candidates[0];

  // Build popup
  var old = document.getElementById('suggest-water-popup');
  if (old) old.remove();
  old = document.getElementById('suggest-water-overlay');
  if (old) old.remove();

  const overlay = document.createElement('div');
  overlay.id = 'suggest-water-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.4);z-index:9998;';

  const div = document.createElement('div');
  div.id = 'suggest-water-popup';
  div.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#fff;border:2px solid #4a9ead;border-radius:10px;padding:16px 20px;max-width:360px;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.3);font-size:13px;';

  const altCount = Math.min(3, candidates.length);
  let altHtml = '';
  if (candidates.length > 1){
    altHtml = '<div style="margin-top:10px;border-top:1px solid #eee;padding-top:8px;font-size:11px;color:#666;"><b>Other options (closest after best):</b><br>';
    for (let i = 1; i < altCount; i++){
      const c = candidates[i];
      altHtml += '<div style="margin:3px 0;">• <b>' + c.slot.centerDeg.toFixed(1) + '°</b> · hex ' + c.slot.hexNum
              + ' · ' + c.pyy.name + ' · ' + c.labels[0] + (c.yy ? ' · ☯ Pure Yin/Yang' : '')
              + ' · dist ' + c.distFromCurrent.toFixed(1) + '°</div>';
    }
    altHtml += '</div>';
  }

  div.innerHTML =
    '<div style="font-weight:bold;color:#4a9ead;font-size:15px;margin-bottom:10px;">💡 Suggested Water</div>'
    + '<div style="margin-bottom:6px;"><b>Position:</b> <span style="color:#4a9ead;font-size:16px;font-weight:bold;">' + best.slot.centerDeg.toFixed(2) + '°</span> (hex ' + best.slot.hexNum + ', qi ' + best.slot.qi + ', yun ' + best.slot.yun + ')</div>'
    + '<div style="margin-bottom:4px;"><b>XKDG:</b> <span style="color:#c0392b;">' + best.labels.join(' · ') + '</span></div>'
    + '<div style="margin-bottom:4px;"><b>Pure YY:</b> <span style="color:#1b5e20;">✓ ' + best.pyy.name + '</span></div>'
    + '<div style="margin-bottom:4px;"><b>☯ Pure Yin/Yang:</b> ' + (best.yy ? '<span style="color:#1b5e20;">✓ facing and water match</span>' : '<span style="color:#888;">— not available for this facing</span>') + '</div>'
    + '<div style="margin-bottom:8px;"><b>Distance from current Water:</b> ' + best.distFromCurrent.toFixed(1) + '°</div>'
    + altHtml
    + '<div style="text-align:right;margin-top:12px;display:flex;gap:8px;justify-content:flex-end;">'
    + '<button onclick="document.getElementById(\'suggest-water-popup\').remove();document.getElementById(\'suggest-water-overlay\').remove();" style="background:#999;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;cursor:pointer;">Cancel</button>'
    + '<button onclick="document.getElementById(\'fs-water\').value=' + best.slot.centerDeg.toFixed(3) + ';fsRedraw();document.getElementById(\'suggest-water-popup\').remove();document.getElementById(\'suggest-water-overlay\').remove();" style="background:#4a9ead;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;font-weight:bold;cursor:pointer;">Apply</button>'
    + '</div>';

  overlay.onclick = function(){ div.remove(); overlay.remove(); };
  document.body.appendChild(overlay);
  document.body.appendChild(div);
}

// Scroll the user back to the Person A (or B) input panel and focus its date
// field so they can complete the setup. Used by the CTA tags in the
// matching-dates table when a person is not yet loaded.
function fsScrollToPerson(which){
  const isB = (which === 'b' || which === 'B');
  const panelId = isB ? 'person-panel-b' : 'person-panel-a';
  const inputId = isB ? 'person-date-b'  : 'person-date';
  const panel = document.getElementById(panelId);
  if (panel) {
    if (panel.style.display === 'none') panel.style.display = '';
    panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const dateInput = document.getElementById(inputId);
    if (dateInput) setTimeout(() => dateInput.focus(), 400);
  } else {
    // Fallback: scroll to top of page if panel id changed
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

// ═══════════════════════════════════════════════════════════════════
//  PURE YIN/YANG FILTER — extension v5 (additive, non-invasive)
//
//  Adds:
//   - "Solo Pure YY" toggle button in the toolbar (default ON):
//     when on, the pairs table shows only pairs that are Pure Yin or
//     Pure Yang (i.e. ☯ rosso). When off, all pairs are visible.
//   - Subtle pink background on Pure Yin/Yang rows so they stand out
//     even when the filter is off.
//
//  No XKDG / feng shui calculation is modified. The pairs table is
//  rendered normally by the original code, then rows that are not
//  Pure Yin/Yang are hidden via CSS display:none.
// ═══════════════════════════════════════════════════════════════════

let FS_FILTER_PURE_YY = true; // default: only Pure YY visible

function fsToggleFilterPureYY(){
  FS_FILTER_PURE_YY = !FS_FILTER_PURE_YY;
  const btn = document.getElementById('fs-filter-pyy-btn');
  if (btn){
    btn.style.background = FS_FILTER_PURE_YY ? '#c0392b' : '#aaa';
    btn.textContent = FS_FILTER_PURE_YY ? '✓ Pure YY' : 'Pure YY';
  }
  fsApplyPureYYFilter();
}

function fsApplyPureYYFilter(){
  const box = document.getElementById('fs-pairs-table');
  if (!box) return;
  const rows = box.querySelectorAll('tbody tr');
  rows.forEach(row => {
    const isPureYY = !!row.querySelector('span[title="Yin/Yang mountain match"]');
    row.style.display = (FS_FILTER_PURE_YY && !isPureYY) ? 'none' : '';
    row.style.backgroundColor = isPureYY ? 'rgba(192, 57, 43, 0.08)' : '';
  });
}

function fsInjectPureYYFilterButton(){
  if (document.getElementById('fs-filter-pyy-btn')) return;
  const periodLbl = document.getElementById('fs-period-lbl');
  if (!periodLbl) return;
  const html =
    '<span style="margin-left:8px;color:#666;">|</span>' +
    '<button id="fs-filter-pyy-btn" onclick="fsToggleFilterPureYY()" ' +
    'style="background:#c0392b;color:#fff;border:none;border-radius:4px;padding:4px 8px;font-size:11px;cursor:pointer;font-weight:bold;" ' +
    'title="Show only Pure Yin/Yang pairs (☯)">✓ Pure YY</button>';
  periodLbl.insertAdjacentHTML('afterend', html);
}

const _fsRenderPairsTableOrig = fsRenderPairsTable;
fsRenderPairsTable = function(){
  _fsRenderPairsTableOrig();
  fsApplyPureYYFilter();
};

const _buildFengShuiViewOrig = buildFengShuiView;
buildFengShuiView = function(){
  _buildFengShuiViewOrig();
  fsInjectPureYYFilterButton();
  fsRenderHouseProfiles();
};

// ═══════════════════════════════════════════════════════════════════
//  HOUSE PROFILES — save/load FS chart per person (multi-house,
//  multi-door, multi-water).  localStorage key: xkdg_houses
//
//  Structure v2:
//  { "PersonName": [ {
//      name, houseFacing, period,
//      doors: [ { name, facing, water } ],   // multiple XKDG porte/facciate
//      waters: [{ name, dir, palace }]        // 🐟 acquari permanenti
//  } ] }
//
//  Migration: old format (facing, xkdgWater at top level) is auto-
//  converted to doors[0] on load.
// ═══════════════════════════════════════════════════════════════════

/** Migrate a single house object from v1 (flat facing/xkdgWater) to v2 (doors[]). */
function _fsHouseMigrate(h){
  if (h.doors) return h;                       // already v2
  var door0 = {
    name: 'Main door',
    facing: h.facing != null ? h.facing : null,
    water:  h.xkdgWater != null ? h.xkdgWater : null
  };
  var migrated = {
    name:        h.name,
    houseFacing: h.houseFacing != null ? h.houseFacing : null,
    period:      h.period != null ? h.period : null,
    doors:       (door0.facing != null || door0.water != null) ? [door0] : [],
    waters:      h.waters || []
  };
  return migrated;
}

function _fsHousesLoad(){
  try {
    var raw = JSON.parse(localStorage.getItem('xkdg_houses') || '{}');
    var dirty = false;
    Object.keys(raw).forEach(function(pn){
      raw[pn] = raw[pn].map(function(h){
        if (!h.floors){
          if (!h.doors){ dirty = true; h = _fsHouseMigrate(h); }
          dirty = true; h = _fsHouseAddFloors(h);
        }
        if (!Array.isArray(h.guests)){ h.guests = []; dirty = true; }   // house guests (extra occupants for scans)
        return h;
      });
    });
    if (dirty) _fsHousesSave(raw);              // persist migration
    return raw;
  } catch(e){ return {}; }
}

/** Migrate a v2 house (flat doors/waters/zones/settings) to v3 (floors[]). */
function _fsHouseAddFloors(h){
  if (h.floors) return h;
  var floor0 = {
    label:    'Floor 1',
    facing:   (h.houseFacing != null ? h.houseFacing : null),
    period:   (h.period != null ? h.period : null),
    doors:    h.doors  || [],
    waters:   h.waters || [],
    settings: h.settings || { water: [], bed: [], desk: [] }
  };
  return {
    name:        h.name,
    sameFacing:  (h.sameFacing != null ? h.sameFacing : true),
    houseFacing: (h.houseFacing != null ? h.houseFacing : null),
    period:      (h.period != null ? h.period : null),
    floors:      [floor0],
    activeFloor: 0,
    guests:      (Array.isArray(h.guests) ? h.guests : []),
    guest:       (h.guest || null),          // preserve legacy occupant #2
    ownerAway:   (h.ownerAway || false)
  };
}

/** The currently-selected floor object of a house (self-healing). */
function _fsActiveFloor(h){
  if (!h) return null;
  if (!h.floors || !h.floors.length){
    h.floors = [{ label: 'Floor 1', facing: (h.houseFacing != null ? h.houseFacing : null), period: (h.period != null ? h.period : null),
      doors: h.doors || [], waters: h.waters || [], settings: h.settings || { water: [], bed: [], desk: [] } }];
    h.activeFloor = 0;
  }
  var i = h.activeFloor || 0; if (i >= h.floors.length) i = 0;
  var f = h.floors[i];
  if (!f.doors) f.doors = [];
  if (!f.waters) f.waters = [];
  if (!f.settings) f.settings = { water: [], bed: [], desk: [] };
  return f;
}
/** Effective facing/period for a floor (shared house value when sameFacing). */
function _fsFloorFacing(h, f){ return (h && h.sameFacing) ? h.houseFacing : (f ? f.facing : null); }
function _fsFloorPeriod(h, f){ return (h && h.sameFacing) ? h.period : (f ? f.period : null); }
function _fsHousesSave(data){ localStorage.setItem('xkdg_houses', JSON.stringify(typeof xkdgPrivKeep === 'function' ? xkdgPrivKeep(data, 'xkdg_houses') : data)); }
// Private persons (session 41): their houses stay out of sight while the section is locked.
var _fsHousesLoadAll = _fsHousesLoad;
_fsHousesLoad = function(){ var d = _fsHousesLoadAll(); return typeof xkdgPrivStrip === 'function' ? xkdgPrivStrip(d) : d; };

// ── House EXTRA MEMBERS (year-only) ──────────────────────────────────
// A house always has its OWNER (Person A) and may have ONE guest #2 (Person B,
// the legacy house.guest — untouched here). On TOP of those, `house.guests[]`
// holds additional saved persons whose BIRTH YEAR only is folded into the
// date/hour scan (aquarium activation and any other operation).
// Six people total: owner + guest#2 (if any) + extra members ≤ 6.
// Rule: owner + guest#2 + every extra member must connect with the day (AND).
var FS_HOUSE_TOTAL_CAP = 6;   // owner + guest#2 + extra members

// How many extra members this house may still hold (owner + guest#2 count too).
function _fsHouseExtraSlots(h){
  var used = 1 + ((h && h.guest && h.guest.name) ? 1 : 0);   // owner + guest#2
  return Math.max(0, FS_HOUSE_TOTAL_CAP - used - ((h && Array.isArray(h.guests)) ? h.guests.length : 0));
}

// Union of saved person names from both A and B archives.
function _fsAllSavedPersonNames(){
  var out = {};
  try { Object.keys(loadArchive('xkdg_persons_a') || {}).forEach(function(n){ out[n] = true; }); } catch(e){}
  try { Object.keys(loadArchive('xkdg_persons_b') || {}).forEach(function(n){ out[n] = true; }); } catch(e){}
  return Object.keys(out);
}

// Resolve a saved person's YEAR pillar → { qi, yun, stem, branch, name } | null.
// Year-only records use their JiaZi; dated records derive the year gan/zhi from
// the frozen birth location when available (falls back to the live longitude).
function _fsResolvePersonYear(name){
  try {
    var a = loadArchive('xkdg_persons_a') || {};
    var b = loadArchive('xkdg_persons_b') || {};
    var rec = a[name] || b[name];
    if (!rec) return null;
    var stem = null, branch = null;
    if ((rec.depth === 1 || (!rec.date && rec.jiaZiYear)) && rec.jiaZiYear && rec.jiaZiYear.length >= 2){
      stem = rec.jiaZiYear[0]; branch = rec.jiaZiYear[1];
    } else if (rec.date && typeof Solar !== 'undefined'){
      var lon = isFinite(rec.birthLon) ? rec.birthLon : parseFloat((document.getElementById('longitude') || {}).value);
      var utc = isFinite(rec.birthUtc) ? rec.birthUtc : parseFloat((document.getElementById('utc-offset') || {}).value);
      var dst = !!rec.birthDst;
      var t   = rec.time || '12:00';
      var base = new Date(rec.date + 'T' + t);
      var off  = 0;
      if (isFinite(lon) && isFinite(utc)) off = ((lon - utc * 15) * 4) - (dst ? 60 : 0);
      var solar = Solar.fromDate(new Date(base.getTime() + (off + ((typeof _eotAt === 'function') ? _eotAt(base) : 0)) * 60000));
      var ec = solar.getLunar().getEightChar();
      stem = ec.getYearGan(); branch = ec.getYearZhi();
    } else { return null; }
    var xk = (typeof getXkdgData === 'function') ? getXkdgData(stem, branch) : null;
    if (!xk) return null;
    return { qi: xk.qi, yun: xk.yun, stem: stem, branch: branch, name: name };
  } catch(e){ return null; }
}

// The active house's EXTRA-MEMBER years (owner + guest#2 excluded — those are
// already gated via Person A / Person B). Returns [] when no person / house /
// extra members. Used by runScanner() for the year-only AND-gate.
function fsActiveHouseGuestYears(){
  try {
    var person = (typeof fsGetActivePersonForHouse === 'function') ? fsGetActivePersonForHouse() : null;
    if (!person) return [];
    var all = _fsHousesLoad();
    var houses = all[person.name] || [];
    var idx = (typeof _fsActiveHouseGet === 'function') ? _fsActiveHouseGet(person.name) : 0;
    if (idx >= houses.length) idx = 0;
    var h = houses[idx];
    if (!h || !Array.isArray(h.guests) || !h.guests.length) return [];
    var g2 = (h.guest && h.guest.name) ? h.guest.name : null;   // guest#2 already in Person B
    var out = [];
    h.guests.forEach(function(gn){
      if (gn === person.name || gn === g2) return;              // never double-count owner / guest#2
      var y = _fsResolvePersonYear(gn); if (y) out.push(y);
    });
    return out;
  } catch(e){ return []; }
}
if (typeof window !== 'undefined') window.fsActiveHouseGuestYears = fsActiveHouseGuestYears;

// Add an extra member (from the picker) to a house's guests[] list.
function fsHouseAddMember(personName, hi, guestName){
  try {
    if (!guestName) return;
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][hi]; if (!h) return;
    if (!Array.isArray(h.guests)) h.guests = [];
    if (guestName === personName){ alert('The owner is always a member of this house.'); return; }
    if (h.guest && h.guest.name === guestName){ alert(guestName + ' is already guest #2 of this house.'); return; }
    if (h.guests.indexOf(guestName) !== -1) return;                     // already an extra member
    if (_fsHouseExtraSlots(h) <= 0){ alert('Six people maximum per house (owner + guest #2 + extra members).'); return; }
    h.guests.push(guestName);
    _fsHousesSave(all);
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
  } catch(e){ console.warn('fsHouseAddMember', e); }
}

// Remove an extra member from a house's guests[] list.
function fsHouseRemoveMember(personName, hi, guestName){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][hi]; if (!h || !Array.isArray(h.guests)) return;
    var i = h.guests.indexOf(guestName); if (i === -1) return;
    h.guests.splice(i, 1);
    _fsHousesSave(all);
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
  } catch(e){ console.warn('fsHouseRemoveMember', e); }
}

// ── Backup / Restore (all localStorage: houses, persons, archives, settings) ──
function fsExportBackup(){
  try {
    var data = {};
    for (var i = 0; i < localStorage.length; i++){
      var k = localStorage.key(i);
      if (k != null) data[k] = localStorage.getItem(k);
    }
    var payload = { app: 'XKDG', kind: 'backup', version: 1, savedAt: new Date().toISOString(), data: data };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url  = URL.createObjectURL(blob);
    var d = new Date();
    var p2 = function(n){ return String(n).padStart(2, '0'); };
    var stamp = d.getFullYear() + '-' + p2(d.getMonth()+1) + '-' + p2(d.getDate()) + '_' + p2(d.getHours()) + p2(d.getMinutes());
    var a = document.createElement('a');
    a.href = url; a.download = 'xkdg-backup_' + stamp + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch(e){} }, 1500);
  } catch(e){ alert('Backup failed: ' + ((e && e.message) || e)); }
}

function fsImportBackup(input){
  try {
    var file = input && input.files && input.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(){
      try {
        var parsed = JSON.parse(reader.result);
        var data = (parsed && parsed.data && typeof parsed.data === 'object') ? parsed.data : parsed;
        if (!data || typeof data !== 'object'){ alert('This file is not a valid XKDG backup.'); input.value = ''; return; }
        var keys = Object.keys(data);
        var nHouses = 0;
        try { var hh = JSON.parse(data['xkdg_houses'] || '{}'); Object.keys(hh).forEach(function(k){ nHouses += (hh[k] || []).length; }); } catch(e){}
        var msg = 'Restore this backup?\n\n'
                + (nHouses ? ('Houses: ' + nHouses + '\n') : '')
                + 'Stored items: ' + keys.length + '\n'
                + (parsed && parsed.savedAt ? ('Saved: ' + parsed.savedAt + '\n') : '')
                + '\nThis OVERWRITES the houses, persons and settings currently on this device.';
        if (!confirm(msg)){ input.value = ''; return; }
        keys.forEach(function(k){
          try { localStorage.setItem(k, (typeof data[k] === 'string') ? data[k] : JSON.stringify(data[k])); } catch(e){}
        });
        alert('Backup restored. The app will reload now.');
        input.value = '';
        location.reload();
      } catch(e){ alert('Could not read this backup file: ' + ((e && e.message) || e)); input.value = ''; }
    };
    reader.readAsText(file);
  } catch(e){ alert('Restore failed: ' + ((e && e.message) || e)); }
}

// Active house index per person — stored separately to avoid migration issues
function _fsActiveHouseGet(personName){
  try { var m = JSON.parse(localStorage.getItem('xkdg_active_house') || '{}'); return m[personName] || 0; } catch(e){ return 0; }
}
function _fsActiveHouseSet(personName, idx){
  try { var m = JSON.parse(localStorage.getItem('xkdg_active_house') || '{}'); m[personName] = idx; localStorage.setItem('xkdg_active_house', JSON.stringify(m)); } catch(e){}
}
function fsSetActiveHouse(personName, idx){
  _fsActiveHouseSet(personName, idx);
  fsLoadHouse(personName, idx);
  fsRenderHouseProfiles();
  if (typeof fsRenderOperativeActivate === 'function') fsRenderOperativeActivate();
  if (typeof fsRenderOperativeActivate === 'function') fsRenderOperativeActivate();
}

// Open the Water/Bed/Desk calculation tool, pre-attached to a specific house/floor.
// This makes House the single entry point: the "Set up …" buttons in a house card
// open the same engine the old standalone tiles used, already bound to that house.
function fsOpenZoneForHouse(personName, houseIdx, zone){
  try { if (typeof fsSetActiveHouse === 'function') fsSetActiveHouse(personName, houseIdx); } catch(e){ console.warn('fsOpenZoneForHouse/setActive', e); }
  try { if (typeof fsSelectZone === 'function') fsSelectZone(zone); } catch(e){ console.warn('fsOpenZoneForHouse/selectZone', e); }
  try {
    var el = document.getElementById('fs-zone-tools') || document.getElementById('fs-zone-banner') || document.getElementById('fs-zone-gate');
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch(e){}
}

// ── Multi-floor operations ───────────────────────────────────────
function fsSwitchFloor(personName, houseIdx, floorIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    floorIdx = parseInt(floorIdx, 10) || 0;
    if (!h.floors || floorIdx >= h.floors.length) return;
    h.activeFloor = floorIdx;
    _fsHousesSave(all);
    if (_fsActiveHouseGet(personName) === houseIdx) fsLoadHouse(personName, houseIdx);
    fsRenderHouseProfiles();
    if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
  } catch(e){ console.warn('fsSwitchFloor', e); }
}
function fsAddFloor(personName, houseIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    if (!h.floors) h.floors = [];
    var name = prompt('Name of the new floor (e.g. "1st floor", "Attic"):', 'Floor ' + (h.floors.length + 1));
    if (name === null) return;
    if (!name.trim()) name = 'Floor ' + (h.floors.length + 1);
    // Options previously shown on the card now live here, inside Add floor:
    var same = confirm('Same facing & period as the rest of the house for this floor?\n\nOK = same for all floors\nCancel = this floor has its own facing / period');
    var fFacing, fPeriod;
    if (same){
      h.sameFacing = true;
      if (h.houseFacing == null){ var hf = prompt('House facing (\u00b0):', ''); if (hf !== null && String(hf).trim() !== '') h.houseFacing = parseFloat(hf); }
      if (h.period == null){ var hp = prompt('Period (1-9):', ''); if (hp !== null && String(hp).trim() !== '') h.period = parseInt(hp, 10); }
      fFacing = h.houseFacing; fPeriod = h.period;
    } else {
      h.sameFacing = false;
      var ff = prompt('Facing (\u00b0) for "' + name.trim() + '":', ''); fFacing = (ff === null || String(ff).trim() === '') ? null : parseFloat(ff);
      var pp = prompt('Period (1-9) for "' + name.trim() + '":', ''); fPeriod = (pp === null || String(pp).trim() === '') ? null : parseInt(pp, 10);
    }
    h.floors.push({ label: name.trim(),
      facing: fFacing, period: fPeriod,
      doors: [], waters: [], settings: { water: [], bed: [], desk: [] } });
    h.activeFloor = h.floors.length - 1;
    _fsHousesSave(all);
    if (_fsActiveHouseGet(personName) === houseIdx) fsLoadHouse(personName, houseIdx);
    fsRenderHouseProfiles();
    if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
  } catch(e){ console.warn('fsAddFloor', e); }
}
function fsRenameFloor(personName, houseIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    var f = _fsActiveFloor(h); if (!f) return;
    var name = prompt('Rename floor:', f.label || '');
    if (name === null || !name.trim()) return;
    f.label = name.trim();
    _fsHousesSave(all);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsRenameFloor', e); }
}
function fsDeleteFloor(personName, houseIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h || !h.floors || h.floors.length <= 1) return;
    var f = _fsActiveFloor(h);
    if (!confirm('Delete floor "' + (f.label || '') + '" and all its settings?')) return;
    h.floors.splice((h.activeFloor || 0), 1);
    h.activeFloor = 0;
    _fsHousesSave(all);
    if (_fsActiveHouseGet(personName) === houseIdx) fsLoadHouse(personName, houseIdx);
    fsRenderHouseProfiles();
    if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
  } catch(e){ console.warn('fsDeleteFloor', e); }
}
function fsToggleSameFacing(personName, houseIdx, checked){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    h.sameFacing = !!checked;
    if (h.sameFacing){
      var f = _fsActiveFloor(h);
      if (h.houseFacing == null && f && f.facing != null) h.houseFacing = f.facing;
      if (h.period == null && f && f.period != null) h.period = f.period;
    }
    _fsHousesSave(all);
    if (_fsActiveHouseGet(personName) === houseIdx) fsLoadHouse(personName, houseIdx);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsToggleSameFacing', e); }
}
// ── Walls follow the facing (Edu, s.32): when the house facing changes, everything that
//    stands on a wall — doors, items, bed sitting, desk facing — turns with it (facing,
//    ±90, 180). An element within 10° of a wall direction of the OLD facing is snapped to
//    the same wall of the NEW facing. Saved snapshots get the new house facing too.
//    Water / fountain degrees are target positions (chosen hexagrams): left unchanged.
function _fsSnapWall(deg, oldF, newF){
  if (deg == null || deg === '' || !isFinite(+deg) || oldF == null || newF == null) return null;
  for (var k = 0; k < 4; k++){
    var w = (+oldF + k * 90) % 360, d = Math.abs((((+deg - w) % 360) + 540) % 360 - 180);
    if (d <= 10) return Math.round(((+newF + k * 90) % 360) * 10) / 10;
  }
  return null;
}
function fsAlignFloorsToFacing(h, floors, oldF, newF){
  var n = 0;
  if (newF == null || !isFinite(+newF)) return 0;
  if (oldF == null || !isFinite(+oldF)) oldF = newF;
  (floors || []).forEach(function(f){
    if (!f) return;
    (f.doors || []).forEach(function(d){ var v = _fsSnapWall(d.facing, oldF, newF); if (v != null && v !== +d.facing){ d.facing = v; n++; } });
    var st = f.settings || {};
    ['water', 'bed', 'desk'].forEach(function(z){
      (st[z] || []).forEach(function(s){
        if (s.houseFacing != null && s.houseFacing !== '' && +s.houseFacing !== +newF){ s.houseFacing = +newF; n++; }
        ['bedSitting', 'deskFacing', 'doorFacing'].forEach(function(k){
          var v = _fsSnapWall(s[k], oldF, newF); if (v != null && v !== +s[k]){ s[k] = v; n++; }
        });
      });
    });
  });
  return n;
}
// ☰ Floor → "📐 Align to the walls": snap doors / items / bed / desk of this house to the
// current facing (fixes data saved before the facing was corrected).
function fsAlignHouseToWalls(personName, houseIdx){
  var all = _fsHousesLoad(), h = all[personName] && all[personName][houseIdx]; if (!h) return;
  var floors = h.sameFacing ? h.floors : [_fsActiveFloor(h)];
  var F = _fsFloorFacing(h, _fsActiveFloor(h));
  if (F == null){ alert('Set the facing first.'); return; }
  var n = fsAlignFloorsToFacing(h, floors, F, F);
  _fsHousesSave(all);
  if (_fsActiveHouseGet(personName) === houseIdx) fsLoadHouse(personName, houseIdx);
  fsRenderHouseProfiles();
  alert(n ? ('Aligned ' + n + ' value(s) to the walls of facing ' + F + '° (±90 / 180).') : 'Everything is already on the walls of facing ' + F + '°.');
}
function fsEditFloorFacing(personName, houseIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    var f = _fsActiveFloor(h); if (!f) return;
    // When the house shares one facing/period across floors, edit the HOUSE value
    // (that is what is shown); otherwise edit just this floor.
    if (h.sameFacing){
      var hfac = prompt('House facing (\u00b0) — applies to all floors:', h.houseFacing != null ? h.houseFacing : '');
      if (hfac === null) return;
      var hper = prompt('Period (1-9) — applies to all floors:', h.period != null ? h.period : '');
      if (hper === null) return;
      var _oldH = h.houseFacing;
      h.houseFacing = (String(hfac).trim() === '') ? null : parseFloat(hfac);
      h.period = (String(hper).trim() === '') ? null : parseInt(hper, 10);
      var _nA = fsAlignFloorsToFacing(h, h.floors, _oldH, h.houseFacing);
    } else {
      var fac = prompt('Facing (\u00b0) for floor "' + (f.label || '') + '":', f.facing != null ? f.facing : '');
      if (fac === null) return;
      var per = prompt('Period (1-9) for floor "' + (f.label || '') + '":', f.period != null ? f.period : '');
      if (per === null) return;
      var _oldF = f.facing;
      f.facing = (String(fac).trim() === '') ? null : parseFloat(fac);
      f.period = (String(per).trim() === '') ? null : parseInt(per, 10);
      var _nA = fsAlignFloorsToFacing(h, [f], _oldF, f.facing);
    }
    _fsHousesSave(all);
    if (_nA) setTimeout(function(){ alert('Doors, items, bed and desk turned with the new facing (' + _nA + ' value(s) updated).'); }, 50);
    if (_fsActiveHouseGet(personName) === houseIdx) fsLoadHouse(personName, houseIdx);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsEditFloorFacing', e); }
}

/** Return { name, who } for the currently loaded person (A preferred, else B). */
function fsGetActivePersonForHouse(){
  const nA = (document.getElementById('person-name') || {}).value || '';
  const nB = (document.getElementById('person-name-b') || {}).value || '';
  var raw = nA.trim() ? { name: nA.trim(), who: 'A' } : (nB.trim() ? { name: nB.trim(), who: 'B' } : null);
  if (!raw) return null;
  // House profiles are keyed by person name, so a small name difference (case,
  // or "ed" vs "Edu") would hide them. If the exact name has no group, fall back
  // to a case-insensitive key, then to a group whose stored birthDate matches
  // this person's birth date — so houses are never lost to a name typo.
  try {
    var all = _fsHousesLoad();
    if (!all[raw.name] || !all[raw.name].length){
      var keys  = Object.keys(all);
      var lower = raw.name.toLowerCase();
      var ci = keys.filter(function(k){ return k.toLowerCase() === lower; })[0];
      if (ci){
        raw.name = ci;
      } else {
        var bd = (document.getElementById(raw.who === 'B' ? 'person-date-b' : 'person-date') || {}).value || '';
        if (bd){
          var byDate = keys.filter(function(k){
            return (all[k] || []).some(function(h){ return h && h.birthDate === bd; });
          })[0];
          if (byDate) raw.name = byDate;
        }
      }
    }
  } catch(e){}
  return raw;
}

// Open the Floor-Plan Flying-Stars tool for a SPECIFIC house, pre-filled with
// that house's active-floor facing & period, restoring any saved plan, and
// saving the plan back into that floor (xkdg_houses) — so it's tied to the house.
function fsHouseImportFloorplan(pName, hi){
  try {
    var all = _fsHousesLoad();
    var houses = all[pName] || [];
    var h = houses[hi];
    if (!h){ alert('House not found.'); return; }
    var fIdx = h.activeFloor || 0; if (fIdx >= h.floors.length) fIdx = 0;
    var f = h.floors[fIdx];
    var opts = {
      houseName: h.name,
      saved: (f && f.floorplan && f.floorplan.imgData) ? f.floorplan : null,
      onSave: function(obj){
        var all2 = _fsHousesLoad();
        var hh = (all2[pName] || [])[hi];
        if (!hh) return false;
        var fi = hh.activeFloor || 0; if (fi >= hh.floors.length) fi = 0;
        if (!hh.floors[fi]) return false;
        hh.floors[fi].floorplan = obj;
        // Let QuotaExceededError propagate so the caller's compression ladder
        // can retry with a smaller image. Other errors → quiet false.
        try { _fsHousesSave(all2); }
        catch (e) {
          var nm = (e && e.name) || '';
          if (nm === 'QuotaExceededError' || /quota/i.test(nm) || /quota/i.test(String(e))) throw e;
          return false;
        }
        fsRenderHouseProfiles();
        return true;
      }
    };
    var fac = _fsFloorFacing(h, f);
    var per = _fsFloorPeriod(h, f);
    if (typeof fac === 'number') opts.facingDeg = fac;
    if (typeof per === 'number') opts.period = per;
    if (f && f.floorplan && f.floorplan.facingSide) opts.facingSide = f.floorplan.facingSide;
    // Pass the saved MANUAL chart (if any) so the floor plan draws the manually
    // edited stars instead of recomputing the regular chart from facing+period.
    var _mc = (f && f.manualChart) ? f.manualChart : (window._fsManualChart || null);
    if (_mc && _mc.sittingStars && _mc.facingStars && _mc.baseStars) opts.manualChart = _mc;
    if (window.FloorPlanStars && typeof FloorPlanStars.open === 'function') FloorPlanStars.open(opts);
    else alert('Floorplans not available on this page.');
  } catch (e){ alert('Could not open the floor-plan tool.'); }
}

// Remove the saved floor plan from a house's active floor.
function fsHouseRemoveFloorplan(pName, hi){
  if (!confirm('Remove the saved floor plan for this floor?')) return;
  try {
    var all = _fsHousesLoad();
    var h = (all[pName] || [])[hi];
    if (!h) { alert('House not found — could not remove the floor plan.'); return; }
    var fi = h.activeFloor || 0; if (fi >= h.floors.length) fi = 0;
    if (!(h.floors[fi] && h.floors[fi].floorplan)) {
      alert('There is no saved floor plan on the active floor. If the plan is on another floor, switch to that floor first, then remove it.');
      return;
    }
    delete h.floors[fi].floorplan;
    try {
      _fsHousesSave(all);
    } catch (e) {
      var nm = (e && e.name) || '';
      alert('Could not remove the floor plan — storage error (' + (nm || e) + '). Free some space (e.g. remove another large floor plan) and try again.');
      return;
    }
    fsRenderHouseProfiles();
  } catch (e){ alert('Remove failed: ' + ((e && e.message) || e)); }
}

function fsRenderHouseProfiles(){
  const label = document.getElementById('fs-house-person-label');
  const list  = document.getElementById('fs-house-detail') || document.getElementById('fs-house-list');
  if (!label || !list) return;

  const person = fsGetActivePersonForHouse();
  if (!person){
    label.innerHTML = '<span style="color:#999;">Load a person (A or B) to manage house profiles.</span>';
    list.innerHTML = '';
    return;
  }
  label.innerHTML = 'Person: <strong>' + person.name + '</strong> (' + person.who + ')';

  const all = _fsHousesLoad();
  const houses = all[person.name] || [];

  if (!houses.length){
    list.innerHTML = '<div style="color:#999;font-style:italic;padding:4px 0;">No saved houses yet. Press <strong>+ Add a new house</strong> (top right) to create one.</div>';
    return;
  }

  var escHtml = function(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); };
  var escJs   = function(s){ return (s||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;'); };

  var activeIdx = _fsActiveHouseGet(person.name);
  if (activeIdx >= houses.length) activeIdx = 0;


  var html = '';
  var _hiddenN = 0;
  houses.forEach(function(h, hi){
    // Hidden houses (🗄 Houses DB) are kept but not listed; their index stays the same.
    if (h.hidden) { _hiddenN++; return; }
    var isActive = (hi === activeIdx);
    var borderColor = isActive ? '#2e7d32' : '#a5d6a7';
    var bgColor = isActive ? '#f1f8e9' : '#fff';
    html += '<div style="background:' + bgColor + ';border:2px solid ' + borderColor + ';border-radius:6px;padding:8px;margin-bottom:6px;">';
    // ── Collapse / expand state + summary ──
    var _expKey = person.name + '|' + hi;
    var _exp = !!(window._fsHouseExpanded && window._fsHouseExpanded[_expKey]);
    var _sf = _fsActiveFloor(h);
    var _sFacing = _fsFloorFacing(h, _sf), _sPeriod = _fsFloorPeriod(h, _sf);
    var _sumBits = [];
    if (_sFacing != null) _sumBits.push('Facing ' + _sFacing + '°');
    if (_sPeriod != null) _sumBits.push('Period ' + _sPeriod);
    var _pn = h.personName || person.name;

    html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:4px;">';

    // LEFT: ●/○ name ACTIVE [Hide details] summary  ·  then owner name + category
    html += '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;flex:1 1 auto;">';
    if (isActive) html += '<span style="color:#2e7d32;font-size:22px;line-height:1;" title="Active house">●</span>';
    else html += '<span onclick="fsSetActiveHouse(\'' + escJs(person.name) + '\',' + hi + ')" style="color:#bbb;font-size:22px;line-height:1;cursor:pointer;" title="Set as active house">○</span>';
    html += '<strong style="color:' + (isActive ? '#2e7d32' : '#666') + ';">' + escHtml(h.name) + '</strong>';
    if (_sumBits.length) html += '<span style="font-size:11px;color:#777;white-space:nowrap;">' + _sumBits.join(' · ') + '</span>';
    html += '<button onclick="fsToggleHouseDetails(\'' + escJs(person.name) + '\',' + hi + ',this)" title="' + (_exp ? 'Hide details' : 'Open details & tools (Add water / bed / desk / floor…)') + '" style="background:' + (_exp ? '#2e7d32' : '#eef5ee') + ';color:' + (_exp ? '#fff' : '#2e7d32') + ';border:1px solid #2e7d32;font-size:14px;font-weight:bold;line-height:1;cursor:pointer;padding:5px 12px;border-radius:6px;white-space:nowrap;">' + (_exp ? '▾ Hide' : '▸ Open') + '</button>';
    // Folder selector — the folder belongs to the PERSON (houses always follow it).
    // Category of THIS house (Mine / Friends / Clients…), independent of the person's folder.
    html += '<span style="display:flex;align-items:center;gap:3px;font-size:11px;color:#555;">' +
            (typeof xkdgHouseCatAssignHtml === 'function' ? xkdgHouseCatAssignHtml(person.name, hi, h) : '') + '</span>';
    html += '</div>';

    // RIGHT (top-right corner): 📂 Load + ☰ house menu (session 32: every action in a
    // ☰ menu, each with a 📖 guide — see house-menus.js).
    var _HM = window.XKDGHouseMenus;
    var _pq = '\'' + escJs(person.name) + '\',' + hi;   // "'name',hi" for the actions
    html += '<div style="display:flex;align-items:center;gap:6px;justify-content:flex-end;flex:0 0 auto;">';
    html += '<button onclick="fsLoadHouse(' + _pq + ')" style="background:#1565c0;color:#fff;border:none;border-radius:4px;padding:4px 10px;font-size:12px;cursor:pointer;" title="Put this house on the luopan">📂 Load</button>';
    if (_HM) {
      var _hasPlan = !!(_sf && _sf.floorplan && _sf.floorplan.imgData);
      html += _HM.menu('fs-hm-house-' + hi, [
        { label: '📂 Load', act: 'fsLoadHouse(' + _pq + ')', help: 'load' },
        _hasPlan ? { label: '🖼 Floor plan', act: 'fsViewFloorplanInPlace(' + _pq + ')', help: 'floorplan_view' } : null,
        _hasPlan ? { label: '✏ Edit floor plan', act: 'fsHouseImportFloorplan(' + _pq + ')', help: 'floorplan_edit' } : null,
        _hasPlan ? { label: '🗑 Remove floor plan', act: 'fsHouseRemoveFloorplan(' + _pq + ')', help: 'floorplan_remove', danger: true } : null,
        !_hasPlan ? { label: '📐 Import a floorplan', act: 'fsHouseImportFloorplan(' + _pq + ')', help: 'floorplan_import' } : null,
        { label: '📷 Photo sectors', act: 'if(window.XKDGPhotoSectors)XKDGPhotoSectors.open(' + _pq + ')', help: 'photo_sectors' },
        { label: '🪟 Yang openings', act: 'if(window.XKDGYangOpenings)XKDGYangOpenings.open(' + _pq + ')', help: 'yang_openings' },
        { label: '📏 Plan builder', act: 'if(window.XKDGPlanBuilder)XKDGPlanBuilder.openForHouse(' + _pq + ')', help: 'plan_builder' },
        { label: '🔌 Aquarium plug (Shelly)', act: 'if(window.XKDGShellyDevices)XKDGShellyDevices.open(' + _pq + ')', help: 'shelly_plug' },
        { label: '🧊 3D view', act: 'if(window.XKDGPlan3D)XKDGPlan3D.openForHouse(' + _pq + ')', help: 'plan_3d' },
        { label: '📷 Room photo + furniture', act: 'if(window.XKDGRoomPhoto)XKDGRoomPhoto.openForHouse(' + _pq + ')', help: 'room_photo' },
        h.driveUrl ? { label: '📁 Open archive', act: 'window.open(\'' + escJs(h.driveUrl) + '\',\'_blank\')', help: 'archive_open' } : null,
        { label: h.driveUrl ? '✏ Archive link' : '📁 Set archive link', act: 'fsEditHouseDrive(' + _pq + ')', help: 'archive_set' },
        { label: '✏ Rename house', act: 'fsRenameHouse(' + _pq + ')', help: 'rename_house' },
        { label: '🙈 Hide house', act: 'fsHouseSetHidden(' + _pq + ',true)', help: 'hide_house' },
        { label: '🗑 Delete house', act: 'fsDeleteHouse(' + _pq + ')', help: 'delete_house', danger: true }
      ]);
    }
    html += '</div>';

    html += '</div>';
    html += '<div class="fs-house-body" id="fs-house-body-' + hi + '" style="display:' + (_exp ? 'block' : 'none') + ';">';

    // ── 👥 People: extra members (year-only) + guest #2 ──
    var _memBody = '', _memPicker = '';
    (function(){
      var guests = Array.isArray(h.guests) ? h.guests : [];
      var g2 = (h.guest && h.guest.name) ? h.guest.name : null;
      var chips = '';
      guests.forEach(function(gn){
        chips += '<span style="display:inline-flex;align-items:center;gap:3px;background:#fff;border:1px solid #a5d6a7;border-radius:10px;padding:1px 6px 1px 8px;color:#33691e;">' + escHtml(gn)
             + '<span onclick="fsHouseRemoveMember(\'' + escJs(person.name) + '\',' + hi + ',\'' + escJs(gn) + '\')" title="Remove member" style="cursor:pointer;color:#c62828;font-weight:bold;padding:0 2px;">×</span></span>';
      });
      _memBody += '<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:11px;color:#555;">';
      _memBody += '<span>👤 Owner: <b>' + escHtml(_pn) + '</b></span>';
      if (chips) _memBody += '<span style="color:#888;">· ➕ Extra (year only):</span>' + chips;
      _memBody += '</div>';
      if (g2){
        _memBody += '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:#1565c0;margin-top:3px;">'
          + '<span>👥 Guest #2: <strong>' + escHtml(g2) + '</strong></span>'
          + '<span style="color:#888;">🎂 ' + (h.guest.birthDate ? escHtml(h.guest.birthDate) : 'no date') + '</span>'
          + '<select onchange="fsSetGuestAway(\'' + escJs(person.name) + '\',' + hi + ',this.value===\'1\')" style="font-size:10px;padding:1px 4px;border:1px solid #1565c0;border-radius:4px;">'
          +   '<option value="0"' + (!h.ownerAway ? ' selected' : '') + '>Cohabit (owner + guest)</option>'
          +   '<option value="1"' + (h.ownerAway ? ' selected' : '') + '>Guest as #1 (owner away)</option>'
          + '</select></div>';
      }
      // 命卦 Session 50 (Edu): Ming Gua of the people of the house — Feng Shui only, folded (ming-gua.js)
      try { if (typeof xkdgMingGuaHouseHtml === 'function') _memBody += xkdgMingGuaHouseHtml([person.name, g2].concat(guests)); } catch (eMG) {}
      // Picker (available = saved persons minus owner, guest#2, current members) — lives in the ☰ menu.
      var availAll = (typeof _fsAllSavedPersonNames === 'function' ? _fsAllSavedPersonNames() : [])
                    .filter(function(n){ return n !== person.name && n !== g2 && guests.indexOf(n) === -1; })
                    .sort(function(a,b){ return a.localeCompare(b); });
      var _hasFolders = (typeof xkdgPersonFolder === 'function');
      var _mView = _hasFolders ? xkdgFolderViewGet('members') : '';
      var avail = _hasFolders ? availAll.filter(function(n){ return xkdgFolderMatch(xkdgPersonFolder(n), _mView); }) : availAll;
      if (_hasFolders && availAll.length && _fsHouseExtraSlots(h) > 0)
        _memPicker += xkdgFolderFilterHtml('members', availAll.map(function(n){ return xkdgPersonFolder(n); }),
                'font-size:11px;padding:2px 4px;border:1px solid #2e7d32;border-radius:10px;background:#fff;color:#1b5e20;');
      if (_fsHouseExtraSlots(h) <= 0){
        _memPicker += '<span style="color:#999;font-style:italic;font-size:12px;">Extra members: 6 people max</span>';
      } else if (!avail.length){
        _memPicker += '<span style="color:#999;font-style:italic;font-size:12px;">' + (availAll.length ? 'nobody in this folder' : 'no other saved persons') + '</span>';
      } else {
        _memPicker += '<select onclick="event.stopPropagation()" onchange="if(this.value){fsHMClose();fsHouseAddMember(\'' + escJs(person.name) + '\',' + hi + ',this.value);this.value=\'\';}" style="font-size:12px;padding:3px 6px;border:1px solid #2e7d32;border-radius:10px;background:#f1f8e9;color:#1b5e20;cursor:pointer;">';
        _memPicker += '<option value="">➕ Add extra member…</option>';
        avail.forEach(function(n){ _memPicker += '<option value="' + escHtml(n) + '">' + escHtml(n) + '</option>'; });
        _memPicker += '</select>';
      }
    })();

    // ── 📍 Address & facing ──
    var f = _fsActiveFloor(h);
    var fIdx = h.activeFloor || 0; if (fIdx >= h.floors.length) fIdx = 0;
    var effFacing = _fsFloorFacing(h, f);
    var effPeriod = _fsFloorPeriod(h, f);
    var _addrBody = '<div style="font-size:11px;color:#555;">' + (h.address ? escHtml(h.address) : '<span style="color:#999;">No address</span>') + '</div>';
    var _mapsUrl = h.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(h.address) : '';

    // ── 🏢 Floor ──
    var _floorBody = '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;">';
    _floorBody += '<select onchange="fsSwitchFloor(\'' + escJs(person.name) + '\',' + hi + ',this.value)" style="font-size:11px;padding:2px 4px;border:1px solid #2e7d32;border-radius:4px;">';
    h.floors.forEach(function(fl, fi){ _floorBody += '<option value="' + fi + '"' + (fi === fIdx ? ' selected' : '') + '>' + escHtml(fl.label || ('Floor ' + (fi + 1))) + '</option>'; });
    _floorBody += '</select>';
    var _fpTxt = '';
    if (effFacing != null) _fpTxt += 'Facing ' + effFacing + '°';
    if (effPeriod != null) _fpTxt += (_fpTxt ? ' · ' : '') + 'Period ' + effPeriod;
    if (!_fpTxt) _fpTxt = '<span style="color:#e65100;">no facing/period</span>';
    _floorBody += '<span onclick="fsEditFloorFacing(\'' + escJs(person.name) + '\',' + hi + ')" title="Edit this floor\'s facing / period" style="font-size:11px;color:#555;white-space:nowrap;cursor:pointer;border-bottom:1px dotted #aaa;">' + _fpTxt + ' ✎</span>';
    _floorBody += '</div>';

    // ── 🚪 Doors list ──
    var doors = f.doors;
    var _doorsBody = '', _doorDetails = '', _locLines = [], _doorMenu = [];
    doors.forEach(function(d, di){
      var _row = '';
      var facingStr = d.facing != null ? d.facing + '°' : '—';
      var waterStr  = d.water  != null ? d.water  + '°' : '—';
      var _isInt = (d.kind === 'internal');
      var _typeBadge = '<span style="font-size:9px;font-weight:bold;color:#fff;background:' + (_isInt ? '#8e6a3f' : '#c9a84c') + ';border-radius:3px;padding:0 5px;margin-right:4px;">' + (_isInt ? 'INTERNAL' : 'EXTERNAL') + '</span>';
      var _isItm = (d.kind === 'item');
      var _waterLbl = _isItm ? 'Yang source' : _isInt ? 'Fountain' : 'Water';
      _row += '<div style="display:flex;align-items:center;gap:6px;padding:2px 0;flex-wrap:wrap;">';
      // No INTERNAL/EXTERNAL badge (Edu, s.32): "Fountain" (internal) / "Water" (external) already says it.
      _row += '<span style="font-size:11px;flex:1 1 180px;" title="' + (_isInt ? 'Internal door' : 'External door') + '">🚪 <strong>' + escHtml(d.name) + '</strong> — Facing: ' + facingStr + ' · ' + _waterLbl + ': ' + waterStr
        + (d.palace ? ' · in ' + (_FS_DOOR_PAL_NAME[d.palace] || d.palace) : '') + '</span>';
      // ☰ on the right of the door row (s.34, Edu): ✏ edit · 🔎 SCAN · ✕ remove.
      var _dArgs = '\'' + escJs(person.name) + '\',' + hi + ',' + di;
      var _dItems = [{ label: '✏ Edit', act: 'fsEditDoor(' + _dArgs + ')' }];
      if (d.facing != null) _dItems.push({ label: '🔎 SCAN dates', act: 'fsScanDoorDates(' + _dArgs + ')', help: 'door_scan' });
      _dItems.push({ label: '✕ Remove', act: 'fsRemoveDoor(' + _dArgs + ')', danger: true });
      _row += (window.XKDGHouseMenus ? window.XKDGHouseMenus.menu('fs-hm-door-' + hi + '-' + di, _dItems) : '');
      _row += '</div>';
      if (d.facing != null) {
        _row += '<div id="fs-doorscan-' + escJs(person.name).replace(/[^a-zA-Z0-9]/g, '_') + '-' + hi + '-' + di + '" style="margin:2px 0 4px;"></div>';
      }
      // Details hidden: opened from the ☰ menu (Edu, s.32: only locations on the card).
      _doorDetails += '<div id="fs-dd-' + hi + '-' + di + '" style="display:none;margin:4px 0;padding:6px;border:1px solid #e0d3b0;border-radius:6px;background:#fffdf6;">' + _row + '</div>';
      var _ic = _isItm ? '🔶' : '🚪';
      if (d.palace) _locLines.push(_ic + ' ' + escHtml(d.name) + ' in ' + escHtml(_FS_DOOR_DIR[d.palace] || d.palace));
      _doorMenu.push({ label: _ic + ' ' + escHtml(d.name) + (_isItm ? ' (item)' : d.kind === 'internal' ? ' (internal)' : ' (external)'), act: 'fsToggleDoorDetail(' + hi + ',' + di + ')', help: _isItm ? 'add_item' : d.kind === 'internal' ? 'int_door' : 'ext_door' });
    });


    // ── 🐟 Star waters (aquariums) list ──
    var hasWaters = !!(f.waters && f.waters.length);
    var _watersBody = '', _wLocLines = [];
    if (hasWaters){
      f.waters.forEach(function(w, wi){
        var dirLabel = w.dir ? w.dir : (w.deg != null ? w.deg + '°' : '?');
        var palaceLabel = w.palace ? ' (Palace ' + w.palace + ')' : '';
        if (w.dir || w.palace) _wLocLines.push('🐟 ' + escHtml(w.name) + ' in ' + escHtml(w.dir || ('palace ' + w.palace)));
        _watersBody += '<div style="display:flex;align-items:center;gap:6px;padding:2px 0;">';
        _watersBody += '<span style="font-size:11px;">🐟 <strong>' + escHtml(w.name) + '</strong> — ' + dirLabel + palaceLabel + '</span>';
        _watersBody += '<button onclick="fsRemoveWater(\'' + escJs(person.name) + '\',' + hi + ',' + wi + ')" style="background:#e65100;color:#fff;border:none;border-radius:3px;padding:1px 6px;font-size:10px;cursor:pointer;" title="Remove this aquarium">✕</button>';
        _watersBody += '</div>';
      });
    }
    // ── Saved settings — no longer a separate block: each zone's chips are built
    //    here and shown INSIDE its competence group below (XKDG / Flying Stars). ──
    var _st = f.settings || { water: [], bed: [], desk: [] };
    var _zlbl = { water: '💧 Water', bed: '🛏 Bed', desk: '🪑 Desk' };
    var _zoneChips = { water: '', bed: '', desk: '' };   // clickable chips per zone
    var _zonePanels = '';                                // inline edit panels (rendered after the groups)
    ['water', 'bed', 'desk'].forEach(function(z){
      var arr = _st[z] || [];
      if (!arr.length) return;
      var PAL  = ['N','NE','E','SE','S','SW','W','NW'];
      var PALL = {N:'N 坎',NE:'NE 艮',E:'E 震',SE:'SE 巽',S:'S 離',SW:'SW 坤',W:'W 兌',NW:'NW 乾'};
      arr.forEach(function(s, sidx){
        var eid    = 'fs-set-edit-' + hi + '-' + z + '-' + sidx;
        var nameId = 'fs-setname-' + hi + '-' + z + '-' + sidx;
        var palId  = 'fs-setpal-'  + hi + '-' + z + '-' + sidx;
        // Clickable chip → toggles the inline view/edit/scan panel below.
        var _isShown = !!(window._fsHighlightSaved && window._fsHighlightSaved.zone === z && window._fsHighlightSaved.idx === sidx);
        _zoneChips[z] += '<span onclick="fsToggleSavedEdit(' + hi + ',\'' + z + '\',' + sidx + ')" '
          + 'style="cursor:pointer;margin-right:6px;' + (_isShown
              ? 'color:#fff;background:#1565c0;border-radius:4px;padding:1px 6px;font-weight:bold;'
              : 'color:#1565c0;text-decoration:underline dotted;')
          + '" title="Click to show it on the luopan / edit it">'
          + (_isShown ? '\uD83D\uDC41 ' : '\u2699 ') + escHtml(s.name) + (s.palace ? (' (' + escHtml(s.palace) + ')') : '') + '</span>';
        // Inline view/edit panel (hidden until the chip is clicked)
        var ed = '<div id="' + eid + '" style="display:none;margin:4px 0 8px;padding:8px;background:#fff;border:1px solid #c9a84c;border-radius:6px;">';
        // ☰ on the right of the title (s.34, Edu): Save · Scan dates · Open to edit · Remove.
        var _sArgs = '\'' + escJs(person.name) + '\',' + hi + ',\'' + z + '\',' + sidx;
        var _sItems = [{ label: '✓ Save', act: 'fsSaveSavedSetting(' + _sArgs + ')', help: 'saved_setting' },
                       { label: '🔎 Scan dates', act: 'fsActivateSavedSetting(' + _sArgs + ')', help: 'saved_setting' }];
        if (!s.palace) _sItems.push({ label: '✏️ Open to edit', act: 'fsOpenSavedForEdit(' + _sArgs + ')', help: 'saved_setting' });
        _sItems.push({ label: '🗑 Remove', act: 'fsDeleteSavedSetting(' + _sArgs + ')', danger: true });
        ed += '<div style="display:flex;align-items:flex-start;gap:6px;font-size:11px;font-weight:bold;color:#8a6a1f;margin-bottom:5px;"><div style="flex:1;">'
            + '\u270F\uFE0F Editing the saved ' + _zlbl[z].replace(/^[^ ]+ /, '') + ' \u201C' + escHtml(s.name) + '\u201D'
            + ' <span style="font-weight:normal;color:#999;">\u2014 shown on the luopan. This does not create a new one.</span></div>'
            + (window.XKDGHouseMenus ? window.XKDGHouseMenus.menu('fs-hm-set-' + hi + '-' + z + '-' + sidx, _sItems) : '') + '</div>';
        ed += '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">';
        ed += '<label style="font-size:10px;color:#888;">Name</label>';
        ed += '<input id="' + nameId + '" value="' + escHtml(s.name || '') + '" style="flex:1;min-width:110px;padding:4px 6px;border:1px solid #c9a84c;border-radius:4px;font-size:12px;">';
        if (s.palace){
          ed += '<label style="font-size:10px;color:#888;">Palace</label>';
          ed += '<select id="' + palId + '" style="padding:4px 6px;border:1px solid #00897b;border-radius:4px;font-size:12px;">';
          PAL.forEach(function(p){ ed += '<option value="' + p + '"' + (p === s.palace ? ' selected' : '') + '>' + PALL[p] + '</option>'; });
          ed += '</select>';
        } else {
          var bits = [];
          if (s.houseFacing != null && s.houseFacing !== '') bits.push('Facing ' + s.houseFacing + '°');
          if (s.period      != null && s.period      !== '') bits.push('P' + s.period);
          if (s.doorFacing  != null && s.doorFacing  !== '') bits.push('Door ' + s.doorFacing + '°');
          if (s.water       != null && s.water       !== '') bits.push('Water ' + s.water + '°');
          if (s.bedPalace)  bits.push('Bed ' + s.bedPalace);
          if (s.bedSitting) bits.push('Sit ' + s.bedSitting);
          if (s.deskPalace) bits.push('Desk ' + s.deskPalace);
          if (s.deskFacing) bits.push('Desk facing ' + s.deskFacing + '°');
          if (s.bedWater)   bits.push('Bed 💧 ' + s.bedWater + '°');
          if (s.deskWater)  bits.push('Desk 💧 ' + s.deskWater + '°');
          if (bits.length) ed += '<span style="font-size:10px;color:#777;">' + bits.join(' · ') + '</span>';
        }
        ed += '</div>';
        ed += '</div>';
        _zonePanels += ed;
      });
    });
    // "Saved: 🛏 Bed: yes ⚙name · 🪑 Desk: none" line for one competence group.
    var _savedLine = function(zones){
      var out = '<span style="font-size:10px;color:#999;">Saved:</span> ';
      zones.forEach(function(z){
        var has = !!_zoneChips[z];
        out += '<span style="font-size:10px;color:#5a4410;margin-right:8px;"><strong>' + _zlbl[z] + ':</strong> '
             + (has ? '<span style="color:#2e7d32;font-weight:bold;">yes</span> ' + _zoneChips[z]
                    : '<span style="color:#bbb;">none</span>')
             + '</span>';
      });
      return out;
    };

    // ── Assemble the sub-sections, each with its ☰ menu (session 32) ──
    var _M = function(id, items){ return _HM ? _HM.menu(id + '-' + hi, items) : ''; };
    var _S = function(t, c, m, b){ return _HM ? _HM.section(t, c, m, b) : ('<div>' + t + b + '</div>'); };
    var _g = h.guest && h.guest.name;
    html += _S('👥 People', '#2e7d32', _M('fs-hm-ppl', [
      { html: _memPicker, help: 'add_member' },
      !_g ? { label: '👥 Add a new guest', act: 'fsAddGuest(' + _pq + ')', help: 'add_guest' } : null,
      _g ? { label: '🗑 Remove guest', act: 'fsRemoveGuest(' + _pq + ')', help: 'remove_guest', danger: true } : null
    ]), _memBody);
    html += _S('📍 Address & facing', '#1565c0', _M('fs-hm-addr', [
      h.address ? { label: '🗺 Map', act: 'window.open(\'' + escJs(_mapsUrl) + '\',\'_blank\')', help: 'map' } : null,
      { label: '✏ Address', act: 'fsEditHouseAddress(' + _pq + ')', help: 'address' },
      { label: '📍 Measure facing (map)', act: 'fsFacingFromMap(\'fs-house-facing\')', help: 'measure_facing' },
      { label: '☀️ Sun facing', act: 'if(window.XKDGSunFacing)XKDGSunFacing.openForHouse(' + _pq + ')', help: 'sun_facing' }
    ]), _addrBody);
    html += _S('🏢 Floor', '#2e7d32', _M('fs-hm-floor', [
      { label: '✎ Facing / period', act: 'fsEditFloorFacing(' + _pq + ')', help: 'floor_facing' },
      { label: '📐 Align to the walls', act: 'fsAlignHouseToWalls(' + _pq + ')', help: 'align_walls' },
      { label: '✏ Rename floor', act: 'fsRenameFloor(' + _pq + ')', help: 'rename_floor' },
      { label: '+ Add floor', act: 'fsAddFloor(' + _pq + ')', help: 'add_floor' },
      h.floors.length > 1 ? { label: '🗑 Delete floor', act: 'fsDeleteFloor(' + _pq + ')', help: 'delete_floor', danger: true } : null
    ]), _floorBody);
    // Saved Bed / Desk / Water: menu entries + location lines (details open from ☰).
    var _setMenu = { water: [], bed: [], desk: [] }, _setLoc = { water: [], bed: [], desk: [] };
    var _zIcon = { water: '💧', bed: '🛏', desk: '🪑' };
    ['water', 'bed', 'desk'].forEach(function(z){
      (_st[z] || []).forEach(function(s, sidx){
        var loc = z === 'bed' ? (s.bedPalace || s.palace) : z === 'desk' ? (s.deskPalace || s.palace) : s.palace;
        if (loc) _setLoc[z].push(_zIcon[z] + ' ' + escHtml(s.name || z) + ' in ' + escHtml(loc));
        _setMenu[z].push({ label: _zIcon[z] + ' ' + escHtml(s.name || z), act: 'fsToggleSavedEdit(' + hi + ',\'' + z + '\',' + sidx + ')', help: z === 'water' ? 'add_water' : (z === 'bed' ? 'add_bed' : 'add_desk') });
      });
    });
    var _locHtml = function(lines){
      return lines.length ? '<div style="font-size:12px;color:#444;line-height:1.6;">' + lines.join('<br>') + '</div>'
                          : '<div style="font-size:11px;color:#aaa;">—</div>';
    };
    var _sep = { html: '<span style="font-size:10px;color:#999;">ADD</span>' };
    html += _S('🚪 XKDG — doors, items, bed, desk', '#8a6a1f', _M('fs-hm-xkdg', [].concat(
      _doorMenu, _setMenu.bed, _setMenu.desk,
      (_doorMenu.length || _setMenu.bed.length || _setMenu.desk.length) ? [_sep] : [],
      [{ label: '+ External Door', act: 'fsAddDoor(' + _pq + ',\'external\')', help: 'ext_door' },
       { label: '+ Internal Door', act: 'fsAddDoor(' + _pq + ',\'internal\')', help: 'int_door' },
       { label: '🔶 Add item', act: 'fsAddDoor(' + _pq + ',\'item\')', help: 'add_item' },
       { label: '🛏 Add Bed', act: 'fsOpenZoneForHouse(' + _pq + ',\'bed\')', help: 'add_bed' },
       { label: '🪑 Add Desk', act: 'fsOpenZoneForHouse(' + _pq + ',\'desk\')', help: 'add_desk' }]
    )), _locHtml(_locLines.concat(_setLoc.bed, _setLoc.desk)) + _doorDetails);
    var _aqDetail = _watersBody ? '<div id="fs-aq-' + hi + '" style="display:none;margin:4px 0;padding:6px;border:1px solid #b2dfdb;border-radius:6px;background:#f6fbfa;">' + _watersBody + '</div>' : '';
    html += _S('⭐ Flying Stars — water', '#00897b', _M('fs-hm-fs', [].concat(
      _watersBody ? [{ label: '🐟 Aquariums', act: 'fsToggleEl(\'fs-aq-' + hi + '\')', help: 'add_water' }] : [],
      _setMenu.water,
      (_watersBody || _setMenu.water.length) ? [_sep] : [],
      [{ label: '💧 Add Water', act: 'fsOpenZoneForHouse(' + _pq + ',\'water\')', help: 'add_water' }]
    )), _locHtml(_wLocLines.concat(_setLoc.water)) + _aqDetail);
    // Inline edit/scan panels for the saved chips (hidden until a chip is clicked).
    html += _zonePanels;
    html += '</div>'; // close .fs-house-body (collapsible)
    html += '</div>';
  });
  if (_hiddenN) html += '<div style="font-size:11px;color:#777;margin:4px 2px;">🙈 ' + _hiddenN + ' hidden house' + (_hiddenN > 1 ? 's' : '') + ' — <a href="#" onclick="fsHouseDB();return false;" style="color:#2e7d32;font-weight:bold;">🗄 Houses DB</a></div>';
  list.innerHTML = html;
}

// Toggle a house card's detail body. Default is collapsed; state is kept in
// memory so it survives the frequent re-renders of the house list.
function fsToggleHouseDetails(personName, hi, btn){
  try {
    if (!window._fsHouseExpanded) window._fsHouseExpanded = {};
    var key = personName + '|' + hi;
    var body = document.getElementById('fs-house-body-' + hi);
    if (!body) return;
    var isHidden = (body.style.display === 'none' || body.style.display === '');
    if (isHidden){
      body.style.display = 'block';
      window._fsHouseExpanded[key] = true;
      if (btn){ btn.innerHTML = '▾ Hide'; btn.title = 'Hide details'; btn.style.background = '#2e7d32'; btn.style.color = '#fff'; }
    } else {
      body.style.display = 'none';
      window._fsHouseExpanded[key] = false;
      if (btn){ btn.innerHTML = '▸ Open'; btn.title = 'Open details & tools (Add water / bed / desk / floor…)'; btn.style.background = '#eef5ee'; btn.style.color = '#2e7d32'; }
    }
  } catch(e){ console.warn('fsToggleHouseDetails', e); }
}

/** Header "+ Add a new house": create a house, optionally importing the
 *  current Main-Luopan consultation (House Facing / Period / door) as its data. */
function fsAddNewHouse(){
  var person = fsGetActivePersonForHouse();
  if (!person){ alert('Load a person (A or B) first.'); return; }
  var name = prompt('Name of the new house (e.g. "Vienna apartment"):');
  if (name === null || !name.trim()) return;
  name = name.trim();

  var hf = parseFloat((document.getElementById('fs-house-facing') || {}).value);
  var pd = parseInt((document.getElementById('fs-period') || {}).value, 10);
  var df = parseFloat((document.getElementById('fs-facing') || {}).value);
  var wt = parseFloat((document.getElementById('fs-water') || {}).value);
  var hasConsult = !isNaN(hf) || !isNaN(pd) || !isNaN(df);

  var importIt = false;
  if (hasConsult){
    importIt = confirm('Import the current Main Luopan consultation into "' + name + '"?\n\n'
      + 'Facing: ' + (isNaN(hf) ? '—' : hf + '\u00b0') + '   Period: ' + (isNaN(pd) ? '—' : pd)
      + (isNaN(df) ? '' : '   Door: ' + df + '\u00b0')
      + '\n\nOK = import these as the house\u2019s facing/period.\nCancel = start an empty house and fill it in yourself.');
  }
  var facing = (importIt && !isNaN(hf)) ? hf : null;
  var period = (importIt && !isNaN(pd)) ? pd : null;
  var doors = [];
  if (importIt && !isNaN(df)) doors.push({ name: 'Main door', facing: df, water: (!isNaN(wt) ? wt : null) });

  var house = {
    name: name, sameFacing: true, houseFacing: facing, period: period,
    floors: [{ label: 'Floor 1', facing: facing, period: period, doors: doors, waters: [], settings: { water: [], bed: [], desk: [] } }],
    activeFloor: 0
  };
  // ── Owner (intestatario #1) ───────────────────────────────────────────
  // Person A's current data (the usual owner). If the entered owner matches
  // Person A we reuse their birth data; otherwise we ask for it and save them.
  var pAName = ((document.getElementById('person-name') || {}).value || '').trim();
  var pADate = ((document.getElementById('person-date') || {}).value || '').trim();
  var pATime = ((document.getElementById('person-time') || {}).value || '').trim();

  var owner = prompt('Who is this house registered to?  (owner — occupant #1)', pAName || '');
  if (owner === null) return;
  owner = owner.trim();
  if (!owner){ alert('An owner name is required.'); return; }

  var oDate, oTime;
  if (pAName && owner.toLowerCase() === pAName.toLowerCase() && pADate){
    oDate = pADate; oTime = pATime || '';
  } else {
    // Birth date is asked DAY/MONTH/YEAR (DD-MM-YYYY) and stored internally as
    // YYYY-MM-DD so the rest of the app (Bazi, lookups, person DB) keeps working.
    // Old YYYY-MM-DD input is still accepted for backwards compatibility.
    oDate = prompt('Birth date of ' + owner + '  (DD-MM-YYYY):', '');
    if (oDate === null) return;
    oDate = oDate.trim().replace(/\//g, '-');
    if (oDate){
      var _m;
      if ((_m = oDate.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/))){
        oDate = _m[3] + '-' + ('0'+_m[2]).slice(-2) + '-' + ('0'+_m[1]).slice(-2);
      } else if (!/^\d{4}-\d{2}-\d{2}$/.test(oDate)){
        alert('Please use the format DD-MM-YYYY (e.g. 23-07-1985).'); return;
      }
    }
    oTime = prompt('Birth time of ' + owner + '  (HH:MM — leave blank if unknown):', '12:00');
    if (oTime === null) oTime = '';
    oTime = oTime.trim();
  }

  house.personName = owner;
  house.birthDate  = oDate || null;
  house.birthTime  = oTime || null;

  // The house belongs to its owner → store it under the owner's key, so it
  // shows in that person's House Profiles once they become Person A.
  var all = _fsHousesLoad();
  if (!all[owner]) all[owner] = [];
  var newIdx = all[owner].length;
  all[owner].push(house);
  _fsHousesSave(all);
  _fsUpsertPersonDB(house.personName, house.birthDate, house.birthTime, house.category, false);   // unify owner into people DB
  _fsActiveHouseSet(owner, newIdx);     // new house becomes active
  // Make the settings sections target the new house by default
  window._fsSettingHouseIdx = newIdx; window._fsSettingFloorIdx = null;
  // Bring the owner into Person A (and load the chart if we imported one).
  if (importIt) fsLoadHouse(owner, newIdx);
  else _fsLoadOwnerIntoPersonA(house);
  fsRenderHouseProfiles();
  if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
}

// ── House categories (free, user-defined) + address ──────────────
function _fsCatsLoad(){ try { var c = JSON.parse(localStorage.getItem('xkdg_house_categories') || 'null'); return (Array.isArray(c) && c.length) ? c : ['Mine', 'Students', 'Clients', 'Friends']; } catch(e){ return ['Mine', 'Students', 'Clients', 'Friends']; } }
function _fsCatsSave(arr){ try { localStorage.setItem('xkdg_house_categories', JSON.stringify(arr)); } catch(e){} }

function fsSetHouseCategory(personName, houseIdx, val){
  // Kept for compatibility: the folder now lives on the PERSON, houses follow.
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx];
    var owner = (h && h.personName) || personName;
    if (typeof xkdgPickFolderForPerson === 'function') xkdgPickFolderForPerson(owner, val);
  } catch(e){ console.warn('fsSetHouseCategory', e); }
}
function fsEditHouseAddress(personName, houseIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    var a = prompt('Address of this house (street, city, country):', h.address || '');
    if (a === null) return;
    h.address = a.trim() ? a.trim() : null;
    _fsHousesSave(all);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsEditHouseAddress', e); }
}

function fsEditHouseDrive(personName, houseIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    var u = prompt('Google Drive folder link for this client\n(open the folder in Drive → Share → Copy link, then paste here):', h.driveUrl || '');
    if (u === null) return;
    u = u.trim();
    if (u && !/^https?:\/\//i.test(u)){ alert('Please paste a full link starting with http:// or https://'); return; }
    h.driveUrl = u || null;
    _fsHousesSave(all);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsEditHouseDrive', e); }
}
function fsFilterHouses(val){
  window._fsHouseFilter = (val === '__all__' ? null : val);
  fsRenderHouseProfiles();
}

// ── House ↔ Person (name + birth date) unification ───────────────
/** Read the loaded person's name + birth date/time from Person A/B inputs. */
function _fsActivePersonData(){
  var p = fsGetActivePersonForHouse();
  if (!p) return null;
  var dEl = document.getElementById(p.who === 'B' ? 'person-date-b' : 'person-date');
  var tEl = document.getElementById(p.who === 'B' ? 'person-time-b' : 'person-time');
  var d = ((dEl && dEl.value) || '').trim();
  if (!d && p.who === 'B'){ var yEl = document.getElementById('person-year-b'); d = ((yEl && yEl.value) || '').trim(); }
  var t = ((tEl && tEl.value) || '').trim();
  return { name: p.name, who: p.who, birthDate: d, birthTime: t };
}

/** Non-destructive upsert of a house owner into the people DB
 *  (xkdg_persons_a / _b), adding a `category` tag — to unify house owners
 *  with the saved-people archive. `force` overwrites an existing birth date. */
function _fsUpsertPersonDB(name, birthDate, birthTime, category, force){
  if (!name) return;
  try {
    var A = JSON.parse(localStorage.getItem('xkdg_persons_a') || '{}');
    var B = JSON.parse(localStorage.getItem('xkdg_persons_b') || '{}');
    var key, arch;
    if (B[name] && !A[name]) { key = 'xkdg_persons_b'; arch = B; } else { key = 'xkdg_persons_a'; arch = A; }
    var rec = arch[name] || {};
    if (birthDate) rec.date = force ? birthDate : (rec.date || birthDate);
    if (birthTime && !rec.time) rec.time = birthTime;
    if (!rec.time) rec.time = '12:00';
    // A house only SEEDS the folder of a person who has none: the person's own
    // folder wins (it may have been changed from the DB after the house was made).
    if (category && !rec.category) rec.category = category;
    if (!rec.savedAt) rec.savedAt = Date.now();
    arch[name] = rec;
    localStorage.setItem(key, JSON.stringify(arch));
  } catch(e){ console.warn('upsert person DB', e); }
}
/** Sync: pull name/birth from Person A/B into the house; and if a Person A/B
 *  field is empty, push the house value back into it (transfer to the person DB). */
function fsSyncHousePerson(personName, houseIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    if (!h.personName) h.personName = personName;
    var pd = _fsActivePersonData();
    if (pd){
      if (pd.name) h.personName = pd.name;
      if (pd.birthDate) h.birthDate = pd.birthDate;
      if (pd.birthTime) h.birthTime = pd.birthTime;
      var nameEl = document.getElementById(pd.who === 'B' ? 'person-name-b' : 'person-name');
      var dateEl = document.getElementById(pd.who === 'B' ? 'person-date-b' : 'person-date');
      var timeEl = document.getElementById(pd.who === 'B' ? 'person-time-b' : 'person-time');
      if (nameEl && !nameEl.value && h.personName) nameEl.value = h.personName;
      if (dateEl && !dateEl.value && h.birthDate) dateEl.value = h.birthDate;
      if (timeEl && !timeEl.value && h.birthTime) timeEl.value = h.birthTime;
    }
    _fsHousesSave(all);
    if (h.personName) _fsUpsertPersonDB(h.personName, h.birthDate, h.birthTime, h.category, true);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsSyncHousePerson', e); }
}
/** Manually edit the house's person name + birth date (and push to an empty Person A/B). */
function fsEditHousePerson(personName, houseIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    var nm = prompt('Person name for this house:', h.personName || personName || '');
    if (nm === null) return;
    // Pre-fill the prompt in DD-MM-YYYY (the user-friendly format) but keep storing
    // YYYY-MM-DD internally so Bazi / lookups keep working.
    var _pre = '';
    if (h.birthDate){
      var _mp = h.birthDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      _pre = _mp ? (_mp[3] + '-' + _mp[2] + '-' + _mp[1]) : h.birthDate;
    }
    var bd = prompt('Birth date (DD-MM-YYYY, e.g. 23-07-1985):', _pre);
    if (bd === null) return;
    bd = bd.trim().replace(/\//g, '-');
    if (bd){
      var _mb;
      if ((_mb = bd.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/))){
        bd = _mb[3] + '-' + ('0'+_mb[2]).slice(-2) + '-' + ('0'+_mb[1]).slice(-2);
      } else if (!/^\d{4}-\d{2}-\d{2}$/.test(bd)){
        alert('Please use the format DD-MM-YYYY (e.g. 23-07-1985).'); return;
      }
    }
    h.personName = nm.trim() || h.personName || personName;
    h.birthDate  = bd ? bd : null;
    _fsHousesSave(all);
    if (h.personName) _fsUpsertPersonDB(h.personName, h.birthDate, h.birthTime, h.category, true);
    var p = fsGetActivePersonForHouse();
    if (p){
      var nameEl = document.getElementById(p.who === 'B' ? 'person-name-b' : 'person-name');
      var dateEl = document.getElementById(p.who === 'B' ? 'person-date-b' : 'person-date');
      if (nameEl && !nameEl.value && h.personName) nameEl.value = h.personName;
      if (dateEl && !dateEl.value && h.birthDate) dateEl.value = h.birthDate;
    }
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsEditHousePerson', e); }
}

function fsSaveHouse(){
  const person = fsGetActivePersonForHouse();
  if (!person){ alert('Load a person (A or B) first.'); return; }

  const hfVal     = (document.getElementById('fs-house-facing') || {}).value || '';
  const perVal    = (document.getElementById('fs-period') || {}).value || '';
  const facingVal = (document.getElementById('fs-facing') || {}).value || '';
  const xkdgWVal  = (document.getElementById('fs-water') || {}).value || '';

  if (!hfVal && !facingVal){ alert('Enter at least a House Facing or a Door Facing first.'); return; }

  var all = _fsHousesLoad();
  var houses = all[person.name] || [];

  // No house yet for this person → create a new one (same as "+ Add a new house").
  if (!houses.length){ fsAddNewHouse(); return; }

  // Otherwise ask WHICH house (or a new one) to save this chart into.
  var lines = ['Save this chart into which house?', '', '0 = \u2795 New house'];
  houses.forEach(function(h, i){ lines.push((i + 1) + ' = ' + h.name); });
  var pick = prompt(lines.join('\n'), '1');
  if (pick === null) return;
  pick = parseInt(pick, 10);
  if (isNaN(pick)){ alert('Please type a number.'); return; }
  if (pick === 0){ fsAddNewHouse(); return; }
  var hIdx = pick - 1;
  if (hIdx < 0 || hIdx >= houses.length){ alert('Invalid choice.'); return; }
  var h = houses[hIdx];

  // Which floor?
  _fsActiveFloor(h);                                       // ensure floors[]
  var fIdx = (h.activeFloor || 0);
  if (h.floors.length > 1){
    var flines = ['Into which floor of "' + h.name + '"?'];
    h.floors.forEach(function(fl, i){ flines.push((i + 1) + ' = ' + (fl.label || ('Floor ' + (i + 1)))); });
    var fp = prompt(flines.join('\n'), String(fIdx + 1));
    if (fp === null) return;
    fp = parseInt(fp, 10);
    if (isNaN(fp) || fp < 1 || fp > h.floors.length){ alert('Invalid floor.'); return; }
    fIdx = fp - 1;
  }
  var floor = h.floors[fIdx];

  // Write the chart (facing / period / main door) into the chosen floor.
  var facingNum = hfVal  ? parseFloat(hfVal) : null;
  var periodNum = perVal ? parseInt(perVal, 10) : null;
  var _oldFac = _fsFloorFacing(h, floor);
  if (h.sameFacing){
    if (facingNum != null) h.houseFacing = facingNum;     // shared across floors
    if (periodNum != null) h.period = periodNum;
  }
  if (facingNum != null) floor.facing = facingNum;
  if (facingNum != null) fsAlignFloorsToFacing(h, h.sameFacing ? h.floors : [floor], _oldFac, facingNum);
  if (periodNum != null) floor.period = periodNum;
  if (facingVal){
    var door = { name: 'Main door', facing: parseFloat(facingVal), water: (xkdgWVal ? parseFloat(xkdgWVal) : null) };
    if (!floor.doors) floor.doors = [];
    if (floor.doors.length) floor.doors[0] = door; else floor.doors.push(door);
  }
  h.activeFloor = fIdx;
  _fsHousesSave(all);
  _fsActiveHouseSet(person.name, hIdx);
  window._fsSettingHouseIdx = hIdx; window._fsSettingFloorIdx = fIdx;
  fsRenderHouseProfiles();
  if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
  alert('Chart saved into "' + h.name + '" \u00b7 ' + (floor.label || ('Floor ' + (fIdx + 1))) + '.');
}

function fsRenameHouse(personName, houseIdx){
  try {
    var all = _fsHousesLoad();
    var h = all[personName] && all[personName][houseIdx]; if (!h) return;
    var nm = prompt('Rename house:', h.name || '');
    if (nm === null || !nm.trim()) return;
    h.name = nm.trim();
    _fsHousesSave(all);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsRenameHouse', e); }
}

// Load a house's active occupants into the global Person A (+ Person B) inputs and
// recalculate, so every date / Feng Shui scan automatically uses them:
//   • owner (#1) → Person A   (unless ownerAway → owner hidden, not scanned)
//   • guest (#2) → Person B   (cohabit). If only one active occupant → B cleared.
// Guarded so it does nothing when already loaded and cannot re-enter itself.
function _fsLoadHouseOccupants(house){
  try {
    if (!house || window._fsLoadingOwner) return;
    var occ = [];
    if (!house.ownerAway && (house.personName || house.birthDate)){
      occ.push({ name: (house.personName||''), date: (house.birthDate||''), time: (house.birthTime||'') });
    }
    if (house.guest && (house.guest.name || house.guest.birthDate)){
      occ.push({ name: (house.guest.name||''), date: (house.guest.birthDate||''), time: (house.guest.birthTime||'') });
    }
    if (!occ.length) return;
    window._fsLoadingOwner = true;
    try {
      // Person A = first active occupant
      var a = occ[0];
      var nA = document.getElementById('person-name'), dA = document.getElementById('person-date'), tA = document.getElementById('person-time');
      if (nA && dA){
        var sameA = ((nA.value||'').trim().toLowerCase() === a.name.trim().toLowerCase()) && ((dA.value||'').trim() === a.date.trim());
        if (!sameA){
          if (a.name) nA.value = a.name;
          if (a.date) dA.value = a.date;
          if (tA && a.time) tA.value = a.time;
          if (a.date && typeof calculatePerson === 'function') calculatePerson('A');
        }
      }
      // Person B = second active occupant; otherwise clear B.
      if (occ.length >= 2){
        var b = occ[1];
        var nB = document.getElementById('person-name-b'), dB = document.getElementById('person-date-b'), tB = document.getElementById('person-time-b');
        if (nB && dB){
          var sameB = ((nB.value||'').trim().toLowerCase() === b.name.trim().toLowerCase()) && ((dB.value||'').trim() === b.date.trim());
          if (!sameB){
            if (b.name) nB.value = b.name;
            if (b.date) dB.value = b.date;
            if (tB && b.time) tB.value = b.time;
            if (b.date && typeof calculatePerson === 'function') calculatePerson('B');
          }
        }
      } else {
        if (typeof fsClearPersonB === 'function') fsClearPersonB();
      }
    } finally { window._fsLoadingOwner = false; }
  } catch(e){ window._fsLoadingOwner = false; console.warn('_fsLoadHouseOccupants', e); }
}
// Back-compat name used by existing callers.
function _fsLoadOwnerIntoPersonA(house){ return _fsLoadHouseOccupants(house); }

// ── Guest (intestatario #2) ──────────────────────────────────────────────
// Default relationship is "cohabit": owner #1 → Person A, guest #2 → Person B,
// so every Feng Shui / date scan considers both (exactly like A + B).
function fsAddGuest(personName, hi){
  try {
    var all = _fsHousesLoad();
    var house = (all[personName] || [])[hi]; if (!house) return;
    var name = prompt('Guest name (occupant #2 — invited to stay):', '');
    if (name === null || !name.trim()) return;
    name = name.trim();
    var date = prompt('Birth date of ' + name + '  (DD-MM-YYYY):', '');
    if (date === null) return;
    date = date.trim().replace(/\//g, '-');
    if (date){
      var _md;
      if ((_md = date.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/))){
        date = _md[3] + '-' + ('0'+_md[2]).slice(-2) + '-' + ('0'+_md[1]).slice(-2);
      } else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)){
        alert('Please use the format DD-MM-YYYY (e.g. 23-07-1985).'); return;
      }
    }
    var time = prompt('Birth time of ' + name + '  (HH:MM — leave blank if unknown):', '12:00');
    if (time === null) time = '';
    time = time.trim();
    house.guest = { name: name, birthDate: date || null, birthTime: time || null };
    house.ownerAway = false;   // cohabit by default
    _fsHousesSave(all);
    _fsUpsertPersonDB(name, date, time, house.category, false);
    _fsLoadHouseOccupants(house);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsAddGuest', e); }
}

// away=true → guest acts as #1, owner hidden from scans (kept, recoverable).
// away=false → cohabit (owner #1 + guest #2 both scanned).
function fsSetGuestAway(personName, hi, away){
  try {
    var all = _fsHousesLoad();
    var house = (all[personName] || [])[hi]; if (!house) return;
    house.ownerAway = !!away;
    _fsHousesSave(all);
    _fsLoadHouseOccupants(house);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsSetGuestAway', e); }
}

function fsRemoveGuest(personName, hi){
  try {
    var all = _fsHousesLoad();
    var house = (all[personName] || [])[hi]; if (!house) return;
    if (!house.guest) return;
    if (!confirm('Remove guest "' + (house.guest.name || '') + '" from this house?')) return;
    delete house.guest;
    house.ownerAway = false;
    _fsHousesSave(all);
    _fsLoadHouseOccupants(house);
    fsRenderHouseProfiles();
  } catch(e){ console.warn('fsRemoveGuest', e); }
}

function fsLoadHouse(personName, houseIdx){
  const all = _fsHousesLoad();
  const houses = all[personName] || [];
  const h = houses[houseIdx];
  if (!h) return;
  try { _fsRestoreLuopanView(); } catch(e){}   // a house switch returns to the luopan (avoid a stale plan)
  try { window._fsLoadedHouse = { personName: personName, houseIdx: houseIdx, address: (h.address || '') }; } catch(e){}

  var f = _fsActiveFloor(h);
  var effFacing = _fsFloorFacing(h, f);
  var effPeriod = _fsFloorPeriod(h, f);

  // Load (effective) House Facing + Period
  if (effFacing != null){ const el = document.getElementById('fs-house-facing'); if (el){ el.value = effFacing; } }
  if (effPeriod != null){ const el = document.getElementById('fs-period');       if (el){ el.value = effPeriod; } }
  // Load active floor's first door Facing + Water into Luopan inputs
  var doors = f.doors || [];
  if (doors.length > 0){
    var d0 = doors[0];
    if (d0.facing != null){ const el = document.getElementById('fs-facing'); if (el){ el.value = d0.facing; } }
    if (d0.water != null){ const el = document.getElementById('fs-water'); if (el){ el.value = d0.water; } }
  }
  // Session 49 (Edu): the DEFAULT facing is always the HOUSE facing. Whatever facing was being viewed
  // (a door, the bed, a desk), when the app / the house is opened again the luopan is back on the
  // House Facing; the others are one tap away ("change" on the luopan, or ☰ → FACING).
  if (effFacing != null){
    const fe = document.getElementById('fs-facing'), we = document.getElementById('fs-water');
    const same = doors.length > 0 && doors[0].facing != null && Math.abs(parseFloat(doors[0].facing) - parseFloat(effFacing)) < 0.05;
    if (fe) fe.value = effFacing;
    if (we && !same) we.value = '';
    window._fsFacingPick = null; window._fsFacingPickDeg = null;
  }
  // Restore this house/floor's hand-composed manual chart (or clear if none).
  _fsRestoreManualChartForHouse(f);
  // Turn on Flying Stars if facing+period are available
  if (effFacing != null && effPeriod != null && !FS_STARS_ON){
    fsToggleStars();
  }
  // Auto-insert this house's owner (intestatario #1) into Person A.
  _fsLoadOwnerIntoPersonA(h);
  fsRedraw();
}

/** Auto-load active house profile for the given person name.
 *  Called when a person is loaded or toggled ON. */
function fsAutoLoadHouse(personName){
  if (!personName) return;
  var all = _fsHousesLoad();
  var houses = all[personName] || [];
  if (houses.length > 0){
    var activeIdx = _fsActiveHouseGet(personName);
    if (activeIdx >= houses.length) activeIdx = 0;
    fsLoadHouse(personName, activeIdx);
  }
  if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
}

/** Clear Luopan FS inputs (called when a person is toggled OFF). */
function fsClearHouseInputs(){
  var ids = ['fs-house-facing', 'fs-period', 'fs-facing', 'fs-water'];
  ids.forEach(function(id){
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  if (typeof fsRedraw === 'function') fsRedraw();
}

function fsDeleteHouse(personName, houseIdx, skipConfirm){
  if (!skipConfirm && !confirm('Delete this house profile?')) return;
  const all = _fsHousesLoad();
  if (!all[personName]) return;
  all[personName].splice(houseIdx, 1);
  if (!all[personName].length) delete all[personName];
  _fsHousesSave(all);
  // Adjust active index
  var activeIdx = _fsActiveHouseGet(personName);
  var remaining = (all[personName] || []).length;
  if (remaining === 0) { _fsActiveHouseSet(personName, 0); fsClearHouseInputs(); }
  else if (houseIdx === activeIdx) { _fsActiveHouseSet(personName, 0); fsLoadHouse(personName, 0); }
  else if (houseIdx < activeIdx) { _fsActiveHouseSet(personName, activeIdx - 1); }
  fsRenderHouseProfiles();
}

// Session 32 (Edu): an EXTERNAL door can store the PALACE it sits in (its location seen from
// the centre of the house, not the way it faces). The QMDJ Li Qi chart uses it as the Qi
// mouth. Accepts N/NE/E/SE/S/SW/W/NW, Kan/Gen/Zhen/Xun/Li/Kun/Dui/Qian or the Luo Shu number.
var _FS_DOOR_PAL = { n:1, kan:1, '1':1, ne:8, gen:8, '8':8, e:3, zhen:3, '3':3, se:4, xun:4, '4':4,
                     s:9, li:9, '9':9, sw:2, kun:2, '2':2, w:7, dui:7, '7':7, nw:6, qian:6, '6':6 };
var _FS_DOOR_PAL_NAME = { 1:'Kan N', 8:'Gen NE', 3:'Zhen E', 4:'Xun SE', 9:'Li S', 2:'Kun SW', 7:'Dui W', 6:'Qian NW' };
function _fsParseDoorPalace(str){
  if (str == null) return null;
  var k = String(str).trim().toLowerCase();
  if (!k) return null;
  return _FS_DOOR_PAL.hasOwnProperty(k) ? _FS_DOOR_PAL[k] : undefined;   // undefined = invalid
}
var _FS_ITEM_PAL_ASK = 'Palace where it IS (seen from the centre of the house).\n'
  + 'N, NE, E, SE, S, SW, W, NW (or Kan, Gen...). Leave empty if unknown:';
var _FS_DOOR_DIR = { 1:'N', 8:'NE', 3:'E', 4:'SE', 9:'S', 2:'SW', 7:'W', 6:'NW' };
var _FS_DOOR_PAL_ASK = 'Palace where this door IS (seen from the centre of the house - not where it faces).\n'
  + 'N, NE, E, SE, S, SW, W, NW (or Kan, Gen...). Used as the Qi mouth by QMDJ Li Qi.\nLeave empty if unknown:';

// ── DOOR CRUD ───────────────────────────────────────────────────

function fsAddDoor(personName, houseIdx, kind){
  kind = (kind === 'internal' || kind === 'item') ? kind : 'external';
  var isInt = (kind === 'internal'), isItem = (kind === 'item');
  // Session 32 (Edu): "Add item" = ANY object whose ZS facing you measure (altar, sofa,
  // cash desk, statue…), optionally with a yang LS source. Stored like a door (kind 'item').
  var dName = prompt(isItem ? 'Name of the item\n(e.g. "Altar", "Sofa", "Cash desk"):'
                            : 'Name for this ' + (isInt ? 'INTERNAL door / room' : 'EXTERNAL door / facade') +
                              '\n(e.g. "' + (isInt ? 'Study door' : 'Garage door, South facade') + '"):');
  if (!dName || !dName.trim()) return;
  var facingStr = prompt('XKDG Facing degree (\u00b0) for this ' + (isItem ? 'item (\u6b63\u795e Zheng Shen)' : isInt ? 'internal door' : 'door') + ':');
  if (!facingStr) return;
  var facing = parseFloat(facingStr);
  if (isNaN(facing)){ alert('Invalid degree.'); return; }
  var waterStr = prompt(isItem ? 'Yang source degree (\u00b0) \u2014 \u96f6\u795e Ling Shen (water, light\u2026)\n(leave empty if none):'
                        : 'XKDG ' + (isInt ? 'Fountain' : 'Water') + ' degree (\u00b0) for this ' +
                        (isInt ? 'room' : 'door') + '\n(leave empty if none):');
  var water = (waterStr && waterStr.trim()) ? parseFloat(waterStr) : null;
  if (water !== null && isNaN(water)){ alert('Invalid water degree.'); return; }
  var palace = null;
  var palStr = prompt(kind === 'external' ? _FS_DOOR_PAL_ASK : _FS_ITEM_PAL_ASK);
  palace = _fsParseDoorPalace(palStr);
  if (palace === undefined){ alert('Palace not recognised - left empty. Edit it (\u270f) to set it.'); palace = null; }

  var all = _fsHousesLoad();
  if (!all[personName] || !all[personName][houseIdx]) return;
  var _f = _fsActiveFloor(all[personName][houseIdx]);
  var _nd = { name: dName.trim(), facing: facing, water: water, kind: kind };
  if (palace) _nd.palace = palace;
  _f.doors.push(_nd);
  _fsHousesSave(all);
  fsRenderHouseProfiles();
}

function fsEditDoor(personName, houseIdx, doorIdx){
  var all = _fsHousesLoad();
  if (!all[personName] || !all[personName][houseIdx]) return;
  var doors = _fsActiveFloor(all[personName][houseIdx]).doors;
  var d = doors[doorIdx];
  if (!d) return;

  var _isItem = (d.kind === 'item');
  var newName = prompt(_isItem ? 'Item name:' : 'Door name:', d.name);
  if (newName === null) return;  // cancelled
  var facingStr = prompt('XKDG Facing degree (°):', d.facing != null ? String(d.facing) : '');
  if (facingStr === null) return;
  var waterStr = prompt(_isItem ? 'Yang source degree (°) — Ling Shen (leave empty if none):' : 'XKDG Water degree (°) (leave empty if none):', d.water != null ? String(d.water) : '');
  if (waterStr === null) return;

  var facing = facingStr.trim() ? parseFloat(facingStr) : null;
  var water  = waterStr.trim()  ? parseFloat(waterStr)  : null;
  if (facing !== null && isNaN(facing)){ alert('Invalid facing degree.'); return; }
  if (water  !== null && isNaN(water)){ alert('Invalid water degree.'); return; }

  {
    var palStr = prompt((d.kind === 'internal' || _isItem) ? _FS_ITEM_PAL_ASK : _FS_DOOR_PAL_ASK, d.palace ? (_FS_DOOR_PAL_NAME[d.palace] || '').split(' ')[1] : '');
    if (palStr === null) return;
    var pal = _fsParseDoorPalace(palStr);
    if (pal === undefined){ alert('Invalid palace.'); return; }
    if (pal) d.palace = pal; else delete d.palace;
  }
  d.name   = (newName && newName.trim()) ? newName.trim() : d.name;
  d.facing = facing;
  d.water  = water;
  _fsHousesSave(all);
  fsRenderHouseProfiles();
}

// SCAN button, right in House Profiles (Edu, session 23: "nella stessa sezione
// quando si sono inseriti i dati, ci deve essere un pulsante SCAN... facciata
// Zheng Shen e acqua Ling Shen" — House Profiles must stay pure XKDG, no QMDJ).
// Reuses the EXACT SAME validation and date-scan engine fsFindDates() already
// uses (fsSlotForDeg / fsIsZhengShen / fsIsLingShen / hexConnectionLabels /
// fsFindMatchingDatesForSetup) — just fed from the door's OWN saved facing/
// water instead of the Luopan screen's fs-facing/fs-water inputs, which are a
// SEPARATE field the student never touched. Results render INLINE, right here.
function fsScanDoorDates(personName, houseIdx, doorIdx){
  var all = _fsHousesLoad();
  if (!all[personName] || !all[personName][houseIdx]) { alert('House not found.'); return; }
  var doors = _fsActiveFloor(all[personName][houseIdx]).doors;
  var d = doors[doorIdx];
  if (!d || d.facing == null) { alert('Set a Facing degree for this door first (\u270f).'); return; }

  var fSlot = fsSlotForDeg(d.facing);
  if (!fsIsZhengShen(fSlot.yun)) { alert('This door\u2019s facing (yun ' + fSlot.yun + ') is NOT Zheng Shen \u2014 edit the door (\u270f) and pick a Zheng Shen facing.'); return; }
  var wSlot = null;
  if (d.water != null) {
    wSlot = fsSlotForDeg(d.water);
    if (!fsIsLingShen(wSlot.yun)) { alert('This water (yun ' + wSlot.yun + ') is NOT Ling Shen \u2014 edit the door (\u270f) and pick a Ling Shen water.'); return; }
    var facingCenter = fSlot.startDeg + 2.8125;
    var dist = fsAngularDist(facingCenter, wSlot.centerDeg);
    if (dist > FS_WATER_MAX_DEG) { alert('Water is ' + dist.toFixed(1) + '\u00b0 from facing \u2014 exceeds the \u00b1' + FS_WATER_MAX_DEG + '\u00b0 limit.'); return; }
    var lbls = fsWaterMatchVsFacing(fSlot, wSlot);
    if (lbls.length === 0) { alert('Water hex does not communicate with the facing hex via any rule \u2014 pick a compatible water.'); return; }
  }

  var boxId = 'fs-doorscan-' + personName.replace(/[^a-zA-Z0-9]/g, '_') + '-' + houseIdx + '-' + doorIdx;
  var box = document.getElementById(boxId);
  if (!box) { alert('Results box not found \u2014 reopen House Profiles and try again.'); return; }
  box.innerHTML = '<div style="font-size:11px;color:#888;">Scanning\u2026</div>';

  window._fsLastRescan = function () { fsScanDoorDates(personName, houseIdx, doorIdx); };
  var matches = fsFindMatchingDatesForSetup(fSlot, wSlot);
  if (matches === null) { box.innerHTML = ''; return; }   // alert already shown by fsFindMatchingDatesForSetup
  window._fsShowingMatching = true;
  fsRenderMatchingDatesTable(fSlot, wSlot, matches, boxId);
  // Pure Yin / Pure Yang of this door's facing + water (considered when available).
  if (wSlot && typeof fsYinYangMatch === 'function') {
    var _yy = !!fsYinYangMatch(fSlot.startDeg + 2.8125, wSlot.centerDeg);
    box.insertAdjacentHTML('afterbegin', '<div style="font-size:11px;margin:2px 0 6px;color:' + (_yy ? '#2e7d32' : '#888') + ';">'
      + (_yy ? '☯ Pure Yin / Pure Yang: <b>✓ facing and water match</b>' : '☯ Pure Yin / Pure Yang: — not available for this facing/water') + '</div>');
  }
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function fsRemoveDoor(personName, houseIdx, doorIdx){
  if (!confirm('Remove this door?')) return;
  var all = _fsHousesLoad();
  if (!all[personName] || !all[personName][houseIdx]) return;
  var doors = _fsActiveFloor(all[personName][houseIdx]).doors;
  doors.splice(doorIdx, 1);
  _fsHousesSave(all);
  fsRenderHouseProfiles();
}

// ── STAR WATER (🐟) CRUD — unchanged logic ─────────────────────

// Direction → Flying Stars palace mapping
var _fsDirToPalace = { 'S':9, 'SW':2, 'W':7, 'NW':6, 'N':1, 'NE':8, 'E':3, 'SE':4 };
var _fsPalaceToDir = { 9:'S', 2:'SW', 7:'W', 6:'NW', 1:'N', 8:'NE', 3:'E', 4:'SE' };

function fsAddWaterToHouse(personName, houseIdx){
  const wName = prompt('Name for this aquarium / water feature\n(e.g. "Living room aquarium"):');
  if (!wName || !wName.trim()) return;
  const dirStr = prompt('Direction of the aquarium:\nN, NE, E, SE, S, SW, W, NW');
  if (!dirStr) return;
  const dir = dirStr.trim().toUpperCase();
  const palace = _fsDirToPalace[dir];
  if (!palace) { alert('Invalid direction. Use: N, NE, E, SE, S, SW, W, NW'); return; }
  const all = _fsHousesLoad();
  if (!all[personName] || !all[personName][houseIdx]) return;
  _fsActiveFloor(all[personName][houseIdx]).waters.push({ name: wName.trim(), dir: dir, palace: palace });
  _fsHousesSave(all);
  fsRenderHouseProfiles();
}

function fsRemoveWater(personName, houseIdx, waterIdx){
  if (!confirm('Remove this aquarium?')) return;
  const all = _fsHousesLoad();
  if (!all[personName] || !all[personName][houseIdx]) return;
  _fsActiveFloor(all[personName][houseIdx]).waters.splice(waterIdx, 1);
  _fsHousesSave(all);
  fsRenderHouseProfiles();
}

// ── QFS ZONE CRUD ───────────────────────────────────────────────

// ── ⚡ OPERATIVE: Placed elements (saved Water / Bed / Desk) of the ACTIVE house ──
// Each has an ⚡ Activate button that opens its tool pre-loaded, ready to scan.
function fsRenderOperativeElements(){
  var box = document.getElementById('fs-op-elements');
  if (!box) return;
  var header = '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:3px;">'
    + '<span style="font-size:12px;font-weight:bold;color:#4527a0;">⚡ Placed elements</span>'
    + '<button onclick="fsQimenStimulate(null)" style="background:#fff;color:#5e35b1;border:1px solid #5e35b1;border-radius:4px;padding:2px 10px;font-size:10px;font-weight:bold;cursor:pointer;" title="Qimen targeting on the general flying-star chart (free choice of star)">\uD83C\uDF00 Qimen (general)</button>'
    + '</div>'
    + '<div style="font-size:10px;color:#888;margin-bottom:6px;font-style:italic;">Placements of the active house. <strong>\u26A1 Activate</strong> opens the tool ready to scan dates. <strong>\uD83C\uDF00 Qimen</strong> finds hours to stimulate the flying star (Water \u2192 \u5411\u661f, Bed \u2192 \u5C71\u661f, others \u2192 free).</div>';
  var person = (typeof fsGetActivePersonForHouse === 'function') ? fsGetActivePersonForHouse() : null;
  if (!person){ box.innerHTML = header + '<div style="font-size:11px;color:#999;">Load a person and pick an active house above.</div>'; return; }
  var all = _fsHousesLoad();
  var houses = all[person.name] || [];
  if (!houses.length){ box.innerHTML = header + '<div style="font-size:11px;color:#999;">No houses yet \u2014 add one in House Profiles above.</div>'; return; }
  var hi = _fsActiveHouseGet(person.name); if (hi >= houses.length) hi = 0;
  var house = houses[hi];
  var floor = _fsActiveFloor(house);
  var fIdx = house.activeFloor || 0; if (fIdx >= house.floors.length) fIdx = 0;
  var st = floor.settings || { water: [], bed: [], desk: [] };
  var escHtml = function(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); };
  var escJs   = function(s){ return (s||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;'); };
  var ICON = { water: '\uD83D\uDCA7', bed: '\uD83D\uDECF', desk: '\uD83E\uDE91' };
  var ZLBL = { water: 'Water', bed: 'Bed', desk: 'Desk' };
  var QLOCK = { water: 'water', bed: 'mountain', desk: null };   // forced target star per type
  var QBTN = 'background:#fff;color:#5e35b1;border:1px solid #5e35b1;border-radius:4px;padding:3px 10px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;';
  var ABTN = 'background:#5e35b1;color:#fff;border:none;border-radius:4px;padding:3px 12px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;';
  var html = header;
  html += '<div style="font-size:11px;color:#555;margin-bottom:6px;">House: <strong>' + escHtml(house.name) + '</strong> \u00b7 Floor: <strong>' + escHtml(floor.label || 'Floor 1') + '</strong></div>';
  var any = false;

  // Doors (free choice) — Qimen only; doors have no date-Activate.
  var fdoors = floor.doors || [];
  fdoors.forEach(function(dr){
    any = true;
    html += '<div style="display:flex;align-items:center;gap:6px;padding:2px 0;">';
    html += '<span style="font-size:11px;flex:1 1 auto;">\uD83D\uDEAA <strong>' + escHtml(dr.name) + '</strong> <span style="color:#999;">\u00b7 Door</span></span>';
    html += '<button onclick="fsQimenStimulate(null)" style="' + QBTN + '" title="Qimen targeting (free choice of star)">\uD83C\uDF00 Qimen</button>';
    html += '</div>';
  });

  // Water / Bed / Desk placements — Qimen (locked per type) + Activate.
  ['water', 'bed', 'desk'].forEach(function(zone){
    var arr = st[zone] || [];
    arr.forEach(function(s, idx){
      any = true;
      var lockJs = (QLOCK[zone] === null) ? 'null' : ("'" + QLOCK[zone] + "'");
      html += '<div style="display:flex;align-items:center;gap:6px;padding:2px 0;">';
      html += '<span style="font-size:11px;flex:1 1 auto;">' + ICON[zone] + ' <strong>' + escHtml(s.name) + '</strong> <span style="color:#999;">\u00b7 ' + ZLBL[zone] + '</span></span>';
      html += '<button onclick="fsQimenStimulate(' + lockJs + ')" style="' + QBTN + '" title="Qimen targeting">\uD83C\uDF00 Qimen</button>';
      html += '<button onclick="fsActivatePlacement(\'' + escJs(person.name) + '\',' + hi + ',' + fIdx + ',\'' + zone + '\',' + idx + ')" style="' + ABTN + '">\u26A1 Activate</button>';
      html += '</div>';
    });
  });

  if (!any) html += '<div style="font-size:11px;color:#999;padding:2px 0;">No settings yet \u2014 add Door / Water / Bed / Desk in the house card above.</div>';
  box.innerHTML = html;
}

// Open the Qimen × Flying-Stars stimulator. typeLock: 'water' | 'mountain' | null (free).
function fsQimenStimulate(typeLock){
  try {
    if (typeof QFS === 'undefined' || typeof QFS.open !== 'function'){ alert('flying-stars-qimen.js not loaded'); return; }
    // Make sure the active house chart is loaded into the Flying Stars block.
    var hfEl = document.getElementById('fs-house-facing');
    if (hfEl && !hfEl.value){
      var p = (typeof fsGetActivePersonForHouse === 'function') ? fsGetActivePersonForHouse() : null;
      if (p && typeof fsAutoLoadHouse === 'function') fsAutoLoadHouse(p.name);
    }
    var locked = (typeLock === 'water' || typeLock === 'mountain');
    QFS.open({ type: locked ? typeLock : undefined, lockType: locked });
  } catch(e){ console.warn('fsQimenStimulate', e); }
}

// Open the matching zone tool with a saved placement loaded, ready to SCAN.
function fsActivatePlacement(personName, hi, fIdx, zone, idx){
  try {
    window._fsSettingHouseIdx = hi;
    window._fsSettingFloorIdx = fIdx;
    if (typeof fsSelectZone === 'function') fsSelectZone(zone);
    if (typeof fsLoadZoneSetting === 'function') fsLoadZoneSetting(idx);
    var tools = document.getElementById('fs-zone-tools');
    if (tools) setTimeout(function(){ try { tools.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch(e){} }, 60);
  } catch(e){ console.warn('fsActivatePlacement', e); }
}

// Degrees → 8-direction (N/NE/.../NW), or null if not a number.
function _fsDeg8(deg){
  if (deg == null || isNaN(deg)) return null;
  var dirs = ['N','NE','E','SE','S','SW','W','NW'];
  var i = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[i];
}
// Auto-target the flying star for a task from its position on the house chart
// (the chart fixed in House Profiles). Returns {type, starNum, dir} or null.
function _fsTaskStar(task, house, floor, freeType){
  try {
    if (typeof FlyingStars === 'undefined' || typeof fsMountainCharFromDeg !== 'function') return null;
    var effFacing = (typeof _fsFloorFacing === 'function') ? _fsFloorFacing(house, floor) : null;
    var effPeriod = (typeof _fsFloorPeriod === 'function') ? _fsFloorPeriod(house, floor) : null;
    if (effFacing == null || effPeriod == null) return null;
    var chart;
    try { chart = FlyingStars.calculate(parseInt(effPeriod, 10), fsMountainCharFromDeg(parseFloat(effFacing))); } catch(e){ return null; }
    if (!chart || !FlyingStars.DIR_TO_INDEX) return null;
    var PAL = {1:'N',2:'SW',3:'E',4:'SE',5:'C',6:'NW',7:'W',8:'NE',9:'S'};
    var dir = null, type = task.type;
    if (task.kind === 'water'){
      var sw = (floor.settings.water || [])[task.idx]; if (!sw) return null;
      dir = sw.palace ? sw.palace : _fsDeg8(parseFloat(sw.water));   // general → palace; XKDG → water degree
      type = 'water';
    } else if (task.kind === 'bed'){
      var sb = (floor.settings.bed || [])[task.idx]; if (!sb) return null;
      dir = sb.bedPalace || null; type = 'mountain';
    } else if (task.kind === 'desk'){
      var sd = (floor.settings.desk || [])[task.idx]; if (!sd) return null;
      dir = _fsDeg8(parseFloat(sd.deskFacing)); type = freeType || 'water';
    } else if (task.kind === 'door'){
      var dr = (floor.doors || [])[task.idx]; if (!dr) return null;
      dir = _fsDeg8(parseFloat(dr.facing)); type = freeType || 'water';
    }
    if (!dir || dir === 'C') return null;
    var gi = FlyingStars.DIR_TO_INDEX[dir];
    if (gi == null) return null;
    var arr = (type === 'water') ? chart.facingStars : chart.sittingStars;
    var starNum = arr ? arr[gi] : null;
    if (starNum == null) return null;
    return { type: type, starNum: starNum, dir: dir };
  } catch(e){ console.warn('_fsTaskStar', e); return null; }
}

// ── ⚡ OPERATIVE: guided activation (house → task → SCAN) ──
// Replaces the old "Placed elements" + "QFS Zones" boxes. Lists only the
// placements that actually exist in the chosen house; SCAN opens the Qimen
// stimulator pre-set/locked to the right target star.
function fsRenderOperativeActivate(){
  var box = document.getElementById('fs-op-activate');
  if (!box) return;
  var escHtml = function(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); };
  var title = '<div style="font-size:12px;font-weight:bold;color:#4527a0;margin-bottom:6px;">🎯 Activate a setting (Qimen targeting)</div>';
  var person = (typeof fsGetActivePersonForHouse === 'function') ? fsGetActivePersonForHouse() : null;
  if (!person){ box.innerHTML = title + '<div style="font-size:11px;color:#999;">Load a person (A or B) first.</div>'; return; }
  var all = _fsHousesLoad();
  var houses = all[person.name] || [];
  if (!houses.length){ box.innerHTML = title + '<div style="font-size:11px;color:#999;">No houses yet — add one in House Profiles above.</div>'; return; }
  var activeIdx = _fsActiveHouseGet(person.name); if (activeIdx >= houses.length) activeIdx = 0;
  var house = houses[activeIdx];
  var floor = _fsActiveFloor(house);

  var html = title;

  // build task list first (only settings that exist), so House + Task can share a row
  var tasks = [];
  (floor.settings && floor.settings.water || []).forEach(function(s, idx){ tasks.push({ kind:'water', idx:idx, label:'💧 ' + s.name + (s.palace ? ' · ' + s.palace : '') + ' · Water (向星)', type:'water', free:false }); });
  (floor.settings && floor.settings.bed   || []).forEach(function(s, idx){ tasks.push({ kind:'bed',   idx:idx, label:'🛏 ' + s.name + ' · Bed (山星)',   type:'mountain', free:false }); });
  (floor.settings && floor.settings.desk  || []).forEach(function(s, idx){ tasks.push({ kind:'desk',  idx:idx, label:'🪑 ' + s.name + ' · Desk (free)',  type:null, free:true }); });
  (floor.doors || []).forEach(function(d, idx){ tasks.push({ kind:'door', idx:idx, label:'🚪 ' + d.name + ' · Door (free)', type:null, free:true }); });
  window._fsOpTasks = tasks;

  // STEP 1 (house) + STEP 2 (task) — on the same row
  html += '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start;">';
  // House (left)
  html += '<div style="flex:1 1 240px;min-width:200px;">';
  html += '<div style="font-size:11px;color:#555;margin-bottom:2px;"><strong>1.</strong> House to treat:</div>';
  html += '<select onchange="fsOpPickHouse(this.value)" style="width:100%;padding:6px;border:1px solid #5e35b1;border-radius:4px;font-size:13px;">';
  houses.forEach(function(h, i){ html += '<option value="' + i + '"' + (i === activeIdx ? ' selected' : '') + '>' + escHtml(h.name) + '</option>'; });
  html += '</select>';
  html += '</div>';
  // Task (right)
  html += '<div style="flex:1 1 240px;min-width:200px;">';
  html += '<div style="font-size:11px;color:#555;margin-bottom:2px;"><strong>2.</strong> Task in this house:</div>';
  if (!tasks.length){
    html += '<div style="font-size:11px;color:#999;">No settings in this house yet — add Door / Water / Bed / Desk in House Profiles above.</div>';
    html += '</div></div>';
    box.innerHTML = html; return;
  }
  var keys = tasks.map(function(t){ return t.kind + '|' + t.idx; });
  var selKey = window._fsOpTaskKey;
  if (keys.indexOf(selKey) === -1) selKey = keys[0];
  window._fsOpTaskKey = selKey;
  html += '<select onchange="fsOpPickTask(this.value)" style="width:100%;padding:6px;border:1px solid #5e35b1;border-radius:4px;font-size:13px;">';
  tasks.forEach(function(t){ var k = t.kind + '|' + t.idx; html += '<option value="' + k + '"' + (k === selKey ? ' selected' : '') + '>' + escHtml(t.label) + '</option>'; });
  html += '</select>';
  html += '</div>';   // close task column (row still open)

  // STEP 3 — target star (third column on the same row, auto-derived from the setting)
  var cur = tasks[keys.indexOf(selKey)];
  var freeType = window._fsOpFreeType || 'water';
  html += '<div style="flex:1 1 200px;min-width:180px;">';
  html += '<div style="font-size:11px;color:#555;margin-bottom:2px;"><strong>3.</strong> Target star:</div>';
  if (cur.free){
    html += '<label style="font-size:12px;margin-right:14px;cursor:pointer;"><input type="radio" name="fs-op-ft" value="water"' + (freeType === 'water' ? ' checked' : '') + ' onchange="fsOpPickFreeType(this.value)"> 向星 Water</label>';
    html += '<label style="font-size:12px;cursor:pointer;"><input type="radio" name="fs-op-ft" value="mountain"' + (freeType === 'mountain' ? ' checked' : '') + ' onchange="fsOpPickFreeType(this.value)"> 山星 Mountain</label>';
  }
  var info = _fsTaskStar(cur, house, floor, freeType);
  window._fsOpStar = info;   // remembered for the one-click scan
  if (info){
    var tl = (info.type === 'mountain') ? '山星 Mountain' : '向星 Water';
    html += '<div style="font-size:12px;color:#4527a0;font-weight:bold;margin-top:5px;">\u2192 ' + tl + ' Star <span style="font-size:15px;">' + info.starNum + '</span> at ' + info.dir + ' <span style="color:#999;font-weight:normal;">(auto-targeted)</span></div>';
  } else {
    html += '<div style="font-size:11px;color:#c0392b;margin-top:5px;">Can\'t auto-target \u2014 set the house chart (Facing + Period) in House Profiles and give this setting its direction. SCAN will open the panel to pick the star manually.</div>';
  }
  html += '</div>';   // close target-star column
  html += '</div>';   // close the row

  // STEP 4 — scan
  html += '<div style="margin-top:10px;"><button onclick="fsOpScan()" style="background:linear-gradient(135deg,#5e35b1,#7e57c2);color:#fff;font-weight:bold;font-size:14px;padding:10px 20px;border:none;border-radius:8px;cursor:pointer;">🔎 SCAN</button></div>';
  box.innerHTML = html;
}

function fsOpPickHouse(v){
  try {
    var person = fsGetActivePersonForHouse(); if (!person) return;
    var i = parseInt(v, 10); if (isNaN(i)) return;
    window._fsOpTaskKey = null;                       // reset task selection for the new house
    if (typeof _fsActiveHouseSet === 'function') _fsActiveHouseSet(person.name, i);
    if (typeof fsLoadHouse === 'function') fsLoadHouse(person.name, i);  // load its chart into the FS block
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
    fsRenderOperativeActivate();
  } catch(e){ console.warn('fsOpPickHouse', e); }
}
function fsOpPickTask(v){ window._fsOpTaskKey = v; fsRenderOperativeActivate(); }
function fsOpPickFreeType(v){ window._fsOpFreeType = v; fsRenderOperativeActivate(); }
function fsOpScan(){
  try {
    var tasks = window._fsOpTasks || [];
    var key = window._fsOpTaskKey;
    var cur = null;
    for (var i = 0; i < tasks.length; i++){ if ((tasks[i].kind + '|' + tasks[i].idx) === key){ cur = tasks[i]; break; } }
    if (!cur){ alert('Select a task first.'); return; }
    if (typeof QFS === 'undefined' || typeof QFS.open !== 'function'){ alert('flying-stars-qimen.js not loaded'); return; }
    // Make sure the active house chart is loaded into the Flying Stars block.
    var hfEl = document.getElementById('fs-house-facing');
    if (hfEl && !hfEl.value){
      var p = (typeof fsGetActivePersonForHouse === 'function') ? fsGetActivePersonForHouse() : null;
      if (p && typeof fsAutoLoadHouse === 'function') fsAutoLoadHouse(p.name);
    }
    var info = window._fsOpStar;
    if (info && info.starNum){
      // Auto-targeted → open the panel locked to the exact star and run it in one click.
      QFS.open({ type: info.type, starNum: info.starNum, lockType: true });
      var btn = document.getElementById('qfs-scan-btn');
      if (btn) btn.click();
    } else {
      // Fallback (no derivable direction) → open the panel locked to the type only.
      var type = cur.free ? (window._fsOpFreeType || 'water') : cur.type;
      fsQimenStimulate(type);
    }
  } catch(e){ console.warn('fsOpScan', e); }
}


(function(){
  const v = document.getElementById('fengshui-view');
  if (v && v.dataset.built === '1') fsInjectPureYYFilterButton();
})();

// ═══════════════════════════════════════════════════════════════════
//  SAVED LOCATION — extension v6 (additive, non-invasive)
//
//  Adds a SAVE button (in index.html, next to NOW and GPS) that
//  persists the current longitude, UTC offset, and DST state to
//  localStorage. On the next app launch, these values are restored
//  automatically into the inputs instead of the CET defaults.
//
//  No existing logic is touched. If the user clicks GPS, the inputs
//  get overwritten as usual — only the saved values are reapplied
//  at startup.
// ═══════════════════════════════════════════════════════════════════

const XKDG_LOC_KEY = 'xkdg_saved_location';

function saveLocation(){
  try {
    const lon = document.getElementById('longitude');
    const utc = document.getElementById('utc-offset');
    const dst = document.getElementById('dst-btn');
    const data = {
      longitude: lon ? lon.value : null,
      utcOffset: utc ? utc.value : null,
      dstOn:     dst ? dst.textContent.includes('ON') : false
    };
    localStorage.setItem(XKDG_LOC_KEY, JSON.stringify(data));
    // Visual feedback on the button
    const btn = document.getElementById('btn-save-loc');
    if (btn){
      const origText = btn.textContent;
      const origBg   = btn.style.background;
      btn.textContent  = '✓';
      btn.style.background = '#27ae60';
      btn.style.color = '#fff';
      setTimeout(() => {
        btn.textContent     = origText;
        btn.style.background = origBg;
        btn.style.color = '';
      }, 1200);
    }
  } catch (e) {
    console.error('saveLocation failed:', e);
  }
}

function loadSavedLocation(){
  try {
    const raw = localStorage.getItem(XKDG_LOC_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    const lon = document.getElementById('longitude');
    const utc = document.getElementById('utc-offset');
    const dst = document.getElementById('dst-btn');
    if (lon && data.longitude != null) lon.value = data.longitude;
    if (utc && data.utcOffset != null) utc.value = data.utcOffset;
    if (dst){
      const currentlyOn = dst.textContent.includes('ON');
      const savedOn     = !!data.dstOn;
      if (currentlyOn !== savedOn && typeof toggleDST === 'function'){
        toggleDST();
      }
    }
  } catch (e) {
    console.error('loadSavedLocation failed:', e);
  }
}

// Run as early as possible — if DOM is ready use it now; else wait
if (document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', loadSavedLocation);
} else {
  loadSavedLocation();
}

// ── Inject SAVE button next to the longitude input (additive, idempotent) ──
// The saveLocation() function above expects an element with id="btn-save-loc".
// Since the button may be missing from index.html, we create it dynamically
// here, mirroring the city-picker injection pattern at the bottom of this file.
(function setupSaveLocButton(){
  function inject(){
    if (document.getElementById('btn-save-loc')) return;
    const lon = document.getElementById('longitude');
    if (!lon || !lon.parentElement) return;
    const btn = document.createElement('button');
    btn.id = 'btn-save-loc';
    btn.type = 'button';
    btn.textContent = '💾 SAVE';
    btn.title = 'Save longitude, UTC offset and DST as default for next launch';
    btn.style.cssText =
      'margin-left:6px;padding:6px 10px;border:1px solid #1565c0;' +
      'background:#1565c0;color:#fff;border-radius:4px;cursor:pointer;' +
      'font-size:13px;font-weight:bold;';
    btn.addEventListener('click', saveLocation);
    // Place it in the geo-row-top container (new layout v428+)
    const geoTop = document.getElementById('geo-row-top');
    if (geoTop) {
      geoTop.appendChild(btn);
    } else {
      // Fallback for older HTML without geo-row-top
      lon.parentElement.insertBefore(btn, lon.nextSibling);
    }
  }
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', inject);
  } else {
    inject();
  }
})();

// ═══════════════════════════════════════════════════════════════════
//  GPS HALF-HOUR TIMEZONE WARNING — extension v7 (additive)
//
//  Wraps getGPS() to warn the user when the detected coordinates
//  fall in a region with non-standard (half-hour or quarter-hour)
//  time zones. Helps avoid silently using a wrong UTC offset, which
//  the GPS auto-set (round longitude/15) cannot detect.
//
//  Regions covered:
//   - Indian subcontinent + neighbors
//     (India +5:30, Sri Lanka +5:30, Nepal +5:45, Myanmar +6:30,
//      Iran +3:30, Afghanistan +4:30)
//   - Central Australia (Adelaide / Darwin, UTC+9:30, +10:30 DST)
//   - Newfoundland, Canada (UTC-3:30)
//
//  The original GPS behavior (longitude, UTC offset, true solar)
//  is preserved. Only an extra alert is shown when applicable.
// ═══════════════════════════════════════════════════════════════════

function _xkdgInBBox(lat, lon, latMin, latMax, lonMin, lonMax){
  return lat >= latMin && lat <= latMax && lon >= lonMin && lon <= lonMax;
}

function checkHalfHourTimezone(lat, lon){
  // Indian subcontinent + adjacent half-hour / quarter-hour zones
  if (_xkdgInBBox(lat, lon, 5, 37, 60, 100)){
    alert(
      'GPS detected your location in the Indian / South Asian region.\n\n' +
      'Several countries here use NON-STANDARD (half-hour or ' +
      'quarter-hour) UTC offsets that the GPS button cannot detect ' +
      'automatically:\n\n' +
      '  • India        UTC+5:30\n' +
      '  • Sri Lanka    UTC+5:30\n' +
      '  • Nepal        UTC+5:45\n' +
      '  • Myanmar      UTC+6:30\n' +
      '  • Iran         UTC+3:30\n' +
      '  • Afghanistan  UTC+4:30\n\n' +
      'Please verify and correct the UTC OFFSET field manually ' +
      'before calculating.'
    );
    return;
  }
  // Central Australia (Adelaide, Darwin)
  if (_xkdgInBBox(lat, lon, -38, -10, 129, 141)){
    alert(
      'GPS detected your location in CENTRAL AUSTRALIA.\n\n' +
      'This region uses non-standard UTC offsets:\n' +
      '  • UTC+9:30  (standard time)\n' +
      '  • UTC+10:30 (with DST)\n\n' +
      'Please verify and correct the UTC OFFSET field manually ' +
      'before calculating.'
    );
    return;
  }
  // Newfoundland and Labrador, Canada
  if (_xkdgInBBox(lat, lon, 46, 52, -60, -52)){
    alert(
      'GPS detected your location in NEWFOUNDLAND, Canada.\n\n' +
      'This region uses UTC-3:30 (standard time).\n\n' +
      'Please verify and correct the UTC OFFSET field manually ' +
      'before calculating.'
    );
    return;
  }
}

// Wrap the original getGPS to inject the half-hour-timezone check
const _getGPSOrig = getGPS;
// ── TIME ZONE FROM THE xkdg-tz WORKER (session 28, Edu) ───────────────────────
// The city picker already resolves the offset for cities in CITY_LIST, using the
// browser's own IANA rules. This covers what it cannot: a position from GPS, or
// any place that is not on that list. Same principle either way - the offset is
// resolved FOR THE DATE ON THE FORM, because it changes over the years (Singapore
// was +7:30 until 1982) and with the season.
// It never guesses: if the Worker cannot answer, the fields are left alone and the
// user is told, so the Bazi guard can stop the calculation rather than assume zero.
var XKDG_TZ_URL = 'https://xkdg-tz.decumano16.workers.dev';

function xkdgResolveTZ(lat, lon, opts){
  opts = opts || {};
  return new Promise(function (resolve) {
    try {
      var dEl = document.getElementById('date'), tEl = document.getElementById('time');
      var dv = (dEl && dEl.value) || '', tv = (tEl && tEl.value) || '12:00';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dv)) { resolve({ ok:false, error:'no date on the form' }); return; }
      if (!/^\d{1,2}:\d{2}$/.test(tv)) tv = '12:00';
      var tok = '';
      try { tok = (window._shellyToken || (JSON.parse(localStorage.getItem('xkdg_shelly_cfg') || '{}').token) || ''); } catch (e) {}
      var url = XKDG_TZ_URL + '/?lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon)
              + '&local=' + encodeURIComponent(dv + 'T' + tv)
              + (tok ? ('&token=' + encodeURIComponent(tok)) : '');
      var ctl = (typeof AbortController === 'function') ? new AbortController() : null;
      var timer = setTimeout(function(){ if (ctl) ctl.abort(); }, 6000);
      fetch(url, ctl ? { signal: ctl.signal } : undefined)
        .then(function(r){ return r.json(); })
        .then(function(j){
          clearTimeout(timer);
          if (!j || !j.ok) { resolve({ ok:false, error:(j && j.error) || 'time zone lookup failed' }); return; }
          if (opts.apply !== false) xkdgApplyTZ(j);
          resolve(j);
        })
        .catch(function(e){
          clearTimeout(timer);
          resolve({ ok:false, error:'time zone lookup unreachable' });
        });
    } catch (e) { resolve({ ok:false, error:String((e && e.message) || e) }); }
  });
}

// Writes the answer into the UTC field and the DST toggle. The UTC field carries the
// STANDARD offset and the toggle carries the summer hour, matching how the city picker
// has always filled them, so nothing downstream has to change.
function xkdgApplyTZ(j){
  try {
    var std = (j.rawOffsetHours != null) ? j.rawOffsetHours : (j.utcOffsetHours - (j.dstOffsetHours || 0));
    var u = document.getElementById('utc-offset');
    if (u) {
      u.value = std;
      u.style.background = ''; u.style.border = '';
      u.dispatchEvent(new Event('input',  { bubbles: true }));
      u.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (typeof _dstOn !== 'undefined' && typeof toggleDST === 'function') {
      if (j.dstOn && !_dstOn) toggleDST();
      else if (!j.dstOn && _dstOn) toggleDST();
    }
  } catch (e) {}
}

getGPS = function(){
  if (!navigator.geolocation){
    alert('Geolocation not supported by this browser.');
    return;
  }
  navigator.geolocation.getCurrentPosition((pos) => {
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;
    document.getElementById('longitude').value = lon.toFixed(2);
    // Use smart lookup (handles Malaysia, China, India, Spain, etc.)
    const utcReal    = (typeof getRealUtcOffset === 'function') ? getRealUtcOffset(lat, lon) : Math.round(lon / 15);
    const utcClamped = Math.max(-12, Math.min(14, utcReal));
    document.getElementById('utc-offset').value = utcClamped;
    checkHalfHourTimezone(lat, lon);
    // Session 28 (Edu): the rough guess above (longitude / 15, with a table of
    // exceptions) is only a stop-gap. Ask the Worker for the offset that really applied
    // at this position ON THE DATE OF THE FORM, and recalculate once it answers. If it
    // cannot be reached the guess stays and the user is told, so nothing is silently wrong.
    xkdgResolveTZ(lat, lon).then(function (j) {
      if (!j || !j.ok) {
        try {
          var sd = document.getElementById('solar-time-display');
          if (sd) sd.title = 'Time zone not verified: ' + ((j && j.error) || 'lookup failed')
                           + ' — check the UTC field by hand.';
        } catch (e) {}
      }
      if (typeof calculateBazi === 'function') calculateBazi();
    });
  }, (err) => {
    alert('GPS error: ' + err.message);
  }, {
    enableHighAccuracy: true,
    maximumAge: 0,
    timeout: 10000
  });
};

// ═══════════════════════════════════════════════════════════════════
//  FS LAYOUT EXPAND + LUOPAN ZOOM — extension v8 (additive)
//
//  - Makes the luopan canvas use the full viewport width (escapes
//    the container's max-width and padding via the negative-margin
//    "full-bleed" trick), so on mobile the luopan is as large as
//    the screen allows.
//  - Adds pinch-to-zoom (1x..5x), one-finger pan when zoomed,
//    and double-tap to reset on mobile.
//  - On desktop: mouse wheel zoom + double-click reset.
//
//  Wraps buildFengShuiView so the existing code is untouched.
// ═══════════════════════════════════════════════════════════════════

// ── Layout expansion ────────────────────────────────────────────────
function fsExpandLayout(){
  const view = document.getElementById('fengshui-view');
  if (!view) return;
  const inner = view.firstElementChild;
  if (inner){
    inner.style.maxWidth = 'none';
  }
  const cwrap = document.getElementById('fs-canvas-wrap');
  if (cwrap){
    cwrap.style.maxWidth   = 'none';
    cwrap.style.width      = '100vw';
    cwrap.style.marginLeft  = 'calc(50% - 50vw)';
    cwrap.style.marginRight = 'calc(50% - 50vw)';
    cwrap.style.background = '#fff';
    cwrap.style.overflow   = 'hidden'; // clip zoom transform
  }
}

// ── Pinch/wheel zoom state ─────────────────────────────────────────
let _fsZoomScale = 1;
let _fsZoomTx = 0, _fsZoomTy = 0;
let _fsPinchInitDist = 0, _fsPinchInitScale = 1;
let _fsPinchInitTx = 0,   _fsPinchInitTy = 0;
let _fsPinchInitCx = 0,   _fsPinchInitCy = 0;
let _fsPanLastX = 0, _fsPanLastY = 0, _fsPanning = false;
let _fsLastTapTime = 0;

// Keep the zoomed luopan inside its frame so it can never be dragged
// "overboard". transformOrigin is 0,0, so the visible box runs from
// (tx,ty) to (tx + W*scale, ty + H*scale); constrain it to cover the wrap.
// At scale 1 this forces tx=ty=0, i.e. the image snaps back to its place.
function _fsClampPan(canvas){
  try {
    canvas = canvas || document.getElementById('fs-canvas');
    if (!canvas) return;
    var wrap = canvas.parentElement;
    var W  = canvas.offsetWidth  || 1;
    var H  = canvas.offsetHeight || 1;
    var Wc = wrap ? wrap.clientWidth  : W;
    var Hc = wrap ? wrap.clientHeight : H;
    var s  = _fsZoomScale;
    var minTx = Math.min(0, Wc - W * s);
    var minTy = Math.min(0, Hc - H * s);
    if (_fsZoomTx > 0) _fsZoomTx = 0; else if (_fsZoomTx < minTx) _fsZoomTx = minTx;
    if (_fsZoomTy > 0) _fsZoomTy = 0; else if (_fsZoomTy < minTy) _fsZoomTy = minTy;
  } catch(e){}
}

function _fsApplyTransform(){
  const canvas = document.getElementById('fs-canvas');
  if (!canvas) return;
  _fsClampPan(canvas);
  canvas.style.transformOrigin = '0 0';
  canvas.style.transform =
    'translate(' + _fsZoomTx + 'px, ' + _fsZoomTy + 'px) ' +
    'scale('     + _fsZoomScale + ')';
  // At 1x the page must scroll through the luopan; when zoomed, the finger pans it.
  canvas.style.touchAction = (_fsZoomScale > 1.01) ? 'none' : 'pan-y';
}

function _fsResetZoom(){
  _fsZoomScale = 1;
  _fsZoomTx = 0;
  _fsZoomTy = 0;
  _fsApplyTransform();
}

function _fsAttachZoomHandlers(){
  const canvas = document.getElementById('fs-canvas');
  if (!canvas || canvas.dataset.zoomAttached === '1') return;
  canvas.dataset.zoomAttached = '1';
  // Let the PAGE scroll vertically through the luopan when it is NOT zoomed; only
  // capture all gestures (pan the image) once zoomed in. _fsApplyTransform keeps
  // this in sync with the zoom level. (Was 'none', which blocked page scroll and
  // made the luopan feel "stuck" on phones.)
  canvas.style.touchAction = 'pan-y';
  canvas.title = 'Pinch to zoom · drag to pan · double-tap to reset';

  // Mobile: touch
  canvas.addEventListener('touchstart', function(e){
    if (e.touches.length === 2){
      const t0 = e.touches[0], t1 = e.touches[1];
      const dx = t0.clientX - t1.clientX;
      const dy = t0.clientY - t1.clientY;
      _fsPinchInitDist  = Math.sqrt(dx*dx + dy*dy);
      _fsPinchInitScale = _fsZoomScale;
      _fsPinchInitTx    = _fsZoomTx;
      _fsPinchInitTy    = _fsZoomTy;
      const rect = canvas.getBoundingClientRect();
      _fsPinchInitCx = (t0.clientX + t1.clientX) / 2 - rect.left;
      _fsPinchInitCy = (t0.clientY + t1.clientY) / 2 - rect.top;
      _fsPanning = false;
      e.preventDefault();
    } else if (e.touches.length === 1){
      const now = Date.now();
      // Double-tap to reset only matters when zoomed; at 1x do nothing so a quick
      // double-flick still scrolls the page.
      if (_fsZoomScale > 1.01 && now - _fsLastTapTime < 300){
        _fsResetZoom();
        _fsLastTapTime = 0;
        e.preventDefault();
        return;
      }
      _fsLastTapTime = now;
      if (_fsZoomScale > 1.01){
        _fsPanning = true;
        _fsPanLastX = e.touches[0].clientX;
        _fsPanLastY = e.touches[0].clientY;
        e.preventDefault();
      }
      // scale == 1: do NOT preventDefault — let the page scroll normally.
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', function(e){
    if (e.touches.length === 2 && _fsPinchInitDist > 0){
      const t0 = e.touches[0], t1 = e.touches[1];
      const dx = t0.clientX - t1.clientX;
      const dy = t0.clientY - t1.clientY;
      const dist = Math.sqrt(dx*dx + dy*dy);
      const newScale = Math.max(1, Math.min(5, _fsPinchInitScale * (dist / _fsPinchInitDist)));
      const k = newScale / _fsPinchInitScale;
      _fsZoomTx = _fsPinchInitCx - (_fsPinchInitCx - _fsPinchInitTx) * k;
      _fsZoomTy = _fsPinchInitCy - (_fsPinchInitCy - _fsPinchInitTy) * k;
      _fsZoomScale = newScale;
      _fsApplyTransform();
      e.preventDefault();
    } else if (e.touches.length === 1 && _fsPanning){
      const dx = e.touches[0].clientX - _fsPanLastX;
      const dy = e.touches[0].clientY - _fsPanLastY;
      _fsZoomTx += dx;
      _fsZoomTy += dy;
      _fsPanLastX = e.touches[0].clientX;
      _fsPanLastY = e.touches[0].clientY;
      _fsApplyTransform();
      e.preventDefault();
    }
  }, { passive: false });

  canvas.addEventListener('touchend', function(){
    _fsPanning = false;
    _fsPinchInitDist = 0;
    if (_fsZoomScale < 1) _fsResetZoom();
  });

  // Desktop: wheel + dblclick
  canvas.addEventListener('wheel', function(e){
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const delta = -e.deltaY * 0.002;
    const newScale = Math.max(1, Math.min(5, _fsZoomScale * (1 + delta)));
    if (Math.abs(newScale - _fsZoomScale) < 0.001) return;
    const k = newScale / _fsZoomScale;
    _fsZoomTx = cx - (cx - _fsZoomTx) * k;
    _fsZoomTy = cy - (cy - _fsZoomTy) * k;
    _fsZoomScale = newScale;
    _fsApplyTransform();
  }, { passive: false });

  canvas.addEventListener('dblclick', function(e){
    e.preventDefault();
    _fsResetZoom();
  });
}

// ── Wrap buildFengShuiView ─────────────────────────────────────────
const _buildFengShuiViewOrig_v8 = buildFengShuiView;
buildFengShuiView = function(){
  _buildFengShuiViewOrig_v8();
  fsExpandLayout();
  _fsAttachZoomHandlers();
};

// If view already built when this script loads, apply now
(function(){
  const v = document.getElementById('fengshui-view');
  if (v && v.dataset.built === '1'){
    fsExpandLayout();
    _fsAttachZoomHandlers();
  }
})();

// ═══════════════════════════════════════════════════════════════════
//  ADJACENT-HEX FILTER — extension v9 (additive)
//
//  Adds a second filter toggle in the FS toolbar, next to "Pure YY":
//  "No Adj" — when ON (default), hides pairs where the water hex is
//  in the slot immediately before or after the facing hex on the
//  compass (slot index difference == 1, with wrap-around).
//
//  Combines cleanly with the Pure YY filter: a row is hidden if
//  EITHER filter rejects it. The existing fsApplyPureYYFilter is
//  replaced with a combined version that respects both flags.
// ═══════════════════════════════════════════════════════════════════

let FS_FILTER_NO_ADJ = true; // default: hide pairs with adjacent hexes

// Check whether the slots that contain fDeg and wDeg are immediate neighbors
function fsAreHexesAdjacent(fDeg, wDeg){
  if (typeof fsSlotForDeg !== 'function' || !Array.isArray(FS_SLOTS)) return false;
  const fSlot = fsSlotForDeg(fDeg);
  const wSlot = fsSlotForDeg(wDeg);
  if (!fSlot || !wSlot) return false;
  // Use findIndex with property comparison instead of indexOf (object reference)
  const fIdx = FS_SLOTS.findIndex(s => s.hexNum === fSlot.hexNum);
  const wIdx = FS_SLOTS.findIndex(s => s.hexNum === wSlot.hexNum);
  if (fIdx < 0 || wIdx < 0) return false;
  const diff = Math.abs(fIdx - wIdx);
  return diff === 1 || diff === 63; // wrap-around for 64 slots
}

function fsToggleFilterNoAdj(){
  FS_FILTER_NO_ADJ = !FS_FILTER_NO_ADJ;
  const btn = document.getElementById('fs-filter-adj-btn');
  if (btn){
    btn.style.background = FS_FILTER_NO_ADJ ? '#8e44ad' : '#aaa';
    btn.textContent = FS_FILTER_NO_ADJ ? '✓ No Adj' : 'No Adj';
  }
  fsApplyPureYYFilter(); // calls the combined filter below
}

// Replace fsApplyPureYYFilter with a combined version that honors both flags
fsApplyPureYYFilter = function(){
  const box = document.getElementById('fs-pairs-table');
  if (!box) return;
  const rows = box.querySelectorAll('tbody tr');
  rows.forEach(row => {
    const isPureYY = !!row.querySelector('span[title="Yin/Yang mountain match"]');
    let isAdj = false;
    if (FS_FILTER_NO_ADJ){
      const onclick = row.getAttribute('onclick') || '';
      const m = onclick.match(/fsSelectPair\(([\d.\-]+),([\d.\-]+)\)/);
      if (m){
        const fDeg = parseFloat(m[1]);
        const wDeg = parseFloat(m[2]);
        isAdj = fsAreHexesAdjacent(fDeg, wDeg);
      }
    }
    const hide = (FS_FILTER_PURE_YY && !isPureYY) || (FS_FILTER_NO_ADJ && isAdj);
    row.style.display = hide ? 'none' : '';
    row.style.backgroundColor = isPureYY ? 'rgba(192, 57, 43, 0.08)' : '';
  });
};

function fsInjectNoAdjFilterButton(){
  if (document.getElementById('fs-filter-adj-btn')) return;
  const pureYYBtn = document.getElementById('fs-filter-pyy-btn');
  if (!pureYYBtn) return;
  const html =
    '<button id="fs-filter-adj-btn" onclick="fsToggleFilterNoAdj()" ' +
    'style="background:#8e44ad;color:#fff;border:none;border-radius:4px;padding:4px 8px;font-size:11px;cursor:pointer;font-weight:bold;margin-left:4px;" ' +
    'title="Hide pairs where the water hex is immediately adjacent to the facing hex on the compass">✓ No Adj</button>';
  pureYYBtn.insertAdjacentHTML('afterend', html);
}

// Wrap buildFengShuiView to inject the new button after the view is built
const _buildFengShuiViewOrig_v9 = buildFengShuiView;
buildFengShuiView = function(){
  _buildFengShuiViewOrig_v9();
  fsInjectNoAdjFilterButton();
};

// If view already built when this script loads, inject now
(function(){
  const v = document.getElementById('fengshui-view');
  if (v && v.dataset.built === '1') fsInjectNoAdjFilterButton();
})();

// ═══════════════════════════════════════════════════════════════════
//  FS LAYOUT FIX (tablet/desktop) + MOUSE-DRAG PAN — extension v10
//
//  Two fixes:
//   1. v8 made the canvas 100vw with negative margins. On phones this
//      gives a nicely full-bleed luopan; on tablets/desktops the canvas
//      becomes too large (aspect-ratio keeps it ≈ square, so a 1500px
//      wide viewport produces a 1500×1540 canvas — bigger than the
//      window). Now: a CSS media query gives full-bleed up to 600px
//      and a capped 600px centered layout above that.
//
//   2. v8 attached only TOUCH handlers, so on desktop you couldn't
//      pan the luopan when zoomed in. Now mouse drag works too:
//      grab with the cursor and move when scale > 1.
// ═══════════════════════════════════════════════════════════════════

function fsInjectExpansionCSS(){
  if (document.getElementById('fs-layout-style-v10')) return;
  const style = document.createElement('style');
  style.id = 'fs-layout-style-v10';
  style.textContent = [
    '#fengshui-view > div { max-width: none !important; }',
    '#fs-canvas-wrap {',
    '  max-width: none !important;',
    '  background: #fff;',
    '  overflow: hidden;',
    '}',
    '@media (max-width: 600px) {',
    '  #fs-canvas-wrap {',
    '    width: calc(100vw - 32px) !important;',     /* anchor to the VIEWPORT, not an ancestor that may be */
    '    max-width: calc(100vw - 32px) !important;',  /* wider than the phone (that overflow pushed the side */
    '    margin-left: auto !important;',              /* star boxes off BOTH edges). 16px gutter each side. */
    '    margin-right: auto !important;',
    '    box-sizing: border-box !important;',
    '  }',
    '}',
    '@media (min-width: 601px) {',
    '  #fs-canvas-wrap {',
    '    width: 100% !important;',
    '    max-width: 760px !important;',
    '    margin: 0 auto !important;',
    '  }',
    '}'
  ].join('\n');
  document.head.appendChild(style);
}

// Replace v8's fsExpandLayout: drop the inline approach in favor of
// media-query CSS, and clear any inline styles v8 may have left on cwrap.
fsExpandLayout = function(){
  fsInjectExpansionCSS();
  const cwrap = document.getElementById('fs-canvas-wrap');
  if (cwrap){
    cwrap.style.width        = '';
    cwrap.style.marginLeft   = '';
    cwrap.style.marginRight  = '';
    cwrap.style.maxWidth     = '';
    cwrap.style.background   = '';
    cwrap.style.overflow     = '';
  }
};

// Add mouse-drag pan for desktop (v8 only attached touch events)
function _fsAttachMouseDragHandlers(){
  const canvas = document.getElementById('fs-canvas');
  if (!canvas || canvas.dataset.mouseDragAttached === '1') return;
  canvas.dataset.mouseDragAttached = '1';
  let dragging = false, lastX = 0, lastY = 0;

  canvas.addEventListener('mousedown', function(e){
    if (_fsZoomScale > 1.01){
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.style.cursor = 'grabbing';
      e.preventDefault();
    }
  });

  canvas.addEventListener('mousemove', function(e){
    if (dragging){
      _fsZoomTx += e.clientX - lastX;
      _fsZoomTy += e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      _fsApplyTransform();
    } else {
      canvas.style.cursor = _fsZoomScale > 1.01 ? 'grab' : '';
    }
  });

  const endDrag = function(){
    dragging = false;
    canvas.style.cursor = _fsZoomScale > 1.01 ? 'grab' : '';
  };
  canvas.addEventListener('mouseup',    endDrag);
  canvas.addEventListener('mouseleave', endDrag);
}

// Wrap buildFengShuiView to attach mouse-drag handlers after build
const _buildFengShuiViewOrig_v10 = buildFengShuiView;
buildFengShuiView = function(){
  _buildFengShuiViewOrig_v10();
  _fsAttachMouseDragHandlers();
};

// Apply now if view is already built - force handler re-attach
(function(){
  const v = document.getElementById('fengshui-view');
  if (v && v.dataset.built === '1'){
    fsExpandLayout();
    const canvas = document.getElementById('fs-canvas');
    if (canvas){
      // Reset flags to force fresh attachment of ALL handlers
      canvas.dataset.zoomAttached = '0';
      canvas.dataset.mouseDragAttached = '0';
    }
    if (typeof _fsAttachZoomHandlers === 'function') _fsAttachZoomHandlers();
    _fsAttachMouseDragHandlers();
  }
})();


// ═══════════════════════════════════════════════════════════════════
//  PAIRS TABLE REDESIGN — extension v11 (replaces fsRenderPairsTable)
//
//  Calls fsComputePairs() internally (the original way). Uses each
//  pair's facingLabels and waterLabels (arrays of XKDG rule strings
//  like 'Hetu (yun)', 'Adding yun=10', 'Family: ...') for the new
//  "XKDG Relations" column.
//
//  Layout:
//   Facing | Water | XKDG Relations | Pure YY | Score
//   - Facing/Water: hexagram glyph + qi/yun + degree + Yin/Yang
//   - XKDG Relations: facing rules + water rules + element Sheng/Ke
//   - Pure YY: empty (user will populate later)
//   - Score: numeric only
// ═══════════════════════════════════════════════════════════════════

function fsHexGlyph(n){
  if (typeof n !== 'number' || n < 1 || n > 64) return '?';
  return String.fromCodePoint(0x4DC0 + n - 1);
}

function fsElementRelation(qiF, qiW){
  const qiToElem = {1:'Water',2:'Earth',3:'Wood',4:'Wood',5:'Earth',6:'Metal',7:'Metal',8:'Earth',9:'Fire'};
  const eF = qiToElem[qiF]; const eW = qiToElem[qiW];
  if (!eF || !eW) return '';
  const sheng = {'Wood':'Fire','Fire':'Earth','Earth':'Metal','Metal':'Water','Water':'Wood'};
  const ke    = {'Wood':'Earth','Earth':'Water','Water':'Fire','Fire':'Metal','Metal':'Wood'};
  if (eF === eW)           return 'He';
  if (sheng[eW] === eF)    return 'Sheng In';   // water feeds facing
  if (ke[eW] === eF)       return 'Ke In';      // water controls facing
  // Sheng Out / Ke Out: not shown
  return '';
}

// Local Hetu check (1-6, 2-7, 3-8, 4-9, 5-10)
function _fsIsHetuPair(a, b){
  const pairs = [[1,6],[2,7],[3,8],[4,9],[5,10]];
  return pairs.some(p => (p[0]===a && p[1]===b) || (p[0]===b && p[1]===a));
}

fsRenderPairsTable = function(){
  try {
    // When the user has clicked "FIND MATCHING DATES", the panel is showing the
    // facing+water → dates view (forward logic). Skip this auto-render so it
    // doesn't clobber that table with the reverse-logic one. The flag clears
    // when the user navigates away from FS and back (see setMode), restoring
    // the default reverse-logic view on next entry from MAIN.
    if (window._fsShowingMatching) return;
    const box = document.getElementById('fs-pairs-table');
    if (!box) return;
    // Default flow when entering FS from MAIN: render the date → compatible
    // facing/water pairs table (reverse logic). The legacy renderer below
    // computes all 64 yun slots vs the current date's pillars.
    const fIn = parseFloat(document.getElementById('fs-facing').value);
    const wIn = parseFloat(document.getElementById('fs-water').value);
    const pairs = (typeof fsComputePairs === 'function') ? fsComputePairs() : [];
    if (!pairs.length){
      const c = (typeof fsGetCurrentContext === 'function') ? fsGetCurrentContext() : {};
      box.innerHTML = c.dayHex
        ? '<div style="text-align:center;color:#888;padding:10px;font-size:12px;">No facing/water combinations available for this date.</div>'
        : '';
      return;
    }
    const activeFIdx = !isNaN(fIn) && typeof fsSlotForDeg === 'function' ? fsSlotForDeg(fIn).idx : -1;
    const activeWIdx = !isNaN(wIn) && typeof fsSlotForDeg === 'function' ? fsSlotForDeg(wIn).idx : -1;

    // Family / Blood Link bonuses (added at display time)
    // Day hex's families: ALWAYS used for the +3 family-match bonus, on any date
    const _ctxFs = (typeof fsGetCurrentContext === 'function') ? fsGetCurrentContext() : {};
    const dayHex = _ctxFs.dayHex;
    const dayFams = (dayHex && typeof getHexFamilies === 'function') ? (getHexFamilies(dayHex) || []) : [];
    // Full Blood Link: only true when the WHOLE date pillars share a family
    const dateFams = (typeof fsGetDateFamilies === 'function') ? fsGetDateFamilies() : [];
    const isFullBL = dateFams.length > 0;
    function _famMatch(hexNum){
      if (!dayFams.length || typeof getHexFamilies !== 'function') return false;
      const hFams = getHexFamilies(hexNum) || [];
      return hFams.some(f => dayFams.includes(f));
    }
    // Compute display score with bonuses, then re-sort pairs by display score (desc)
    pairs.forEach(p => {
      if (!p || !p.facing || !p.water) { p._displayScore = (p && p.score) || 0; return; }
      const fMatch = _famMatch(p.facing.hexNum);
      const wMatch = _famMatch(p.water.hexNum);
      let bonus = 0;
      if (fMatch) bonus += 3;
      if (wMatch) bonus += 3;
      if (isFullBL && (fMatch || wMatch)) bonus += 10;
      p._famF = fMatch;
      p._famW = wMatch;
      p._blRow = isFullBL && (fMatch || wMatch);
      p._displayScore = p.score + bonus;
    });
    pairs.sort((a,b) => (b._displayScore||0) - (a._displayScore||0));

    let html = '<div style="font-size:12px;font-weight:bold;margin:10px 0 4px;color:#1a1008;">Compatible facing / water pairs (' + pairs.length + '):</div>';
    html += '<div style="overflow-x:auto;border:1px solid #c9a84c;border-radius:6px;">';
    html += '<table style="width:100%;border-collapse:collapse;font-size:11px;">';
    html += '<thead>';
    // Row 1 — top headers (rowspan=2 for simple cols, colspan=3 for Pure YY)
    html += '<tr style="background:#fff8e1;">';
    html += '<th rowspan="2" style="text-align:center;padding:6px 4px;border-bottom:1px solid #c9a84c;color:#c0392b;width:12%;">Facing 正神</th>';
    html += '<th rowspan="2" style="text-align:center;padding:6px 4px;border-bottom:1px solid #c9a84c;color:#1565c0;width:12%;">Water 零神</th>';
    html += '<th rowspan="2" style="text-align:center;padding:6px 8px;border-bottom:1px solid #c9a84c;color:#8a6a1f;width:36%;">XKDG Relations</th>';
    html += '<th colspan="3" style="text-align:center;padding:4px;border-bottom:1px solid #e0c87a;color:#666;width:32%;">Pure YY</th>';
    html += '<th rowspan="2" style="text-align:center;padding:6px;border-bottom:1px solid #c9a84c;color:#8a6a1f;width:8%;">Score</th>';
    html += '</tr>';
    // Row 2 — Pure YY sub-headers (F, W, Star)
    html += '<tr style="background:#fff8e1;">';
    html += '<th style="text-align:center;padding:4px;border-bottom:1px solid #c9a84c;border-right:1px solid #e0c87a;color:#c0392b;font-size:11px;width:11%;">F</th>';
    html += '<th style="text-align:center;padding:4px;border-bottom:1px solid #c9a84c;border-right:1px solid #e0c87a;color:#1565c0;font-size:11px;width:11%;">W</th>';
    html += '<th style="text-align:center;padding:4px;border-bottom:1px solid #c9a84c;color:#8a6a1f;font-size:11px;width:10%;">Star</th>';
    html += '</tr>';
    html += '</thead><tbody>';

    pairs.forEach(p => {
      if (!p || !p.facing || !p.water) return;
      const f = p.facing, w = p.water;
      const fc = f.startDeg + 2.8125;
      const wc = w.centerDeg;
      const isActive = (f.idx === activeFIdx && w.idx === activeWIdx);
      // Yellow row when Full BL + family match (replaces the active highlight color appropriately)
      const bg = p._blRow ? '#fff8b0' : (isActive ? '#fff3a8' : '#fff');

      // Pure YY check (used as hidden marker for filter)
      const yyOk = (typeof fsYinYangMatch === 'function') ? fsYinYangMatch(fc, wc) : false;
      const yyMarker = yyOk ? '<span title="Yin/Yang mountain match" style="display:none;"></span>' : '';

      // Yin/Yang polarities
      const fY = (typeof fsMountainYang === 'function') ? fsMountainYang(fc) : null;
      const wY = (typeof fsMountainYangTien === 'function') ? fsMountainYangTien(wc) : null;
      const fPol = fY === true ? 'Yang' : (fY === false ? 'Yin' : '');
      const wPol = wY === true ? 'Yang' : (wY === false ? 'Yin' : '');

      // XKDG Relations: split into element (red, top) and period (blue, bottom) sections
      const qiHetu  = _fsIsHetuPair(f.qi, w.qi);
      const qiSum   = f.qi + w.qi;
      const qiAdd   = qiSum === 10;   // FS: Adding only to 10
      const yunLbls = Array.isArray(p.waterLabels) ? p.waterLabels : [];
      const elemRels = []; // red, top row
      const yunRels = [];  // blue, bottom row
      // Element-level relations (qi)
      if (qiHetu)          elemRels.push('Hetu (qi)');
      if (qiAdd)           elemRels.push('Adding qi=' + qiSum);
      if (!qiHetu && !qiAdd) {
        const er = fsElementRelation(f.qi, w.qi);
        if (er) elemRels.push(er);
      }
      // Period-level relations (yun)
      yunLbls.forEach(l => yunRels.push(l));

      html += '<tr onclick="fsSelectPair(' + fc + ',' + wc + ')" style="background:' + bg + ';border-bottom:1px solid #eee;cursor:pointer;">';

      // Facing (vertical layout: qi-red, glyph, yun-blue, deg, pol, hexN)
      // Degree and polarity are kept on SEPARATE lines (polarity always present, nbsp when empty)
      // so the cell always has the same number of lines as the Water cell — keeps hex glyphs aligned.
      html += '<td style="padding:6px 4px;text-align:center;vertical-align:middle;">' + yyMarker;
      html += '<div style="font-size:16px;color:#c0392b;font-weight:bold;line-height:1.1;">' + f.qi + '</div>';
      html += '<div style="font-size:38px;line-height:1;margin:1px 0;font-weight:' + (p._famF ? 'bold' : 'normal') + ';">' + fsHexGlyph(f.hexNum) + '</div>';
      html += '<div style="font-size:16px;color:#1565c0;font-weight:bold;line-height:1.1;">' + f.yun + '</div>';
      html += '<div style="font-size:11px;color:#666;margin-top:3px;line-height:1.2;">' + fc.toFixed(1) + '°</div>';
      html += '<div style="font-size:11px;color:#666;font-style:italic;line-height:1.2;">' + (fPol || '\u00A0') + '</div>';
      html += '<div style="font-size:10px;color:#aaa;line-height:1.2;">Hex ' + f.hexNum + '</div>';
      html += '</td>';

      // Water (vertical layout: qi-red, glyph, yun-blue, deg, pol, hexN)
      // Same line structure as Facing cell — ensures the hex glyphs are vertically aligned across columns.
      html += '<td style="padding:6px 4px;text-align:center;vertical-align:middle;">';
      html += '<div style="font-size:16px;color:#c0392b;font-weight:bold;line-height:1.1;">' + w.qi + '</div>';
      html += '<div style="font-size:38px;line-height:1;margin:1px 0;font-weight:' + (p._famW ? 'bold' : 'normal') + ';">' + fsHexGlyph(w.hexNum) + '</div>';
      html += '<div style="font-size:16px;color:#1565c0;font-weight:bold;line-height:1.1;">' + w.yun + '</div>';
      html += '<div style="font-size:11px;color:#666;margin-top:3px;line-height:1.2;">' + wc.toFixed(1) + '°</div>';
      html += '<div style="font-size:11px;color:#666;font-style:italic;line-height:1.2;">' + (wPol || '\u00A0') + '</div>';
      html += '<div style="font-size:10px;color:#aaa;line-height:1.2;">Hex ' + w.hexNum + '</div>';
      html += '</td>';

      // XKDG Relations: red + blue lines stacked tight, centered horizontally,
      // and pulled UP with negative margin-top to visually align with the hex glyph
      // (which sits near the top of the Facing/Water cells, not at their vertical center).
      html += '<td style="padding:6px 8px;vertical-align:middle;text-align:center;">';
      html += '<div style="margin-top:-40px;">';
      html += '<div style="font-size:13px;font-weight:bold;color:#c0392b;line-height:1.3;">';
      html += elemRels.length ? elemRels.join(' · ') : '\u00A0';
      html += '</div>';
      html += '<div style="font-size:13px;font-weight:bold;color:#1565c0;line-height:1.3;">';
      html += yunRels.length ? yunRels.join(' · ') : '\u00A0';
      html += '</div>';
      html += '</div>';
      html += '</td>';

      // Pure YY — split into 3 sub-cells: F (facing trigram), W (water trigram), Star (empty for later)
      const fTri = (typeof fsMountainTrigramDi === 'function')   ? fsMountainTrigramDi(fc)   : null;
      const wTri = (typeof fsMountainTrigramTien === 'function') ? fsMountainTrigramTien(wc) : null;
      const fSym = fTri && FS_TRIGRAM_SYM[fTri] || '';
      const fZh  = fTri && FS_TRIGRAM_ZH[fTri]  || '';
      const wSym = wTri && FS_TRIGRAM_SYM[wTri] || '';
      const wZh  = wTri && FS_TRIGRAM_ZH[wTri]  || '';
      // F sub-cell — facing trigram (red)
      html += '<td style="padding:6px 4px;text-align:center;vertical-align:middle;border-right:1px solid #e0c87a;">';
      if (fTri) html += '<div style="color:#c0392b;font-weight:bold;line-height:1.2;"><div style="font-size:22px;">' + fSym + '</div><div style="font-size:13px;">' + fZh + '</div><div style="font-size:10px;color:#888;font-weight:normal;">' + fTri + '</div></div>';
      html += '</td>';
      // W sub-cell — water trigram (blue)
      html += '<td style="padding:6px 4px;text-align:center;vertical-align:middle;border-right:1px solid #e0c87a;">';
      if (wTri) html += '<div style="color:#1565c0;font-weight:bold;line-height:1.2;"><div style="font-size:22px;">' + wSym + '</div><div style="font-size:13px;">' + wZh + '</div><div style="font-size:10px;color:#888;font-weight:normal;">' + wTri + '</div></div>';
      html += '</td>';
      // Star sub-cell — Pure YY star name + auspicious/inauspicious marker
      const starInfo  = (typeof fsPureYYStarInfo === 'function') ? fsPureYYStarInfo(fTri, wTri) : { name: '', auspicious: null };
      const starColor = starInfo.auspicious === true  ? '#1b5e20'
                      : starInfo.auspicious === false ? '#c0392b'
                      : '#8a6a1f';
      const starIcon  = starInfo.auspicious === true  ? '✓ '
                      : starInfo.auspicious === false ? '✗ '
                      : '';
      html += '<td style="padding:6px 4px;text-align:center;vertical-align:middle;font-size:11px;color:' + starColor + ';font-weight:bold;">' + starIcon + starInfo.name + '</td>';

      // Score (number only) — uses display score that includes family/BL bonuses
      html += '<td style="padding:6px;text-align:center;font-weight:bold;font-size:15px;color:#8a6a1f;vertical-align:middle;">' + (p._displayScore != null ? p._displayScore : p.score) + '</td>';

      html += '</tr>';
    });

    html += '</tbody></table></div>';
    box.innerHTML = html;

    // Apply filters
    if (typeof fsApplyPureYYFilter === 'function') fsApplyPureYYFilter();
  } catch (err) {
    console.error('fsRenderPairsTable error:', err);
    const box = document.getElementById('fs-pairs-table');
    if (box) box.innerHTML = '<p style="color:#c0392b;padding:20px;">Error: ' + err.message + '</p>';
  }
};


// ═══════════════════════════════════════════════════════════════════
//  BL YELLOW HIGHLIGHT — extension v12
//
//  Restores the yellow background that distinguishes Family Blood Link
//  dates in all views. The CSS rank classes (.scan-item.rank-1, etc.)
//  apply green tier colours that override any inline yellow, so we
//  post-process the DOM after each render and force yellow on rows whose
//  content matches the Full BL pattern (e.g. "Sun-Xian Family").
//
//  Applies to: scanner view, month/list view, calendar view.
// ═══════════════════════════════════════════════════════════════════

const _BL_YELLOW = '#fffb00';
const _BL_BORDER = '#f9a825';

// Match the analyzeXkdg full-BL label format: "<family-name> Family"
// (e.g. "Sun-Xian Family", "Heng-Yi Family"). Excludes "Partial BL(...)".
const _BL_FAMILY_RE = /\b[A-Z][a-z]+-[A-Z][a-z]+\s+Family\b/;

function _hasFullBLText(el){
  if (!el) return false;
  const t = el.textContent || '';
  return _BL_FAMILY_RE.test(t);
}

function _forceYellowBg(el){
  if (!el) return;
  el.style.setProperty('background', _BL_YELLOW, 'important');
  el.style.setProperty('background-color', _BL_YELLOW, 'important');
  el.style.setProperty('border-left', '4px solid ' + _BL_BORDER, 'important');
}

function fsApplyBLHighlights(){
  try {
    // 1) Scanner view items
    document.querySelectorAll('#scan-results .scan-item').forEach(el => {
      if (_hasFullBLText(el)) _forceYellowBg(el);
    });
    // 2) List view (month-view) — rows are direct children with onclick="loadDateIntoMain(...)"
    const mv = document.getElementById('month-view');
    if (mv) {
      mv.querySelectorAll('div[onclick*="loadDateIntoMain"]').forEach(el => {
        if (_hasFullBLText(el)) _forceYellowBg(el);
      });
    }
    // 3) Calendar view cells
    document.querySelectorAll('.cal-cell').forEach(el => {
      if (_hasFullBLText(el)) _forceYellowBg(el);
    });
  } catch (err) {
    console.error('fsApplyBLHighlights error:', err);
  }
}

// Hook renderScanResults
if (typeof renderScanResults === 'function') {
  const _renderScanResultsOrig_v12 = renderScanResults;
  renderScanResults = function(results, mode){
    _renderScanResultsOrig_v12(results, mode);
    setTimeout(fsApplyBLHighlights, 0);
  };
}

// Hook buildMonthView
if (typeof buildMonthView === 'function') {
  const _buildMonthViewOrig_v12 = buildMonthView;
  buildMonthView = function(){
    _buildMonthViewOrig_v12();
    setTimeout(fsApplyBLHighlights, 0);
  };
}

// Hook buildCalView
if (typeof buildCalView === 'function') {
  const _buildCalViewOrig_v12 = buildCalView;
  buildCalView = function(){
    _buildCalViewOrig_v12();
    setTimeout(fsApplyBLHighlights, 0);
  };
}


// ─── City picker dropdown ─────────────────────────────────────────────────
// Injects a <select> next to the LONGITUDE input on the main page. The data
// comes from window.CITY_LIST defined in cities.js (loaded before app.js by
// index.html). Selecting a city sets LONGITUDE and UTC OFFSET in one click,
// then dispatches input/change events so any solar-time refresh listener
// picks up the new values.
(function setupCityPicker(){
    function inject(){
        if (!window.CITY_LIST || !Array.isArray(window.CITY_LIST)) return;
        if (document.getElementById('city-picker')) return;
        const lngInput = document.getElementById('longitude');
        if (!lngInput) return;
        const lngContainer = lngInput.parentElement;
        if (!lngContainer || !lngContainer.parentElement) return;

        var options = [];
        window.CITY_LIST.forEach(function(group){
            group.cities.forEach(function(c){
                options.push({name: c.name, lng: c.lng, utc: c.utc});
            });
        });

        var datalistHtml = options.map(function(c){
            return '<option value="' + c.name + '" data-lng="' + c.lng + '" data-utc="' + c.utc + '">';
        }).join('');

        var wrap = document.createElement('div');
        wrap.id = 'city-picker-wrap';
        wrap.style.cssText = 'display:flex;align-items:center;gap:4px;';
        wrap.innerHTML =
            '<label for="city-picker" style="font-size:12px;color:#666;">📍</label>' +
            '<input id="city-picker" list="city-list" placeholder="City..." ' +
            'style="font-size:16px;padding:6px 8px;border:1px solid #bbb;border-radius:4px;background:#fff;width:150px;" ' +
            'autocomplete="off">' +
            '<datalist id="city-list">' + datalistHtml + '</datalist>';

        // Place in geo-row-top, before the SAVE button (new layout v428+)
        const geoTop = document.getElementById('geo-row-top');
        const saveBtn = document.getElementById('btn-save-loc');
        if (geoTop && saveBtn) {
            geoTop.insertBefore(wrap, saveBtn);
        } else if (geoTop) {
            geoTop.appendChild(wrap);
        } else {
            // Fallback for older HTML without geo-row-top
            lngContainer.parentElement.insertBefore(wrap, lngContainer.nextSibling);
        }

        var cityData = {};
        options.forEach(function(c){ cityData[c.name] = c; });

        // Current UTC offset (hours, incl. DST) of an IANA zone at instant d.
        function _tzOffH(tz, d){
            try {
                var p = new Intl.DateTimeFormat('en-US',{timeZone:tz,hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
                    .formatToParts(d).reduce(function(a,x){ a[x.type]=x.value; return a; },{});
                var hh = (p.hour === '24') ? 0 : parseInt(p.hour,10);
                var asUTC = Date.UTC(p.year, p.month-1, p.day, hh, p.minute, p.second);
                return Math.round((asUTC - d.getTime())/60000)/60;
            } catch(e){ return null; }
        }
        function _tzLocalParts(tz, d){
            var p = new Intl.DateTimeFormat('en-CA',{timeZone:tz,hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
                .formatToParts(d).reduce(function(a,x){ a[x.type]=x.value; return a; },{});
            return { date: p.year+'-'+p.month+'-'+p.day, time: ((p.hour==='24')?'00':p.hour)+':'+p.minute };
        }

        document.getElementById('city-picker').addEventListener('change', function(e){
            var picked = cityData[e.target.value];
            if (!picked) return;
            lngInput.value = picked.lng.toFixed(2);
            lngInput.dispatchEvent(new Event('input',  { bubbles: true }));
            lngInput.dispatchEvent(new Event('change', { bubbles: true }));

            var utcInput = document.getElementById('utc-offset');
            var dEl = document.getElementById('date'), tEl = document.getElementById('time');
            var p2 = function(n){ return (n < 10 ? '0' : '') + n; };
            // Session 28 (Edu) - THE OFFSET BELONGS TO THE DATE ON THE FORM, NOT TO TODAY.
            // This read new Date(), so a birth in Singapore in 1974 was given today's +8
            // instead of the +7:30 that was actually in force until 1982, and the DST
            // toggle was set from today's season rather than the birth's. Seven and a
            // half hours of error, silently. The instant is now taken from the date and
            // time fields, falling back to today only when the form is still empty.
            var now = (function () {
              try {
                var dv = dEl && dEl.value, tv = (tEl && tEl.value) || '12:00';
                if (/^\d{4}-\d{2}-\d{2}$/.test(dv)) {
                  var dp = dv.split('-'), hm = tv.split(':');
                  return new Date(Date.UTC(+dp[0], +dp[1] - 1, +dp[2], +hm[0] || 12, +hm[1] || 0));
                }
              } catch (e) {}
              return new Date();
            })();
            var doneViaTz = false;

            // Session 28 (Edu): a city on the list with no IANA zone falls through to a
            // rough guess below. Ask the Worker instead - it resolves the offset for this
            // position on the FORM'S date, historical rules included - and leave the guess
            // as the fallback if it cannot answer.
            if (!picked.tz && picked.lat != null && picked.lng != null) {
                try {
                    xkdgResolveTZ(picked.lat, picked.lng).then(function (j) {
                        if (j && j.ok && typeof calculateBazi === 'function') calculateBazi();
                    });
                } catch (e) {}
            }

            // Preferred: use the city's IANA timezone (browser's built-in DST rules).
            if (picked.tz) {
                try {
                    var _yr = now.getUTCFullYear();
                    var cur = _tzOffH(picked.tz, now);
                    var jan = _tzOffH(picked.tz, new Date(Date.UTC(_yr, 0, 1, 12)));
                    var jul = _tzOffH(picked.tz, new Date(Date.UTC(_yr, 6, 1, 12)));
                    if (cur != null && jan != null && jul != null) {
                        var std = Math.min(jan, jul);          // winter standard offset
                        var isDst = cur > std + 0.01;          // DST currently active?
                        if (utcInput) {
                            utcInput.value = std;
                            utcInput.dispatchEvent(new Event('input',  { bubbles: true }));
                            utcInput.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                        // Sync the DST toggle to the real situation in that city.
                        if (typeof _dstOn !== 'undefined' && typeof toggleDST === 'function') {
                            if (isDst && !_dstOn) toggleDST();
                            else if (!isDst && _dstOn) toggleDST();
                        }
                        var lp = _tzLocalParts(picked.tz, now);
                        if (dEl) dEl.value = lp.date;
                        if (tEl) tEl.value = lp.time;
                        doneViaTz = true;
                    }
                } catch (err) { console.warn('city tz update', err); }
            }

            // Fallback: fixed standard offset + current DST toggle (legacy behaviour).
            if (!doneViaTz) {
                if (utcInput) {
                    utcInput.value = picked.utc;
                    utcInput.dispatchEvent(new Event('input',  { bubbles: true }));
                    utcInput.dispatchEvent(new Event('change', { bubbles: true }));
                }
                try {
                    var dstAdd = (typeof _dstOn !== 'undefined' && _dstOn) ? 3600000 : 0;
                    var cityWall = new Date(now.getTime() + picked.utc * 3600000 + dstAdd);
                    if (dEl) dEl.value = cityWall.getUTCFullYear() + '-' + p2(cityWall.getUTCMonth() + 1) + '-' + p2(cityWall.getUTCDate());
                    if (tEl) tEl.value = p2(cityWall.getUTCHours()) + ':' + p2(cityWall.getUTCMinutes());
                } catch (err) { console.warn('city clock update', err); }
            }

            try { if (typeof calculateBazi === 'function') calculateBazi(); } catch (err) {}
            // Keep the selected city name visible in the field (do not clear it).
        });
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inject);
    } else {
        inject();
    }
})();

window.onload = () => {
    try { renderArchive('A'); } catch(e) { console.error('archiveA:', e.message); }
    try { renderArchive('B'); } catch(e) { console.error('archiveB:', e.message); }
    checkLicense();
};

// ═══════════════════════════════════════════════════════════════
//  MANUAL FLYING STARS EDITOR (⭐ Manual)
//  Lets the user hand-compile the flying stars chart for the rare
//  case where the auto chart must be overridden.
//  South-at-top 3×3 — indices match flying-stars.js grid exactly:
//    [0 SE][1 S ][2 SW]
//    [3 E ][4 C ][5 W ]
//    [6 NE][7 N ][8 NW]
//  Each palace holds 3 stars: 山 Sitting · 向 Facing · 運 Base.
// ═══════════════════════════════════════════════════════════════
window._fsManualChart = window._fsManualChart || null;
var FSM_LABELS = ['SE 巽','S 離','SW 坤','E 震','Center','W 兌','NE 艮','N 坎','NW 乾'];

function fsCloseManualStars(){
  var ed = document.getElementById('fs-manual-editor');
  if (ed) ed.style.display = 'none';
  _fsManualDock();
}

// Edu 17/12/2026: "Dice che apre l'editor … ma non si vede da nessuna parte". The assistant filled the
// editor, but it lives in the Feng Shui page: hidden in another view, and under the chat window anyway.
// When the user cannot see it, the editor is shown in a floating box above everything (like the chart
// finder); Cancel / Apply put it back in its place. The editor node itself is moved, so ids and buttons
// keep working unchanged.
function _fsManualFloat(){
  try {
    var ed = document.getElementById('fs-manual-editor');
    if (!ed || document.getElementById('fs-manual-float')) return;
    var mark = document.createComment('fs-manual-editor home');
    ed.parentNode.insertBefore(mark, ed);
    window._fsManualHome = mark;
    var host = document.createElement('div');
    host.id = 'fs-manual-float';
    host.style.cssText = 'position:fixed;inset:0;z-index:100040;background:rgba(20,8,30,.55);display:flex;'
      + 'align-items:flex-start;justify-content:center;padding:14px;overflow:auto;';
    var box = document.createElement('div');
    box.style.cssText = 'background:#fff;border-radius:10px;width:min(420px,100%);padding:10px;'
      + 'box-shadow:0 12px 44px rgba(0,0,0,.35);';
    var note = document.createElement('div');
    note.style.cssText = 'font-size:11px;color:#666;margin-top:6px;';
    note.textContent = 'Check the chart, then Apply. It lives in \ud83e\udded FENG SHUI \u2192 \u2b50 FLYING STARS \u2192 \u2630 \u2192 \u2b50 Manual.';
    box.appendChild(ed); box.appendChild(note); host.appendChild(box);
    document.body.appendChild(host);
  } catch(err){ console.warn('_fsManualFloat', err); }
}
function _fsManualDock(){
  try {
    var host = document.getElementById('fs-manual-float');
    if (!host) return;
    var ed = document.getElementById('fs-manual-editor');
    var mark = window._fsManualHome;
    if (ed && mark && mark.parentNode) mark.parentNode.insertBefore(ed, mark);
    if (mark && mark.parentNode) mark.parentNode.removeChild(mark);
    window._fsManualHome = null;
    host.parentNode.removeChild(host);
  } catch(err){ console.warn('_fsManualDock', err); }
}
// Can the user see the editor right now? Not in a hidden view, and not under the open chat window.
function _fsManualHidden(){
  try {
    var ed = document.getElementById('fs-manual-editor');
    if (!ed) return false;
    if (ed.offsetParent === null) return true;
    var chat = document.getElementById('xkdg-ai-panel');
    return !!(chat && chat.style.display !== 'none' && chat.getBoundingClientRect().width > 0);   // fixed element: no offsetParent
  } catch(err){ return false; }
}

function fsOpenManualStars(){
  try {
    var ed = document.getElementById('fs-manual-editor');
    if (!ed) return;
    if (ed.style.display !== 'none'){ ed.style.display = 'none'; return; }

    var seedSit  = new Array(9).fill('');
    var seedBase = new Array(9).fill('');
    var seedFac  = new Array(9).fill('');

    if (window._fsManualChart){
      seedSit  = window._fsManualChart.sittingStars.slice();
      seedBase = window._fsManualChart.baseStars.slice();
      seedFac  = window._fsManualChart.facingStars.slice();
    } else if (typeof FlyingStars !== 'undefined'){
      var hf = parseFloat((document.getElementById('fs-house-facing')||{}).value);
      var pd = parseInt((document.getElementById('fs-period')||{}).value, 10);
      if (!isNaN(hf) && !isNaN(pd) && pd >= 1 && pd <= 9){
        try {
          var c = FlyingStars.calculate(pd, fsMountainCharFromDeg(hf));
          seedSit  = c.sittingStars.slice();
          seedBase = c.baseStars.slice();
          seedFac  = c.facingStars.slice();
        } catch(e){
          if (!isNaN(pd)) seedBase = FlyingStars.flyStars(pd, true);
        }
      } else if (!isNaN(pd) && pd >= 1 && pd <= 9){
        seedBase = FlyingStars.flyStars(pd, true);
      }
    }

    var cells = '';
    for (var i = 0; i < 9; i++){
      var isCenter = (i === 4);
      cells +=
        '<div style="border:1px solid #c9a84c;border-radius:6px;padding:4px;' + (isCenter ? 'background:rgba(201,168,76,0.12);' : 'background:#fff;') + '">' +
          '<div style="font-size:9px;color:#999;text-align:center;margin-bottom:2px;">' + FSM_LABELS[i] + '</div>' +
          '<div style="display:flex;justify-content:space-between;gap:2px;">' +
            '<input type="number" min="1" max="9" id="fsm-sit-' + i + '" value="' + (seedSit[i] || '') + '" title="Sitting 山" style="width:30px;padding:2px;border:1px solid #0a6e1f;border-radius:3px;color:#0a6e1f;font-weight:bold;text-align:center;font-size:13px;">' +
            '<input type="number" min="1" max="9" id="fsm-fac-' + i + '" value="' + (seedFac[i] || '') + '" title="Facing 向" style="width:30px;padding:2px;border:1px solid #cc0000;border-radius:3px;color:#cc0000;font-weight:bold;text-align:center;font-size:13px;">' +
          '</div>' +
          '<div style="text-align:center;margin-top:2px;">' +
            '<input type="number" min="1" max="9" id="fsm-base-' + i + '" value="' + (seedBase[i] || '') + '" title="Base 運" style="width:30px;padding:2px;border:1px solid #1a1008;border-radius:3px;color:#1a1008;text-align:center;font-size:12px;">' +
          '</div>' +
        '</div>';
    }

    ed.innerHTML =
      '<div style="background:#fffdf5;border:1px solid #c9a84c;border-radius:6px;padding:8px;">' +
        '<div style="font-size:11px;color:#8a6a1f;font-weight:bold;margin-bottom:4px;">⭐ Manual flying stars — South at top</div>' +
        '<div style="font-size:10px;color:#999;margin-bottom:6px;">Per palace: <span style="color:#0a6e1f;font-weight:bold;">山 Sitting</span> · <span style="color:#cc0000;font-weight:bold;">向 Facing</span> · <span style="color:#1a1008;font-weight:bold;">運 Base</span>. Values 1–9.</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;margin-bottom:8px;">' + cells + '</div>' +
        '<div style="display:flex;gap:6px;justify-content:flex-end;">' +
          '<button onclick="fsAskAIManualChart()" title="Guided AI search: answer a few questions, the AI finds the water-star variant and fills this editor" style="background:#fff;color:#6a1b9a;border:1px solid #6a1b9a;border-radius:5px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;margin-right:auto;">\ud83e\udd16 AI chart</button>' +
          '<button onclick="fsCloseManualStars()" style="background:#eee;color:#555;border:none;border-radius:5px;padding:6px 12px;font-size:12px;cursor:pointer;">Cancel</button>' +
          '<button onclick="fsApplyManualStars()" style="background:#8a6a1f;color:#fff;border:none;border-radius:5px;padding:6px 14px;font-size:12px;font-weight:bold;cursor:pointer;">Apply</button>' +
        '</div>' +
      '</div>';
    ed.style.display = 'block';
  } catch(err){ console.warn('fsOpenManualStars', err); }
}

// Seed the Manual editor with a full chart WITHOUT applying it (session 23).
// Called by the AI's seed_manual_chart tool after the guided water-star search:
// opens the editor (if closed) and fills the 27 inputs so Edu REVIEWS the chart
// and presses Apply himself — the AI never applies a chart on its own.
// Arrays are 9-long, South-at-top grid order (SE,S,SW,E,C,W,NE,N,NW).
function fsSeedManualStars(sittingStars, facingStars, baseStars){
  try {
    var ed = document.getElementById('fs-manual-editor');
    if (!ed) return false;
    if (ed.style.display === 'none' || !ed.innerHTML) fsOpenManualStars();
    if (ed.style.display === 'none') ed.style.display = 'block';   // fsOpenManualStars toggles; force open
    for (var i = 0; i < 9; i++){
      var sEl = document.getElementById('fsm-sit-' + i);
      var fEl = document.getElementById('fsm-fac-' + i);
      var bEl = document.getElementById('fsm-base-' + i);
      if (sEl && sittingStars && sittingStars[i] != null) sEl.value = sittingStars[i];
      if (fEl && facingStars  && facingStars[i]  != null) fEl.value = facingStars[i];
      if (bEl && baseStars    && baseStars[i]    != null) bEl.value = baseStars[i];
    }
    if (_fsManualHidden()) _fsManualFloat();
    else { try { ed.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch(e){} }
    return true;
  } catch(err){ console.warn('fsSeedManualStars', err); return false; }
}

// 🤖 launcher inside the Manual editor (session 23): one tap starts a guided
// AI interview (base chart → required placements → exclusions), the AI runs
// find_water_star_charts and, once Edu picks a candidate, seeds THIS editor
// via seed_manual_chart. Current panel values are embedded as defaults so the
// AI can propose them instead of asking from scratch.
function fsAskAIManualChart(){
  try {
    if (!window.XKDGChat || typeof window.XKDGChat.ask !== 'function'){ alert('AI chat not loaded'); return; }
    var hf = (document.getElementById('fs-house-facing') || {}).value || '';
    var pd = (document.getElementById('fs-period') || {}).value || '';
    var ctx = (hf && pd) ? (' The panel currently shows facing ' + hf + '\u00b0 and period ' + pd + ' \u2014 propose these as the base chart and let me confirm or change them.') : '';
    window.XKDGChat.ask(
      'Guide me step by step (in my language, ONE question at a time) to build a manual water-star variant chart: ' +
      '1) confirm the BASE chart (period + facing).' + ctx + ' ' +
      '2) ask which water stars I REQUIRE and in which palaces; ' +
      '3) ask which water stars to EXCLUDE from which palaces. ' +
      'Then call find_water_star_charts with the base chart and my constraints, present the exact matches (or the nearest ' +
      'candidates if none), and when I choose one call seed_manual_chart to fill the \u2b50 Manual editor \u2014 do NOT apply it, I will review and press Apply.'
    );
  } catch(e){ console.warn('fsAskAIManualChart', e); }
}

function fsApplyManualStars(){
  try {
    var sit = [], fac = [], base = [];
    for (var i = 0; i < 9; i++){
      var s = parseInt((document.getElementById('fsm-sit-' + i) || {}).value, 10);
      var f = parseInt((document.getElementById('fsm-fac-' + i) || {}).value, 10);
      var b = parseInt((document.getElementById('fsm-base-' + i) || {}).value, 10);
      var trio = [[s, 'Sitting 山'], [f, 'Facing 向'], [b, 'Base 運']];
      for (var k = 0; k < trio.length; k++){
        var v = trio[k][0];
        if (isNaN(v) || v < 1 || v > 9){
          alert('Every star must be a number 1–9. Check the ' + trio[k][1] + ' value in palace ' + FSM_LABELS[i] + '.');
          return;
        }
      }
      sit[i] = s; fac[i] = f; base[i] = b;
    }
    var period = parseInt((document.getElementById('fs-period') || {}).value, 10);
    if (isNaN(period)) period = '?';
    var facingMountain = '—', sittingMountain = '—';
    if (typeof FlyingStars !== 'undefined'){
      var hf = parseFloat((document.getElementById('fs-house-facing') || {}).value);
      if (!isNaN(hf)){
        try {
          var mc = fsMountainCharFromDeg(hf);
          facingMountain = mc;
          sittingMountain = FlyingStars.getSittingMountain(mc) || '—';
        } catch(e){}
      }
    }
    window._fsManualChart = {
      period: period,
      facingMountain: facingMountain,
      sittingMountain: sittingMountain,
      facingForward: true,
      sittingForward: true,
      sittingStars: sit,
      facingStars: fac,
      baseStars: base,
      _manual: true
    };
    fsCloseManualStars();
    fsUpdateManualBadge();
    _fsPersistManualChart();
    if (typeof FS_STARS_ON !== 'undefined' && !FS_STARS_ON){ fsToggleStars(); }
    else if (typeof fsRedraw === 'function'){ fsRedraw(); }
  } catch(err){ console.warn('fsApplyManualStars', err); }
}

function fsResetManualStars(){
  window._fsManualChart = null;
  fsUpdateManualBadge();
  _fsPersistManualChart();
  if (typeof fsRedraw === 'function') fsRedraw();
}

function fsUpdateManualBadge(){
  var b = document.getElementById('fs-manual-badge');
  if (!b) return;
  if (window._fsManualChart){
    b.style.display = 'block';
    b.innerHTML =
      '<span style="background:#8a6a1f;color:#fff;border-radius:10px;padding:2px 10px;font-size:11px;font-weight:bold;">⭐ Manual ON</span>' +
      '<button onclick="fsResetManualStars()" style="background:#fff;color:#8a6a1f;border:1px solid #8a6a1f;border-radius:10px;padding:2px 10px;font-size:11px;font-weight:bold;cursor:pointer;margin-left:6px;">↺ Reset to auto</button>';
  } else {
    b.style.display = 'none';
    b.innerHTML = '';
  }
}

// ── Manual chart persistence ──────────────────────────────────────
//  The hand-composed chart is tied to the active house's floor (saved in
//  xkdg_houses) plus a global fallback (xkdg_fs_manual) for users who edit
//  without a house profile. It is restored on house load / FS open so the
//  student never has to recompose it.
function _fsActiveHouseFloorCtx(){
  // Session 58 (Edu: "the manual chart gets lost"): the chart on screen belongs to the house
  // that is LOADED (window._fsLoadedHouse), which is not always the active house of Person A
  // (Person A changes with every client). Saving went to Person A's house -> the loaded house
  // kept no manual chart and the next load put back the traditional one. Loaded house first.
  try {
    var LH = window._fsLoadedHouse;
    if (LH && LH.personName != null){
      var all0 = _fsHousesLoad(), h0 = (all0[LH.personName] || [])[LH.houseIdx];
      if (h0) return { all: all0, house: h0, floor: _fsActiveFloor(h0) };
    }
  } catch(e){}
  try {
    var person = (typeof fsGetActivePersonForHouse === 'function') ? fsGetActivePersonForHouse() : null;
    if (!person) return null;
    var all = _fsHousesLoad();
    var houses = all[person.name]; if (!houses || !houses.length) return null;
    var hi = (typeof _fsActiveHouseGet === 'function') ? _fsActiveHouseGet(person.name) : 0;
    if (hi >= houses.length) hi = 0;
    var house = houses[hi]; if (!house) return null;
    var floor = _fsActiveFloor(house);
    return { all: all, house: house, floor: floor };
  } catch(e){ return null; }
}
function _fsPersistManualChart(){
  try {
    var mc = window._fsManualChart || null;
    try { if (mc) localStorage.setItem('xkdg_fs_manual', JSON.stringify(mc)); else localStorage.removeItem('xkdg_fs_manual'); } catch(e){}
    var ctx = _fsActiveHouseFloorCtx();
    if (ctx && ctx.floor){
      if (mc) ctx.floor.manualChart = mc;
      else { try { delete ctx.floor.manualChart; } catch(e){ ctx.floor.manualChart = null; } }
      _fsHousesSave(ctx.all);
    }
  } catch(e){ console.warn('_fsPersistManualChart', e); }
}
function _fsRestoreManualChartForHouse(floor){
  try {
    if (floor && floor.manualChart){ window._fsManualChart = floor.manualChart; }
    else if (floor){ window._fsManualChart = null; }           // this house has no manual override
    else {                                                       // no house context → last global manual
      try { var raw = localStorage.getItem('xkdg_fs_manual'); if (raw) window._fsManualChart = JSON.parse(raw); } catch(e){}
    }
    if (typeof fsUpdateManualBadge === 'function') fsUpdateManualBadge();
    if (window._fsManualChart && typeof FS_STARS_ON !== 'undefined' && !FS_STARS_ON && typeof fsToggleStars === 'function') fsToggleStars();
  } catch(e){ console.warn('_fsRestoreManualChartForHouse', e); }
}

// ═══════════════════════════════════════════════════════════════
//  THREE-ZONE GATE — Phase A (additive, extension v11)
//  Clicking FENG SHUI now shows a zone chooser FIRST:
//    🌊 Setting up the Water · 🛏 Setting up the Bed · 🪑 Setting up the Desk
//  The shared base (Current context + Flying Stars block, incl. ⭐ Manual)
//  stays visible on top. The rest of the module (the "tools") is revealed
//  only after a zone is chosen.
//    Water = current module, unchanged.
//    Bed / Desk = clones of the same engine for now; section-specific
//                 rules arrive in later phases.
//  The reorganisation runs once and anchors on #fs-stars-center, so it is
//  robust to the buttons injected by the earlier wrappers.
// ═══════════════════════════════════════════════════════════════
window._fsActiveZone = window._fsActiveZone || null;

var FS_ZONES = {
  water: { label: '🌊 Setting up the Water', clone: false },
  bed:   { label: '🛏 Setting up the Bed',   clone: false },
  desk:  { label: '🪑 Setting up the Desk',  clone: false }
};

function _fsZoneBtnStyle(active){
  return 'flex:1;min-width:130px;border-radius:8px;padding:12px 10px;font-size:13px;font-weight:bold;cursor:pointer;white-space:nowrap;border:2px solid #8a6a1f;'
    + (active ? 'background:#8a6a1f;color:#fff;' : 'background:#fff8e1;color:#8a6a1f;');
}

// Badge ON the luopan telling you which section owns the wheel right now, with a
// one-click way out (session 24). The "← Close" in the zone banner scrolls out of
// view while you look at the wheel, so it looked as if Flying Stars had vanished.
function _fsZoneBadge(zone){
  var wrap = document.getElementById('fs-canvas-wrap');
  if (!wrap) return;
  var el = document.getElementById('fs-zone-badge');
  if (!zone){ if (el && el.parentNode) el.parentNode.removeChild(el); return; }
  var lbl = (zone === 'bed') ? '\uD83D\uDECF Bed setup' : '\uD83E\uDE91 Desk setup';
  if (!el){
    el = document.createElement('div');
    el.id = 'fs-zone-badge';
    el.setAttribute('style',
      'position:absolute;top:8px;left:8px;z-index:12;display:flex;align-items:center;gap:8px;' +
      'background:rgba(255,248,225,.96);border:2px solid #8a6a1f;border-radius:9px;padding:5px 9px;' +
      'box-shadow:0 2px 8px rgba(0,0,0,.28);font-size:12px;color:#5a4410;');
    wrap.appendChild(el);
  }
  el.innerHTML = '<strong>' + lbl + '</strong>'
    + '<span style="color:#8a6a1f;">the wheel is showing this section \u2014 Flying Stars are drawn too</span>'
    + '<button onclick="fsExitZone()" style="border:2px solid #b71c1c;background:#fff;color:#b71c1c;border-radius:7px;padding:3px 10px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">\u2190 Back to main view</button>';
}

function fsRenderZoneGate(){
  var gate = document.getElementById('fs-zone-gate');
  if (!gate) return;
  var z = window._fsActiveZone;
  if (z){
    // A tool is open (launched from a house card): show its label + a way back.
    var lbl = (FS_ZONES[z] && FS_ZONES[z].label) || z;
    gate.innerHTML =
      '<div style="background:#fdf6e3;border:1px solid #c9a84c;border-radius:8px;padding:8px 10px;margin-bottom:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">'
      + '<span style="background:#8a6a1f;color:#fff;border-radius:8px;padding:4px 12px;font-size:13px;font-weight:bold;">' + lbl + '</span>'
      + '<span style="font-size:11px;color:#999;flex:1 1 auto;">Editing for the active house. Save with “Add setting to house”.</span>'
      + '<button onclick="fsExitZone()" style="flex:0 0 auto;border-radius:8px;padding:6px 14px;font-size:12px;font-weight:bold;cursor:pointer;border:2px solid #b71c1c;background:#fff;color:#b71c1c;white-space:nowrap;">← Close</button>'
      + '</div>';
  } else {
    // No tool open → no hint needed (the house "Add …" buttons are self-explanatory).
    gate.innerHTML = '';
  }
}

function fsSelectZone(zone){
  try {
    if (!FS_ZONES[zone]) return;
    window._fsActiveZone = zone;
    window._fsFSRecalled = false;
    if (typeof _fsSyncRecallButtons === 'function') _fsSyncRecallButtons();
    var tools = document.getElementById('fs-zone-tools');
    if (tools) tools.style.display = 'block';
    fsRenderZoneGate();
    var banner = document.getElementById('fs-zone-banner');
    if (banner){
      var z = FS_ZONES[zone];
      // The gate header above already names the section, so don't repeat the
      // title here; keep only the (rare) clone note.
      banner.innerHTML = (z && z.clone) ? '<span style="font-size:11px;color:#999;">clone — section-specific rules coming in a later phase</span>' : '';
    }
    if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
    // Bed and Desk zones show their dedicated panels; Water shows the generic tools.
    var bedPanel = document.getElementById('fs-bed-panel');
    var deskPanel = document.getElementById('fs-desk-panel');
    var generic = document.getElementById('fs-generic-tools');
    if (zone === 'bed'){
      if (bedPanel) bedPanel.style.display = 'block';
      if (deskPanel) deskPanel.style.display = 'none';
      if (generic) generic.style.display = 'none';
      if (typeof fsBedReadChart === 'function') fsBedReadChart();
    } else if (zone === 'desk'){
      if (bedPanel) bedPanel.style.display = 'none';
      if (deskPanel) deskPanel.style.display = 'block';
      if (generic) generic.style.display = 'none';
      if (typeof fsDeskReadChart === 'function') fsDeskReadChart();
    } else {
      if (bedPanel) bedPanel.style.display = 'none';
      if (deskPanel) deskPanel.style.display = 'none';
      if (generic) generic.style.display = 'block';
      // Water section order (robust against the fragile one-time relocation):
      //   ① General water feature (by palace)  →  ② Internal Door Facing  →  rest.
      try {
        if (generic){
          var gw = document.getElementById('fs-wateract-block');
          // Find the Internal Door block = the wrapper of #fs-facing that is a
          // direct child of the generic container.
          var doorBlk = document.getElementById('fs-facing');
          while (doorBlk && doorBlk.parentNode && doorBlk.parentNode !== generic) doorBlk = doorBlk.parentNode;
          // ① General Water first.
          if (gw && generic.firstElementChild !== gw) generic.insertBefore(gw, generic.firstChild);
          // ② Internal Door Facing right after ① (only if it's a child of generic).
          if (doorBlk && doorBlk.parentNode === generic){
            var afterGw = gw ? gw.nextSibling : generic.firstChild;
            if (doorBlk !== afterGw) generic.insertBefore(doorBlk, afterGw);
          }
        }
      } catch(e){}
    }
    if (typeof fsRedraw === 'function') fsRedraw();
  } catch(err){ console.warn('fsSelectZone', err); }
}

// Leave the current section and return to the shared base (no zone). Lets the
// user go back when they need to set the base chart / start date they forgot.
function fsExitZone(){
  try {
    window._fsActiveZone = null;
    window._fsFSRecalled = false;
    var bedPanel = document.getElementById('fs-bed-panel');
    var deskPanel = document.getElementById('fs-desk-panel');
    var generic  = document.getElementById('fs-generic-tools');
    if (bedPanel)  bedPanel.style.display  = 'none';
    if (deskPanel) deskPanel.style.display = 'none';
    if (generic)   generic.style.display   = 'none';
    var tools = document.getElementById('fs-zone-tools');
    if (tools) tools.style.display = 'none';
    var banner = document.getElementById('fs-zone-banner');
    if (banner) banner.innerHTML = '';
    if (typeof _fsSyncRecallButtons === 'function') _fsSyncRecallButtons();
    if (typeof fsRenderZoneGate === 'function') fsRenderZoneGate();
    if (typeof _fsUpdateLuopanVis === 'function') _fsUpdateLuopanVis();
    if (typeof fsRedraw === 'function') fsRedraw();
    if (typeof fsRenderOperativeActivate === 'function') fsRenderOperativeActivate();
    if (typeof fsRenderOperativeActivate === 'function') fsRenderOperativeActivate();
    var gate = document.getElementById('fs-zone-gate');
    if (gate) gate.scrollIntoView({ behavior:'smooth', block:'start' });
  } catch(err){ console.warn('fsExitZone', err); }
}

// Real local clock window (true solar time, DST-adjusted) for a Chinese hour
// branch — same convention as BEST/LIST. hourHan may be a full ganzhi.
function _fsBranchClock(hourHan, isoDate){
  try {
    var SOLAR = {'子':23,'丑':1,'寅':3,'卯':5,'辰':7,'巳':9,'午':11,'未':13,'申':15,'酉':17,'戌':19,'亥':21};
    var chars = String(hourHan||'').replace(/[^\u4e00-\u9fff]/g,''), br=null;
    for (var i=chars.length-1;i>=0;i--){ if (SOLAR[chars[i]]!=null){ br=chars[i]; break; } }
    if (!br) return null;
    var lon=parseFloat((document.getElementById('longitude')||{}).value);
    var utc=parseFloat((document.getElementById('utc-offset')||{}).value);
    if (isNaN(lon)||isNaN(utc)) return null;
    var dstOn=false; try{ dstOn=(typeof _dstOn!=='undefined')?_dstOn:!!window._dstOn; }catch(e){}
    var off=(lon-utc*15)*4-(dstOn?60:0)+((typeof _eotAt==='function')?_eotAt(isoDate||new Date()):0);   // true solar (+ EoT)
    var s=(((SOLAR[br]*60-off)%1440)+1440)%1440, e=(s+120)%1440;
    var f=function(m){m=Math.round(((m%1440)+1440)%1440);var h=Math.floor(m/60),mm=m%60;return (h<10?'0':'')+h+':'+(mm<10?'0':'')+mm;};
    return f(s)+'\u2013'+f(e);
  } catch(e){ return null; }
}

// MANUAL equivalent of the AI find_water_activation tool: for the selected 45°
// quadrant, run BOTH the QMDJ water-hour scan (Qimen sector) AND the XKDG day
// scan for the loaded person, then merge by date with a combined score.
// ── Purpose Activation: show/hide quadrant selector & save button ──
function fsWaterActivationScan(){
  var out=document.getElementById('fs-wateract-results');
  if (!out) return;
  try {
    var sel=document.getElementById('fs-wateract-dir');
    var dir=sel?sel.value:'';
    if (!dir){ out.innerHTML='<div style="font-size:12px;color:#c0392b;">Select a quadrant first.</div>'; return; }
    if (typeof window.QMDJWaterScanner==='undefined' || typeof window.QMDJWaterScanner.scan!=='function'){
      out.innerHTML='<div style="font-size:12px;color:#c0392b;">QMDJ water scanner not available on this page.</div>'; return;
    }
    var daysEl=document.getElementById('fs-wateract-days');
    var days=(daysEl&&parseInt(daysEl.value,10))||7;
    var startEl=document.getElementById('scan-start');
    var start=(startEl&&startEl.value)|| new Date().toISOString().slice(0,10);
    out.innerHTML='<div style="font-size:12px;color:#666;">Scanning…</div>';

    // (1) Qimen sector hours
    var qres=[];
    try { qres=window.QMDJWaterScanner.scan(dir,start,days)||[]; }
    catch(e){ out.innerHTML='<div style="font-size:12px;color:#c0392b;">Qimen scan failed.</div>'; return; }

    // (2) XKDG day quality for the loaded person (best score per date)
    var xkdgByDate={}, hasPerson=false;
    try { var pA=(typeof _personAYear!=='undefined')?_personAYear:window._personAYear; var pB=(typeof _personBYear!=='undefined')?_personBYear:window._personBYear; hasPerson=!!(pA||pB); } catch(e){}
    if (hasPerson && typeof window.runScanner==='function'){
      try {
        var ss=document.getElementById('scan-start'), sd=document.getElementById('scan-days'), ps=document.getElementById('purpose-select');
        if (ss) ss.value=start; if (sd) sd.value=String(days);
        if (ps){ ps.value=''; if (typeof window.onPurposeChange==='function') try{window.onPurposeChange();}catch(e){} }
        window.runScanner();
        (window._lastScanResults||[]).forEach(function(r){ if(!r.isoDate) return; if(xkdgByDate[r.isoDate]==null||r.score>xkdgByDate[r.isoDate]) xkdgByDate[r.isoDate]=r.score; });
      } catch(e){}
    }

    // Zheng Shen / Ling Shen — same add-on as Purpose Activation above
    // (Edu, session 23), gated by its own toggle.
    var zsLsSet2 = {}, zsLsOn2 = !!(document.getElementById('fs-wateract-zsls') || {}).checked, zsLsNote2 = '';
    if (zsLsOn2) {
      try {
        var _zh2 = _fsPurpactSelectedHouse();
        var _zf2 = _zh2 ? _fsActiveFloor(_zh2) : null;
        var _zd2 = (_zf2 && _zf2.doors && _zf2.doors.length) ? _zf2.doors[0] : null;
        if (!_zd2 || _zd2.facing == null) {
          zsLsNote2 = 'No door facing set on the active house \u2014 add one in House Profiles first.';
        } else {
          var _zfSlot2 = fsSlotForDeg(_zd2.facing);
          if (!fsIsZhengShen(_zfSlot2.yun)) {
            zsLsNote2 = 'This house\u2019s door facing is NOT Zheng Shen \u2014 edit it in House Profiles.';
          } else {
            var _zwSlot2 = null;
            if (_zd2.water != null) {
              _zwSlot2 = fsSlotForDeg(_zd2.water);
              if (!fsIsLingShen(_zwSlot2.yun)) { zsLsNote2 = 'This house\u2019s water is NOT Ling Shen \u2014 edit it in House Profiles.'; _zwSlot2 = null; }
            }
            if (!zsLsNote2) {
              var _zMatches2 = fsFindMatchingDatesForSetup(_zfSlot2, _zwSlot2);
              if (_zMatches2) _zMatches2.forEach(function (m) {
                var iso = m.date.getFullYear() + '-' + String(m.date.getMonth() + 1).padStart(2, '0') + '-' + String(m.date.getDate()).padStart(2, '0');
                zsLsSet2[iso] = true;
              });
              if (!Object.keys(zsLsSet2).length) zsLsNote2 = 'No Zheng Shen / Ling Shen match found in this range.';
            }
          }
        }
      } catch (e) { zsLsNote2 = 'Zheng Shen / Ling Shen check failed.'; }
    }

    // (3) Merge by date — both scores + combined
    var rows=qres.map(function(r){
      var xs=(xkdgByDate[r.date]!=null)?xkdgByDate[r.date]:null;
      var zsHit2 = zsLsOn2 && !!zsLsSet2[r.date];
      var hits2 = (r.hits||[]).map(function(h){return h.label;});
      if (zsHit2) hits2 = hits2.concat(['\ud83e\udded ZS/LS \u2713']);
      return { date:r.date, weekday:r.weekday, hour:(_fsBranchClock(r.hourHan, r.date)||r.hourTime), ganzhi:r.hourHan, hidx:(r.hidx!=null?r.hidx:null), q:(r.score||0), x:xs, c:(r.score||0)+(xs!=null?xs:0)+(zsHit2?12:0), hits:hits2, zsls:zsHit2 };
    });
    rows.sort(function(a,b){ return (b.c-a.c)||(b.q-a.q); });
    if (!rows.length){ out.innerHTML='<div style="font-size:12px;color:#e65100;">No favourable Qimen water hours in this range for '+dir+'.</div>'; return; }

    var WDIR2PAL={N:1,SW:2,E:3,SE:4,S:9,W:7,NE:8,NW:6};
    var wPal=WDIR2PAL[dir]||0;
    var dmy=function(iso){ var p=String(iso).split('-'); return p.length===3?(p[2]+'/'+p[1]+'/'+p[0]):iso; };
    var html='<div style="font-size:12px;font-weight:bold;color:#00695c;margin-bottom:6px;">'+dir+' — '+rows.length+' hours · '+(hasPerson?'Qimen + XKDG':'Qimen only — load a person (A/B) to add XKDG')+(zsLsOn2?' + \ud83e\udded Zheng/Ling Shen':'')+'</div>';
    if (zsLsOn2 && zsLsNote2) html += '<div style="font-size:11px;color:#e65100;margin-bottom:6px;">\ud83e\udded ' + zsLsNote2 + '</div>';
    html+='<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12px;">';
    html+='<tr style="color:#00695c;">'
      +'<th style="text-align:left;padding:4px;border-bottom:1px solid #b2dfdb;">Date</th>'
      +'<th style="padding:4px;border-bottom:1px solid #b2dfdb;">Hour</th>'
      +'<th style="padding:4px;border-bottom:1px solid #b2dfdb;">Score</th>'
      +'<th style="padding:4px;border-bottom:1px solid #b2dfdb;"></th></tr>';
    rows.slice(0,20).forEach(function(r){
      var gz=String(r.ganzhi||'');
      var hGan=gz.charAt(0), hZhi=gz.charAt(1);
      var canChart=(hGan && hZhi && wPal);
      var hi=(r.hidx!=null?(r.hidx % 100):null);   // hidx = dayIdx*100 + hourIdx
      var clickable=(hi!=null);
      var chartBtn = canChart
        ? '<button onclick="event.stopPropagation();fsScanShowChart(\'fs-wateract-chart\',\''+r.date+'\',\''+hGan+'\',\''+hZhi+'\','+wPal+')" title="see the QMDJ chart" style="background:#fff;color:#5e35b1;border:1px solid #5e35b1;border-radius:6px;padding:2px 8px;font-size:10px;font-weight:bold;cursor:pointer;white-space:nowrap;">📊 QMDJ</button>'
        : '';
      html+='<tr '+(clickable?'onclick="loadDateIntoMain(\''+r.date+'\','+hi+')" onmouseover="this.style.background=\'#e0f2f1\'" onmouseout="this.style.background=\'\'" ':'')
        +'style="border-bottom:1px solid #eee;'+(clickable?'cursor:pointer;':'')+'" '+(clickable?'title="Open this date/hour in Main (XKDG profile)"':'')+'>'
        +'<td style="padding:4px;white-space:nowrap;"><b>'+dmy(r.date)+'</b> <span style="color:#888;">'+gz+'</span></td>'
        +'<td style="padding:4px;text-align:center;white-space:nowrap;">'+r.hour+'</td>'
        +'<td style="padding:4px;text-align:center;font-weight:bold;color:#1565c0;">'+r.c+'</td>'
        +'<td style="padding:4px;text-align:center;">'+chartBtn+'</td>'
        +'</tr>';
      if(r.hits && r.hits.length){
        html+='<tr><td colspan="4" style="padding:0 4px 6px 4px;font-size:10px;color:#777;">'+r.hits.join(' \u00b7 ')+'</td></tr>';
      }
    });
    html+='</table></div>';
    html+='<div id="fs-wateract-chart" style="margin-top:8px;"></div>';
    out.innerHTML=html;
  } catch(err){ console.warn('fsWaterActivationScan', err); out.innerHTML='<div style="font-size:12px;color:#c0392b;">Scan error.</div>'; }
}

// ── PURPOSE ACTIVATION (⚡ ACTIVATION section) ──────────────────────────────
// Show/hide the quadrant selector: only Water needs a fixed palace (from house).
// Toggle 💧 Water palaces only — refresh the hint showing detected water palaces.
// Effective flying-stars chart for a house's active floor: the saved MANUAL chart when the
// floor has one (mirrors XKDGHouse.normalize + the Bed section), otherwise auto-computed from
// facing/period. Keeps the whole ⚡ ACTIVATION Target dropdown consistent with the manual chart.
function _fsPurpactEffectiveChart(house){
  try {
    if (typeof FlyingStars === 'undefined' || typeof fsMountainCharFromDeg !== 'function') return null;
    if (!house) return null;
    var floor = _fsActiveFloor(house);
    if (floor && floor.manualChart && floor.manualChart.facingStars && floor.manualChart.sittingStars && floor.manualChart.baseStars)
      return floor.manualChart;
    var fac = (typeof _fsFloorFacing === 'function') ? _fsFloorFacing(house, floor) : null;
    var per = (typeof _fsFloorPeriod === 'function') ? _fsFloorPeriod(house, floor) : null;
    if (fac == null || per == null) return null;
    try { return FlyingStars.calculate(parseInt(per, 10), fsMountainCharFromDeg(parseFloat(fac))); } catch(e){ return null; }
  } catch(e){ return null; }
}

// Return the 8 outer palaces' water (向星) and mountain (山星) stars of a house's effective
// chart (manual-first). The star at the CENTRE is intentionally omitted (no compass palace) —
// e.g. a 令星入囚 ruler at the centre is handled by _fsPurpactRulerRelease below. → [{type,num,dir}]
function _fsPurpactChartStars(house){
  var out = [];
  try {
    if (typeof FlyingStars === 'undefined') return out;
    var chart = _fsPurpactEffectiveChart(house);
    if (!chart || !FlyingStars.DIR_TO_INDEX) return out;
    var DIRS = ['N','NE','E','SE','S','SW','W','NW'];  // outer palaces only (no center)
    DIRS.forEach(function(dir){
      var gi = FlyingStars.DIR_TO_INDEX[dir];
      if (gi == null) return;
      var w = chart.facingStars  ? chart.facingStars[gi]  : null;
      var m = chart.sittingStars ? chart.sittingStars[gi] : null;
      if (w != null) out.push({ type:'water',    num:w, dir:dir });
      if (m != null) out.push({ type:'mountain', num:m, dir:dir });
    });
  } catch(e){ console.warn('_fsPurpactChartStars', e); }
  return out;
}

// 令星入囚 for the ⚡ ACTIVATION section. When the CURRENT-ERA ruler water star (San Yuan
// period via QFS.currentPeriod — P9 today) sits at the CENTRE of the house's effective chart,
// it must be released. Two classical release palaces: ① the facing palace, ② the palace where
// water-star 5 lives. The saved aquarium (searched on ALL floors) decides WHICH one is used.
//   • { dir, via, ruler }  → an aquarium sits in a release palace → scan there
//   • { none:true, dirs }  → ruler trapped but NO aquarium in a release palace (hint only)
//   • null                 → ruler not trapped (normal case)
function _fsPurpactRulerRelease(house){
  try {
    if (!house) return null;
    var chart = _fsPurpactEffectiveChart(house);
    if (!chart || !chart.facingStars) return null;
    var ruler = (window.QFS && typeof window.QFS.currentPeriod === 'function')
                  ? window.QFS.currentPeriod()
                  : (((Math.floor((new Date().getFullYear() - 1864) / 20)) % 9) + 1);
    if (chart.facingStars[4] !== ruler) return null;                 // ruler not at centre → nothing to release
    var GRID2DIR = { 0:'SE',1:'S',2:'SW',3:'E',4:'C',5:'W',6:'NE',7:'N',8:'NW' };
    var OCT2GRID = [7,6,3,0,1,2,5,8];                                 // N,NE,E,SE,S,SW,W,NW → grid idx
    var releaseDirs = [], seen = {};
    function pushDir(d){ if(d && d!=='C' && !seen[d]){ seen[d]=1; releaseDirs.push(d); } }
    // ① facing palace — from the active floor's facing degrees
    var floor = _fsActiveFloor(house);
    var fac = (typeof _fsFloorFacing === 'function') ? _fsFloorFacing(house, floor) : null;
    if (fac != null && isFinite(parseFloat(fac))){
      var oct = Math.round((((parseFloat(fac) % 360) + 360) % 360) / 45) % 8;
      pushDir(GRID2DIR[OCT2GRID[oct]]);
    }
    // ② the palace where water-star 5 lives (swap-with-5)
    for (var i=0;i<9;i++){ if(chart.facingStars[i] === 5 && i!==4) pushDir(GRID2DIR[i]); }
    if (!releaseDirs.length) return null;
    // The saved aquarium (any floor) picks WHICH release palace is active.
    var wp = [];
    try { wp = _fsGetHouseWaterPalaces(); } catch(e){}
    for (var r=0;r<releaseDirs.length;r++){
      if (wp.indexOf(releaseDirs[r]) >= 0) return { dir: releaseDirs[r], via: 'aquarium', ruler: ruler };
    }
    return { none:true, dirs: releaseDirs, ruler: ruler };
  } catch(e){ return null; }
}

// Populate the Target dropdown for the currently-selected house:
//  "" = all quadrants; "water" = placed water palaces; "star:type:num:dir" = a chart star.
function _fsPurpactPopulateTarget(){
  var sel = document.getElementById('fs-purpact-target');
  if (!sel) return;
  var DIRH = {N:'N 坎',NE:'NE 艮',E:'E 震',SE:'SE 巽',S:'S 離',SW:'SW 坤',W:'W 兌',NW:'NW 乾'};
  var prev = sel.value;
  var html = '<option value="">All quadrants (free) — search all 8 palaces</option>';

  // Placed water features (if any)
  var wp = [];
  try { wp = _fsGetHouseWaterPalaces(); } catch(e){}
  if (wp.length){
    html += '<optgroup label="Placements">'
         +  '<option value="water">💧 Water palaces only — ' + wp.map(function(d){return DIRH[d]||d;}).join(', ') + '</option>'
         +  '</optgroup>';
  }

  // Chart stars (water 向星 + mountain 山星) of the selected house
  var house = (typeof _fsPurpactSelectedHouse === 'function') ? _fsPurpactSelectedHouse() : null;

  // 令星入囚 — the current-era ruler water star trapped at the CENTRE, released to the real
  // aquarium (when one sits in a release palace). Shown between Placements and the per-palace
  // star list. Uses the house's EFFECTIVE (manual-first) chart.
  var rel = null;
  try { rel = _fsPurpactRulerRelease(house); } catch(e){}
  if (rel && rel.dir){
    html += '<optgroup label="令星入囚 (ruler release)">'
         +  '<option value="aqrelease:'+rel.dir+'">💧 向星 '+rel.ruler+' \u2192 aquarium (令星入囚 release) · '+(DIRH[rel.dir]||rel.dir)+'</option>'
         +  '</optgroup>';
  }

  var stars = _fsPurpactChartStars(house);
  if (stars.length){
    var waters = stars.filter(function(s){return s.type==='water';}).sort(function(a,b){return a.num-b.num;});
    var mtns   = stars.filter(function(s){return s.type==='mountain';}).sort(function(a,b){return a.num-b.num;});
    html += '<optgroup label="Water stars 向星">';
    waters.forEach(function(s){ html += '<option value="star:water:'+s.num+':'+s.dir+'">向星 Water ' + s.num + ' · ' + (DIRH[s.dir]||s.dir) + '</option>'; });
    html += '</optgroup><optgroup label="Mountain stars 山星">';
    mtns.forEach(function(s){ html += '<option value="star:mountain:'+s.num+':'+s.dir+'">山星 Mountain ' + s.num + ' · ' + (DIRH[s.dir]||s.dir) + '</option>'; });
    html += '</optgroup>';
  }
  sel.innerHTML = html;
  // keep prior selection if still present
  if (prev){ sel.value = prev; if (sel.value !== prev) sel.value = ''; }

  // Hint about chart availability
  var hint = document.getElementById('fs-purpact-hint');
  if (hint){
    if (!stars.length){
      hint.textContent = 'Set this house’s facing & period in House Profiles to target individual stars.';
      hint.style.color = '#b26a00';
    } else if (rel && rel.none){
      hint.textContent = '令星入囚: the ruler water star ' + rel.ruler + ' is trapped at the centre, but no saved aquarium sits in a release palace (' + rel.dirs.map(function(d){return DIRH[d]||d;}).join(' / ') + '). Place a water feature in one of those palaces to enable the release target.';
      hint.style.color = '#b26a00';
    } else { hint.textContent = ''; }
  }
}

// Holds the last scan so the BEST / by DATE buttons can re-sort without re-scanning.
window._fsPurpactState = null;
window._fsPurpactSort  = 'best';   // 'best' | 'date'

function fsPurpactSort(mode){
  window._fsPurpactSort = (mode === 'date') ? 'date' : 'best';
  _fsPurpactRender();
}

function fsPurposeActivationScan(){
  var out=document.getElementById('fs-purpact-results');
  if (!out) return;
  try {
    var scanner = window.QMDJWaterScanner;
    if (typeof scanner==='undefined' || typeof scanner.scanWaterPurpose!=='function'){
      out.innerHTML='<div style="font-size:12px;color:#c0392b;">QMDJ scanner not available.</div>'; return;
    }
    var purpEl=document.getElementById('fs-purpact-purpose');
    var purposeKey=purpEl?purpEl.value:'health';
    var doorsMap=(typeof scanner.fsPurposeDoors==='function')?scanner.fsPurposeDoors():{};
    var purpose=doorsMap[purposeKey]||null;
    var tgtEl=document.getElementById('fs-purpact-target');
    var target=tgtEl?tgtEl.value:'';
    var daysEl=document.getElementById('fs-purpact-days');
    var days=(daysEl&&parseInt(daysEl.value,10))||30;
    var startEl=document.getElementById('scan-start');
    var start=(startEl&&startEl.value)|| new Date().toISOString().slice(0,10);
    var DIRH={N:'N 坎',NE:'NE 艮',E:'E 震',SE:'SE 巽',S:'S 離',SW:'SW 坤',W:'W 兌',NW:'NW 乾'};

    // Resolve the Target into a list of palace directions to scan, plus a label.
    //  ''               → all 8 palaces (free)
    //  'water'          → the house's placed water palaces
    //  'star:type:n:dir'→ the single palace where that chart star sits
    var scanDirs=[];          // [] means "all 8"
    var scopeTxt='all quadrants';
    if(target==='water'){
      scanDirs=_fsGetHouseWaterPalaces();
      if(!scanDirs.length){ out.innerHTML='<div style="font-size:12px;color:#c0392b;">No water palace in this house. Save a water feature in House Profiles first.</div>'; return; }
      scopeTxt='💧 water palaces: '+scanDirs.map(function(d){return DIRH[d]||d;}).join(', ');
    } else if(target.indexOf('aqrelease:')===0){
      var aqDir=target.split(':')[1];
      if(!aqDir){ out.innerHTML='<div style="font-size:12px;color:#c0392b;">Could not read the release palace.</div>'; return; }
      scanDirs=[aqDir];
      scopeTxt='💧 向星 (令星入囚 release) \u2192 aquarium · '+(DIRH[aqDir]||aqDir);
    } else if(target.indexOf('star:')===0){
      var parts=target.split(':');           // star : type : num : dir
      var sType=parts[1], sNum=parts[2], sDir=parts[3];
      if(!sDir){ out.innerHTML='<div style="font-size:12px;color:#c0392b;">Could not read the target star.</div>'; return; }
      scanDirs=[sDir];
      scopeTxt=(sType==='mountain'?'山星 Mountain ':'向星 Water ')+sNum+' · '+(DIRH[sDir]||sDir);
    }

    out.innerHTML='<div style="font-size:12px;color:#666;">Scanning '+scopeTxt+'…</div>';

    // (1) Qimen — canonical §1+§2 path, filtered to the Purpose door
    var qres=[];
    try {
      if(scanDirs.length){
        scanDirs.forEach(function(dir){ qres=qres.concat(scanner.scanWaterPurpose(dir,start,days,purposeKey)||[]); });
      } else {
        qres=scanner.scanWaterPurpose('',start,days,purposeKey)||[];
      }
    } catch(e){ out.innerHTML='<div style="font-size:12px;color:#c0392b;">Qimen scan failed: '+e.message+'</div>'; return; }

    // (2) XKDG day quality with the matching Main purpose
    var xkdgByDate={}, hasPerson=false;
    var mainPurpose=(purpose&&purpose.mainPurpose)?purpose.mainPurpose:'';
    try { var pA=(typeof _personAYear!=='undefined')?_personAYear:window._personAYear; var pB=(typeof _personBYear!=='undefined')?_personBYear:window._personBYear; hasPerson=!!(pA||pB); } catch(e){}
    if (hasPerson && typeof window.runScanner==='function'){
      try {
        var ss=document.getElementById('scan-start'), sd=document.getElementById('scan-days'), ps=document.getElementById('purpose-select');
        if (ss) ss.value=start; if (sd) sd.value=String(days);
        if (ps){ ps.value=mainPurpose; if (typeof window.onPurposeChange==='function') try{window.onPurposeChange();}catch(e){} }
        window.runScanner();
        (window._lastScanResults||[]).forEach(function(r){ if(!r.isoDate) return; if(xkdgByDate[r.isoDate]==null||r.score>xkdgByDate[r.isoDate]) xkdgByDate[r.isoDate]=r.score; });
      } catch(e){}
    }

    // (2b) Zheng Shen / Ling Shen — XKDG door-facing + water compatibility
    // (Edu, session 23: "nella sezione ACTIVATIONS... lo SCAN deve includere
    // ANCHE il risultato del calcolo XKDG di cui sopra" — the SAME check now
    // wired into House Profiles' own SCAN button, folded in here too, gated
    // by its own toggle so it stays opt-in). Reuses fsFindMatchingDatesForSetup
    // as-is (one call, used as a date lookup) — no new rule, no duplicated logic.
    var zsLsSet = {}, zsLsOn = !!(document.getElementById('fs-purpact-zsls') || {}).checked, zsLsNote = '';
    if (zsLsOn) {
      try {
        var _zh = _fsPurpactSelectedHouse();
        var _zf = _zh ? _fsActiveFloor(_zh) : null;
        var _zd = (_zf && _zf.doors && _zf.doors.length) ? _zf.doors[0] : null;
        if (!_zd || _zd.facing == null) {
          zsLsNote = 'No door facing set on the active house \u2014 add one in House Profiles first.';
        } else {
          var _zfSlot = fsSlotForDeg(_zd.facing);
          if (!fsIsZhengShen(_zfSlot.yun)) {
            zsLsNote = 'This house\u2019s door facing is NOT Zheng Shen \u2014 edit it in House Profiles.';
          } else {
            var _zwSlot = null;
            if (_zd.water != null) {
              _zwSlot = fsSlotForDeg(_zd.water);
              if (!fsIsLingShen(_zwSlot.yun)) { zsLsNote = 'This house\u2019s water is NOT Ling Shen \u2014 edit it in House Profiles.'; _zwSlot = null; }
            }
            if (!zsLsNote) {
              var _zMatches = fsFindMatchingDatesForSetup(_zfSlot, _zwSlot);
              if (_zMatches) _zMatches.forEach(function (m) {
                var iso = m.date.getFullYear() + '-' + String(m.date.getMonth() + 1).padStart(2, '0') + '-' + String(m.date.getDate()).padStart(2, '0');
                zsLsSet[iso] = true;
              });
              if (!Object.keys(zsLsSet).length) zsLsNote = 'No Zheng Shen / Ling Shen match found in this range.';
            }
          }
        }
      } catch (e) { zsLsNote = 'Zheng Shen / Ling Shen check failed.'; }
    }

    // (3) Build rows. Show the Quadrant column when results span more than one palace.
    var palSet={}; qres.forEach(function(r){ if(r.dir) palSet[r.dir]=1; });
    var multiPalace=Object.keys(palSet).length>1;

    // Flying Stars booster: a lucky flying star (山 mountain / 向 facing) sitting at
    // the activation palace adds effectiveness. 9 helps every purpose; the rest are
    // purpose-specific. (Each matching star = +1; checks BOTH mountain and facing.)
    var FS_LUCKY={ _all:[9], health:[8], journey:[1], career:[6], relationship:[1,4], speak:[1,4], legal:[7] };
    var _fsChart=null, _fsDirIdx=null;
    try {
      var _ph=_fsPurpactSelectedHouse(); var _pf=_ph?_fsActiveFloor(_ph):null;
      var _pfac=(_ph&&_pf&&typeof _fsFloorFacing==='function')?_fsFloorFacing(_ph,_pf):null;
      var _pper=(_ph&&_pf&&typeof _fsFloorPeriod==='function')?_fsFloorPeriod(_ph,_pf):null;
      if(_pfac!=null && _pper!=null && typeof FlyingStars!=='undefined' && typeof fsMountainCharFromDeg==='function'){
        _fsChart=FlyingStars.calculate(parseInt(_pper,10), fsMountainCharFromDeg(parseFloat(_pfac)));
        _fsDirIdx=FlyingStars.DIR_TO_INDEX||null;
      }
    } catch(e){}
    var _fsLucky=(FS_LUCKY._all||[]).concat(FS_LUCKY[mainPurpose]||[]);
    function _fsStarBonus(dir){
      var o={n:0,labels:[]};
      try {
        if(!_fsChart||!_fsDirIdx||!dir) return o;
        var gi=_fsDirIdx[dir]; if(gi==null) return o;
        var ms=_fsChart.sittingStars?_fsChart.sittingStars[gi]:null;
        var fsr=_fsChart.facingStars?_fsChart.facingStars[gi]:null;
        if(ms!=null && _fsLucky.indexOf(ms)!==-1){ o.n++; o.labels.push('\u2b50\u5c71'+ms); }
        if(fsr!=null && _fsLucky.indexOf(fsr)!==-1){ o.n++; o.labels.push('\u2b50\u5411'+fsr); }
      } catch(e){}
      return o;
    }

    var rows=qres.map(function(r){
      var xs=(xkdgByDate[r.date]!=null)?xkdgByDate[r.date]:null;
      var fb=_fsStarBonus(r.dir||'');
      var hitsArr=(r.hits||[]).map(function(h){return h.label;}).concat(fb.labels);
      var zsHit = zsLsOn && !!zsLsSet[r.date];
      if (zsHit) hitsArr = hitsArr.concat(['\ud83e\udded ZS/LS \u2713']);
      return { date:r.date, hidx:(r.hidx!=null?r.hidx:0), hour:(_fsBranchClock(r.hourHan, r.date)||r.hourTime), ganzhi:r.hourHan, q:(r.score||0), x:xs, c:(r.score||0)+(xs!=null?xs:0)+fb.n+(zsHit?12:0), dir:(r.dir||''), door:(r.purposeDoor||null), hits:hitsArr, zsls:zsHit };
    });

    var DOOR_LBL={Kai:'Open 開',Xiu:'Rest 休',Sheng:'Birth 生',JingS:'View 景',JingF:'Shocking 驚',Shang:'Injury 傷',Du:'Delusion 杜',Si:'Death 死'};
    var purpLabel=purpose?purpose.label:purposeKey;
    var purpDoorTxt=(purpose&&purpose.doors)?purpose.doors.map(function(d){return DOOR_LBL[d]||d;}).join('/'):'any fav door';

    window._fsPurpactState = {
      rows:rows, multiPalace:multiPalace, scopeTxt:scopeTxt, purpLabel:purpLabel,
      purpDoorTxt:purpDoorTxt, hasPerson:hasPerson, mainPurpose:mainPurpose, DOOR_LBL:DOOR_LBL,
      zsLsOn:zsLsOn, zsLsNote:zsLsNote
    };
    _fsPurpactRender();
  } catch(err){ console.warn('fsPurposeActivationScan', err); out.innerHTML='<div style="font-size:12px;color:#c0392b;">Scan error.</div>'; }
}

// Render the QMDJ chart for a result row into a given box (shared by all the
// FS scan result lists: Purpose Activation, Water/Direction scan, …).
function fsScanShowChart(boxId, isoDate, hGan, hZhi, palace){
  var box = document.getElementById(boxId);
  if(!box) return;
  try {
    if(typeof showQimenChart !== 'function'){ box.innerHTML='<div style="font-size:12px;color:#c0392b;">Chart renderer not available.</div>'; return; }
    var html = showQimenChart(isoDate, hGan, hZhi, palace, { returnHtml:true });
    if(!html){ box.innerHTML='<div style="font-size:12px;color:#c0392b;">Cannot load chart for '+isoDate+' '+hGan+hZhi+'.</div>'; return; }
    box.innerHTML = '<div style="margin-top:6px;">'
      + '<button onclick="document.getElementById(\''+boxId+'\').innerHTML=\'\'" style="background:#fff;color:#c0392b;border:1px solid #c0392b;border-radius:6px;padding:3px 10px;font-size:11px;font-weight:bold;cursor:pointer;margin-bottom:6px;">✕ close chart</button>'
      + html + '</div>';
    box.scrollIntoView({ behavior:'smooth', block:'start' });
  } catch(err){ console.warn('fsScanShowChart', err); box.innerHTML='<div style="font-size:12px;color:#c0392b;">Chart error.</div>'; }
}
// Back-compat wrapper for the Purpose Activation block.
function fsPurpactShowChart(isoDate, hGan, hZhi, palace){
  fsScanShowChart('fs-purpact-chart', isoDate, hGan, hZhi, palace);
}

// Render the saved scan according to window._fsPurpactSort ('best' | 'date').
function _fsPurpactRender(){
  var out=document.getElementById('fs-purpact-results');
  if(!out) return;
  var st=window._fsPurpactState;
  if(!st){ out.innerHTML=''; return; }
  var mode=window._fsPurpactSort==='date'?'date':'best';
  var rows=st.rows.slice();
  if(mode==='date') rows.sort(function(a,b){ if(a.date!==b.date) return a.date<b.date?-1:1; return (a.hidx-b.hidx)||(b.c-a.c); });
  else              rows.sort(function(a,b){ return (b.c-a.c)||(b.q-a.q); });

  var DOOR_LBL=st.DOOR_LBL;
  if (!rows.length){
    out.innerHTML='<div style="font-size:12px;color:#e65100;">No qualifying hours for <b>'+st.purpLabel+'</b> ('+st.purpDoorTxt+') · '+st.scopeTxt+' in this range.</div>';
    return;
  }
  var dmy=function(iso){ var p=String(iso).split('-'); return p.length===3?(p[2]+'/'+p[1]+'/'+p[0]):iso; };

  // Sort toggle buttons
  var btn=function(label,m){
    var on=(mode===m);
    return '<button onclick="fsPurpactSort(\''+m+'\')" style="background:'+(on?'#00897b':'#fff')+';color:'+(on?'#fff':'#00695c')+';border:1px solid #00897b;border-radius:6px;padding:4px 12px;font-size:11px;font-weight:bold;cursor:pointer;margin-right:6px;">'+label+'</button>';
  };
  var html='<div style="margin-bottom:6px;">'+btn('★ BEST','best')+btn('📅 by DATE','date')+'</div>';
  html+='<div style="font-size:12px;font-weight:bold;color:#00695c;margin-bottom:6px;">'
    + st.purpLabel + ' · ' + st.purpDoorTxt + ' · ' + st.scopeTxt
    + ' — ' + rows.length + ' hours · '
    + (st.hasPerson?('Qimen + XKDG'+(st.mainPurpose?(' ('+st.mainPurpose+')'):'')):'Qimen only — load a person to add XKDG')
    + (st.zsLsOn?' + \ud83e\udded Zheng/Ling Shen':'')
    + '</div>';
  if (st.zsLsOn && st.zsLsNote) {
    html += '<div style="font-size:11px;color:#e65100;margin-bottom:6px;">\ud83e\udded ' + st.zsLsNote + '</div>';
  }
  var DIR2PAL={N:1,SW:2,E:3,SE:4,S:9,W:7,NE:8,NW:6};
  var pad='padding:3px 10px;';
  html+='<div style="overflow-x:auto;"><table style="width:auto;border-collapse:collapse;font-size:12px;">';
  html+='<tr style="color:#00695c;">'
    +'<th style="text-align:left;'+pad+'border-bottom:1px solid #b2dfdb;">Date</th>'
    +'<th style="'+pad+'border-bottom:1px solid #b2dfdb;">Hour</th>'
    +(st.multiPalace?'<th style="'+pad+'border-bottom:1px solid #b2dfdb;">Quad</th>':'')
    +'<th style="'+pad+'border-bottom:1px solid #b2dfdb;">Door</th>'
    +'<th style="'+pad+'border-bottom:1px solid #b2dfdb;">Score</th>'
    +'<th style="'+pad+'border-bottom:1px solid #b2dfdb;"></th></tr>';
  var colSpan=st.multiPalace?6:5;
  rows.slice(0,40).forEach(function(r){
    var gz=String(r.ganzhi||'');
    var hGan=gz.charAt(0), hZhi=gz.charAt(1);
    var pal=DIR2PAL[r.dir]||0;
    var canChart=(hGan && hZhi && pal);
    var hidx=(r.hidx!=null?(r.hidx % 100):'');   // hidx = dayIdx*100 + hourIdx → hour index is %100
    var clickable=(hidx!=='');
    var chartBtn = canChart
      ? '<button onclick="event.stopPropagation();fsScanShowChart(\'fs-purpact-chart\',\''+r.date+'\',\''+hGan+'\',\''+hZhi+'\','+pal+')" title="see the QMDJ chart" style="background:#fff;color:#5e35b1;border:1px solid #5e35b1;border-radius:6px;padding:2px 8px;font-size:10px;font-weight:bold;cursor:pointer;white-space:nowrap;">📊 QMDJ</button>'
      : '';
    html+='<tr '+(clickable?'onclick="loadDateIntoMain(\''+r.date+'\','+hidx+')" onmouseover="this.style.background=\'#e0f2f1\'" onmouseout="this.style.background=\'\'" ':'')
      +'style="border-bottom:1px solid #eee;'+(clickable?'cursor:pointer;':'')+'" '+(clickable?'title="Open this date/hour in Main (XKDG profile)"':'')+'>'
      +'<td style="'+pad+'white-space:nowrap;"><b>'+dmy(r.date)+'</b> <span style="color:#888;">'+gz+'</span></td>'
      +'<td style="'+pad+'text-align:center;white-space:nowrap;">'+r.hour+'</td>'
      +(st.multiPalace?'<td style="'+pad+'text-align:center;font-weight:bold;color:#5e35b1;">'+r.dir+'</td>':'')
      +'<td style="'+pad+'text-align:center;white-space:nowrap;color:#2e7d32;font-weight:bold;">'+((r.door&&(DOOR_LBL[r.door]||r.door))||(r.hits&&r.hits[0])||'\u2014')+'</td>'
      +'<td style="'+pad+'text-align:center;font-weight:bold;color:#1565c0;">'+r.c+'</td>'
      +'<td style="'+pad+'text-align:center;">'+chartBtn+'</td>'
      +'</tr>';
    // Sub-line: the detail hits only (score is now a single column; chart button is inline).
    if(r.hits && r.hits.length){
      html+='<tr><td colspan="'+colSpan+'" style="padding:0 10px 6px 10px;font-size:10px;color:#777;">'+r.hits.join(' \u00b7 ')+'</td></tr>';
    }
  });
  html+='</table></div>';
  if(rows.length>40) html+='<div style="font-size:11px;color:#888;margin-top:4px;">Showing top 40 of '+rows.length+'.</div>';
  out.innerHTML=html;
}

// ── PURPOSE GUIDES (📄) — opens a plain-language guide for a purpose ──────────
// Shown next to each Purpose (Feng Shui dropdown + Main purpose-select). Content
// approved with Edu; mirrors PURPOSE-GUIDES.md. Exposed on window so app-bazi.js
// (Main) can open the same modal.
var PURPOSE_GUIDE = {
  health: { name:'🏥 Health',
    date:['Structure: a <b>Parent (印 Resource)</b> present (best on the <b>day pillar</b>).',
          '<b>Celestial Doctor 天醫 (Tian Yi)</b> — the healing star: date hour branch matches the day stem\u2019s Heavenly Doctor, or date day branch matches the person\u2019s. <i>(The 天醫 healing star, not the Noble 天乙貴人.)</i>',
          'Especially favoured: <b>Cerulean Dragon 青龍</b>, <b>Jade Hall 玉堂</b>.',
          'Timely formations: <b>Deity Dun 神遁</b>, <b>Human Dun 人遁</b>.'],
    fs:['Door: <b>Rest 休 (Xiu)</b>.','QMDJ star: <b>Heart 天心</b>.','Flying Stars: <b>8</b> (and 9).'] },
  career: { name:'💼 Career',
    date:['Structure: a <b>Parent (印 Resource)</b> present (best on the <b>day pillar</b>) <b>and</b> a <b>Noble 貴人</b>.',
          'Especially favoured: <b>Bright Hall 明堂</b>, <b>Fate Master 司命</b>, <b>Lu 祿</b>.',
          'Timely formations: <b>Heaven Dun 天遁</b>, <b>Wind Dun 風遁</b>, <b>Dragon Dun 龍遁</b>, <b>Cloud Dun 云遁</b>.'],
    fs:['Door: <b>Open 開 (Kai)</b> or <b>View 景 (JingS)</b>.','QMDJ stars: <b>Hero 天英</b>, <b>Official 天任</b>.','QMDJ spirit: <b>Norm 太常</b>.','Flying Stars: <b>6</b> (and 9).'] },
  wealth: { name:'💰 Wealth',
    date:['Structure: <b>day pillar in the Child role + a Parent present</b> (Child + Parent).',
          'Wealth ✦ (controlling / 克): person\u2019s day stem controls the date\u2019s day stem; the date\u2019s day stem controls the hour / month / year stems; same on the Nayin (Qi) level. Each adds a point.',
          'Especially favoured: <b>Golden Box 金匱</b>, <b>Cerulean Dragon 青龍</b>, <b>Jade Hall 玉堂</b>, <b>Lu 祿</b>.',
          'Timely formations: <b>Earth Dun 地遁</b>, <b>Cloud Dun 云遁</b>, <b>Rest Pretenses 休詐</b>, <b>Earth Borrows 地假</b>.'],
    fs:['Door: <b>Birth 生 (Sheng)</b>.','Bonus: <b>Wu 戊</b> adds a wealth bonus; strongest with <b>Wu 戊 / Bing 丙</b>.','Flying Stars: <b>9</b>.'] },
  relationship: { name:'❤️ Relationship',
    date:['Structure: <b>day pillar in the Child role</b>, <b>and</b> either a <b>Parent present</b> or an <b>Adding / Hetu</b> hexagram relation.',
          'Especially favoured: <b>Cerulean Dragon 青龍</b>.',
          'Timely formations: <b>Human Dun 人遁</b>, <b>Multiple Pretenses 重詐</b>, <b>Human Borrows 人假</b>.'],
    fs:['Door: <b>Rest 休 (Xiu)</b>.','Flying Stars: <b>1</b> and <b>4</b> (and 9).'] },
  journey: { name:'✈️ Journey',
    date:['Structure: a <b>Parent (父母)</b> present in the date.',
          'Timeliness: a date branch matches the person\u2019s <b>Post Horse 驛馬</b> or <b>Ding Spirit 丁奇</b> (bonus when the date hour branch is the day\u2019s Post Horse / Ding Spirit).',
          'Especially favoured: <b>Cerulean Dragon 青龍</b>, <b>Jade Hall 玉堂</b>.',
          'Timely formations: <b>Dragon Dun 龍遁</b>.'],
    fs:['Door: <b>Rest 休 (Xiu)</b>.','Flying Stars: <b>1</b> (and 9).'] },
  speak: { name:'🎤 Speak',
    date:['Structure: a good <b>Nayin–Person link (Nayin ✦ Person)</b>.',
          'Especially favoured: <b>Jade Hall 玉堂</b>, <b>Cerulean Dragon 青龍</b>; <b>Wen Chang 文昌</b> (of the date and of the person).',
          'Timely formations: <b>Wind Dun 風遁</b>, <b>Heaven Borrows 天假</b>, <b>Tiger Dun 虎遁</b>.'],
    fs:['Door: <b>View 景 (JingS)</b>.','QMDJ stars: <b>Pillar 天柱</b>, <b>Assistant 天輔</b>.','Flying Stars: <b>1</b> and <b>4</b> (and 9).'] },
  legal: { name:'⚖️ Legal',
    date:['Structure: a generally favourable XKDG day (no extra blood-link requirement).',
          'Especially favoured: <b>Bright Hall 明堂</b>, <b>Fate Master 司命</b>, <b>Heaven Virtue 天德</b>.',
          'Timely formations: <b>Tiger Dun 虎遁</b>, <b>Dragon Dun 龍遁</b>, <b>Ghost Dun 鬼遁</b>, <b>Real Pretenses 真詐</b>, <b>Deity Borrows 神假</b>, <b>Ghost Borrows 鬼假</b>, <b>Heaven Borrows 天假</b>.'],
    fs:['Door: <b>Shocking 驚 (JingF)</b> — the exception: an unfavourable door, accepted <b>only when redeemed by San Qi 三奇 (乙丙丁)</b>.','QMDJ spirit: <b>Bird 朱雀</b>.','Flying Stars: <b>7</b> (and 9).'] }
};
var PURPOSE_GUIDE_GENERAL =
  '<div style="background:#f5f3fb;border:1px solid #d7cdf0;border-radius:8px;padding:8px 10px;margin-top:10px;font-size:11px;color:#4527a0;line-height:1.5;">'
  + '<b>General rules</b><br>'
  + '• A Feng Shui door counts only on a favourable structure — <b>San Qi 三奇 (乙丙丁)</b> or <b>Wu 戊</b> + good door.<br>'
  + '• <b>Commander 值符</b>, wherever it sits, boosts every purpose.<br>'
  + '• Shared favourable spirits (every date): 青龍 · 金匱 · 天德 · 司命 · 祿.<br>'
  + '• Flying star <b>9</b> helps every purpose; a lucky 山/向 star at the activation palace adds effect.'
  + '</div>';
function openPurposeGuide(key){
  try {
    var k = String(key||'').toLowerCase().trim();
    var g = PURPOSE_GUIDE[k];
    if(!g){ // tolerant match: pick the known key the value starts with / contains
      var keys=Object.keys(PURPOSE_GUIDE);
      for(var i=0;i<keys.length;i++){ if(k.indexOf(keys[i])>=0){ g=PURPOSE_GUIDE[keys[i]]; break; } }
    }
    if(!g){ return; }   // e.g. 'water' has no guide
    var old=document.getElementById('purpose-guide-overlay'); if(old) old.remove();
    var ov=document.createElement('div'); ov.id='purpose-guide-overlay';
    ov.style.cssText='position:fixed;inset:0;z-index:100060;background:rgba(0,0,0,.5);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:14px;';
    ov.addEventListener('click', function(e){ if(e.target===ov) ov.remove(); });
    var card=document.createElement('div');
    card.style.cssText='background:#fff;border-radius:12px;max-width:640px;width:100%;padding:16px 18px;font-family:system-ui,Arial,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.35);';
    var li=function(arr){ return '<ul style="margin:0 0 6px;padding-left:18px;font-size:13px;line-height:1.55;color:#222;">'+arr.map(function(x){return '<li>'+x+'</li>';}).join('')+'</ul>'; };
    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">'
      + '<div style="font-size:17px;font-weight:bold;color:#4527a0;">'+g.name+' — Purpose guide</div>'
      + '<button onclick="document.getElementById(\'purpose-guide-overlay\').remove()" style="background:none;border:none;font-size:20px;line-height:1;cursor:pointer;color:#888;">\u2715</button>'
      + '</div>'
      + '<div style="font-size:12px;font-weight:bold;color:#00695c;margin:8px 0 3px;">1 · A good date (XKDG)</div>' + li(g.date)
      + '<div style="font-size:12px;font-weight:bold;color:#00695c;margin:10px 0 3px;">2 · Feng Shui activation (QMDJ)</div>' + li(g.fs)
      + PURPOSE_GUIDE_GENERAL;
    ov.appendChild(card); document.body.appendChild(ov);
  } catch(e){ console.warn('openPurposeGuide', e); }
}
window.openPurposeGuide = openPurposeGuide;

// Inject a 📄 guide icon next to the Main "purpose-select" dropdown (which lives in
// index.html). Idempotent; retries briefly until the element exists.
function _injectMainPurposeGuideIcon(){
  try {
    var ps=document.getElementById('purpose-select');
    if(!ps || document.getElementById('main-purpose-guide-btn')) return;
    var b=document.createElement('button');
    b.id='main-purpose-guide-btn'; b.type='button'; b.textContent='📖 Guide';
    b.title='What this purpose looks for (a good date + Feng Shui activation)';
    b.style.cssText='background:#ede7f6;border:1px solid #b39ddb;color:#4527a0;cursor:pointer;font-size:12px;font-weight:700;padding:3px 9px;border-radius:12px;vertical-align:middle;margin-left:6px;white-space:nowrap;';
    b.addEventListener('click', function(){ try { openPurposeGuide(ps.value); } catch(e){} });
    if(ps.parentNode) ps.parentNode.insertBefore(b, ps.nextSibling);
  } catch(e){}
}
try {
  if(document.readyState!=='loading') setTimeout(_injectMainPurposeGuideIcon,0);
  else document.addEventListener('DOMContentLoaded', function(){ setTimeout(_injectMainPurposeGuideIcon,0); });
  setTimeout(_injectMainPurposeGuideIcon, 1500);  // safety retry after dynamic UI builds
} catch(e){}


function _fsPurpactPopulateHouses(){
  var sel = document.getElementById('fs-purpact-house');
  if(!sel) return;
  try {
    var person = fsGetActivePersonForHouse();
    var all = _fsHousesLoad();
    var list = (person && all[person.name]) || [];
    var activeIdx = person ? (_fsActiveHouseGet(person.name) || 0) : 0;
    if(activeIdx >= list.length) activeIdx = 0;
    var prev = sel.value;
    sel.innerHTML = '';
    if(!list.length){
      var o0 = document.createElement('option'); o0.value=''; o0.textContent='— no houses —'; sel.appendChild(o0); return;
    }
    list.forEach(function(h,i){
      var o = document.createElement('option');
      o.value = String(i);
      o.textContent = (h.name || ('House '+(i+1))) + (i===activeIdx ? ' ★' : '');
      sel.appendChild(o);
    });
    if(prev!=='' && prev!=null && !isNaN(parseInt(prev,10)) && parseInt(prev,10) < list.length) sel.value = prev;
    else sel.value = String(activeIdx);
  } catch(e){}
}

// Resolve the house currently chosen in the PURPOSE ACTIVATION dropdown
// (falls back to the active house). Always read fresh — never cached.
function _fsPurpactSelectedHouse(){
  try {
    var person = fsGetActivePersonForHouse();
    if(!person) return null;
    var all = _fsHousesLoad();
    var list = all[person.name];
    if(!list || !list.length) return null;
    var sel = document.getElementById('fs-purpact-house');
    var idx = (sel && sel.value!=='' && !isNaN(parseInt(sel.value,10))) ? parseInt(sel.value,10) : _fsActiveHouseGet(person.name);
    if(idx==null || isNaN(idx) || idx>=list.length) idx = _fsActiveHouseGet(person.name) || 0;
    if(idx>=list.length) idx = 0;
    return list[idx] || null;
  } catch(e){ return null; }
}

// Read ALL water palaces (as direction strings) of the SELECTED house's active
// floor (from House Profiles). Collects from settings.water[] and waters[].
function _fsGetHouseWaterPalaces(){
  var PAL_DIR={1:'N',2:'SW',3:'E',4:'SE',6:'NW',7:'W',8:'NE',9:'S'};
  var VALID={N:1,NE:1,E:1,SE:1,S:1,SW:1,W:1,NW:1};
  var dirs=[], seen={};
  function add(v){
    if(v==null) return;
    var d=null;
    if(typeof v==='number') d=PAL_DIR[v]||null;
    else if(typeof v==='string'){ var s=v.toUpperCase(); if(VALID[s]) d=s; else if(PAL_DIR[parseInt(v,10)]) d=PAL_DIR[parseInt(v,10)]; }
    if(d && !seen[d]){ seen[d]=1; dirs.push(d); }
  }
  try {
    var house = _fsPurpactSelectedHouse();
    if(!house) return dirs;
    // Search ALL floors of the selected house (not just the active one). The aquarium may
    // be recorded on a different floor than the one currently active — exactly as the QFS
    // aquarium resolver does — so "💧 Water palaces only" appears whenever ANY floor has a
    // saved water feature. Collects from settings.water[] and waters[] of every floor.
    var floors = (house.floors && house.floors.length) ? house.floors : [ _fsActiveFloor(house) ];
    floors.forEach(function(fl){
      if(!fl) return;
      if(fl.settings && fl.settings.water) fl.settings.water.forEach(function(s){ add(s && s.palace); });
      if(fl.waters) fl.waters.forEach(function(w){ if(w && w.palace!=null) add(w.palace); else if(w && w.dir) add(w.dir); });
    });
  } catch(e){}
  return dirs;
}

// Reorganise the FS view into: gate + shared base (incl. luopan) + gated tools.
// Runs once. Anchors on stable IDs so it survives the earlier wrappers.
function _fsBuildZoneGate(){
  try {
    var view = document.getElementById('fengshui-view');
    if (!view) return;
    if (document.getElementById('fs-zone-gate')) return; // already reorganised
    var fsRoot = view.firstElementChild;
    if (!fsRoot) return;

    var gate = document.createElement('div');
    gate.id = 'fs-zone-gate';
    fsRoot.insertBefore(gate, fsRoot.firstChild);

    var tools = document.createElement('div');
    tools.id = 'fs-zone-tools';
    tools.style.display = 'none';
    var banner = document.createElement('div');
    banner.id = 'fs-zone-banner';
    banner.style.cssText = 'margin-bottom:10px;text-align:center;';
    tools.appendChild(banner);
    // Per-zone, per-person settings panel (Phase B) — appended LAST so it sits
    // under the section content (the XKDG Door block must be first).
    var zoneSettings = document.createElement('div');
    zoneSettings.id = 'fs-zone-settings';

    // Bed-specific panel — shown only for the Bed zone.
    var bedPanel = document.createElement('div');
    bedPanel.id = 'fs-bed-panel';
    bedPanel.style.display = 'none';

    // Desk-specific panel — shown only for the Desk zone.
    var deskPanel = document.createElement('div');
    deskPanel.id = 'fs-desk-panel';
    deskPanel.style.display = 'none';

    // Generic (Water) tools wrapper — the XKDG Door block is the FIRST thing in
    // the section (it's what you fill to make the luopan appear).
    var generic = document.createElement('div');
    generic.id = 'fs-generic-tools';

    var doorEl = document.getElementById('fs-facing');
    var doorBlock = doorEl;
    while (doorBlock && doorBlock.parentNode !== fsRoot) doorBlock = doorBlock.parentNode;
    if (doorBlock) generic.appendChild(doorBlock);

    var modeEl = document.getElementById('fs-mode-fs');
    var modeToggle = modeEl;
    while (modeToggle && modeToggle.parentNode !== fsRoot) modeToggle = modeToggle.parentNode;
    if (modeToggle) generic.appendChild(modeToggle);

    // ① General water feature box lives in the Water section (moved out of the
    // OPERATIVE area so there is no duplicate). Put it FIRST, above the Internal Door.
    var genWater = document.getElementById('fs-wateract-block');
    if (genWater) generic.insertBefore(genWater, generic.firstChild);

    // Capture House Profiles BEFORE the sweep (the sweep moves it into the
    // detached generic wrapper, after which getElementById can't find it).
    var hp = document.getElementById('fs-house-profiles');
    // Capture the ⚡ OPERATIVE area too — it sits after the legend and would
    // otherwise be swept into the hidden tools wrapper.
    var op = document.getElementById('fs-operative');

    var legend = document.getElementById('fs-legend');
    if (legend){
      var node = legend.nextSibling;
      while (node){ var next = node.nextSibling; generic.appendChild(node); node = next; }
    }

    // House Profiles belong to the MAIN sector and must be the FIRST thing the
    // user sees — put them at the very TOP of the base (above the gate hint),
    // i.e. above the Flying-Stars box and the luopan.
    if (hp){
      var gateEl = document.getElementById('fs-zone-gate');
      if (gateEl && gateEl.parentNode === fsRoot) fsRoot.insertBefore(hp, gateEl);
      else fsRoot.insertBefore(hp, fsRoot.firstChild);
    }

    // Section content order: banner, [Door-first generic], bed, desk, settings.
    tools.appendChild(generic);
    tools.appendChild(bedPanel);
    tools.appendChild(deskPanel);
    tools.appendChild(zoneSettings);
    fsRoot.appendChild(tools);

    // ⚡ OPERATIVE must stay in the MAIN base and be visible at the BOTTOM.
    // The post-legend sweep pulled it into the hidden tools wrapper, so move it
    // back out as the last child of the base.
    if (op) fsRoot.appendChild(op);

    if (typeof fsBuildBedPanel === 'function') fsBuildBedPanel();
    if (typeof fsBuildDeskPanel === 'function') fsBuildDeskPanel();
    fsRenderZoneGate();
    if (window._fsActiveZone) fsSelectZone(window._fsActiveZone);
  } catch(err){ console.warn('_fsBuildZoneGate', err); }
}

const _buildFengShuiViewOrig_v11 = buildFengShuiView;
buildFengShuiView = function(){
  _buildFengShuiViewOrig_v11();
  _fsBuildZoneGate();
};

// If the view is already built when this script loads, reorganise now
(function(){
  var v = document.getElementById('fengshui-view');
  if (v && v.dataset.built === '1') _fsBuildZoneGate();
})();

// ═══════════════════════════════════════════════════════════════
//  PER-ZONE SETTINGS — Phase B (additive)
//  Each section (water / bed / desk) keeps its OWN list of saved
//  settings, ISOLATED from the others, and the list FOLLOWS THE
//  PERSON. Settings are provisional snapshots of the current FS
//  inputs (House Facing, Period, Door Facing, Water, + optional
//  manual chart). Adding them to a "house" comes in Phase C.
//
//  Store (separate from xkdg_houses):
//    xkdg_fs_settings = {
//      "<PersonName>": { water:[s], bed:[s], desk:[s] }
//    }
//    s = { name, ts, houseFacing, period, doorFacing, water, manualChart }
// ═══════════════════════════════════════════════════════════════
function _fsZsLoad(){
  try { return JSON.parse(localStorage.getItem('xkdg_fs_settings') || '{}'); }
  catch(e){ return {}; }
}
function _fsZsSave(data){
  try { localStorage.setItem('xkdg_fs_settings', JSON.stringify(data)); } catch(e){}
}
// ── Phase C: everything converges into House Profiles ─────────────
// Section settings (water/bed/desk) now live INSIDE the active house
// (house.settings = {water:[],bed:[],desk:[]}), so the AI can read the
// whole setup of a house from House Profiles.
function _fsActiveHouseRef(){
  var person = fsGetActivePersonForHouse();
  if (!person) return null;
  var all = _fsHousesLoad();
  var list = all[person.name];
  if (!list || !list.length) return null;
  var idx = _fsActiveHouseGet(person.name);
  if (idx >= list.length) idx = 0;
  var house = list[idx];
  if (!house) return null;
  var floor = _fsActiveFloor(house);
  if (!floor.settings) floor.settings = { water: [], bed: [], desk: [] };
  return { all: all, person: person, idx: idx, house: house, floor: floor };
}

// Target house/floor for the "Setting up…" sections. Defaults to the active
// house + active floor, but the user can override via the dropdowns.
function _fsSettingRef(){
  var person = fsGetActivePersonForHouse();
  if (!person) return null;
  var all = _fsHousesLoad();
  var list = all[person.name];
  if (!list || !list.length) return null;
  var hIdx = (window._fsSettingHouseIdx != null) ? window._fsSettingHouseIdx : _fsActiveHouseGet(person.name);
  if (hIdx == null || hIdx >= list.length) hIdx = 0;
  var house = list[hIdx];
  if (!house) return null;
  _fsActiveFloor(house);                                   // self-heal floors[]
  var fIdx = (window._fsSettingFloorIdx != null) ? window._fsSettingFloorIdx : (house.activeFloor || 0);
  if (fIdx >= house.floors.length) fIdx = 0;
  var floor = house.floors[fIdx];
  if (!floor.settings) floor.settings = { water: [], bed: [], desk: [] };
  return { all: all, person: person, idx: hIdx, house: house, floor: floor, floorIdx: fIdx };
}
function fsSettingPickHouse(v){
  window._fsSettingHouseIdx = (v === '' ? null : parseInt(v, 10));
  window._fsSettingFloorIdx = null;                        // reset floor for the new house
  if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
}
function fsSettingPickFloor(v){
  window._fsSettingFloorIdx = (v === '' ? null : parseInt(v, 10));
  if (typeof fsRenderZoneSettings === 'function') fsRenderZoneSettings();
}
// store into each person's active (or first) house.
function _fsMigrateZoneSettings(){
  try {
    if (localStorage.getItem('xkdg_fs_settings_migrated') === '1') return;
    var old = JSON.parse(localStorage.getItem('xkdg_fs_settings') || '{}');
    var houses = _fsHousesLoad();
    var changed = false;
    Object.keys(old).forEach(function(pname){
      var list = houses[pname];
      if (!list || !list.length) return;            // no house for this person — leave old data as-is
      var idx = _fsActiveHouseGet(pname); if (idx >= list.length) idx = 0;
      var house = list[idx];
      var floor = _fsActiveFloor(house);
      if (!floor.settings) floor.settings = { water: [], bed: [], desk: [] };
      ['water', 'bed', 'desk'].forEach(function(z){
        var arr = (old[pname] && old[pname][z]) || [];
        if (arr.length){ floor.settings[z] = (floor.settings[z] || []).concat(arr); changed = true; }
      });
    });
    if (changed) _fsHousesSave(houses);
    localStorage.setItem('xkdg_fs_settings_migrated', '1');
  } catch(e){ console.warn('migrate zone settings', e); }
}
function _fsEsc(s){
  return String(s == null ? '' : s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function _fsSetVal(id, v){
  var el = document.getElementById(id);
  if (el) el.value = (v == null ? '' : v);
}

function fsSaveZoneSetting(){
  try {
    var zone = window._fsActiveZone;
    if (!FS_ZONES[zone]) return;
    var ref = _fsSettingRef();
    if (!ref){ alert('Load a person and a saved house first — these settings are stored inside the active house.'); return; }
    var hf = (document.getElementById('fs-house-facing') || {}).value || '';
    var pd = (document.getElementById('fs-period') || {}).value || '';
    var df = (document.getElementById('fs-facing') || {}).value || '';
    var wt = (document.getElementById('fs-water') || {}).value || '';
    if (!hf && !df && !window._fsManualChart){
      alert('Nothing to save yet — set House Facing / Period (and optionally Door Facing) first.');
      return;
    }
    var name = prompt('Setting name (e.g. "Aquarium SE"):');
    if (!name || !name.trim()) return;
    // Zone-specific direction so Bed / Desk can be re-loaded ready to scan.
    var bedPalace  = (document.getElementById('fs-bed-palace')  || {}).value || '';
    var bedSitting = (document.getElementById('fs-bed-sitting') || {}).value || '';
    var deskFacing = (document.getElementById('fs-desk-facing') || {}).value || '';
    var deskPalace = (document.getElementById('fs-desk-palace') || {}).value || '';
    // Optional fountain per zone (may be left empty — never mandatory).
    var bedWater   = (document.getElementById('fs-bed-water')   || {}).value || '';
    var deskWater  = (document.getElementById('fs-desk-water')  || {}).value || '';
    var s = {
      name: name.trim(), ts: Date.now(),
      houseFacing: hf, period: pd, doorFacing: df, water: wt,
      bedPalace: bedPalace, bedSitting: bedSitting, deskFacing: deskFacing, deskPalace: deskPalace,
      bedWater: bedWater, deskWater: deskWater,
      manualChart: window._fsManualChart ? JSON.parse(JSON.stringify(window._fsManualChart)) : null
    };
    if (!ref.floor.settings[zone]) ref.floor.settings[zone] = [];
    ref.floor.settings[zone].push(s);
    _fsHousesSave(ref.all);
    fsRenderZoneSettings();
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
  } catch(err){ console.warn('fsSaveZoneSetting', err); }
}

function fsLoadZoneSetting(idx){
  try {
    var zone = window._fsActiveZone;
    var ref = _fsSettingRef();
    if (!FS_ZONES[zone] || !ref) return;
    var list = ref.floor.settings[zone] || [];
    var s = list[idx];
    if (!s) return;
    _fsSetVal('fs-house-facing', s.houseFacing);
    _fsSetVal('fs-period', s.period);
    _fsSetVal('fs-facing', s.doorFacing);
    _fsSetVal('fs-water', s.water);
    // Session 58: the flying-stars chart belongs to the HOUSE (floor), not to the setting. A
    // setting saved before the manual chart existed used to put the traditional chart back.
    // The floor's saved manual chart always wins; the setting's copy is used only without one.
    var _fmc = (ref.floor && ref.floor.manualChart && ref.floor.manualChart.facingStars) ? ref.floor.manualChart : null;
    window._fsManualChart = _fmc ? _fmc : (s.manualChart ? JSON.parse(JSON.stringify(s.manualChart)) : null);
    if (typeof fsUpdateManualBadge === 'function') fsUpdateManualBadge();
    // Restore the zone-specific direction so the Bed / Desk scan has everything it needs.
    if (zone === 'bed'){
      _fsSetVal('fs-bed-palace', s.bedPalace);
      _fsSetVal('fs-bed-sitting', s.bedSitting);
      _fsSetVal('fs-bed-water', s.bedWater);
      if (typeof fsBedReadChart === 'function') fsBedReadChart();
    } else if (zone === 'desk'){
      _fsSetVal('fs-desk-facing', s.deskFacing);
      _fsSetVal('fs-desk-palace', s.deskPalace);
      _fsSetVal('fs-desk-water', s.deskWater);
      if (typeof fsDeskReadChart === 'function') fsDeskReadChart();
    }
    if (typeof FS_STARS_ON !== 'undefined' && !FS_STARS_ON){ fsToggleStars(); }
    else if (typeof fsRedraw === 'function'){ fsRedraw(); }
  } catch(err){ console.warn('fsLoadZoneSetting', err); }
}

function fsDeleteZoneSetting(idx){
  try {
    var zone = window._fsActiveZone;
    var ref = _fsSettingRef();
    if (!FS_ZONES[zone] || !ref) return;
    var list = ref.floor.settings[zone];
    if (!list || !list[idx]) return;
    if (!confirm('Delete setting "' + list[idx].name + '"?')) return;
    list.splice(idx, 1);
    _fsHousesSave(ref.all);
    fsRenderZoneSettings();
    if (typeof fsRenderHouseProfiles === 'function') fsRenderHouseProfiles();
  } catch(err){ console.warn('fsDeleteZoneSetting', err); }
}

function fsRenderZoneSettings(){
  var box = document.getElementById('fs-zone-settings');
  if (!box) return;
  var zone = window._fsActiveZone;
  if (!FS_ZONES[zone]){ box.innerHTML = ''; return; }
  _fsMigrateZoneSettings();
  var ref = _fsSettingRef();
  var zoneLabel = FS_ZONES[zone].label;

  var html = '<div style="background:#fdf6e3;border:1px solid #c9a84c;border-radius:8px;padding:10px;margin-bottom:10px;">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">'
      + '<span style="font-size:12px;font-weight:bold;color:#8a6a1f;">💾 ' + zoneLabel + ' — settings</span>';
  if (ref){
    html += '<button onclick="fsSaveZoneSetting()" style="background:#8a6a1f;color:#fff;border:none;border-radius:5px;padding:5px 12px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">💾 Save current</button>';
  }
  html += '</div>';

  if (!ref){
    html += '<div style="font-size:11px;color:#999;">Load a person (A or B) and a saved house first — these settings are stored inside the active house (House Profiles).</div></div>';
    box.innerHTML = html;
    return;
  }

  // Target selectors: choose WHICH house and WHICH floor this setting is saved into.
  var _houses = ref.all[ref.person.name] || [];
  html += '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;font-size:11px;color:#666;">';
  html += '<span>Save in:</span>';
  html += '<span>🏠</span><select onchange="fsSettingPickHouse(this.value)" style="font-size:11px;padding:2px 4px;border:1px solid #8a6a1f;border-radius:4px;max-width:150px;">';
  _houses.forEach(function(hh, hidx){
    html += '<option value="' + hidx + '"' + (hidx === ref.idx ? ' selected' : '') + '>' + _fsEsc(hh.name) + '</option>';
  });
  html += '</select>';
  html += '<span>🏢</span><select onchange="fsSettingPickFloor(this.value)" style="font-size:11px;padding:2px 4px;border:1px solid #8a6a1f;border-radius:4px;max-width:130px;">';
  (ref.house.floors || []).forEach(function(fl, fidx){
    html += '<option value="' + fidx + '"' + (fidx === ref.floorIdx ? ' selected' : '') + '>' + _fsEsc(fl.label || ('Floor ' + (fidx + 1))) + '</option>';
  });
  html += '</select>';
  html += '<span style="color:#999;">· ' + _fsEsc(ref.person.name) + '</span>';
  html += '</div>';

  var list = ref.floor.settings[zone] || [];
  if (!list.length){
    html += '<div style="font-size:12px;color:#999;padding:4px 0;">No settings saved yet for this section.</div>';
  } else {
    list.forEach(function(s, i){
      html += '<div style="display:flex;align-items:center;gap:6px;padding:5px 0;border-top:1px solid #e6d8a8;">'
        + '<span style="flex:1;font-size:12px;color:#5a4410;">' + _fsEsc(s.name)
        + (s.manualChart ? ' <span title="manual chart" style="color:#8a6a1f;">⭐</span>' : '')
        + '</span>'
        + '<button onclick="fsLoadZoneSetting(' + i + ')" style="background:#fff;color:#8a6a1f;border:1px solid #8a6a1f;border-radius:6px;padding:3px 10px;font-size:11px;font-weight:bold;cursor:pointer;">Load</button>'
        + '<button onclick="fsDeleteZoneSetting(' + i + ')" title="Delete" style="background:#fff;color:#c0392b;border:1px solid #c0392b;border-radius:6px;padding:3px 8px;font-size:11px;font-weight:bold;cursor:pointer;">✕</button>'
        + '</div>';
    });
  }
  html += '</div>';
  box.innerHTML = html;
}

// ═══════════════════════════════════════════════════════════════
//  BED SECTION — piece 1 (additive): inputs + read chart + ZS gate
//  Inputs: Bed palace (one of 8 directions) + Bed Sitting (°).
//  Outputs: the 3 flying stars of the bed's palace (Mountain 山
//  highlighted), and the sitting hexagram (from the 64-hex ring at
//  the Bed Sitting degree). The sitting hexagram MUST be Zheng Shen
//  (yun 6–9, or 1–4 post-2044); if not, suggest the nearest ZS sitting.
//  Person compatibility (period/element) + SCAN come in pieces 2–3.
// ═══════════════════════════════════════════════════════════════
function _fsGetActiveChart(){
  if (window._fsManualChart) return window._fsManualChart;
  if (typeof FlyingStars === 'undefined') return null;
  var hf = parseFloat((document.getElementById('fs-house-facing') || {}).value);
  var pd = parseInt((document.getElementById('fs-period') || {}).value, 10);
  if (isNaN(hf) || isNaN(pd) || pd < 1 || pd > 9) return null;
  try { return FlyingStars.calculate(pd, fsMountainCharFromDeg(hf)); }
  catch(e){ return null; }
}

function _fsBedNearestZS(deg){
  if (!Array.isArray(FS_SLOTS)) return null;
  var d0 = ((deg % 360) + 360) % 360;
  var best = null, bestD = Infinity;
  FS_SLOTS.forEach(function(s){
    if (!fsIsZhengShen(s.yun)) return;
    var d = fsAngularDist(s.centerDeg, d0);
    if (d < bestD){ bestD = d; best = s; }
  });
  return best;
}

function fsBuildBedPanel(){
  var panel = document.getElementById('fs-bed-panel');
  if (!panel || panel.dataset.built === '1') return;
  panel.dataset.built = '1';
  panel.innerHTML =
    '<div style="background:#f3e5f5;border:1px solid #9c27b0;border-radius:8px;padding:10px;margin-bottom:10px;">'
    + '<div style="font-size:12px;font-weight:bold;color:#6a1b9a;margin-bottom:8px;">🛏 Bed setup</div>'
    + '<div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap;">'
      + '<div style="flex:1;min-width:130px;">'
        + '<label style="font-size:11px;color:#666;display:block;">Bed palace (where the bed is)</label>'
        + '<select id="fs-bed-palace" onchange="fsBedReadChart()" style="width:100%;padding:6px;border:1px solid #9c27b0;border-radius:4px;font-size:14px;">'
          + '<option value="">— select —</option>'
          + '<option value="N">N 坎</option><option value="NE">NE 艮</option><option value="E">E 震</option><option value="SE">SE 巽</option>'
          + '<option value="S">S 離</option><option value="SW">SW 坤</option><option value="W">W 兌</option><option value="NW">NW 乾</option>'
        + '</select>'
      + '</div>'
      + '<div style="flex:1;min-width:130px;">'
        + '<label style="font-size:11px;color:#666;display:block;">Bed Sitting (°) — headboard</label>'
        + '<input type="number" id="fs-bed-sitting" min="0" max="360" step="0.1" placeholder="e.g. 0" oninput="fsBedReadChart()" style="width:100%;padding:6px;border:1px solid #9c27b0;border-radius:4px;font-size:14px;">'
      + '</div>'
      + '<div style="flex:1;min-width:130px;">'
        + '<label style="font-size:11px;color:#666;display:block;">💧 Fountain (°) — optional</label>'
        + '<input type="number" id="fs-bed-water" min="0" max="360" step="0.1" placeholder="leave empty if none" oninput="fsRedraw()" style="width:100%;padding:6px;border:1px solid #4db6ac;border-radius:4px;font-size:14px;">'
      + '</div>'
    + '</div>'
    + '<div id="fs-bed-readout" style="margin-top:10px;font-size:13px;line-height:1.5;"></div>'
    + '<div style="margin-top:10px;display:flex;gap:8px;align-items:stretch;"><button onclick="fsBedScan()" style="flex:1;background:linear-gradient(135deg,#6a1b9a,#9c27b0);color:#fff;font-weight:bold;font-size:14px;padding:10px;border:none;border-radius:8px;cursor:pointer;">🔎 SCAN lucky dates to move the bed</button><button class="fs-recall-fs-btn" onclick="fsRecallFlyingStars()" style="background:#fff;color:#8a6a1f;border:1px solid #8a6a1f;border-radius:8px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">⭐ Recall Flying Stars</button></div>'
    + '<div id="fs-bed-results" style="margin-top:10px;"></div>'
    + '</div>';
}

function fsBedReadChart(){
  try {
    var box = document.getElementById('fs-bed-readout');
    if (!box) return;
    var dir = (document.getElementById('fs-bed-palace') || {}).value || '';
    var sitDeg = parseFloat((document.getElementById('fs-bed-sitting') || {}).value);
    var parts = [];

    // ── Palace 3 stars (Mountain highlighted) ──
    if (!dir){
      parts.push('<div style="color:#999;">Select the bed palace.</div>');
    } else {
      var chart = _fsGetActiveChart();
      if (!chart){
        parts.push('<div style="color:#c0392b;">Enter House Facing + Period (or set a ⭐ Manual chart) in the base above to read the palace stars.</div>');
      } else {
        var di = (typeof FlyingStars !== 'undefined' && FlyingStars.DIR_TO_INDEX) ? FlyingStars.DIR_TO_INDEX[dir] : null;
        if (di == null){
          parts.push('<div style="color:#c0392b;">Unknown palace.</div>');
        } else {
          var mt = chart.sittingStars[di], bs = chart.baseStars[di], fc = chart.facingStars[di];
          parts.push('<div style="margin-bottom:6px;">Palace <strong>' + dir + '</strong>: '
            + '<span style="color:#0a6e1f;font-weight:bold;">山 ' + mt + '</span> · '
            + '<span style="color:#1a1008;">運 ' + bs + '</span> · '
            + '<span style="color:#cc0000;">向 ' + fc + '</span> '
            + '<span style="background:#0a6e1f;color:#fff;border-radius:6px;padding:1px 8px;font-size:11px;margin-left:4px;">Mountain ★ ' + mt + '</span></div>');
        }
      }
    }

    // ── Sitting hexagram + Zheng Shen gate ──
    if (isNaN(sitDeg)){
      parts.push('<div style="color:#999;">Enter the Bed Sitting degree.</div>');
    } else {
      var slot = fsSlotForDeg(sitDeg);
      var glyph = (typeof fsHexGlyph === 'function') ? fsHexGlyph(slot.hexNum) : ('#' + slot.hexNum);
      parts.push('<div style="margin-bottom:4px;">Sitting hexagram: <strong>' + glyph + ' hex ' + slot.hexNum + '</strong> · qi ' + slot.qi + ' · yun ' + slot.yun + '</div>');
      var zsRange = (typeof FS_POST_2044 !== 'undefined' && FS_POST_2044) ? '1–4' : '6–9';
      if (fsIsZhengShen(slot.yun)){
        parts.push('<div style="color:#2e7d32;font-weight:bold;">正神 Zheng Shen ✓ (yun ' + slot.yun + ')</div>');
      } else {
        parts.push('<div style="color:#c0392b;font-weight:bold;">NOT Zheng Shen ✗ (yun ' + slot.yun + ') — the sitting hexagram must be yun ' + zsRange + '.</div>');
        var sug = _fsBedNearestZS(sitDeg);
        if (sug){
          parts.push('<div style="margin-top:4px;color:#6a1b9a;">Nearest Zheng Shen sitting: <strong>' + sug.centerDeg.toFixed(1) + '°</strong> (hex ' + sug.hexNum + ', yun ' + sug.yun + ') '
            + '<button onclick="document.getElementById(\'fs-bed-sitting\').value=' + sug.centerDeg.toFixed(1) + ';fsBedReadChart();" style="background:#9c27b0;color:#fff;border:none;border-radius:6px;padding:3px 10px;font-size:11px;font-weight:bold;cursor:pointer;margin-left:6px;">Use</button></div>');
        }
      }

      // ── Person compatibility (Piece 2): period / element links ──
      parts.push(_fsBedCompatHTML(slot));
      parts.push(_fsBedFountainHTML(slot));
    }

    box.innerHTML = parts.join('');
    if (typeof fsRedraw === 'function') fsRedraw();
  } catch(err){ console.warn('fsBedReadChart', err); }
}

// ═══════════════════════════════════════════════════════════════
//  BED SECTION — piece 2 (additive): person ↔ sitting compatibility
//  Rules (same as Main): a hexagram connects via PERIOD when the two
//  yun form a Hetu pair (1-6,2-7,3-8,4-9) or an Adding pair (sum
//  5/10/15); via ELEMENT when the two qi do the same. A person is
//  compatible with the sitting hexagram if at least one link holds.
//  If incompatible, suggest the nearest Zheng Shen sitting that is
//  compatible with every loaded person. (The two-person combined
//  verdict + lucky dates, incl. the crossed rule, are SCAN / piece 3.)
// ═══════════════════════════════════════════════════════════════
function _fsHexConnect(qi1, yun1, qi2, yun2){
  var add = function(a, b){ return a + b === 10; };   // FS: Adding only to 10
  return {
    periodLink:  (typeof isHetuPair === 'function' && isHetuPair(yun1, yun2)) || add(yun1, yun2),
    elementLink: (typeof isHetuPair === 'function' && isHetuPair(qi1, qi2))  || add(qi1, qi2)
  };
}

// Full "communication" check between two hexagrams. What matters is THAT they
// communicate — not how — so this accepts ANY mechanism the app recognises:
// Hetu (qi/yun), Adding (qi/yun), Pure Qi, Family, Inverse Hex. Returns
// { connected, labels } where labels names the mechanism(s) for display.
// (Replaces the reduced _fsHexConnect, which only saw Hetu/Adding on qi/yun.)
// mode 'date' = one side is a date/hour → Adding 5/10/15; otherwise Feng Shui
// (person ↔ placement) → Adding only to 10.
function _fsCommunicate(hexA, qiA, yunA, hexB, qiB, yunB, mode){
  var labels = (typeof hexConnectionLabels === 'function')
    ? hexConnectionLabels(hexA, qiA, yunA, hexB, qiB, yunB, { fs: mode !== 'date' }) : [];
  return { connected: labels.length > 0, labels: labels };
}
// Compact, human-readable rendering of communication labels.
function _fsCommText(labels){
  if (!labels || !labels.length) return '—';
  return labels.map(function(t){
    return String(t)
      .replace('Hetu (qi)',  '氣 Hetu').replace('Hetu (yun)', '運 Hetu')
      .replace(/Adding qi=\d+/, '氣 Adding').replace(/Adding yun=\d+/, '運 Adding')
      .replace('Pure Qi (qi)', '氣 Pure').replace('Pure Qi (yun)', '運 Pure')
      .replace(/Family:.*/, 'Family').replace('Inverse Hex', 'Inverse');
  }).join(', ');
}

function _fsBedPersons(){
  var c = (typeof fsGetCurrentContext === 'function') ? fsGetCurrentContext() : {};
  var arr = [];
  if (c.pAHex != null) arr.push({ who: 'A', label: c.pALabel || '', hex: c.pAHex, qi: c.pAQi, yun: c.pAYun });
  if (c.pBHex != null) arr.push({ who: 'B', label: c.pBLabel || '', hex: c.pBHex, qi: c.pBQi, yun: c.pBYun });
  return arr;
}

function _fsBedNearestCompatibleZS(deg, persons){
  if (!Array.isArray(FS_SLOTS) || !persons.length) return null;
  var d0 = ((deg % 360) + 360) % 360;
  var best = null, bestD = Infinity;
  FS_SLOTS.forEach(function(s){
    if (!fsIsZhengShen(s.yun)) return;
    var allOk = persons.every(function(p){
      return _fsCommunicate(p.hex, p.qi, p.yun, s.hexNum, s.qi, s.yun).connected;
    });
    if (!allOk) return;
    var d = fsAngularDist(s.centerDeg, d0);
    if (d < bestD){ bestD = d; best = s; }
  });
  return best;
}

// ── Ideal FOUNTAIN position for the bed (session 24) ──────────────────
// Reuses the existing water engine (_fsDeskWaterList): a valid water slot is
// 零神 Ling Shen, within ±FS_WATER_MAX_DEG of the reference hexagram, matching it
// (fsWaterMatchVsFacing) and communicating with the person.
// DOMAIN (Edu, session 24): water is ALWAYS relative to the FACING, never to the
// sitting — the sitting is the wall, and a fountain cannot stand behind the wall.
// So the reference here is the bed's FACING = sitting + 180°, and the frontal
// visibility band is measured from that facing.
// Note: 正神/零神 is read from `yun`, and in XKDG the sitting and facing hexagrams
// always share the same yun (their qi sum to 10), so the Zheng Shen gate gives the
// same verdict whichever of the two is tested.
function _fsBedFountainHTML(sittingSlot){
  try {
    if (!sittingSlot) return '';
    var sitDeg = parseFloat((document.getElementById('fs-bed-sitting') || {}).value);
    if (isNaN(sitDeg)) return '';
    var faceDeg = (sitDeg + 180) % 360;                 // the bed FACES the opposite way
    var facingSlot = fsSlotForDeg(faceDeg);
    if (!facingSlot) return '';
    var cur = parseFloat((document.getElementById('fs-bed-water') || {}).value);
    var html = '<div style="margin-top:8px;padding-top:6px;border-top:1px solid #b2dfdb;">'
      + '<div style="font-size:12px;font-weight:bold;color:#00695c;margin-bottom:4px;">💧 Fountain position (零神 Ling Shen)</div>'
      + '<div style="font-size:11px;color:#888;margin-bottom:4px;">Measured from the bed <strong>facing</strong> '
      + faceDeg.toFixed(1) + '\u00b0 (hex ' + facingSlot.hexNum + ', yun ' + facingSlot.yun + ') \u2014 in front of the bed, not behind the headboard.</div>';

    if (!fsIsZhengShen(facingSlot.yun)){
      html += '<div style="font-size:12px;color:#c0392b;">The facing hexagram is not 正神 Zheng Shen — fix the sitting/facing first, then place the fountain.</div></div>';
      return html;
    }
    var person = (typeof _fsDeskPerson === 'function') ? _fsDeskPerson() : null;
    var list = (typeof _fsDeskWaterList === 'function') ? _fsDeskWaterList(facingSlot, person) : [];
    if (!list.length){
      html += '<div style="font-size:12px;color:#c0392b;">No compatible fountain position found within \u00b1' + FS_WATER_MAX_DEG + '\u00b0 of this facing'
           + (person ? ' that also communicates with the person' : '') + '.</div></div>';
      return html;
    }
    // Current value verdict, when one was entered.
    if (!isNaN(cur)){
      var cs = fsSlotForDeg(cur);
      var okNow = list.some(function(w){ return w.slot.hexNum === cs.hexNum; });
      html += '<div style="font-size:12px;margin-bottom:3px;">Current <strong>' + cur.toFixed(1) + '\u00b0</strong> (hex ' + cs.hexNum + ') \u2014 '
           + (okNow ? '<span style="color:#2e7d32;font-weight:bold;">valid \u2713</span>'
                    : '<span style="color:#c0392b;font-weight:bold;">not valid</span>') + '</div>';
    }
    // Best = nearest valid slot (the list is already sorted by distance).
    var best = list[0];
    html += '<div style="font-size:12px;color:#00695c;">Ideal: <strong>' + best.slot.centerDeg.toFixed(1) + '\u00b0</strong>'
         + ' (hex ' + best.slot.hexNum + ', yun ' + best.slot.yun + ')'
         + (best.matchLabels && best.matchLabels.length ? ' <span style="color:#888;">' + best.matchLabels.join(', ') + '</span>' : '')
         + ' <button onclick="document.getElementById(\'fs-bed-water\').value=' + best.slot.centerDeg.toFixed(1) + ';fsBedReadChart();if(typeof fsRedraw===\'function\')fsRedraw();" '
         + 'style="background:#00897b;color:#fff;border:none;border-radius:6px;padding:3px 10px;font-size:11px;font-weight:bold;cursor:pointer;margin-left:6px;">Use</button></div>';
    // Alternatives (highlighted on the luopan too).
    if (list.length > 1){
      html += '<div style="margin-top:3px;font-size:11px;color:#00695c;">Other valid positions: ';
      list.slice(1, 6).forEach(function(w){
        html += '<span onclick="document.getElementById(\'fs-bed-water\').value=' + w.slot.centerDeg.toFixed(1) + ';fsBedReadChart();if(typeof fsRedraw===\'function\')fsRedraw();" '
             + 'style="cursor:pointer;text-decoration:underline dotted;margin-right:8px;" title="Use this position">'
             + w.slot.centerDeg.toFixed(1) + '\u00b0 (hex ' + w.slot.hexNum + ')</span>';
      });
      html += '</div>';
    }
    html += '<div style="margin-top:3px;font-size:10px;color:#888;">Valid positions are highlighted in blue on the luopan.</div>';
    html += '</div>';
    return html;
  } catch(e){ console.warn('_fsBedFountainHTML', e); return ''; }
}

function _fsBedCompatHTML(slot){
  var persons = _fsBedPersons();
  if (!persons.length){
    return '<div style="margin-top:8px;font-size:12px;color:#999;">Load a person (A or B) to check compatibility with this sitting.</div>';
  }
  var html = '<div style="margin-top:8px;padding-top:6px;border-top:1px solid #e1bee7;">'
    + '<div style="font-size:12px;font-weight:bold;color:#6a1b9a;margin-bottom:4px;">Communication with the sitting hexagram</div>';
  var anyIncompat = false;
  persons.forEach(function(p){
    var c = _fsCommunicate(p.hex, p.qi, p.yun, slot.hexNum, slot.qi, slot.yun);
    if (!c.connected) anyIncompat = true;
    html += '<div style="font-size:12px;margin:2px 0;">'
      + '<strong>' + p.who + '</strong> ' + (p.label ? '<span style="color:#888;">' + p.label + '</span> ' : '')
      + '→ ' + (c.connected
            ? '<span style="color:#2e7d32;font-weight:bold;">communicates</span> <span style="color:#888;">(' + _fsCommText(c.labels) + ')</span>'
            : '<span style="color:#c0392b;font-weight:bold;">no communication</span>')
      + '</div>';
  });
  if (anyIncompat){
    var sit = parseFloat((document.getElementById('fs-bed-sitting') || {}).value);
    var sug = isNaN(sit) ? null : _fsBedNearestCompatibleZS(sit, persons);
    if (sug){
      html += '<div style="margin-top:4px;font-size:12px;color:#6a1b9a;">Suggested sitting compatible with '
        + (persons.length > 1 ? 'both' : 'the person') + ': <strong>' + sug.centerDeg.toFixed(1) + '°</strong> (hex ' + sug.hexNum + ', yun ' + sug.yun + ') '
        + '<button onclick="document.getElementById(\'fs-bed-sitting\').value=' + sug.centerDeg.toFixed(1) + ';fsBedReadChart();" style="background:#9c27b0;color:#fff;border:none;border-radius:6px;padding:3px 10px;font-size:11px;font-weight:bold;cursor:pointer;margin-left:6px;">Use</button></div>';
    } else {
      html += '<div style="margin-top:4px;font-size:12px;color:#c0392b;">No nearby Zheng Shen sitting is compatible with ' + (persons.length > 1 ? 'both persons' : 'the person') + '.</div>';
    }
  }
  if (persons.length > 1){
    html += '<div style="margin-top:4px;font-size:11px;color:#888;">Two people: the combined verdict and the lucky dates (including the crossed period/element rule) come from SCAN — next piece.</div>';
  }
  html += '</div>';
  return html;
}

// ═══════════════════════════════════════════════════════════════
//  SHARED SCAN ENGINE — piece 3: lucky dates (person ↔ date ↔ placement)
//  Confirmed rule — a date passes when the "loop" closes:
//    • date ↔ placement (facing/sitting): at least one link (period or element);
//    • for every involved person p:
//        - date ↔ p: at least one link;
//        - period covered: (p↔placement period) OR (p↔date period);
//        - element covered: (p↔placement element) OR (p↔date element).
//  Two people (Bed) → both must pass: the date fills each one's missing
//  channel. One person (Desk) → that person must pass.
//  Reuses getXkdgData (day hexagram), the toolbar date range, and the
//  longitude/UTC/DST offset, exactly like the existing FS scans.
// ═══════════════════════════════════════════════════════════════
function _fsIsoLocal(dt){
  var y = dt.getFullYear();
  var m = ('0' + (dt.getMonth() + 1)).slice(-2);
  var d = ('0' + dt.getDate()).slice(-2);
  return y + '-' + m + '-' + d;
}

// One date evaluation against a placement (sitting/facing) slot for a set of
// persons. The loop closes when every pair COMMUNICATES — by any mechanism
// (Hetu, Adding, Pure Qi, Family, Inverse). The kind of communication does not
// matter, only that it exists. Returns
// { pass, dateLink, perPerson:[{who,label,ps,pd,ok}] }.
function _fsEvalDateForPlacement(persons, slot, dayHex, dayQi, dayYun){
  var dl = _fsCommunicate(slot.hexNum, slot.qi, slot.yun, dayHex, dayQi, dayYun, 'date');  // date ↔ placement
  var res = { pass: false, dateLink: dl, perPerson: [] };
  if (!dl.connected) return res;                                // date must communicate with the placement
  var allOk = (persons.length > 0);
  persons.forEach(function(p){
    var ps = _fsCommunicate(p.hex, p.qi, p.yun, slot.hexNum, slot.qi, slot.yun);   // person ↔ placement (fixed)
    var pd = _fsCommunicate(p.hex, p.qi, p.yun, dayHex, dayQi, dayYun, 'date');            // person ↔ date (varies)
    var ok = ps.connected && pd.connected;                       // person must communicate with BOTH
    if (!ok) allOk = false;
    res.perPerson.push({ who: p.who, label: p.label, ps: ps, pd: pd, ok: ok });
  });
  res.pass = allOk;
  return res;
}

// Scans the toolbar date range and returns the passing dates (max `maxResults`).
function _fsScanLuckyDates(persons, slot, maxResults){
  var out = [];
  if (typeof Solar === 'undefined' || typeof getXkdgData !== 'function') return out;
  var startVal = (document.getElementById('scan-start') || {}).value;
  if (!startVal) return out;
  var days = (typeof window._fsRangeDays === 'number' && window._fsRangeDays > 0)
           ? window._fsRangeDays
           : (parseInt((document.getElementById('scan-days') || {}).value) || 60);
  var lon = parseFloat((document.getElementById('longitude') || {}).value);
  var utc = parseFloat((document.getElementById('utc-offset') || {}).value);
  if (isNaN(lon) || isNaN(utc)) return out;
  var dstOn = (typeof _dstOn !== 'undefined') ? _dstOn : false;
  var offsetMin = (lon - utc * 15) * 4 - (dstOn ? 60 : 0);
  var start = new Date(startVal + 'T00:00:00');
  var cap = (typeof maxResults === 'number') ? maxResults : 120;

  for (var d = 0; d < days; d++){
    var dayDate = new Date(start.getTime() + d * 86400000);
    var iso = _fsIsoLocal(dayDate);
    if (typeof isDateAllowed === 'function' && !isDateAllowed(iso)) continue; // honor license cap
    var midDay = new Date(dayDate); midDay.setHours(12, 0, 0, 0);
    var dGan, dZhi, dData;
    try {
      var _Pn3 = (function(){ try {
          if (typeof XKDGSolarTime === 'undefined') return null;
          var lt = XKDGSolarTime.currentLonTz(); if (!isFinite(lt.lonDeg)) return null;
          return XKDGSolarTime.pillarsFromCivil(dayDate.getFullYear(), dayDate.getMonth()+1, dayDate.getDate(), 12, 0, 0, lt.lonDeg, lt.tzOffsetMin);
      } catch(e){ return null; } })();
      if (_Pn3) { dGan = _Pn3.day.charAt(0); dZhi = _Pn3.day.charAt(1); }
      else { var ec = Solar.fromDate(new Date(midDay.getTime() + offsetMin * 60000)).getLunar().getEightChar(); dGan = ec.getDayGan(); dZhi = ec.getDayZhi(); }
      dData = getXkdgData(dGan, dZhi);
    } catch(e){ continue; }
    if (!dData) continue;
    var ev = _fsEvalDateForPlacement(persons, slot, dData.hex, dData.qi, dData.yun);
    if (ev.pass){
      // Session 37 (Edu): a lucky date carrying a cure for the loaded person is marked and listed first
      var cure = '';
      try {
        if (typeof xkdgCureForDate === 'function') {
          var _yp = (_Pn3 && _Pn3.year) ? _Pn3.year : (function(){ var e2 = Solar.fromDate(new Date(midDay.getTime() + offsetMin * 60000)).getLunar().getEightChar(); return e2.getYearGan() + e2.getYearZhi(); })();
          cure = xkdgCureLabel(xkdgCureForDate(_yp.charAt(0), _yp.charAt(1), dGan, dZhi));
        }
      } catch (eC) {}
      out.push({ iso: iso, dGan: dGan, dZhi: dZhi, dData: dData, eval: ev, cure: cure });
      if (out.length >= cap) break;
    }
  }
  return out;
}

// ── Bed SCAN (piece 3) — two-person aware ──
function fsBedScan(){
  try {
    var box = document.getElementById('fs-bed-results');
    if (!box) return;
    var persons = _fsBedPersons();
    if (!persons.length){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">Load a person (A or B) first.</div>'; return; }
    var sitDeg = parseFloat((document.getElementById('fs-bed-sitting') || {}).value);
    if (isNaN(sitDeg)){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">Enter the Bed Sitting degree first.</div>'; return; }
    var slot = fsSlotForDeg(sitDeg);
    if (!fsIsZhengShen(slot.yun)){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">The sitting hexagram must be Zheng Shen before scanning.</div>'; return; }
    if (!(document.getElementById('scan-start') || {}).value){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">Set a FROM date and DAYS in the toolbar first.</div>'; return; }
    box.innerHTML = '<div style="color:#888;font-size:12px;">Scanning…</div>';
    var matches = _fsScanLuckyDates(persons, slot, 120);
    box.innerHTML = _fsBedScanHTML(persons, slot, matches);
  } catch(err){ console.warn('fsBedScan', err); }
}

// 'YYYY-MM-DD' -> 'DD/MM/YYYY' (Chinese ganzhi is shown separately, unchanged).
function _fsFmtDMY(iso){
  var p = String(iso).split('-');
  return (p.length === 3) ? (p[2] + '/' + p[1] + '/' + p[0]) : iso;
}

// Plain-language explanation of WHEN a date is lucky (shown above the list).
function _fsLuckyLegend(kind){
  var place = (kind === 'desk') ? 'desk facing' : 'bed sitting';
  var who   = (kind === 'desk') ? 'the person who sits' : 'each loaded person (A and/or B)';
  return '<div style="background:#faf3ff;border:1px solid #e1bee7;border-radius:6px;padding:8px;font-size:11px;color:#4a148c;line-height:1.5;margin-bottom:8px;">'
    + '<b>What makes a date lucky?</b> What matters is that the hexagrams <b>communicate</b> — not how. '
    + 'Two hexagrams communicate when they share <u>any</u> of these links: Hetu pair, Adding (sum 10), '
    + 'Pure Qi (same number), same Family, or Inverse hexagram (運 = period numbers, 氣 = element numbers).<br>'
    + 'A day passes when the loop closes: ① the <b>date</b> communicates with the <b>' + place + '</b>; and for ' + who + ' — '
    + '② the person communicates with the <b>' + place + '</b> (the fixed link) <b>and</b> ③ the person communicates with the <b>date</b> (this is the part that changes day to day). '
    + 'Each line below shows the kind of communication for every pair.'
    + '</div>';
}

// One lucky-date row: dd/mm/yyyy + ganzhi + the date's own 運/氣, then per person
// HOW the date communicates with the person and with the placement (any mechanism).
function _fsLuckyDateRowHTML(m, persons, slot, placeWord){
  var dQi = m.dData.qi, dYun = m.dData.yun;
  var perHtml = m.eval.perPerson.map(function(pp){
    return '<div style="margin-top:3px;"><span style="color:#6a1b9a;font-weight:bold;">' + pp.who
      + '</span> communicates with the ' + placeWord + ': <b>' + _fsCommText(pp.ps.labels)
      + '</b> &nbsp;·&nbsp; with the date: <b>' + _fsCommText(pp.pd.labels) + '</b></div>';
  }).join('');
  return '<div onclick="loadDateIntoMain(\''+m.iso+'\',6)" title="Open this date in Main (XKDG profile)" style="border-top:1px solid #eee;padding:6px ' + (m.cure ? '6px' : '0') + ';font-size:12px;cursor:pointer;' + (m.cure ? 'border-left:6px solid #2e7d32;background:#f1f8e9;' : '') + '">'
    + (m.cure && typeof xkdgCureBadge === 'function' ? xkdgCureBadge(m.cure) + ' ' : '')
    + '<strong>' + _fsFmtDMY(m.iso) + '</strong> · ' + m.dGan + m.dZhi
    + ' <span style="color:#555;">· 運 ' + dYun + ' · 氣 ' + dQi + '</span>'
    + ' <span style="color:#999;">(hex ' + m.dData.hex + ')</span>'
    + '<div style="font-size:11px;color:#666;margin-top:2px;">The date communicates with the ' + placeWord + ': <b>' + _fsCommText(m.eval.dateLink.labels) + '</b></div>'
    + '<div style="font-size:11px;color:#444;">' + perHtml + '</div>'
    + '</div>';
}

function _fsBedScanHTML(persons, slot, matches){
  if (!matches.length){
    return '<div style="background:#fff3e0;border:1px solid #ffb74d;border-radius:6px;padding:8px;font-size:12px;color:#e65100;">No lucky dates in this range. Try a wider range, or a different sitting (compatibility may not close the loop here).</div>';
  }
  var html = '<div style="font-size:12px;font-weight:bold;color:#6a1b9a;margin-bottom:6px;">Lucky dates to move the bed — ' + matches.length + ' found</div>';
  matches.slice().sort(function(a, b){ return (b.cure ? 1 : 0) - (a.cure ? 1 : 0); }).forEach(function(m){ html += _fsLuckyDateRowHTML(m, persons, slot, 'bed sitting'); });   // session 37: cure dates first
  return html;
}

// ═══════════════════════════════════════════════════════════════
//  DESK SECTION — dedicated panel (single active person)
//  Flow (almost the facing/water flow, but compatibility is vs the PERSON):
//   • Desk Facing must be Zheng Shen AND compatible with the person who sits
//     (period/element). If not, suggest the nearest Zheng Shen facing that
//     suits the person.
//   • Propitious Water positions: Ling Shen (1-4), within ±FS_WATER_MAX_DEG of
//     the facing, matching the facing (fsWaterMatchVsFacing) AND suiting the
//     person.
//   • SCAN: shared engine with ONE person, placement = the desk facing —
//     lucky dates to orient the desk and place the moving water.
//  The person who sits is the active one; switching means loading another
//  person. When both A and B are loaded, a small selector picks who sits.
// ═══════════════════════════════════════════════════════════════
function fsBuildDeskPanel(){
  var panel = document.getElementById('fs-desk-panel');
  if (!panel || panel.dataset.built === '1') return;
  panel.dataset.built = '1';
  panel.innerHTML =
    '<div style="background:#f3e5f5;border:1px solid #ce93d8;border-radius:10px;padding:12px;">'
    + '<div style="font-weight:bold;color:#6a1b9a;font-size:15px;margin-bottom:8px;">🪑 Desk — facing &amp; water for the person who sits</div>'
    + '<div id="fs-desk-person" style="margin-bottom:8px;"></div>'
    + '<label style="font-size:12px;color:#555;">Desk palace (where the desk is)</label>'
    + '<select id="fs-desk-palace" onchange="fsDeskReadChart();if(typeof fsRedraw===\'function\')fsRedraw();" '
    + 'style="width:100%;padding:8px;margin:4px 0 8px;border:1px solid #ce93d8;border-radius:6px;font-size:14px;box-sizing:border-box;">'
    + '<option value="">— choose —</option>'
    + ['N','NE','E','SE','S','SW','W','NW'].map(function(p){ return '<option value="'+p+'">'+p+'</option>'; }).join('')
    + '</select>'
    + '<label style="font-size:12px;color:#555;">Desk Facing (°)</label>'
    + '<input id="fs-desk-facing" type="number" step="0.1" min="0" max="360" placeholder="e.g. 175.5" '
    + 'oninput="fsDeskReadChart()" style="width:100%;padding:8px;margin:4px 0 8px;border:1px solid #ce93d8;border-radius:6px;font-size:14px;box-sizing:border-box;" />'
    + '<label style="font-size:12px;color:#555;">💧 Fountain (°) — optional</label>'
    + '<input id="fs-desk-water" type="number" step="0.1" min="0" max="360" placeholder="leave empty if none" '
    + 'oninput="fsRedraw()" style="width:100%;padding:8px;margin:4px 0 8px;border:1px solid #4db6ac;border-radius:6px;font-size:14px;box-sizing:border-box;" />'
    + '<div id="fs-desk-readout" style="font-size:13px;line-height:1.5;"></div>'
    + '<div style="margin-top:10px;display:flex;gap:8px;align-items:stretch;"><button onclick="fsDeskScan()" style="flex:1;background:linear-gradient(135deg,#6a1b9a,#9c27b0);color:#fff;font-weight:bold;font-size:14px;padding:10px;border:none;border-radius:8px;cursor:pointer;">🔎 SCAN lucky dates to set up the desk &amp; water</button><button class="fs-recall-fs-btn" onclick="fsRecallFlyingStars()" style="background:#fff;color:#8a6a1f;border:1px solid #8a6a1f;border-radius:8px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">⭐ Recall Flying Stars</button></div>'
    + '<div id="fs-desk-results" style="margin-top:10px;"></div>'
    + '</div>';
}

function _fsDeskPerson(){
  var persons = _fsBedPersons();
  if (!persons.length) return null;
  if (persons.length === 1) return persons[0];
  var who = window._fsDeskWho || 'A';
  return persons.filter(function(p){ return p.who === who; })[0] || persons[0];
}

function _fsDeskPersonSelectorHTML(){
  var persons = _fsBedPersons();
  if (!persons.length) return '<div style="font-size:12px;color:#c0392b;">No person loaded — load the person who sits at the desk.</div>';
  if (persons.length === 1){
    return '<div style="font-size:12px;color:#555;">Person who sits: <strong>' + persons[0].who + '</strong>' + (persons[0].label ? ' <span style="color:#888;">' + persons[0].label + '</span>' : '') + '</div>';
  }
  var who = window._fsDeskWho || 'A';
  return '<div style="font-size:12px;color:#555;margin-bottom:4px;">Person who sits:</div>'
    + persons.map(function(p){
        var on = (p.who === who);
        return '<button onclick="window._fsDeskWho=\'' + p.who + '\';fsDeskReadChart();" style="background:' + (on ? '#9c27b0' : '#eee') + ';color:' + (on ? '#fff' : '#555') + ';border:none;border-radius:6px;padding:5px 12px;font-size:12px;font-weight:bold;cursor:pointer;margin-right:6px;">' + p.who + (p.label ? ' · ' + p.label : '') + '</button>';
      }).join('');
}

function _fsDeskNearestGoodFacing(deg, person){
  if (!Array.isArray(FS_SLOTS) || !person) return null;
  var d0 = ((deg % 360) + 360) % 360;
  var best = null, bestD = Infinity;
  FS_SLOTS.forEach(function(s){
    if (!fsIsZhengShen(s.yun)) return;
    if (!_fsCommunicate(person.hex, person.qi, person.yun, s.hexNum, s.qi, s.yun).connected) return;
    var d = fsAngularDist(s.centerDeg, d0);
    if (d < bestD){ bestD = d; best = s; }
  });
  return best;
}

function _fsDeskWaterList(facingSlot, person){
  var out = [];
  if (!Array.isArray(FS_SLOTS)) return out;
  FS_SLOTS.forEach(function(s){
    if (s.hexNum === facingSlot.hexNum) return;
    if (!fsIsLingShen(s.yun)) return;
    var dist = fsAngularDist(facingSlot.centerDeg, s.centerDeg);
    if (dist > FS_WATER_MAX_DEG) return;
    var mLabels = fsWaterMatchVsFacing(facingSlot, s);
    if (!mLabels.length) return;
    var pl = person ? _fsCommunicate(person.hex, person.qi, person.yun, s.hexNum, s.qi, s.yun) : null;
    if (person && !pl.connected) return; // must suit the person
    out.push({ slot: s, matchLabels: mLabels, link: pl, dist: dist });
  });
  out.sort(function(a, b){ return a.dist - b.dist; });
  return out;
}

function fsDeskReadChart(){
  try {
    var sel = document.getElementById('fs-desk-person');
    if (sel) sel.innerHTML = _fsDeskPersonSelectorHTML();
    var box = document.getElementById('fs-desk-readout');
    if (!box) return;
    var person = _fsDeskPerson();
    var fDeg = parseFloat((document.getElementById('fs-desk-facing') || {}).value);
    if (isNaN(fDeg)){
      box.innerHTML = '<div style="color:#888;font-size:12px;">Enter the Desk Facing degree to begin.</div>';
      return;
    }
    var slot = fsSlotForDeg(fDeg);
    var glyph = (typeof fsHexGlyph === 'function') ? fsHexGlyph(slot.hexNum) : ('#' + slot.hexNum);
    var parts = [];
    parts.push('<div style="font-size:12px;">Desk Facing hexagram: <strong>' + glyph + '</strong> (hex ' + slot.hexNum + ', qi ' + slot.qi + ', yun ' + slot.yun + ')</div>');
    var isZS = fsIsZhengShen(slot.yun);
    parts.push('<div style="font-size:12px;margin-top:2px;">Zheng Shen: ' + (isZS ? '<span style="color:#2e7d32;font-weight:bold;">yes ✓</span>' : '<span style="color:#c0392b;font-weight:bold;">no — the desk facing must be Zheng Shen</span>') + '</div>');

    var compatOk = false;
    if (!person){
      parts.push('<div style="font-size:12px;color:#999;margin-top:4px;">Load a person to check compatibility and water positions.</div>');
    } else {
      var c = _fsCommunicate(person.hex, person.qi, person.yun, slot.hexNum, slot.qi, slot.yun);
      compatOk = c.connected;
      parts.push('<div style="font-size:12px;margin-top:4px;"><strong>' + person.who + '</strong> ' + (person.label ? '<span style="color:#888;">' + person.label + '</span> ' : '')
        + '→ ' + (compatOk
            ? '<span style="color:#2e7d32;font-weight:bold;">communicates</span> <span style="color:#888;">(' + _fsCommText(c.labels) + ')</span>'
            : '<span style="color:#c0392b;font-weight:bold;">no communication</span>') + '</div>');
    }

    if (person && (!isZS || !compatOk)){
      var sug = _fsDeskNearestGoodFacing(fDeg, person);
      if (sug){
        parts.push('<div style="margin-top:4px;font-size:12px;color:#6a1b9a;">Nearest Zheng Shen facing that suits the person: <strong>' + sug.centerDeg.toFixed(1) + '°</strong> (hex ' + sug.hexNum + ', yun ' + sug.yun + ') '
          + '<button onclick="document.getElementById(\'fs-desk-facing\').value=' + sug.centerDeg.toFixed(1) + ';fsDeskReadChart();" style="background:#9c27b0;color:#fff;border:none;border-radius:6px;padding:3px 10px;font-size:11px;font-weight:bold;cursor:pointer;margin-left:6px;">Use</button></div>');
      } else {
        parts.push('<div style="margin-top:4px;font-size:12px;color:#c0392b;">No nearby Zheng Shen facing suits the person.</div>');
      }
    }

    if (isZS){
      var waters = _fsDeskWaterList(slot, person);
      parts.push('<div style="margin-top:8px;padding-top:6px;border-top:1px solid #e1bee7;"><div style="font-size:12px;font-weight:bold;color:#6a1b9a;margin-bottom:4px;">Propitious water positions (Ling Shen, within ±' + FS_WATER_MAX_DEG + '°, matching the facing' + (person ? ' &amp; the person' : '') + ')</div>');
      if (!waters.length){
        parts.push('<div style="font-size:12px;color:#c0392b;">None found for this facing' + (person ? ' / person' : '') + '.</div>');
      } else {
        waters.slice(0, 8).forEach(function(w){
          var pTxt = '';
          if (w.link && w.link.connected){
            pTxt = ' · person: ' + _fsCommText(w.link.labels);
          }
          parts.push('<div style="font-size:12px;margin:2px 0;">💧 <strong>' + w.slot.centerDeg.toFixed(1) + '°</strong> (hex ' + w.slot.hexNum + ', yun ' + w.slot.yun + ') <span style="color:#888;">— ' + w.matchLabels.join(', ') + pTxt + '</span></div>');
        });
      }
      parts.push('</div>');
    }
    box.innerHTML = parts.join('');
    if (typeof fsRedraw === 'function') fsRedraw();
  } catch(err){ console.warn('fsDeskReadChart', err); }
}

function fsDeskScan(){
  try {
    var box = document.getElementById('fs-desk-results');
    if (!box) return;
    var person = _fsDeskPerson();
    if (!person){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">Load the person who sits first.</div>'; return; }
    var fDeg = parseFloat((document.getElementById('fs-desk-facing') || {}).value);
    if (isNaN(fDeg)){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">Enter the Desk Facing degree first.</div>'; return; }
    var slot = fsSlotForDeg(fDeg);
    if (!fsIsZhengShen(slot.yun)){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">The desk facing must be Zheng Shen before scanning.</div>'; return; }
    if (!(document.getElementById('scan-start') || {}).value){ box.innerHTML = '<div style="color:#c0392b;font-size:12px;">Set a FROM date and DAYS in the toolbar first.</div>'; return; }
    box.innerHTML = '<div style="color:#888;font-size:12px;">Scanning…</div>';
    var matches = _fsScanLuckyDates([person], slot, 120);
    box.innerHTML = _fsDeskScanHTML(person, slot, matches);
  } catch(err){ console.warn('fsDeskScan', err); }
}

function _fsDeskScanHTML(person, slot, matches){
  if (!matches.length){
    return '<div style="background:#fff3e0;border:1px solid #ffb74d;border-radius:6px;padding:8px;font-size:12px;color:#e65100;">No lucky dates in this range. Try a wider range, or a facing that better suits the person.</div>';
  }
  var html = '<div style="font-size:12px;font-weight:bold;color:#6a1b9a;margin-bottom:6px;">Lucky dates to set up the desk &amp; place the moving water — ' + matches.length + ' found</div>';
  matches.slice().sort(function(a, b){ return (b.cure ? 1 : 0) - (a.cure ? 1 : 0); }).forEach(function(m){ html += _fsLuckyDateRowHTML(m, [person], slot, 'desk facing'); });   // session 37: cure dates first
  return html;
}

// ═══════════════════════════════════════════════════════════════
//  LUOPAN VISIBILITY — flying-stars domain belongs to the MAIN sector
//  Main (no section chosen): the Flying Stars block + the luopan (showing the
//  flying stars) are visible. Inside a section (Water/Bed/Desk): the flying
//  stars are NOT repeated — the block is hidden and the luopan shows the
//  section's own data once filled (e.g. Water shows it after a Door Facing is
//  entered). The house flying-stars chart can still be recalled on demand with
//  the "Recall Flying Stars" button (window._fsFSRecalled).
// ═══════════════════════════════════════════════════════════════
function _fsUpdateLuopanVis(){
  try {
    var fsBlock = document.getElementById('fs-flying-stars-block');
    var wrap    = document.getElementById('fs-canvas-wrap');
    var legend  = document.getElementById('fs-legend');
    var modeBtn = document.getElementById('fs-mode-fs');
    var modeToggle = modeBtn ? modeBtn.parentNode : null;
    var inSection = !!window._fsActiveZone;

    // Flying-stars input block: main sector only.
    if (fsBlock) fsBlock.style.display = inSection ? 'none' : '';
    // House Profiles also belong to the main sector only.
    var hp = document.getElementById('fs-house-profiles');
    if (hp) hp.style.display = inSection ? 'none' : '';
    // General water-feature block: it is the ① part of the Water section, so it
    // must stay visible there. Hide it only in the Bed/Desk sections. (In MAIN it
    // sits inside the hidden zone-tools wrapper, so display:'' is harmless.)
    var wact = document.getElementById('fs-wateract-block');
    if (wact) wact.style.display = (inSection && window._fsActiveZone !== 'water') ? 'none' : '';
    // Operative area: main sector only.
    var op = document.getElementById('fs-operative');
    if (op) op.style.display = inSection ? 'none' : '';

    var showLuopan;
    if (!inSection){
      showLuopan = true;                         // main: flying stars luopan
    } else {
      var hasData;
      if (window._fsActiveZone === 'bed'){
        var bs = (document.getElementById('fs-bed-sitting') || {}).value;
        hasData = !!(bs && String(bs).trim() !== '');
      } else if (window._fsActiveZone === 'desk'){
        var df = (document.getElementById('fs-desk-facing') || {}).value;
        hasData = !!(df && String(df).trim() !== '');
      } else {
        var f = (document.getElementById('fs-facing') || {}).value;
        hasData = !!(f && String(f).trim() !== '');
      }
      showLuopan = hasData || !!window._fsFSRecalled; // section's own data, or recalled
    }
    if (wrap)       wrap.style.display       = showLuopan ? '' : 'none';
    if (legend)     legend.style.display     = showLuopan ? '' : 'none';
    if (modeToggle) modeToggle.style.display = showLuopan ? '' : 'none';
  } catch(err){ console.warn('_fsUpdateLuopanVis', err); }
}

// Toggle: deliberately recall (or hide again) the house flying-stars chart on
// the section's luopan. Works in any of the three sections.
function fsRecallFlyingStars(){
  try {
    window._fsFSRecalled = !window._fsFSRecalled;
    _fsSyncRecallButtons();
    if (typeof fsRedraw === 'function') fsRedraw();
  } catch(err){ console.warn('fsRecallFlyingStars', err); }
}
function _fsSyncRecallButtons(){
  try {
    var on = !!window._fsFSRecalled;
    var btns = document.querySelectorAll('.fs-recall-fs-btn');
    for (var i = 0; i < btns.length; i++){
      btns[i].style.background = on ? '#8a6a1f' : '#fff';
      btns[i].style.color      = on ? '#fff' : '#8a6a1f';
      btns[i].textContent      = on ? '⭐ Hide Flying Stars' : '⭐ Recall Flying Stars';
    }
  } catch(e){}
}

// ═══════════════════════════════════════════════════════════════
//  SECTION LUOPAN — Bed & Desk draw their own data on the compass
//  Bed: Zheng/Ling tint + the Sitting arrow (gold slot). Desk: tint +
//  Facing arrow (gold slot) + ±FS_WATER_MAX_DEG band + propitious water
//  slots (cyan). If flying stars are recalled (window._fsFSRecalled) the
//  house FS chart is overlaid on top. Same geometry as fsRedraw.
// ═══════════════════════════════════════════════════════════════
function fsDrawSectionLuopan(){
  try {
    var zone = window._fsActiveZone;
    if (zone !== 'bed' && zone !== 'desk') return;
    var canvas = document.getElementById('fs-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    var PAD = 100, IMG_W = 900, IMG_H = 930;
    var PADX = PAD, PADY = PAD;   // were undefined here → ReferenceError → blank wheel in Bed/Desk
    var cx = PAD + 450, cy = PAD + 464;
    var outerR = 447, rHexOut = 360, rHexIn = 295;

    // Luopan orientation — same toggle as the main luopan: Regular (ROT 0, South
    // at top, DEFAULT — identical to before) or 'top' (house facing at top).
    // Text is never rotated (star numbers / arrow labels stay upright).
    var _shf = parseFloat((document.getElementById('fs-house-facing') || {}).value);
    var _srot = (_fsLuopanOrient === 'top' && !isNaN(_shf)) ? (180 - _shf) : 0;
    _fsLuopanRot = _srot;                                 // read by fsDrawFlyingStars → drawOnLuopan
    var _sang = function(deg){ return (deg - 270 + _srot) * Math.PI / 180; };

    if (typeof FS_LUOPAN_IMG !== 'undefined' && FS_LUOPAN_IMG.complete && FS_LUOPAN_IMG.naturalWidth > 0){
      if (_srot){
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(_srot * Math.PI / 180); ctx.translate(-cx, -cy);
        ctx.drawImage(FS_LUOPAN_IMG, PADX, PADY, IMG_W, IMG_H);
        ctx.restore();
      } else {
        ctx.drawImage(FS_LUOPAN_IMG, PADX, PADY, IMG_W, IMG_H);
      }
    }

    function paintCell(slot, color){
      var aS = _sang(slot.startDeg);
      var aE = _sang(slot.endDeg);
      ctx.save(); ctx.beginPath();
      ctx.arc(cx, cy, rHexOut, aS, aE);
      ctx.arc(cx, cy, rHexIn,  aE, aS, true);
      ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
    }
    function drawArrow(deg, color, label, dashed){
      var a = _sang(deg);
      var tipR = outerR + 30, labelR = outerR + 72;
      var tipX = cx + Math.cos(a) * tipR, tipY = cy + Math.sin(a) * tipR;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 4;
      if (dashed) ctx.setLineDash([14, 8]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tipX, tipY);
      ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
      ctx.setLineDash([]);
      var perpX = Math.cos(a + Math.PI / 2) * 18, perpY = Math.sin(a + Math.PI / 2) * 18;
      var bx = tipX - Math.cos(a) * 36, by = tipY - Math.sin(a) * 36;
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(bx + perpX, by + perpY); ctx.lineTo(bx - perpX, by - perpY);
      ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
      if (label){
        ctx.save();
        ctx.font = 'bold 16px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = color; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
        var lx = cx + Math.cos(a) * labelR, ly = cy + Math.sin(a) * labelR;
        lx = Math.max(35, Math.min(W - 35, lx)); ly = Math.max(14, Math.min(H - 14, ly));
        ctx.strokeText(label, lx, ly); ctx.fillText(label, lx, ly); ctx.restore();
      }
    }

    // Zheng/Ling tint (sections care about Zheng Shen / Ling Shen zones)
    if (Array.isArray(FS_SLOTS)) FS_SLOTS.forEach(function(s){
      paintCell(s, fsIsZhengShenStrict(s.yun) ? 'rgba(180,40,40,0.18)' : 'rgba(40,80,180,0.18)');
    });

    if (zone === 'bed'){
      var sd = parseFloat((document.getElementById('fs-bed-sitting') || {}).value);
      if (!isNaN(sd)){
        var ss = fsSlotForDeg(sd);
        // DOMAIN (Edu): water is always relative to the FACING — the sitting is the
        // wall, a fountain cannot be behind it. Band + valid cells are measured from
        // facing = sitting + 180°.
        var bFaceDeg = (sd + 180) % 360;
        var bFace = fsSlotForDeg(bFaceDeg);
        var aMidB = _sang(bFace.startDeg + 2.8125);
        var halfB = FS_WATER_MAX_DEG * Math.PI / 180;
        var rInB = rHexOut + 4, rOutB = rHexOut + 16;
        ctx.save(); ctx.beginPath();
        ctx.arc(cx, cy, rOutB, aMidB - halfB, aMidB + halfB);
        ctx.arc(cx, cy, rInB,  aMidB + halfB, aMidB - halfB, true);
        ctx.closePath(); ctx.fillStyle = 'rgba(0,200,255,0.45)';
        ctx.fill(); ctx.strokeStyle = 'rgba(0,100,180,0.7)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
        var personB = (typeof _fsDeskPerson === 'function') ? _fsDeskPerson() : null;
        if (fsIsZhengShen(bFace.yun) && typeof _fsDeskWaterList === 'function'){
          _fsDeskWaterList(bFace, personB).forEach(function(w){ paintCell(w.slot, 'rgba(0,200,255,0.55)'); });
        }
        paintCell(ss, 'rgba(255,200,0,0.80)');
        drawArrow(sd, '#cc0000', 'Sitting');
        drawArrow(bFaceDeg, '#cc6600', 'Facing');
        // The chosen fountain, when entered: green if valid, red if not.
        var bw = parseFloat((document.getElementById('fs-bed-water') || {}).value);
        if (!isNaN(bw)){
          var bws = fsSlotForDeg(bw);
          var okW = (typeof _fsDeskWaterList === 'function') &&
                    _fsDeskWaterList(bFace, personB).some(function(w){ return w.slot.hexNum === bws.hexNum; });
          paintCell(bws, okW ? 'rgba(0,255,200,0.85)' : 'rgba(255,30,30,0.85)');
          drawArrow(bw, okW ? '#00796b' : '#cc0000', 'Fountain');
        }
      }
    } else { // desk
      var fdg = parseFloat((document.getElementById('fs-desk-facing') || {}).value);
      if (!isNaN(fdg)){
        var fsl = fsSlotForDeg(fdg);
        // ±70° water band just outside the hex ring
        var aMid = _sang(fsl.startDeg + 2.8125);
        var halfW = FS_WATER_MAX_DEG * Math.PI / 180;
        var rZoneIn = rHexOut + 4, rZoneOut = rHexOut + 16;
        ctx.save(); ctx.beginPath();
        ctx.arc(cx, cy, rZoneOut, aMid - halfW, aMid + halfW);
        ctx.arc(cx, cy, rZoneIn,  aMid + halfW, aMid - halfW, true);
        ctx.closePath(); ctx.fillStyle = 'rgba(0,200,255,0.45)';
        ctx.fill(); ctx.strokeStyle = 'rgba(0,100,180,0.7)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
        // propitious water positions (Ling Shen + in-range + matches facing + suits person)
        var person = (typeof _fsDeskPerson === 'function') ? _fsDeskPerson() : null;
        if (fsIsZhengShen(fsl.yun) && typeof _fsDeskWaterList === 'function'){
          _fsDeskWaterList(fsl, person).forEach(function(w){ paintCell(w.slot, 'rgba(0,200,255,0.55)'); });
        }
        paintCell(fsl, 'rgba(255,200,0,0.80)');
        drawArrow(fdg, '#cc6600', 'Facing');
      }
    }

    // Cell boundaries
    ctx.save(); ctx.strokeStyle = 'rgba(180,140,40,0.35)'; ctx.lineWidth = 0.6;
    if (Array.isArray(FS_SLOTS)) FS_SLOTS.forEach(function(s){
      var aS = _sang(s.startDeg);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(aS) * rHexIn,  cy + Math.sin(aS) * rHexIn);
      ctx.lineTo(cx + Math.cos(aS) * rHexOut, cy + Math.sin(aS) * rHexOut);
      ctx.stroke();
    });
    ctx.restore();

    // Center pin
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fillStyle = '#1a1008'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#ffd24a'; ctx.fill();
    ctx.restore();

    // Deliberately recalled house flying-stars overlay
    if (window._fsFSRecalled && typeof fsDrawFlyingStars === 'function'){
      fsDrawFlyingStars(ctx, cx, cy, outerR);
    }

    // ═══ Overlay hooks (session 23 fix) ═══
    // The Bed/Desk section luopan is drawn HERE, not by fsRedraw (which
    // early-returns for these zones) — so the additive overlays hooked at the
    // end of fsRedraw (Sun/Moon, Da Liu Ren ring) silently never fired in
    // these sections: the DLR button toggled ON, the engine computed its 12
    // sectors perfectly, and nothing appeared. Same hooks, same pattern,
    // same rotation this section luopan itself uses (_srot).
    try {
      if (window.SunMoonMountain && typeof window.SunMoonMountain.drawIfOn === 'function') {
        window.SunMoonMountain.drawIfOn(ctx, cx, cy, outerR, _srot);
      }
    } catch (eSM) { console.warn('SunMoonMountain overlay (section)', eSM); }
    try { if (window.XKDGAfflictions) window.XKDGAfflictions.drawIfOn(ctx, cx, cy, outerR, _srot); } catch (eAf) {}
    try {
      if (window.FloorPlanDLR && typeof window.FloorPlanDLR.drawIfOn === 'function') {
        window.FloorPlanDLR.drawIfOn(ctx, cx, cy, outerR, _srot);
      }
      if (window.QMDJAnnual && typeof window.QMDJAnnual.drawIfOn === 'function') {
        window.QMDJAnnual.drawIfOn(ctx, cx, cy, outerR, _srot);
      }
    } catch (eDLR) { console.warn('FloorPlanDLR overlay (section)', eDLR); }
    // Flying Stars in the section view too (Edu, session 24): the bed relates to the
    // mountain star 山星, so hiding them here made no sense. Same geometry and the
    // same rotation as the main luopan, so they line up exactly. Drawn before the
    // setting icons so those stay on top.
    try { if (typeof fsDrawFlyingStars === 'function') fsDrawFlyingStars(ctx, cx, cy, outerR); }
    catch (eFS) { console.warn('FlyingStars overlay (section)', eFS); }
    // Session 35 (Edu): setting icons no longer drawn on the luopan (fsDrawSettingIcons kept, unused).
  } catch(err){ console.warn('fsDrawSectionLuopan', err); }
}

/* ============================================================================
 * XKDGHouse — SINGLE SOURCE OF TRUTH for reading house data.
 * Every consumer (AI tools, FS chart engine, water/imprisonment scans) reads
 * houses THROUGH this module, so facing / period / water features / doors are
 * resolved in ONE place instead of being re-derived (and drifting) everywhere.
 *
 *   XKDGHouse.normalize(houseObj)  -> rich, consistent shape (floors[], facing,
 *                                     period, chart, water_features, doors, …)
 *   XKDGHouse.resolveByName(name)  -> { person, house, index } | null
 *   XKDGHouse.active()             -> normalized context of the ACTIVE house
 *   XKDGHouse.list()               -> summary of all houses for the active person
 *   XKDGHouse.chartFor / starAt / DIR2GRID  -> shared primitives
 * ========================================================================== */
window.XKDGHouse = (function () {
  var DIR2GRID = { SE: 0, S: 1, SW: 2, E: 3, C: 4, W: 5, NE: 6, N: 7, NW: 8 };  // S-at-top grid

  function chartFor(facing, period) {
    try {
      if (typeof FlyingStars !== 'undefined' && typeof fsMountainCharFromDeg === 'function' && facing != null && period != null) {
        var p = parseInt(period, 10);
        if (p >= 1 && p <= 9) return FlyingStars.calculate(p, fsMountainCharFromDeg(parseFloat(facing)));
      }
    } catch (e) {}
    return null;
  }
  function starAt(chart, dir, type) {
    if (!chart || dir == null) return null;
    var gi = DIR2GRID[dir]; if (gi == null) return null;
    var arr = (type === 'mountain') ? chart.sittingStars : chart.facingStars;
    return (arr && arr[gi] != null) ? arr[gi] : null;
  }
  function loadAll() { try { return JSON.parse(localStorage.getItem('xkdg_houses') || '{}'); } catch (e) { return {}; } }
  function activePerson() { try { return (typeof fsGetActivePersonForHouse === 'function') ? fsGetActivePersonForHouse() : null; } catch (e) { return null; } }
  function activeIndex(name) { try { return (typeof _fsActiveHouseGet === 'function') ? _fsActiveHouseGet(name) : 0; } catch (e) { return 0; } }

  function floorsOf(h) {
    if (h && h.floors && h.floors.length) return h.floors;
    return [{ label: 'Floor 1', facing: h && h.houseFacing, period: h && h.period,
              doors: (h && h.doors) || [], waters: (h && h.waters) || [],
              settings: (h && h.settings) || { water: [], bed: [], desk: [] } }];
  }
  function waterFeaturesOf(f, chart) {
    var st = f.settings || { water: [], bed: [], desk: [] };
    var out = (f.waters || []).map(function (w) {
      var dir = w.dir || w.palace || null;
      return { name: w.name, direction: dir, palace: w.palace, water_star: starAt(chart, dir, 'water'), source: 'aquarium' };
    });
    (st.water || []).forEach(function (s) {
      if (s && s.palace && DIR2GRID[s.palace] != null)
        out.push({ name: s.name, direction: s.palace, water_star: starAt(chart, s.palace, 'water'), source: 'saved_water_setting' });
    });
    return out;
  }

  // Normalize ONE house object into the canonical shape.
  function normalize(h) {
    if (!h) return null;
    var same = (h.sameFacing == null) ? true : !!h.sameFacing;
    var floors = floorsOf(h);
    var activeFloor = h.activeFloor || 0; if (activeFloor >= floors.length) activeFloor = 0;
    var floorsOut = floors.map(function (f, fi) {
      var facing = same ? h.houseFacing : f.facing;
      var period = same ? h.period : f.period;
      // Prefer a saved MANUAL chart for this floor over the auto-computed one — mirrors the
      // single-floor path (window._fsManualChart) and _fsGetActiveChart() in the Bed section.
      // Only floors that actually carry a valid manualChart change; the rest fall back to auto.
      var chart = (f.manualChart && f.manualChart.sittingStars && f.manualChart.facingStars && f.manualChart.baseStars)
                    ? f.manualChart
                    : chartFor(facing, period);
      var st = f.settings || { water: [], bed: [], desk: [] };
      return {
        index: fi, label: f.label || ('Floor ' + (fi + 1)), active: (fi === activeFloor),
        facing: facing, period: period, chart: chart,
        doors: (f.doors || []).map(function (d) { return { name: d.name, facing: d.facing, water: d.water, dir: d.dir, palace: d.palace }; }),
        water_features: waterFeaturesOf(f, chart),
        saved_settings: {
          water: (st.water || []).map(function (s) { return s.name; }),
          bed: (st.bed || []).map(function (s) { return s.name; }),
          desk: (st.desk || []).map(function (s) { return s.name; })
        }
      };
    });
    var af = floorsOut[activeFloor] || floorsOut[0] || {};
    return {
      name: h.name, sameFacing: same, activeFloor: activeFloor, floors: floorsOut,
      facing: af.facing, period: af.period, chart: af.chart,
      water_features: af.water_features || [], driveUrl: h.driveUrl || null
    };
  }

  function resolveByName(name) {
    var all = loadAll(), q = (name || '').trim().toLowerCase(), res = null;
    function scan(fn) { Object.keys(all).forEach(function (pn) { (all[pn] || []).forEach(function (h, i) { if (!res && h && h.name && fn(h.name.trim().toLowerCase())) res = { person: pn, house: h, index: i }; }); }); }
    if (q) { scan(function (n) { return n === q; }); if (!res) scan(function (n) { return n.indexOf(q) >= 0; }); }
    return res;
  }

  function active() {
    var p = activePerson(); if (!p) return null;
    var hs = loadAll()[p.name] || []; var idx = activeIndex(p.name);
    var h = hs[idx]; if (!h) return null;
    var n = normalize(h); n.person = p.name; n.index = idx; return n;
  }

  function list() {
    var p = activePerson(); if (!p) return { person: null, count: 0, houses: [] };
    var hs = loadAll()[p.name] || []; var idx = activeIndex(p.name);
    return {
      person: p.name, active_index: idx, count: hs.length,
      houses: hs.map(function (h, i) {
        var n = normalize(h), doors = 0, wf = [];
        n.floors.forEach(function (f) { doors += f.doors.length; f.water_features.forEach(function (w) { wf.push({ name: w.name, direction: w.direction, source: w.source }); }); });
        return { index: i, name: h.name, houseFacing: h.houseFacing, period: h.period, doors: doors, aquariums: wf.length, water_features: wf, active: (i === idx) };
      })
    };
  }

  function availableHouses() {
    var all = loadAll(), out = [];
    Object.keys(all).forEach(function (pn) { (all[pn] || []).forEach(function (h) { if (h && h.name) out.push({ person: pn, name: h.name }); }); });
    return out;
  }

  return { DIR2GRID: DIR2GRID, chartFor: chartFor, starAt: starAt, normalize: normalize,
           resolveByName: resolveByName, active: active, list: list, availableHouses: availableHouses };
})();

