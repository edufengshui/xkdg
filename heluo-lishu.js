// He Luo Li Shu 河洛理數 — natal chart (phase 1) + annual / monthly hexagrams (phase 2), calculations only.
// Rules from Edu's "Heluo Lishu" slides, decided with Edu in session 42 (handoff/heluo-lishu-plan.md).
// Year pillar from the WINTER SOLSTICE; month / day / hour in TRUE SOLAR TIME (XKDGSolarTime).
// Charts menu → ☯ He Luo Li Shu (app-fengshui.js xkdgChartsPick 'heluo').
(function (root) {
  'use strict';
  var STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  var BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  var STEM_PY = ['Jia','Yi','Bing','Ding','Wu','Ji','Geng','Xin','Ren','Gui'];
  var BR_PY = ['Zi','Chou','Yin','Mao','Chen','Si','Wu','Wei','Shen','You','Xu','Hai'];
  // trigrams: lines bottom-up (1 = yang)
  var TRI = {
    Qian: [1,1,1], Dui: [1,1,0], Li: [1,0,1], Zhen: [1,0,0],
    Xun: [0,1,1], Kan: [0,1,0], Gen: [0,0,1], Kun: [0,0,0]
  };
  var TRI_CN = { Qian:'乾', Dui:'兌', Li:'離', Zhen:'震', Xun:'巽', Kan:'坎', Gen:'艮', Kun:'坤' };
  var TRI_EL = { Qian:'Metal', Dui:'Metal', Li:'Fire', Zhen:'Wood', Xun:'Wood', Kan:'Water', Gen:'Earth', Kun:'Earth' };
  var ORDER = ['Qian','Dui','Li','Zhen','Xun','Kan','Gen','Kun'];
  // King Wen number: KW[lower][index of upper in ORDER]
  var KW = {
    Qian: [1,43,14,34,9,5,26,11],  Dui: [10,58,38,54,61,60,41,19],
    Li:   [13,49,30,55,37,63,22,36], Zhen:[25,17,21,51,42,3,27,24],
    Xun:  [44,28,50,32,57,48,18,46], Kan: [6,47,64,40,59,29,4,7],
    Gen:  [33,31,56,62,53,39,52,15], Kun: [12,45,35,16,20,8,23,2]
  };
  // Na Jia for stems
  var NAJIA = ['Qian','Kun','Gen','Dui','Kan','Li','Zhen','Xun','Qian','Kun'];
  var NAJIA_N = [6,2,8,7,1,9,3,4,6,2];
  // Hetu for branches: [odd, even]
  var HETU = [[1,6],[5,10],[3,8],[3,8],[5,10],[7,2],[7,2],[5,10],[9,4],[9,4],[5,10],[1,6]];
  // branch -> trigram
  var BR_TRI = ['Kan','Gen','Gen','Zhen','Xun','Xun','Li','Kun','Kun','Dui','Qian','Qian'];
  var NUM_TRI = { 1:'Kan', 2:'Kun', 3:'Zhen', 4:'Xun', 6:'Qian', 7:'Dui', 8:'Gen', 9:'Li' };
  // month branch -> average [yang, yin] (Zi = December ... Hai = November)
  var MONTH_AVG = [[12,50],[16,40],[24,30],[32,20],[40,15],[48,10],[40,15],[32,20],[24,30],[16,40],[12,50],[8,60]];
  var MONTH_NAME = ['December','January','February','March','April','May','June','July','August','September','October','November'];
  var SEASON = ['Winter Solstice → Spring Equinox', 'Spring Equinox → Summer Solstice', 'Summer Solstice → Autumn Equinox', 'Autumn Equinox → Winter Solstice'];

  function triName(bits) { for (var k in TRI) if (TRI[k].join('') === bits.join('')) return k; return null; }
  function hexOf(lines) { // lines[0..5] bottom-up
    var lo = triName(lines.slice(0,3)), up = triName(lines.slice(3,6));
    return { n: KW[lo][ORDER.indexOf(up)], lower: lo, upper: up, lines: lines.slice() };
  }
  function hexFrom(upper, lower) { return hexOf(TRI[lower].concat(TRI[upper])); }

  // Heaven number -> trigram: above 25 subtract 25; then the units digit (10 -> 1, 20 -> 2); 5 -> special
  function heavenTrigram(n) {
    var r = n; while (r > 25) r -= 25;
    var d = r % 10; if (d === 0) d = r / 10;
    return d === 5 ? null : NUM_TRI[d];
  }
  // Earth number -> trigram: units digit (0 -> Kan)
  function earthTrigram(n) { var d = n % 10; return d === 0 ? 'Kan' : NUM_TRI[d]; }

  // the 5 case: cycles Upper 1864 / Middle 1924 / Lower 1984
  function fiveCycle(year) { return ((Math.floor((year - 1864) / 60) % 3) + 3) % 3; } // 0 upper, 1 middle, 2 lower
  function fiveTrigram(year, male) {
    var c = fiveCycle(year), even = year % 2 === 0;
    if (c === 0) return male ? 'Gen' : 'Kun';
    if (c === 2) return male ? 'Li' : 'Dui';
    return male ? (even ? 'Gen' : 'Kun') : (even ? 'Kun' : 'Gen');
  }

  // Branches on each line (yang time Zi..Si, yin time Wu..Hai). yangDun: born Winter -> Summer Solstice
  function lineBranches(lines, hourBr, male, yangDun) {
    var yang = [], yin = [], i, at = [[],[],[],[],[],[]];
    for (i = 0; i < 6; i++) (lines[i] ? yang : yin).push(i);
    var yangTime = hourBr <= 5;
    var first = yangTime ? 0 : 6;
    if (yang.length === 6 || yin.length === 6) {
      var reverse = yang.length === 6 ? (!male && yangDun) : (male && !yangDun);
      // normal: lower trigram bottom-up Zi Chou Yin / Mao Chen Si; upper Wu Wei Shen / You Xu Hai
      // reversed: upper top-down Zi.., lower top-down Wu..
      for (var b = 0; b < 12; b++) {
        var tg = b < 6 ? 0 : 1, k = b % 3, pos;
        if (!reverse) pos = tg * 3 + k; else pos = (tg === 0 ? 5 : 2) - k;
        at[pos].push(b);
      }
      return at;
    }
    var main = yangTime ? yang : yin, other = yangTime ? yin : yang;
    var order = main.length <= 3 ? main.concat(main) : main.slice();
    order = order.concat(other).slice(0, 6);
    for (i = 0; i < 6; i++) at[order[i]].push(first + i);
    return at;
  }
  function movingLine(lines, hourBr, male, yangDun) {
    var at = lineBranches(lines, hourBr, male, yangDun);
    for (var i = 0; i < 6; i++) if (at[i].indexOf(hourBr) >= 0) return { line: i + 1, branches: at };
    return { line: null, branches: at };
  }

  // Hou Tian Gua: change the moving line, swap the trigrams, the moving line keeps its place
  // inside its trigram. Special 29 / 3 / 39 (Edu, option a): ONLY when the moving line is the 5th
  // and the month is Wu..Hai, or the 6th and the month is Zi..Si → change that line, no swap,
  // same moving line.
  function houTian(xt, mv, monthBr) {
    var lines = xt.lines.slice();
    if ((xt.n === 29 || xt.n === 3 || xt.n === 39) && ((mv === 5 && monthBr >= 6) || (mv === 6 && monthBr <= 5))) {
      lines[mv - 1] = 1 - lines[mv - 1];
      return { hex: hexOf(lines), line: mv, rule: 'special' };
    }
    lines[mv - 1] = 1 - lines[mv - 1];
    var nh = hexOf(lines.slice(3, 6).concat(lines.slice(0, 3)));
    return { hex: nh, line: mv <= 3 ? mv + 3 : mv - 3, rule: 'normal' };
  }

  // time cycles: from the moving line upward, wrapping; yang 9 years, yin 6
  function cycles(lines, mv, startAge) {
    var out = [], age = startAge, i = mv - 1;
    for (var k = 0; k < 6; k++) {
      var len = lines[i] ? 9 : 6;
      out.push({ line: i + 1, yang: !!lines[i], from: age, to: age + len - 1 });
      age += len; i = (i + 1) % 6;
    }
    return out;
  }
  function huGua(lines) { return hexOf([lines[1], lines[2], lines[3], lines[2], lines[3], lines[4]]); }
  function opposite(lines) { return hexOf(lines.map(function (x) { return 1 - x; })); }
  function inverse(lines) { return hexOf(lines.slice().reverse()); }
  function oppTri(t) { return triName(TRI[t].map(function (x) { return 1 - x; })); }
  function properPosition(lines, ln) { return (ln % 2 === 1) === !!lines[ln - 1]; }
  function properSupport(lines, ln) { var o = ln <= 3 ? ln + 3 : ln - 3; return lines[ln - 1] !== lines[o - 1]; }
  function prevailing(lines) {
    var y = lines.reduce(function (a, b) { return a + b; }, 0);
    if (y === 6) return 'pure yang'; if (y === 0) return 'pure yin';
    if (y === 1) return 'single yang line'; if (y === 5) return 'single yin line'; return null;
  }

  // ── Phase 2: annual and monthly hexagrams ────────────────────────────────
  // Rules read from the reference calculator (bazi-calculator.com/calcHLLS.php, session 43,
  // handoff/heluo-lishu-phase2.md, approved by Edu); year from the WINTER SOLSTICE (Edu).
  function wrap6(x) { return ((x - 1) % 6 + 6) % 6 + 1; }
  function partner(l) { return l <= 3 ? l + 3 : l - 3; }
  function flip(lines, set) { var b = lines.slice(); set.forEach(function (x) { b[x - 1] = 1 - b[x - 1]; }); return b; }
  // H = period hexagram (lines), L = ruling line, k = year of the period (1..), yangYear = the
  // period's FIRST year has a yang stem. Returns { hex, moved, changed:[lines vs H] }.
  // Yin line: year k changes L..L+k-1. Yang line: y1 L (none if the period starts in a yang year),
  // y2 + partner, y3 L again, y4.. L+1, L+2 … cumulative.
  function annualHex(H, L, k, yangYear) {
    var S = [], m;
    function t(x) { var i = S.indexOf(x); if (i >= 0) S.splice(i, 1); else S.push(x); }
    if (!H[L - 1]) { for (var i = 0; i < k; i++) t(wrap6(L + i)); m = wrap6(L + k - 1); }
    else {
      if (!yangYear) t(L); m = L;
      if (k >= 2) { t(partner(L)); m = partner(L); }
      if (k >= 3) { t(L); m = L; }
      for (var j = 4; j <= k; j++) { t(wrap6(L + j - 3)); m = wrap6(L + j - 3); }
    }
    return { hex: hexOf(flip(H, S)), moved: m, changed: S.slice().sort() };
  }
  // Monthly hexagram — Edu's rule, decided 10/11/2026 (HLLS project, claude/hlls-mensile-decisione.md).
  // The Heluo year starts at the Winter Solstice; its 12 months are whole months starting at the 中氣:
  // 冬至 = 1, 大寒 2, 雨水 3, 春分 4, 穀雨 5, 小滿 6, 夏至 7, 大暑 8, 處暑 9, 秋分 10, 霜降 11, 小雪 12.
  // Line k of the annual rules months 2k-1 and 2k (lines 1-3 from the Winter to the Summer Solstice, 4-6 after).
  // Odd month: the annual with line k changed. Even month: the previous month with the correlate of k changed too
  // (1<->4, 2<->5, 3<->6: two lines against the annual); then back to the annual. No accumulation; the moved line of
  // the annual does not enter the monthly. Example: annual 19 -> month 1 = 7, month 2 = 40, month 3 = 24.
  // (Replaces the cumulative rule of the reference calculator: months from the Jie, lines from the moved line + 1.)
  // A = annual hexagram (lines), i = month index 1..12.
  function monthlyHex(A, i) {
    var k = Math.ceil(i / 2), S = [k];
    if (i % 2 === 0) S.push(partner(k));
    return { hex: hexOf(flip(A, S)), changed: S.slice().sort(), index: i, line: k };
  }
  // The 12 中氣 that open the months (lunar-javascript names, simplified) and their English names for the UI
  var QI = ['冬至','大寒','雨水','春分','谷雨','小满','夏至','大暑','处暑','秋分','霜降','小雪'];
  var QI_EN = ['Winter Solstice','Greater Cold','Rain Water','Spring Equinox','Grain Rain','Grain Full','Summer Solstice','Greater Heat','End of Heat','Autumn Equinox','Frost Descent','Lesser Snow'];
  // Month of a moment. P = XKDGSolarTime pillars (P.meta.beijing = the instant in Beijing time).
  // Returns { index 1..12, qi: Beijing-naive Date of the 中氣 that opened the month }.
  function qiMonth(P) {
    var b = P.meta.beijing, S = root.Solar || root.Lunar.Solar;
    var q = S.fromYmdHms(b.y, b.mo, b.d, b.h, b.mi, b.s || 0).getLunar().getPrevQi(false), so = q.getSolar();
    return { index: QI.indexOf(q.getName()) + 1, qi: new Date(Date.UTC(so.getYear(), so.getMonth() - 1, so.getDay(), so.getHour(), so.getMinute(), so.getSecond())) };
  }
  // Daily hexagram (Edu, 10/11/2026: "Signore del Blocco"). M = monthly hexagram (lines), day = day of the
  // month (1 = day of the 中氣 that opened it, true solar time). Block k (5 days) = line k%6+1 of M: it changes on M -> block hexagram; that line
  // is the Lord of the Block and stays fixed. The other 5 lines cover the 5 days one each, rising from the line
  // above the Lord (after 6 back to 1); each day changes ONE line on the block hexagram (no accumulation).
  // Read the text of that line in the block hexagram and in the day hexagram.
  function dailyHex(M, day) {
    var i = day - 1, lord = Math.floor(i / 5) % 6 + 1, j = i % 5, line = wrap6(lord + 1 + j);
    var block = hexOf(flip(M, [lord]));
    return { lord: lord, block: block, line: line, hex: hexOf(flip(block.lines, [line])), dayInBlock: j + 1 };
  }
  // R = natal result, Y = Heluo year (Gregorian number; from the Winter Solstice of Y-1)
  function annual(R, Y) {
    var y0 = R.input ? R.input.o.year : R.year0, age = Y - y0 + 1, per = null, hx = null;
    (R.cyclesXT || []).forEach(function (c) { if (age >= c.from && age <= c.to) { per = c; hx = R.xianTian; } });
    if (!per) (R.cyclesHT || []).forEach(function (c) { if (age >= c.from && age <= c.to) { per = c; hx = R.houTian.hex; } });
    if (!per) return { year: Y, age: age, none: true };
    var k = age - per.from + 1, startYear = y0 + per.from - 1, yangYear = startYear % 2 === 0;
    var a = annualHex(hx.lines, per.line, k, yangYear);
    return { year: Y, age: age, period: per, periodHex: hx, k: k, len: per.to - per.from + 1, yangStart: yangYear,
      hex: a.hex, moved: a.moved, changed: a.changed,
      months: [1,2,3,4,5,6,7,8,9,10,11,12].map(function (i) { var mo = monthlyHex(a.hex.lines, i); return { index: i, line: mo.line, hex: mo.hex, changed: mo.changed }; }) };
  }
  // Month starts inside Heluo year Y (Beijing-naive Dates = instants; the UI converts them to true solar time):
  // the 12 中氣 from the Winter Solstice of Y-1 (month 1) to 小雪 of Y (month 12); then { end: Winter Solstice of Y }.
  function monthStarts(Y) {
    var t = root.Lunar.fromYmd(Y, 1, 1).getJieQiTable();
    function d(so) { return new Date(Date.UTC(so.getYear(), so.getMonth() - 1, so.getDay(), so.getHour(), so.getMinute(), so.getSecond())); }
    var out = QI.map(function (n, i) { return { index: i + 1, start: d(t[n]) }; });
    out.push({ end: d(t['DONG_ZHI']) });
    return out;
  }

  // p = { stems:[y,m,d,h], branches:[y,m,d,h] } (0-based, Heluo year pillar)
  // o = { male, year (Gregorian year of the Heluo year pillar), yangDun, season 0..3 }
  function natal(p, o) {
    var odd = [], even = [], i;
    for (i = 0; i < 4; i++) {
      var sn = NAJIA_N[p.stems[i]];
      (sn % 2 ? odd : even).push(sn);
      odd.push(HETU[p.branches[i]][0]); even.push(HETU[p.branches[i]][1]);
    }
    var H = odd.reduce(function (a, b) { return a + b; }, 0);
    var E = even.reduce(function (a, b) { return a + b; }, 0);
    var hT = heavenTrigram(H), five = false;
    if (!hT) { hT = fiveTrigram(o.year, o.male); five = true; }
    var eT = earthTrigram(E);
    var heavenUp = o.male ? o.year % 2 === 0 : o.year % 2 !== 0;
    var xt = heavenUp ? hexFrom(hT, eT) : hexFrom(eT, hT);
    var hourBr = p.branches[3], monthBr = p.branches[1];
    var mv = movingLine(xt.lines, hourBr, o.male, o.yangDun);
    var ht = mv.line ? houTian(xt, mv.line, monthBr) : null;
    var cyXT = mv.line ? cycles(xt.lines, mv.line, 1) : [];
    var endXT = cyXT.length ? cyXT[5].to : 0;
    var cyHT = ht ? cycles(ht.hex.lines, ht.line, endXT + 1) : [];
    var yearTri = { heaven: NAJIA[p.stems[0]], earth: BR_TRI[p.branches[0]] };
    var fame = ['Kan','Zhen','Li','Dui'][o.season];
    var avg = MONTH_AVG[monthBr];
    return {
      numbers: { heaven: H, earth: E, odd: odd, even: even, total: H + E,
        devHeaven: H - 25, devEarth: E - 30, monthAvg: { month: MONTH_NAME[monthBr], yang: avg[0], yin: avg[1] } },
      heavenTrigram: hT, earthTrigram: eT, five: five, fiveCycle: five ? ['Upper','Middle','Lower'][fiveCycle(o.year)] : null, heavenUp: heavenUp,
      xianTian: xt, moving: mv, houTian: ht,
      cyclesXT: cyXT, cyclesHT: cyHT,
      huXT: huGua(xt.lines), huHT: ht ? huGua(ht.hex.lines) : null,
      luck: { heaven: yearTri.heaven, earth: yearTri.earth, fame: fame,
        opposite: { heaven: oppTri(yearTri.heaven), earth: oppTri(yearTri.earth), fame: oppTri(fame) } },
      // Edu 12/11/2026: a second set of Luck from the DAY pillar (stem with the Na Jia, branch Time 1; Fame the same).
      // Year Luck = what one obtains (money, clients); day Luck = what one is (study, writing, teaching): Speak, Support.
      luckDay: { heaven: NAJIA[p.stems[2]], earth: BR_TRI[p.branches[2]], fame: fame,
        opposite: { heaven: oppTri(NAJIA[p.stems[2]]), earth: oppTri(BR_TRI[p.branches[2]]), fame: oppTri(fame) } },
      oppositeXT: opposite(xt.lines), inverseXT: inverse(xt.lines),
      oppositeHT: ht ? opposite(ht.hex.lines) : null, inverseHT: ht ? inverse(ht.hex.lines) : null,
      positionXT: mv.line ? properPosition(xt.lines, mv.line) : null,
      supportXT: mv.line ? properSupport(xt.lines, mv.line) : null,
      positionHT: ht ? properPosition(ht.hex.lines, ht.line) : null,
      supportHT: ht ? properSupport(ht.hex.lines, ht.line) : null,
      prevailingXT: prevailing(xt.lines), prevailingHT: ht ? prevailing(ht.hex.lines) : null
    };
  }

  // ── Birth → Heluo inputs ─────────────────────────────────────────────────
  // Solstices / equinoxes of Gregorian year Y as Beijing-naive Date (lunar-javascript is Beijing-based).
  var _sCache = {};
  function seasonTerms(Y) {
    if (_sCache[Y]) return _sCache[Y];
    var L = root.Lunar, t = L.fromYmd(Y, 1, 1).getJieQiTable();
    function d(so) { return new Date(Date.UTC(so.getYear(), so.getMonth() - 1, so.getDay(), so.getHour(), so.getMinute(), so.getSecond())); }
    var r = { SE: d(t['春分']), SS: d(t['夏至']), AE: d(t['秋分']), WS: d(t['DONG_ZHI']) };
    return (_sCache[Y] = r);
  }
  // P = XKDGSolarTime.pillarsFromCivil(...) result
  function fromPillars(P, male) {
    var bj = P.meta.beijing;
    var t = new Date(Date.UTC(bj.y, bj.mo - 1, bj.d, bj.h, bj.mi, bj.s || 0));
    var S = seasonTerms(bj.y);
    var year = t >= S.WS ? bj.y + 1 : bj.y;              // Heluo year starts at the Winter Solstice
    var season = t >= S.WS ? 0 : t >= S.AE ? 3 : t >= S.SS ? 2 : t >= S.SE ? 1 : 0;
    var ys = ((year - 4) % 10 + 10) % 10, yb = ((year - 4) % 12 + 12) % 12;
    var p = {
      stems: [ys, STEMS.indexOf(P.month.charAt(0)), STEMS.indexOf(P.day.charAt(0)), STEMS.indexOf(P.hour.charAt(0))],
      branches: [yb, BRANCHES.indexOf(P.month.charAt(1)), BRANCHES.indexOf(P.day.charAt(1)), BRANCHES.indexOf(P.hour.charAt(1))]
    };
    var o = { male: !!male, year: year, yangDun: season <= 1, season: season };
    var r = natal(p, o);
    r.input = { p: p, o: o, solarYearPillar: P.year, heluoYearPillar: STEMS[ys] + BRANCHES[yb], tst: P.meta.tst, Pn: P };
    return r;
  }
  // Heluo year (= its Gregorian year number) of a given moment (now by default)
  function heluoYearOf(date) {
    var dt = date || new Date();
    var bj = new Date(dt.getTime() + 8 * 3600000), Y = bj.getUTCFullYear();
    return bj >= seasonTerms(Y).WS ? Y + 1 : Y;
  }

  // ── UI ───────────────────────────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function hexName(n) { try { if (n === 1) return 'Qian'; return (typeof HEX_NAMES !== 'undefined' && HEX_NAMES[n]) || ''; } catch (e) { return ''; } }
  function triLbl(t) { return t; }
  // ── XKDG numbers of a He Luo hexagram (Edu, 14/11/2026): Qi (element number) and Yun (period number) from XKDG_TABLE
  // (app-bazi.js), shown on every hexagram when the switch «Qi · Yun» is on — first step to make HLLS and XKDG work together
  // (e.g. water on a Ling Shen hexagram Qi 1 Yun 2 → look for a personal He Luo day that is Qi 9 Yun 8).
  var _qy = null;
  function qiYun(n) {
    if (!_qy) { try { var m = {}; Object.keys(XKDG_TABLE).forEach(function (k) { var e = XKDG_TABLE[k]; m[e.hex] = [e.qi, e.yun]; if (e.alt) m[e.alt.hex] = [e.alt.qi, e.alt.yun]; }); _qy = m; } catch (e) { return null; } }
    return _qy[n] || null;
  }
  function qyOn() { try { return localStorage.getItem('xkdg_hl_qiyun') === '1'; } catch (e) { return false; } }
  // ── Sphere of life (Edu 15/11/2026): one sphere chosen → every hexagram with an active line gets the reading of that sphere.
  // Data in heluo-readings.js (`spheres`): relation × sphere meaning + the image of the line (hand-written where there are real
  // cases, otherwise the general strong / weak reading). Side: the score of the text (> 0 favourable, < 0 unfavourable, 0 both).
  var SPH_FALL = [['wealth', 'Wealth'], ['career', 'Career'], ['relationship', 'Relationship'], ['health', 'Health'], ['journey', 'Journey'], ['speak', 'Speak'], ['legal', 'Legal'], ['support', 'Support'], ['luck', 'Luck'], ['study', 'Study'], ['home', 'Home & family']];
  // Edu 16/11/2026: one table for spheres and Purposes; old names (money, love) are read as the new ones (wealth, relationship)
  function sphGet() { var v = ''; try { v = localStorage.getItem('xkdg_hl_sphere') || ''; } catch (e) {} return { money: 'wealth', love: 'relationship' }[v] || v; }
  // variant of Speak / Legal: the same choice as next to PURPOSE in the XKDG Date Selection
  function sphVar(k) { try { return localStorage.getItem('xkdg_xk_variant_' + k) || ''; } catch (e) { return ''; } }
  // The sphere chosen also goes to the owner's Shelly Worker (?set_pref), so the daily email comments the line texts in
  // the same sphere (Edu 25/11/2026). Only where the He Luo is open and the Worker is configured; silent when it fails.
  root.xkdgHLSphereSync = function (v) {
    try {
      if (typeof root.xkdgHeluoAllowed === 'function' && !root.xkdgHeluoAllowed()) return;
      var c = JSON.parse(localStorage.getItem('xkdg_shelly_cfg') || 'null'); if (!c || !c.url || !c.token || typeof fetch !== 'function') return;
      var sp = v == null ? sphGet() : ({ money: 'wealth', love: 'relationship' }[v] || v || '');
      fetch(String(c.url).replace(/\/+$/, '') + '/?set_pref&token=' + encodeURIComponent(c.token), { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sphere: sp, variant: sp ? sphVar(sp) : '' }) }).catch(function () {});
    } catch (e) {}
  };
  root.xkdgHLSphereVar = function (k, v) { try { localStorage.setItem('xkdg_xk_variant_' + k, v || ''); } catch (e) {} try { render(); } catch (e) {} try { root.xkdgHLSphereSync(); } catch (e) {} };
  function sphVarSel() { var S = root.XKDG_HELUO_READINGS && root.XKDG_HELUO_READINGS.spheres, sp = sphGet(), E = S && S.resolve && S.resolve(sp, true, sphVar(sp));
    if (!E || !E.variants) return '';
    return '<div><label style="font-size:11px;color:#666;display:block;">' + E.label + ' as</label><select onchange="xkdgHLSphereVar(\'' + sp + '\',this.value)" style="padding:5px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;">'
      + E.variants.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === E.variant ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>'; }
  function sphOpts() { var S = root.XKDG_HELUO_READINGS && root.XKDG_HELUO_READINGS.spheres, cur = sphGet();
    return '<option value="">General</option>' + (S ? S.list : SPH_FALL).map(function (x) { return '<option value="' + x[0] + '"' + (cur === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join(''); }
  root.xkdgHLSphere = function (v) { try { localStorage.setItem('xkdg_hl_sphere', v || ''); } catch (e) {} try { render(); } catch (e) {} try { var z = $('hl-sph-var'); if (z) z.innerHTML = sphVarSel(); } catch (e) {} try { root.xkdgHLSphereSync(v); } catch (e) {} };
  function sphPron(t, male) {
    var m = male ? { he: 'he', He: 'He', his: 'his', His: 'His', him: 'him', himself: 'himself' } : { he: 'she', He: 'She', his: 'her', His: 'Her', him: 'her', himself: 'herself' };
    return String(t).replace(/\{(\w+)\}/g, function (x, k) { return m[k] || x; });
  }
  // Side of the text chosen by the TIME (Edu's cascade rule: same branch as year / month / day / hour or timely in the month =
  // favourable; clashed or not timely = unfavourable) moves the score of the text by one step; the sign of the sum decides.
  var _sphT = null;
  function sphTime(t) { var pv = _sphT; if (arguments.length) _sphT = t || null; return pv; }
  function sphSide(L, sc) {
    var t = _sphT, v = 0, DC = root.XKDGHeluoDSCore, why = [];
    if (t) { ['y', 'm', 'd', 'h'].forEach(function (k) { var b = t[k], nm = { y: 'year', m: 'month', d: 'day', h: 'hour' }[k]; if (!b) return;
        if (b === L.branch) { v += 1; why.push('same branch as the ' + nm); } else if (BRANCHES[(BRANCHES.indexOf(b) + 6) % 12] === L.branch) { v -= 1; why.push('clashed by the ' + nm + ' ' + b); } });
      if (t.m && DC && DC.timely) { if (DC.timely(L.el, t.m)) { v += 1; why.push('timely in the month ' + t.m); } else { v -= 1; why.push('not timely in the month ' + t.m); } } }
    var tot = (sc || 0) + Math.max(-1, Math.min(1, v)); // as in the Date Selection: the text score moved one step by the time
    return { v: tot, why: tot ? (sc ? 'text ' + (sc > 0 ? 'favourable' : 'unfavourable') : 'text neutral') + (why.length ? '; ' + why.join(', ') : '') : '' };
  }
  var CYC_GEN = { G: 'P', P: 'B', B: 'C', C: 'W', W: 'G' }, CYC_CTL = { W: 'P', P: 'C', C: 'G', G: 'B', B: 'W' };
  function sphereHtml(hx, ln, me) {
    try {
      var sp = sphGet(), RD = root.XKDG_HELUO_READINGS, S = RD && RD.spheres, d = NJ() && NJ()[hx.n];
      if (!sp || !S || !S.resolve || !d || !ln) return '';
      var male = !_chart || _chart.male !== false, E = S.resolve(sp, male, sphVar(sp)); if (!E) return '';
      var r = relL(me, d.lines[ln - 1].el), R_ = E.rel;
      var hand = S.lines[E.key] && S.lines[E.key][hx.n] && S.lines[E.key][hx.n][ln];
      if (hand && S.handFor && relL(S.handFor, d.lines[ln - 1].el) !== r) hand = null; // Edu 16/11/2026: a hand-written text holds only for the relation it was written for
      var t = hand || (RD[hx.n] && RD[hx.n][ln]);
      var core = E.core;
      var off = core && core.indexOf(r) < 0 && E.heart ? ' <span style="color:#b26a00;">Read the line about this, not about ' + esc(E.heart) + '.</span>' : '';
      var sc = root.XKDG_HELUO_SCORES && root.XKDG_HELUO_SCORES[hx.n] ? root.XKDG_HELUO_SCORES[hx.n].l[ln] : 0;
      var sd = sphSide(d.lines[ln - 1], sc), why = sd.why ? ' <span style="color:#999;font-size:10px;">(' + (sd.v > 0 ? '▲ ' : '▼ ') + esc(sd.why) + ')</span>' : ''; sc = sd.v;
      var body = !t ? '' : sc > 0 ? esc(sphPron(t.strong, male)) + why : sc < 0 ? esc(sphPron(t.weak, male)) + why
        : '<span style="color:#2e7d32;">▲ with the time in favour:</span> ' + esc(sphPron(t.strong, male)) + ' <span style="color:#c62828;">▼ against:</span> ' + esc(sphPron(t.weak, male));
      // Edu 16/11/2026: the dynamic of the relation in this sphere (who it feeds, who feeds it, who it attacks, who attacks it)
      var dy = E.dyn && E.dyn[r] ? esc(sphPron(E.dyn[r], male)) : '';
      var cyc = 'Fed by ' + REL[CYC_GEN[CYC_GEN[CYC_GEN[CYC_GEN[r]]]]] + ', feeds ' + REL[CYC_GEN[r]] + '; controls ' + REL[CYC_CTL[r]] + ' (its Wealth), controlled by ' + REL[Object.keys(CYC_CTL).filter(function (k) { return CYC_CTL[k] === r; })[0]] + '.';
      var lk = '';
      if (E.key === 'luck' && _chart && _chart.R && _chart.R.luck) { var tr = ln <= 3 ? hx.lower : hx.upper, K = _chart.R.luck, nm = { heaven: 'Heaven', earth: 'Earth', fame: 'Fame' }, a = [];
        ['heaven', 'earth', 'fame'].forEach(function (k) { if (K[k] === tr) a.push('the line sits in ' + tr + ', the ' + nm[k] + ' Luck' + (E.luck3 ? ' — ' + (k === 'fame' ? E.luck3.fame[r] : E.luck3[k]) : '')); if (K.opposite && K.opposite[k] === tr) a.push('the line sits in ' + tr + ', the opposite of the ' + nm[k] + ' Luck'); });
        lk = a.length ? ' <b>' + esc(a.join('; ')) + '.</b>' : ' The line sits in ' + esc(tr) + ': none of the three Luck.'; }
      return '<div style="font-size:12px;line-height:1.5;margin:2px 0 6px;padding:5px 8px;background:#fff8e1;border-left:3px solid #f9a825;border-radius:4px;color:#333;">'
        + '<b>' + E.icon + ' ' + esc(E.label) + (E.variantLabel ? ' · ' + esc(E.variantLabel) : '') + '</b> · ' + REL[r] + ' = ' + esc(sphPron(R_[r], male)) + '.' + off
        + (dy ? '<br><span style="color:#5d4037;">↻ ' + dy + '</span>' : '') + ' <span style="color:#999;font-size:10px;">' + cyc + '</span>'
        + (body ? '<br>' + body : '') + (hand ? '' : ' <span style="color:#999;font-size:10px;">(general image)</span>') + lk + '</div>';
    } catch (e) { return ''; }
  }
  // The same reading as DATA (Edu 25/11/2026: «rendere più evidente … nei commenti ai testi»): for the comment under a
  // line text where no hexagram is drawn (film of the day, daily email). spKey: a sphere key, '' = General, undefined =
  // the sphere chosen in the window. Same rules as sphereHtml: the relation is the subject, a hand-written reading holds
  // only for the relation it was written for, the time (sphTime) decides the side.
  function sphereInfo(n, ln, me, male, spKey) {
    try {
      var RD = root.XKDG_HELUO_READINGS, S = RD && RD.spheres, d = NJ() && NJ()[n]; if (!RD || !d || !ln) return null;
      var sp = spKey == null ? sphGet() : spKey, E = sp && S && S.resolve ? S.resolve(sp, male !== false, sphVar(sp)) : null;
      var L = d.lines[ln - 1], r = relL(me, L.el);
      var hand = E && S.lines[E.key] && S.lines[E.key][n] && S.lines[E.key][n][ln];
      if (hand && S.handFor && relL(S.handFor, L.el) !== r) hand = null;
      var t = hand || (RD[n] && RD[n][ln]) || null;
      var sc = root.XKDG_HELUO_SCORES && root.XKDG_HELUO_SCORES[n] ? root.XKDG_HELUO_SCORES[n].l[ln] : 0, sd = sphSide(L, sc);
      return { sphere: E ? E.label + (E.variantLabel ? ' · ' + E.variantLabel : '') : '', icon: E ? E.icon : '', rel: r, relation: REL[r],
        meaning: E && E.rel[r] ? sphPron(E.rel[r], male !== false) : '', off: E && E.core && E.core.indexOf(r) < 0 && E.heart ? E.heart : '',
        dyn: E && E.dyn && E.dyn[r] ? sphPron(E.dyn[r], male !== false) : '', side: sd.v, why: sd.why,
        strong: t ? sphPron(t.strong, male !== false) : '', weak: t ? sphPron(t.weak, male !== false) : '', hand: !!hand };
    } catch (e) { return null; }
  }
  function qyTxt(n) { var q = qyOn() && qiYun(n); return q ? 'Qi <b style="color:#c62828;">' + q[0] + '</b> · Yun <b style="color:#1565c0;">' + q[1] + '</b>' : ''; }
  root.xkdgHLQiYun = function (on) { try { localStorage.setItem('xkdg_hl_qiyun', on ? '1' : '0'); } catch (e) {} try { render(); } catch (e) {} };
  // 6 lines, bottom-up; mv = moving line (red dot)
  function hexSvg(lines, mv, w) {
    w = w || 54; var lh = 6, gap = 5, h = 6 * lh + 5 * gap, s = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="display:block;">';
    for (var i = 0; i < 6; i++) {
      var y = (5 - i) * (lh + gap), col = (mv === i + 1) ? '#c62828' : '#222';
      var pad = 8, bw = w - 2 * pad;
      if (lines[i]) s += '<rect x="' + pad + '" y="' + y + '" width="' + bw + '" height="' + lh + '" fill="' + col + '"/>';
      else s += '<rect x="' + pad + '" y="' + y + '" width="' + (bw * 0.43) + '" height="' + lh + '" fill="' + col + '"/><rect x="' + (pad + bw * 0.57) + '" y="' + y + '" width="' + (bw * 0.43) + '" height="' + lh + '" fill="' + col + '"/>';
      if (mv === i + 1) s += '<circle cx="3" cy="' + (y + lh / 2) + '" r="2.6" fill="#c62828"/>';
    }
    return s + '</svg>';
  }
  function hexCard(title, hx, mv, extra, mvLbl) {
    return '<div style="border:1px solid #d1c4e9;border-radius:8px;padding:8px;min-width:260px;flex:1;">'
      + '<div style="font-size:11px;color:#777;margin-bottom:4px;">' + title + '</div>'
      + '<div style="display:flex;gap:10px;align-items:center;">' + hexSvg(hx.lines, mv)
      + '<div style="font-size:12px;line-height:1.5;"><b style="font-size:15px;">' + hx.n + '</b> ' + esc(hexName(hx.n))
      + '<br>' + triLbl(hx.upper) + '<br>' + triLbl(hx.lower) + (mv ? '<br><span style="color:#c62828;">' + (mvLbl || 'Moving line') + ' ' + mv + '</span>' : '') + '</div></div>'
      + (extra || '') + '</div>';
  }
  // ── Period of each line (Edu, 10/11/2026): ages in the natives; months in the annual; 5-day blocks in the monthly;
  // in the block hexagram the Lord of the Block (5 days) and one day per other line; the changed line in the day hexagram.
  // Annual: line k rules months 2k-1 and 2k (from the 中氣, monthlyHex). All dates in TRUE SOLAR TIME.
  var DAY = 86400000;
  function dayMs(dt) { return Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()); }
  function fmtR(a, b) { var A = new Date(a), B = new Date(b); if (a === b) return fmtD(A);
    return A.getUTCMonth() === B.getUTCMonth() ? A.getUTCDate() + '–' + fmtD(B) : fmtD(A) + '–' + fmtD(B); }
  function msTST(Y, lon) {
    var ST_ = root.XKDGSolarTime;
    function bj2tst(dt) { if (!dt) return dt; var t = ST_.convert(dt.getTime() - 8 * 3600000, lon).tst; return new Date(Date.UTC(t.y, t.mo - 1, t.d, t.h, t.mi, t.s)); }
    return monthStarts(Y).map(function (m) { return { index: m.index, start: bj2tst(m.start), end: bj2tst(m.end) }; });
  }
  // ms = msTST(Y, lon): line k = months 2k-1 and 2k (the day of a 中氣 belongs to the month it opens)
  function annualPeriods(ms) {
    var span = {}, cap = {};
    for (var k = 1; k <= 6; k++) {
      var s = dayMs(ms[2 * k - 2].start), e = dayMs(ms[2 * k].start || ms[2 * k].end) - DAY;
      span[k] = fmtR(s, e); cap[k] = 'months ' + (2 * k - 1) + '–' + (2 * k) + ' · ' + fmtR(s, e);
    }
    return { span: span, cap: cap };
  }
  function monthPeriods(d0, startDay, endDay) { // 5 days per line from the day of the 中氣
    var span = {}, cap = {};
    for (var k = 0; d0 + k * 5 * DAY < endDay; k++) {
      var L = k % 6 + 1, s = Math.max(d0 + k * 5 * DAY, startDay), e = Math.min(d0 + (k + 1) * 5 * DAY, endDay) - DAY; if (e < s) continue;
      span[L] = span[L] ? span[L] + ', ' + fmtD(new Date(s)) : fmtR(s, e); cap[L] = (cap[L] ? cap[L] + ', ' : 'days ') + fmtR(s, e);
    }
    return { span: span, cap: cap };
  }
  function blockPeriods(lord, bS, startDay, endDay) {
    var s = Math.max(bS, startDay), e = Math.min(bS + 5 * DAY, endDay) - DAY, span = {}, cap = {};
    span[lord] = fmtR(s, e); cap[lord] = 'Lord of the Block · ' + fmtR(s, e);
    for (var j = 0; j < 5; j++) { var q = bS + j * DAY; if (q >= startDay && q < endDay) { var L = wrap6(lord + 1 + j); span[L] = fmtD(new Date(q)); cap[L] = 'day ' + fmtD(new Date(q)); } }
    return { span: span, cap: cap };
  }
  function dayPeriods(line, q) { var o = { span: {}, cap: {} }; o.span[line] = fmtD(new Date(q)); o.cap[line] = 'day ' + fmtD(new Date(q)); return o; }
  // Card in Edu's format (9/11/2026): title on top, branches left (hidden spirit too), relation initial and ages right,
  // active line in red, below person, branch, element and relation of the active line.
  function fmtCard(title, hx, ln, cy, me, extra) {
    return '<div style="border:1px solid #d1c4e9;border-radius:8px;padding:6px;flex:1 1 150px;min-width:0;">'
      + '<div style="font-size:12px;font-weight:600;color:#4527a0;text-align:center;">' + title + '</div>'
      + cycleHexSvg(hx, ln, cy, me) + (extra || '') + '</div>';
  }
  // `which` = 'XT' or 'HT', `kind` = 'mother' | 'hu' | 'opp' | 'inv': tap opens a popup explaining what it represents (Edu 11/11/2026)
  function small(title, hx, which, kind) {
    return '<div' + (which ? ' onclick="xkdgHLDerived(\'' + which + '\',\'' + kind + '\')" title="Tap: what this hexagram means"' : '') + ' style="display:flex;gap:6px;align-items:center;font-size:12px;' + (which ? 'cursor:pointer;' : '') + '">' + hexSvg(hx.lines, 0, 34)
      + '<div><span style="color:#777;">' + title + (which ? ' ⓘ' : '') + '</span><br><b>' + hx.n + '</b> ' + esc(hexName(hx.n)) + (qyTxt(hx.n) ? '<br><span style="font-size:11px;">' + qyTxt(hx.n) + '</span>' : '') + '</div></div>';
  }
  function derivedPopup(which, kind) {
    var ch = _chart; if (!ch || !ch.R) return;
    var R = ch.R, XT = which === 'XT', mother = XT ? R.xianTian : R.houTian.hex, cy = (XT ? R.cyclesXT : R.cyclesHT) || [];
    var hx = kind === 'mother' ? mother : kind === 'hu' ? (XT ? R.huXT : R.huHT) : kind === 'opp' ? (XT ? R.oppositeXT : R.oppositeHT) : (XT ? R.inverseXT : R.inverseHT);
    if (!hx) return;
    var y0 = R.input.o.year, from = cy.length ? cy[0].from : null, to = cy.length ? cy[cy.length - 1].to : null;
    var span = from ? ' (age ' + Math.min.apply(null, cy.map(function (c) { return c.from; })) + '–' + Math.max.apply(null, cy.map(function (c) { return c.to; })) + ', ' + (y0 + Math.min.apply(null, cy.map(function (c) { return c.from; })) - 1) + '–' + (y0 + Math.max.apply(null, cy.map(function (c) { return c.to; })) - 1) + ')' : '';
    var chartName = XT ? 'first chart (Xian Tian)' : 'second chart (Hou Tian)';
    var P = 'font-size:13px;line-height:1.6;color:#333;margin:6px 0;', t = '', title = '';
    function tri(tn) { return tn + ' (' + TRI_EL[tn] + ')'; }
    function ages(lines) { return cy.filter(function (c) { return lines.indexOf(c.line) >= 0; }).map(function (c) { return 'line ' + c.line + ': age ' + c.from + '–' + c.to + ' (' + (y0 + c.from - 1) + '–' + (y0 + c.to - 1) + ')'; }); }
    if (kind === 'mother' && XT) { title = 'Xian Tian · the first chart';
      t = '<div style="' + P + '">The hexagram you are born with: your nature, your talents and the way you start out in life.</div>'
        + '<div style="' + P + '">It rules the first part of life' + span + ', one line at a time. The moving line at birth (line ' + R.moving.line + ') colours the whole chart, and is strongest in its own cycle, the first one, which marks the person deeply.</div>'
        + '<div style="' + P + '">Trigrams: ' + tri(hx.upper) + ' above, ' + tri(hx.lower) + ' below.</div>'; }
    else if (kind === 'mother') { title = 'Hou Tian · the second chart';
      t = '<div style="' + P + '">What life builds on top of the first chart: the acquired side, what you become with experience.</div>'
        + '<div style="' + P + '">It rules the second part of life' + span + '. It comes from the Xian Tian: the moving line changes and the two trigrams swap places.</div>'
        + '<div style="' + P + '">Trigrams: ' + tri(hx.upper) + ' above, ' + tri(hx.lower) + ' below.</div>'; }
    else if (kind === 'hu') { title = 'Hu Gua · the hidden hexagram of the ' + chartName;
      var lo = ages([2, 3, 4]), up = ages([3, 4, 5]), all = ages([2, 3, 4, 5]);
      t = '<div style="' + P + '">The hexagram hidden inside ' + mother.n + ' ' + esc(hexName(mother.n)) + ': lines 2-3-4 make the lower trigram, lines 3-4-5 the upper one. It shows the inner side of the person and the unexpected events.</div>'
        + '<div style="' + P + '">Here: ' + tri(hx.lower) + ' inside below (lines 2-3-4), ' + tri(hx.upper) + ' inside above (lines 3-4-5).</div>'
        + '<div style="' + P + '">When the life line goes through lines 2 to 5 the person stays who he or she is, but gets what the Hu Gua brings (for example money, if its element is Wealth).</div>'
        + (all.length ? '<div style="' + P + '"><b>When it works:</b><br>' + all.join('<br>') + '</div>' : ''); }
    else { var opp = kind === 'opp', same = !opp && hx.n === mother.n;
      title = (opp ? 'Opposite' : 'Inverse') + ' of ' + mother.n + ' ' + esc(hexName(mother.n));
      t = opp ? '<div style="' + P + '">Every line flipped: yin becomes yang and yang becomes yin. It is the obstacle you meet face to face: clear, visible problems on the path of life.</div>'
        : '<div style="' + P + '">The hexagram turned upside down: line 1 becomes line 6. It is the hidden obstacle: problems that look harmless or come from where you do not expect them.</div>'
          + (same ? '<div style="' + P + '"><b>Here it is the same as the mother:</b> ' + mother.n + ' does not change when turned over, so there is no separate hidden obstacle.</div>' : '');
      if (!same) {
        var nowY = heluoYearOf(), yrs = [];
        for (var Y = nowY; Y < nowY + 30; Y++) { var a = annual(R, Y); if (!a.none && a.hex.n === hx.n) yrs.push(Y + ' (age ' + a.age + ')'); }
        t += '<div style="' + P + '">A year or a month with this hexagram is unfavourable: be careful then.</div>'
          + '<div style="' + P + '"><b>Next years with ' + hx.n + ' as annual hexagram:</b> ' + (yrs.length ? yrs.join(', ') : 'none in the next 30 years') + '.</div>';
      } }
    hlPop(title, '<div style="display:flex;gap:10px;align-items:center;margin:8px 0;">' + hexSvg(hx.lines, 0, 48) + '<div style="font-size:14px;"><b>' + hx.n + '</b> ' + esc(hexName(hx.n)) + '<br><span style="color:#777;font-size:12px;">' + hx.upper + ' over ' + hx.lower + '</span></div></div>'
      + t + hexText(hx.n));
  }
  function hlPop(title, body) {
    var ov = document.getElementById('hl-derived-ov');
    if (!ov) { ov = document.createElement('div'); ov.id = 'hl-derived-ov'; ov.style.cssText = 'position:fixed;inset:0;z-index:100010;background:rgba(20,8,30,.5);display:flex;align-items:center;justify-content:center;padding:16px;';
      ov.onclick = function (e) { if (e.target === ov) ov.remove(); }; document.body.appendChild(ov); }
    ov.innerHTML = '<div style="background:#fff;border-radius:12px;max-width:440px;width:100%;max-height:85vh;overflow:auto;padding:14px 16px;box-shadow:0 6px 24px rgba(0,0,0,.3);">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;"><b style="color:#4527a0;font-size:15px;">' + title + '</b><span onclick="document.getElementById(\'hl-derived-ov\').remove()" style="cursor:pointer;font-size:22px;color:#777;padding:0 4px;">×</span></div>'
      + body + '</div>';
  }
  // A year tapped in the natal reading (Edu 11/11): its annual hexagram drawn, the moved line and its text
  function yearPopup(Y) {
    var ch = _chart; if (!ch || !ch.R) return;
    var R = ch.R, a = annual(R, Y);
    if (a.none) { hlPop('Year ' + Y, '<div style="font-size:13px;">Age ' + a.age + ': outside the cycles.</div>'); return; }
    var per = a.period, isXT = a.periodHex === R.xianTian, me = personEl(a.periodHex, per.line), aPer = null;
    try { aPer = annualPeriods(msTST(Y, _hlLon)); } catch (e) {}
    var oi = oppInvTag(R, a.hex, isXT), P = 'font-size:13px;line-height:1.6;color:#333;margin:6px 0;';
    // Edu 11/11 (1972: 50 l5 Parent = "exceptional encounters"): one line on what the moved line brings to the person
    var ML = NJ() && NJ()[a.hex.n] && NJ()[a.hex.n].lines[a.moved - 1], rk = ML ? relOf(me, ML.el) : '';
    var BRINGS = { Resource: 'a Parent year: support, studies, documents and people who help you',
      Output: 'a Children year: creating, expressing yourself, teaching and giving',
      Wealth: 'a Wealth year: money and the things you own (for a man, also the partner)',
      'Officer / Ghost': 'a Ghost year: pressure, duties and challenges, to handle with care',
      Companion: 'a Brothers year: friends, partners and competition; money goes out easily' };
    var PL = R.input && NJ() && NJ()[a.periodHex.n] && NJ()[a.periodHex.n].lines[per.line - 1], yb = BRANCHES[((Y - 4) % 12 + 12) % 12];
    var shock = PL && BRANCHES[(BRANCHES.indexOf(PL.branch) + 6) % 12] === yb;
    var pvT = _sphT; _sphT = { y: yb };
    var brings = rk ? '<div style="font-size:13px;line-height:1.5;margin:6px 0;padding:6px 8px;background:#f3eefc;border-radius:6px;"><b>' + BRINGS[rk].charAt(0).toUpperCase() + BRINGS[rk].slice(1) + '.</b>'
      + (shock ? ' The year (' + yb + ') clashes the line of the period (' + PL.branch + '): a year of sudden turns, and the moved line tells which way it goes.' : '') + '</div>' : '';
    hlPop('Year ' + Y + ' · age ' + a.age,
      '<div style="' + P + '">' + (isXT ? 'Xian Tian' : 'Hou Tian') + ' ' + a.periodHex.n + ' ' + esc(hexName(a.periodHex.n)) + ', line ' + per.line + ' (age ' + per.from + '–' + per.to + '), year ' + a.k + ' of ' + a.len + ' · person ' + me + '</div>'
      + '<div style="font-size:14px;font-weight:600;color:#4527a0;margin-top:6px;">Annual ' + a.hex.n + ' ' + esc(hexName(a.hex.n)) + ' · moved line ' + a.moved + '</div>'
      + brings + cycleHexSvg(a.hex, a.moved, aPer, me)
      + (oi.length ? '<div style="font-size:12px;color:#b71c1c;margin-top:5px;">✗ Unauspicious: ' + oi.join(', ') + '</div>' : '')
      + sixAnnTag(a.hex.n, 12)
      + '<div style="font-size:12px;color:#555;margin-top:5px;">Changed from ' + a.periodHex.n + ': ' + (a.changed.length ? 'lines ' + a.changed.join(', ') : 'none') + '</div>'
      + lineBody(a.hex.n, a.moved, 'year', false, a.age) + sixSteps(a, me, Y, !!ch.male) + hexText(a.hex.n));
    _sphT = pvT;
  }
  // The year in six steps (Edu 23/11/2026: «nell'annuale ogni linea governa due mesi, ma non vedo … questa cosa sviluppata nella
  // predizione»): each line of the annual rules two months, line 1 from the Winter Solstice. Reading only, no score — on a test
  // of about seventy known events the text of the two-month line did not follow the outcome; only the relation gave a hint
  // (Children almost never on a bad event). Wording by Claude.
  function sixSteps(a, me, Y, male) {
    var L = NJ() && NJ()[a.hex.n] && NJ()[a.hex.n].lines, ms; if (!L) return '';
    try { ms = msTST(Y, _hlLon); } catch (e) { return ''; }
    var STEP = { Resource: ['Parent', '#6a1b9a', 'support, studies, documents and the people who help'], Output: ['Children', '#1565c0', 'creating, expressing, teaching; troubles loosen'],
      Wealth: ['Wealth', '#2e7d32', 'money and the things owned' + (male ? '; the partner' : '')], 'Officer / Ghost': ['Ghost', '#c62828', 'pressure, duties and challenges' + (male ? '' : '; the partner') + ': handle with care'],
      Companion: ['Brothers', '#6d4c41', 'friends, partners and competition; money goes out easily'] };
    var t = TX() && TX()[a.hex.n], now = Date.now(), out = '';
    try { for (var k = 1; k <= 6; k++) {
      var s0 = dayMs(ms[2 * k - 2].start), e0 = dayMs(ms[2 * k].start || ms[2 * k].end) - DAY, st = STEP[relOf(me, L[k - 1].el)]; if (!st) continue;
      var isNow = now >= s0 && now < e0 + DAY, tl = t && t.lines && t.lines[k];
      out += '<div style="border-left:3px solid ' + st[1] + ';padding:3px 8px;margin:4px 0;border-radius:3px;' + (isNow ? 'background:#fff8e1;' : '') + '">'
        + '<div style="font-size:12px;"><b>' + fmtR(s0, e0) + '</b> · line ' + k + ' ' + L[k - 1].branch + ' <b style="color:' + st[1] + ';">' + st[0] + '</b>'
        + (k === a.moved ? ' · <span style="color:#e65100;">★ the moved line: the heart of the year</span>' : '') + (isNow ? ' · <b>now</b>' : '') + '</div>'
        + '<div style="font-size:12px;color:#555;">' + esc(st[2].charAt(0).toUpperCase() + st[2].slice(1)) + '.</div>'
        + (tl ? '<div style="font-size:12px;color:#777;"><i>“' + esc(tl.statement) + '”</i></div>' : '') + '</div>';
    } } catch (e) { return ''; }
    return out ? '<div style="font-size:13px;font-weight:600;color:#4527a0;margin-top:10px;">The year in six steps · each line rules two months</div>' + out : '';
  }
  root.xkdgHLDerived = derivedPopup;
  root.xkdgHLYearPop = yearPopup;
  function miniHex(lines) {
    var s = '<svg width="26" height="25" viewBox="0 0 26 25" style="display:block;">';
    for (var i = 0; i < 6; i++) { var y = (5 - i) * 4.4;
      s += lines[i] ? '<rect x="1" y="' + y + '" width="24" height="3" fill="#222"/>' : '<rect x="1" y="' + y + '" width="10.5" height="3" fill="#222"/><rect x="14.5" y="' + y + '" width="10.5" height="3" fill="#222"/>'; }
    return s + '</svg>';
  }
  function yn(b) { return b ? '<span style="color:#1b5e20;">yes</span>' : '<span style="color:#b71c1c;">no</span>'; }

  function savedPeople() {
    var all = {}; try { all = root.xkdgPersonsAll() || {}; } catch (e) {}
    return Object.keys(all).filter(function (k) { var p = all[k]; return p && p.date && p.time && (p.depth || 4) >= 4; }).sort().map(function (k) { return { name: k, rec: all[k] }; });
  }
  function genderGet(n) { try { return root.xkdgGenderGet ? root.xkdgGenderGet(n) : ''; } catch (e) { return ''; } }
  function genderSet(n, v) {
    try { var o = JSON.parse(localStorage.getItem('xkdg_person_gender') || '{}') || {}; if (v) o[n] = v; else delete o[n]; localStorage.setItem('xkdg_person_gender', JSON.stringify(o)); } catch (e) {}
  }

  function open() {
    var ov = $('hl-overlay');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'hl-overlay';
      ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(20,8,30,.55);display:flex;align-items:flex-start;justify-content:center;padding:20px;overflow:auto;';
      ov.addEventListener('click', function (e) { if (e.target === ov) ov.style.display = 'none'; });
      var F = 'padding:6px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;', L = 'font-size:11px;color:#666;display:block;margin-bottom:2px;';
      var TB = 'padding:6px 12px;border:none;border-radius:6px 6px 0 0;font-size:13px;cursor:pointer;background:#f3eefc;color:#4527a0;';
      ov.innerHTML = '<div style="background:#fff;border-radius:12px;max-width:720px;width:100%;padding:16px;box-shadow:0 12px 44px rgba(0,0,0,.32);">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><div style="font-size:16px;font-weight:bold;color:#5e35b1;">☯ He Luo Li Shu 河洛理數</div>'
        + '<button onclick="document.getElementById(\'hl-overlay\').style.display=\'none\'" style="background:none;border:none;font-size:20px;cursor:pointer;color:#888;line-height:1;">✕</button></div>'
        + '<div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:8px;">'
        + '<div><label style="' + L + '">Person</label><select id="hl-p" onchange="xkdgHLPerson()" style="' + F + 'max-width:170px;"></select></div>'
        + '<div><label style="' + L + '">Gender</label><select id="hl-g" onchange="xkdgHLGender()" style="' + F + '"><option value="">—</option><option value="M">Man</option><option value="F">Woman</option></select></div>'
        + '<label title="Show the XKDG numbers of every hexagram: Qi (element) and Yun (period)" style="font-size:12px;color:#4527a0;display:flex;align-items:center;gap:5px;padding:6px 0;cursor:pointer;"><input type="checkbox" id="hl-qy" onchange="xkdgHLQiYun(this.checked)"' + (qyOn() ? ' checked' : '') + '> Qi · Yun</label>'
        + '<div><label style="' + L + '">Sphere</label><select id="hl-sph" title="Read every active line for one sphere of life" onchange="xkdgHLSphere(this.value)" style="' + F + '">' + sphOpts() + '</select></div><span id="hl-sph-var">' + sphVarSel() + '</span>'
        + '</div><div style="display:flex;gap:4px;border-bottom:2px solid #d1c4e9;margin:4px 0 8px;">'
        + '<button id="hl-tab-chart" onclick="xkdgHLTab(\'chart\')" style="' + TB + '">Chart &amp; reading</button>'
        + '<button id="hl-tab-ds" onclick="xkdgHLTab(\'ds\')" style="' + TB + '">Date Selection</button>'
        + '<button id="hl-tab-fam" onclick="xkdgHLTab(\'fam\')" style="' + TB + '">Famous</button></div>'
        + '<div id="hl-fam-bar" style="display:none;"></div>'
        + '<div id="hl-out"></div><div id="hl-ds" style="display:none;"></div><div id="hl-fam" style="display:none;"></div>'
        + '<div style="font-size:10px;color:#999;margin-top:10px;line-height:1.5;">Year pillar from the Winter Solstice; month, day and hour in true solar time at the birth place. Texts: He Luo Li Shu translations by Edu (64 hexagrams and 384 lines).</div></div>';
      document.body.appendChild(ov);
    }
    var list = savedPeople(), sel = $('hl-p'), cur = sel.value;
    var mainA = (($('person-name') || {}).value || '').trim(), hasMainA = !!(($('person-date') || {}).value && ($('person-time') || {}).value);
    sel.innerHTML = (hasMainA ? '<option value="__A">Person A' + (mainA ? ' · ' + esc(mainA) : '') + '</option>' : '<option value="">—</option>')
      + list.map(function (x) { return '<option value="' + esc(x.name) + '">' + esc(x.name) + '</option>'; }).join('');
    if (cur) { sel.value = cur; if (sel.selectedIndex < 0) sel.selectedIndex = 0; }
    ov.style.display = 'flex';
    loadTexts(); loadNajia(); loadDS();
    tabStyle();
    xkdgHLPerson();
  }
  function current() {
    if (_fam) return { name: _fam.n, date: _fam.d, time: _fam.t, lon: _fam.lon, utc: _fam.utc, dst: !!_fam.dst, famous: true };
    var v = $('hl-p').value;
    if (!v) return null;
    if (v === '__A') {
      var nm = (($('person-name') || {}).value || '').trim(), date = $('person-date').value, time = $('person-time').value;
      var g = null; try { g = root._personBirthGeo('A'); } catch (e) {}
      var lon0 = parseFloat(($('longitude') || {}).value), utc0 = parseFloat(($('utc-offset') || {}).value) || 0;
      return { name: nm || 'Person A', date: date, time: time, lon: g ? g.lon : lon0, utc: g ? g.utc : utc0, dst: !!(g && g.dst) };
    }
    var x = savedPeople().filter(function (q) { return q.name === v; })[0]; if (!x) return null;
    var r = x.rec, lon1 = parseFloat(($('longitude') || {}).value), utc1 = parseFloat(($('utc-offset') || {}).value) || 0;
    return { name: v, date: r.date, time: r.time, lon: isFinite(r.birthLon) ? r.birthLon : lon1, utc: isFinite(r.birthUtc) ? r.birthUtc : utc1, dst: !!r.birthDst, noGeo: !isFinite(r.birthLon) };
  }
  root.xkdgHLPerson = function () { _fam = null; _nowT = null; famBar(); var c = current(); $('hl-g').value = c ? genderGet(c.name) : ''; render(); };
  root.xkdgHLGender = function () { if (_fam) { $('hl-g').value = _fam.s; return; } var c = current(); if (c) genderSet(c.name, $('hl-g').value); render(); };

  function compute(c, male) {
    var d = String(c.date).split('-').map(Number), t = String(c.time || '12:00').split(':').map(Number);
    if (!isFinite(c.lon)) return null;
    var P = root.XKDGSolarTime.pillarsFromCivil(d[0], d[1], d[2], t[0] || 0, t[1] || 0, 0, c.lon, -((c.utc || 0) * 60 + (c.dst ? 60 : 0)));
    return P ? fromPillars(P, male) : null;
  }
  // Hexagram with ONE line in red: start age on the left, end age on the right of that line.
  // Cycle drawing (Edu, 9/11/2026): hexagram with the active line in red; left the Na Jia branch (and the hidden
  // spirit, if any), right the relation initial calculated on the PERSON (not the palace) and the age span of each line;
  // below: branch, element and relation of the active line.
  function personEl(hx, line) { // HLLS rule: one-element hexagram = that element; two elements = trigram of the line
    var u = TRI_EL[hx.upper], l = TRI_EL[hx.lower];
    return u === l ? u : (line <= 3 ? l : u);
  }
  function relL(me, el) { // B C W G P of element `el` for the person `me`
    return me === el ? 'B' : GEN_[me] === el ? 'C' : CTL_[me] === el ? 'W' : GEN_[el] === me ? 'P' : 'G';
  }
  function cycleHexSvg(hx, ln, cy, meOv) { // meOv: person of the period (annual, monthly, block, day hexagrams)
    var d = NJ() && NJ()[hx.n], me = meOv || personEl(hx, ln), lines = hx.lines;
    var qy = qyOn() && qiYun(hx.n), W = 300, bx = 92, bw = 96, lh = 9, gap = 9, top = qy ? 26 : 8, H = top + 6 * lh + 5 * gap + (d ? (ln ? 44 : 10) : 8);
    var F = ' font-family="system-ui"', s = '<svg width="100%" viewBox="0 0 ' + W + ' ' + H + '" style="display:block;margin:6px auto;max-width:' + W + 'px;">';
    // cy: the cycles (ages of each line) or { span: {line: label}, cap: {line: period} } for annual, monthly, block, day
    var span = {}, cap = '';
    if (qy) s += '<text x="' + (W / 2) + '" y="15" text-anchor="middle" font-size="12"' + F + ' fill="#555">Qi <tspan font-weight="700" fill="#c62828">' + qy[0] + '</tspan> · Yun <tspan font-weight="700" fill="#1565c0">' + qy[1] + '</tspan></text>';
    if (Array.isArray(cy)) cy.forEach(function (c) { span[c.line] = c.from + '–' + c.to; if (c.line === ln) cap = 'age ' + c.from + '–' + c.to; });
    else if (cy) { span = cy.span || {}; cap = (cy.cap && cy.cap[ln]) || ''; }
    for (var i = 0; i < 6; i++) {
      var y = top + (5 - i) * (lh + gap), red = (i + 1 === ln), col = red ? '#c62828' : '#222', ty = y + lh - 0.5;
      if (lines[i]) s += '<rect x="' + bx + '" y="' + y + '" width="' + bw + '" height="' + lh + '" fill="' + col + '"/>';
      else s += '<rect x="' + bx + '" y="' + y + '" width="' + (bw * 0.43) + '" height="' + lh + '" fill="' + col + '"/><rect x="' + (bx + bw * 0.57) + '" y="' + y + '" width="' + (bw * 0.43) + '" height="' + lh + '" fill="' + col + '"/>';
      if (d) {
        var L = d.lines[i], fs = L.fushen ? '<tspan font-size="10" fill="#777">' + relL(me, L.fushen.el) + ' ' + L.fushen.branch + '</tspan> ' : '';
        s += '<text x="' + (bx - 8) + '" y="' + ty + '" text-anchor="end" font-size="13"' + F + ' fill="' + col + '">' + fs + L.branch + '</text>'
           + '<text x="' + (bx + bw + 8) + '" y="' + ty + '" font-size="13" font-weight="700"' + F + ' fill="' + col + '">' + relL(me, L.el)
           + (span[i + 1] ? ' <tspan font-size="10" font-weight="400">' + span[i + 1] + '</tspan>' : '') + '</text>';
      }
    }
    if (d && ln) {
      var A = d.lines[ln - 1];
      s += '<text x="' + (W / 2) + '" y="' + (H - 24) + '" text-anchor="middle" font-size="12" font-weight="600"' + F + ' fill="#c62828">Line ' + ln + ': ' + A.branch + ' ' + A.el + ' · person ' + me + '</text>'
         + '<text x="' + (W / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11"' + F + ' fill="#555">' + REL[relL(me, A.el)] + (cap ? ' · ' + esc(cap) : '') + '</text>';
    }
    return s + '</svg>' + (ln ? sphereHtml(hx, ln, me) : '');
  }
  var _cyc = {}, _cycN = 0;
  root.xkdgHLCycle = function (id) {
    var el = $(id); if (!el) return;
    el.style.display = el.style.display === 'none' ? 'table-row' : 'none';
  };
  // ── Texts (session 43): Edu's "He Luo Li Shu - The 64 Hexagrams and Age Readings" (heluo-texts.js,
  // loaded on first open, ~300 KB) ───────────────────────────────────────
  var _txtLoading = false;
  function TX() { return root.XKDG_HELUO_TEXTS || null; }
  function loadTexts() {
    if (TX() || _txtLoading) return; _txtLoading = true;
    try { var sa = document.createElement('script'); sa.src = 'heluo-texts-age.js'; document.head.appendChild(sa); } catch (e) {}
    var sc = document.createElement('script'); sc.src = 'heluo-texts.js';
    sc.onload = function () { try { if ($('hl-overlay') && $('hl-overlay').style.display !== 'none') render(); } catch (e) {} };
    sc.onerror = function () { _txtLoading = false; };
    document.head.appendChild(sc);
  }
  // Na Jia (heluo-najia.js, session 47): branch, element, six relations, Shi/Ying and hidden spirit of every line.
  var _njLoading = false;
  function NJ() { return root.HeluoNaJia || null; }
  function loadNajia() {
    if (NJ() || _njLoading) return; _njLoading = true;
    var sc = document.createElement('script'); sc.src = 'heluo-najia.js';
    sc.onload = function () { try { if ($('hl-overlay') && $('hl-overlay').style.display !== 'none') render(); } catch (e) {} };
    sc.onerror = function () { _njLoading = false; };
    document.head.appendChild(sc);
  }
  // Date Selection + cycle reading (heluo-ds.js with its text scores heluo-scores.js, 10/11/2026)
  var _dsLoading = false, _tab = 'chart', _chart = null;
  // «Famous» tab (Edu, 18/12/2026): birth charts of well-known people, in alphabetical order, next to Date Selection.
  // Choosing one shows HIS chart in «Chart & reading» (and in Date Selection); the saved people are not touched.
  var _fam = null, _famLoading = false, _famQ = '';
  function loadFamous() {
    if (root.XKDG_HELUO_FAMOUS || _famLoading) return; _famLoading = true;
    var sc = document.createElement('script'); sc.src = 'heluo-famous.js';
    sc.onload = function () { try { renderFam(); } catch (e) {} };
    sc.onerror = function () { _famLoading = false; var b = $('hl-fam'); if (b) b.innerHTML = '<div style="font-size:12px;color:#c0392b;">The list could not be loaded (offline?). Try again later.</div>'; };
    document.head.appendChild(sc);
  }
  function famBar() {
    var b = $('hl-fam-bar'), p = $('hl-p'), g = $('hl-g'); if (!b) return;
    if (p) p.disabled = !!_fam; if (g) g.disabled = !!_fam;
    if (!_fam) { b.style.display = 'none'; b.innerHTML = ''; return; }
    b.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:#fff8e1;border:1px solid #ffe082;border-radius:6px;padding:6px 8px;margin-bottom:8px;font-size:12px;color:#5d4037;';
    b.innerHTML = '<span>★ <b>' + esc(_fam.n) + '</b> · ' + esc(_fam.c) + ' · born ' + esc(_fam.d) + ' ' + esc(_fam.t) + (_fam.dst ? ' (summer time)' : '') + ', ' + esc(_fam.p) + (_fam.note ? ' <span style="color:#8d6e63;">(' + esc(_fam.note) + ')</span>' : '') + '</span>'
      + '<button onclick="xkdgHLFamousBack()" style="padding:4px 10px;border:1px solid #b39ddb;border-radius:5px;background:#fff;color:#4527a0;font-size:12px;cursor:pointer;">↩ Back to my chart</button>';
  }
  function renderFam() {
    var box = $('hl-fam'); if (!box || _tab !== 'fam') return;
    var A = root.XKDG_HELUO_FAMOUS;
    if (!A) { box.innerHTML = '<div style="font-size:12px;color:#999;">Loading…</div>'; loadFamous(); return; }
    if (!$('hl-fam-q')) {
      box.innerHTML = '<input id="hl-fam-q" type="search" placeholder="Search a name or a category…" oninput="xkdgHLFamousFind(this.value)" style="width:100%;box-sizing:border-box;padding:7px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;margin-bottom:6px;">'
        + '<div id="hl-fam-list"></div>';
      $('hl-fam-q').value = _famQ;
    }
    var q = _famQ.trim().toLowerCase(), last = '', n = 0, h = '';
    A.forEach(function (x, i) {
      if (q && (x.n + ' ' + x.k + ' ' + x.c).toLowerCase().indexOf(q) < 0) return;
      var L = x.k.charAt(0).toUpperCase(); n++;
      if (L !== last) { last = L; h += '<div style="font-size:11px;font-weight:700;color:#5e35b1;background:#f3eefc;padding:2px 8px;margin-top:4px;border-radius:4px;">' + L + '</div>'; }
      var on = _fam === x;
      h += '<div onclick="xkdgHLFamous(' + i + ')" style="display:flex;justify-content:space-between;gap:8px;padding:7px 8px;border-bottom:1px solid #eee;cursor:pointer;font-size:13px;' + (on ? 'background:#fff8e1;' : '') + '">'
        + '<span><b>' + esc(x.k.split(',')[0]) + '</b>' + (x.n !== x.k ? ' <span style="color:#555;">· ' + esc(x.n) + '</span>' : '') + '</span>'
        + '<span style="font-size:11px;color:#888;text-align:right;white-space:nowrap;">' + x.d.slice(0, 4).replace(/^0+/, '') + ' · ' + esc(x.c) + '</span></div>';
    });
    $('hl-fam-list').innerHTML = '<div style="font-size:11px;color:#888;margin-bottom:2px;">' + n + ' of ' + A.length + ' · tap a name to open the chart</div>' + (h || '<div style="font-size:12px;color:#888;padding:8px;">No name found.</div>');
  }
  root.xkdgHLFamousFind = function (v) { _famQ = String(v || ''); try { renderFam(); } catch (e) {} };
  root.xkdgHLFamous = function (i) {
    var x = (root.XKDG_HELUO_FAMOUS || [])[i]; if (!x) return;
    _fam = x; _nowT = null; $('hl-g').value = x.s; famBar(); root.xkdgHLTab('chart');
    try { var ov = $('hl-overlay'); if (ov) ov.scrollTop = 0; } catch (e) {}
  };
  root.xkdgHLFamousBack = function () { root.xkdgHLPerson(); };
  function loadDS() {
    if ((root.XKDGHeluoDS && root.XKDG_HELUO_SCORES && root.XKDGHeluoNatal && root.XKDG_HELUO_READINGS) || _dsLoading) return; _dsLoading = true;
    // + natal reading with analysis (heluo-natal.js) and its strong/weak line readings (heluo-readings.js), 11/11/2026
    var F = ['heluo-scores.js', 'heluo-ds.js', 'heluo-readings.js', 'heluo-natal.js'];
    var n = 0, done = function () { if (++n < F.length) return; try { if ($('hl-overlay') && $('hl-overlay').style.display !== 'none') render(); } catch (e) {} };
    F.forEach(function (f) {
      var sc = document.createElement('script'); sc.src = f; sc.onload = done; sc.onerror = function () { _dsLoading = false; }; document.head.appendChild(sc);
    });
  }
  function tabStyle() {
    ['chart', 'ds', 'fam'].forEach(function (t) { var b = $('hl-tab-' + t); if (b) { b.style.background = t === _tab ? '#5e35b1' : '#f3eefc'; b.style.color = t === _tab ? '#fff' : '#4527a0'; } });
    if ($('hl-out')) $('hl-out').style.display = _tab === 'chart' ? '' : 'none';
    if ($('hl-ds')) $('hl-ds').style.display = _tab === 'ds' ? '' : 'none';
    if ($('hl-fam')) $('hl-fam').style.display = _tab === 'fam' ? '' : 'none';
  }
  // If drawing a tab fails, say so in the tab instead of doing nothing (Edu 4/12/2026: «Date Selection non è cliccabile»).
  root.xkdgHLTab = function (t) {
    _tab = t; tabStyle();
    try { render(); } catch (e) {
      try { var bx = $(t === 'ds' ? 'hl-ds' : t === 'fam' ? 'hl-fam' : 'hl-out'); if (bx) bx.innerHTML = '<div style="color:#c0392b;font-size:12px;line-height:1.5;">This tab could not be drawn: ' + esc(String(e && e.message || e)) + '<br><span style="color:#888;">Close and reopen the app; if it stays, send this line to Claude.</span></div>'; } catch (e2) {}
    }
  };
  // Opened from the XKDG Date Selection (Edu, 11/11/2026: A and B inside XKDG). o.tab = 'chart' (natal reading) or 'ds';
  // o.ds = { purpose, from, to } (ISO dates) pre-fills the He Luo Date Selection and runs it, for the same days as the XKDG scan.
  var _dsPreset = null;
  root.openHeluoLishuFor = function (o) {
    o = o || {}; _dsPreset = o.ds || null; _tab = o.tab === 'ds' ? 'ds' : 'chart'; _fam = null;
    open();
    var sel = $('hl-p'); if (sel && sel.querySelector('option[value="__A"]') && sel.value !== '__A') { sel.value = '__A'; root.xkdgHLPerson(); }
    tabStyle(); render();
  };
  function renderDS() {
    var box = $('hl-ds'); if (!box || _tab !== 'ds') return;
    if (!root.XKDGHeluoDS || !root.XKDG_HELUO_SCORES || !NJ()) { box.innerHTML = '<div style="font-size:12px;color:#999;">Loading…</div>'; return; }
    if (_dsPreset && root.xkdgHLDSPreset) { root.xkdgHLDSPreset(_dsPreset); _dsPreset = null; }
    try { root.XKDGHeluoDS.render(box, _chart); }
    catch (e) { box.innerHTML = '<div style="color:#c0392b;font-size:12px;line-height:1.5;">The Date Selection could not be drawn: ' + esc(String(e && e.message || e)) + '<br><span style="color:#888;">Close and reopen the app; if it stays, send this line to Claude.</span></div>'; }
  }
  var REL = { B: 'Brothers', C: 'Children', W: 'Wealth', G: 'Ghost', P: 'Parent' };
  var REL_CN = { B: '兄弟', C: '子孫', W: '妻財', G: '官鬼', P: '父母' };
  var EL_CN = { Wood: '木', Fire: '火', Earth: '土', Metal: '金', Water: '水' };
  // Six lines of a hexagram (top to bottom): Na Jia branch, relation, Shi/Ying; tap a line for its text.
  // Relations are calculated on the person's element (Edu, 9/11/2026); the palace relation stays in small grey when it differs.
  function linesTable(hx, mv, label, me) {
    var d = NJ() && NJ()[hx.n];
    if (!d) return NJ() ? '' : '<div style="font-size:11px;color:#999;margin-top:5px;">Loading lines…</div>';
    var TD = 'padding:3px 5px;', h = '<details style="margin-top:6px;"><summary style="cursor:pointer;font-size:12px;color:#4527a0;font-weight:600;">☰ ' + (label || 'Six lines · branch and relations') + '</summary>'
      + '<div style="font-size:11px;color:#555;margin:4px 0;">' + (me ? 'Relations on the person: <b>' + EL_CN[me] + ' ' + me + '</b> · ' : '') + 'Palace ' + d.palaceCn + ' ' + d.palace + ' (' + EL_CN[d.palaceEl] + ' ' + d.palaceEl + ') · Shi line ' + d.shi + ' · Ying line ' + d.ying + ' · tap a line for its text</div>'
      + '<table style="border-collapse:collapse;font-size:12px;width:100%;">';
    for (var i = 5; i >= 0; i--) {
      var L = d.lines[i], l = i + 1, id = 'hl-ln-' + (++_cycN), sy = l === d.shi ? 'Shi 世' : l === d.ying ? 'Ying 應' : '';
      var r = me ? relL(me, L.el) : L.rel, fr = L.fushen ? (me ? relL(me, L.fushen.el) : L.fushen.rel) : null;
      h += '<tr onclick="xkdgHLCycle(\'' + id + '\')" style="cursor:pointer;border-top:1px solid #eee;' + (l === mv ? 'background:#ffebee;' : '') + '">'
        + '<td style="' + TD + 'white-space:nowrap;">' + l + (l === mv ? ' <span style="color:#c62828;">●</span>' : '') + '</td>'
        + '<td style="' + TD + '">' + miniLine(L.yang) + '</td>'
        + '<td style="' + TD + 'white-space:nowrap;"><b>' + L.branch + '</b> ' + EL_CN[L.el] + ' ' + L.el + '</td>'
        + '<td style="' + TD + '">' + REL_CN[r] + ' ' + REL[r] + (me && r !== L.rel ? '<div style="font-size:10px;color:#999;">palace: ' + L.relCn + ' ' + REL[L.rel] + '</div>' : '')
        + (L.fushen ? '<div style="font-size:10px;color:#777;">hidden ' + L.fushen.branch + ' ' + EL_CN[L.fushen.el] + ' ' + REL_CN[fr] + ' ' + REL[fr] + '</div>' : '') + '</td>'
        + '<td style="' + TD + 'color:#6a1b9a;white-space:nowrap;">' + sy + '</td></tr>'
        + '<tr id="' + id + '" style="display:none;"><td colspan="5" style="padding:2px 6px 8px;">' + (lineBody(hx.n, l, true) || '') + '</td></tr>';
    }
    return h + '</table></details>';
  }
  function najiaLine(n, l, me) { // one-line Na Jia summary of line l of hexagram n (relations on the person when given)
    var d = NJ() && NJ()[n], L = d && d.lines[l - 1]; if (!L) return '';
    var r = me ? relL(me, L.el) : L.rel, fr = L.fushen ? (me ? relL(me, L.fushen.el) : L.fushen.rel) : null;
    return '<div style="font-size:11px;color:#6a1b9a;margin:3px 0;">Line ' + l + ': <b>' + L.branch + '</b> ' + EL_CN[L.el] + ' ' + L.el + ' · ' + REL_CN[r] + ' ' + REL[r] + (me ? ' (person ' + me + ')' : '')
      + (l === d.shi ? ' · Shi 世' : l === d.ying ? ' · Ying 應' : '') + (L.fushen ? ' · hidden ' + L.fushen.branch + ' ' + REL_CN[fr] + ' ' + REL[fr] : '') + '</div>';
  }
  function miniLine(yang) {
    return '<svg width="26" height="6" viewBox="0 0 26 6" style="display:block;">' + (yang ? '<rect x="1" y="1" width="24" height="4" fill="#222"/>'
      : '<rect x="1" y="1" width="10.5" height="4" fill="#222"/><rect x="14.5" y="1" width="10.5" height="4" fill="#222"/>') + '</svg>';
  }
  var P_ = 'font-size:12px;color:#333;line-height:1.55;margin:4px 0;';
  function hexText(n, label) {
    var t = TX() && TX()[n];
    if (!t) return TX() ? '' : '<div style="font-size:11px;color:#999;margin-top:5px;">Loading texts…</div>';
    return '<details style="margin-top:6px;"><summary style="cursor:pointer;font-size:12px;color:#4527a0;font-weight:600;">📖 ' + (label || (n + ' ' + esc(t.title))) + '</summary>'
      + '<div style="' + P_ + '"><b>' + n + ' ' + esc(t.title) + '</b></div>'
      + '<div style="' + P_ + '"><b>Judgment:</b> <i>' + esc(t.judgment) + '</i></div>'
      + '<div style="' + P_ + '"><b>He Luo poem:</b> ' + esc(t.poem) + '</div>'
      + '<div style="' + P_ + '"><b>Meaning in destiny:</b> ' + esc(t.destiny) + '</div></details>';
  }
  // Edu 12/11: the readings are written for the 6/9 years of a cycle; for a time hexagram they speak of this year, month or day
  function timeReading(s, u) {
    if (!s || !u) return s;
    var N = '(?:6|9|six|nine)', cap = function (m, r) { return /^[A-Z]/.test(m) ? r.charAt(0).toUpperCase() + r.slice(1) : r; };
    return s
      .replace(new RegExp('\\bGoverning the final ' + N + ' years of the cycle,\\s*', 'g'), (u === 'day' ? 'On' : 'In') + ' this ' + u + ', at the close of the cycle, ')
      .replace(new RegExp('\\bthe final ' + N + ' years of (the (?:\\w+ )?cycle) (warn|mark|highlight|bring|place|advise)\\b', 'gi'), function (m, c, v) { return cap(m, 'this ' + u + ', at the close of ' + c + ', ' + v + 's'); })
      .replace(new RegExp('\\bthe final ' + N + ' years (warn|mark|highlight|bring|place|advise)\\b', 'gi'), function (m, v) { return cap(m, 'this ' + u + ' ' + v + 's'); })
      .replace(new RegExp('\\b(?:these|the) final ' + N + ' years of\\b', 'gi'), function (m) { return cap(m, 'this ' + u + ', at the close of'); })
      .replace(new RegExp('\\b(?:these|the) final ' + N + ' years\\b', 'gi'), function (m) { return cap(m, 'this ' + u); })
      .replace(new RegExp('\\b(?:these|the|those) ' + N + ' years (bring|are)\\b', 'gi'), function (m, v) { return cap(m, 'this ' + u + ' ' + (v === 'are' ? 'is' : 'brings')); })
    .replace(new RegExp('\\b(?:these|the|those) ' + N + ' years\\b', 'gi'), function (m) { return cap(m, 'this ' + u); })
      .replace(/\bthese years bring\b/gi, function (m) { return cap(m, 'this ' + u + ' brings'); })
      .replace(/\bthese years\b/gi, function (m) { return cap(m, 'this ' + u); })
      .replace(/\ban ideal decade\b/gi, 'an ideal ' + u)
      .replace(new RegExp('\\bGoverning this ' + u + ',', 'g'), (u === 'day' ? 'On' : 'In') + ' this ' + u + ',')
      .replace(new RegExp('\\b(Over|In) this day\\b', 'g'), function (m, w) { return w === 'In' ? 'On this day' : 'During this day'; })
      .replace(/\bover this day\b/g, 'during this day')
      .replace(new RegExp('\\b' + N + '-year periods\\b', 'gi'), u + 's')
      .replace(new RegExp('\\b' + N + '-year period\\b', 'gi'), u)
      .replace(new RegExp('\\b' + N + '-year\\s+', 'gi'), '')
      .replace(new RegExp('\\b' + N + ' years\\b', 'gi'), 'this ' + u)
      .replace(new RegExp('^(?:Over|During|In|On) this ' + u + ','), 'This ' + u + ',');
  }
  // noReading: true = no reading; 'year' | 'month' | 'day' = reading of a time hexagram, worded for that span
  // fold: poem and reading closed, open with a tap (planner and day window on the phone — Edu 12/11/2026)
  // age (Edu 18/11/2026): the reading follows the age of life — childhood (to 12), youth (13–19), later life (72+) from heluo-texts-age.js;
  // under 20 the adult reading is never shown (if the age text is missing: no reading). No age given: last age set by readAge().
  var _rdAge = null;
  function readAge(a) { _rdAge = isFinite(a) ? +a : null; }
  function ageReading(n, l, L, age) {
    var A = root.XKDG_HELUO_TEXTS_AGE, v = A && A[n] && A[n][l];
    if (age == null) age = _rdAge; if (age == null || !isFinite(age)) return L.reading;
    if (age >= 72) return (v && v.s) || L.reading; // later life (Edu: from 72, moderate); missing → adult reading
    if (age >= 20) return L.reading;
    return (v && (age <= 12 ? v.c : v.t)) || '';
  }
  function lineBody(n, l, noReading, fold, age) {
    var unit = typeof noReading === 'string' ? noReading : null; if (unit) noReading = false;
    var t = TX() && TX()[n], L = t && t.lines && t.lines[l];
    if (!L) return TX() ? '' : '<div style="font-size:11px;color:#999;">Loading texts…</div>';
    var rd = noReading ? '' : ageReading(n, l, L, age);
    var more = (L.poem ? '<div style="' + P_ + '">' + esc(L.poem) + '</div>' : '')
      + (rd ? '<div style="' + P_ + '"><b>Reading for this ' + (unit || 'age') + ':</b> ' + esc(timeReading(rd, unit)) + '</div>' : '');
    if (fold && more) more = '<details onclick="event.stopPropagation()" style="margin:2px 0 4px;"><summary style="cursor:pointer;font-size:12px;color:#4527a0;font-weight:600;">📖 ' + (rd ? 'Reading for this ' + (unit || 'age') : 'Poem') + '</summary>' + more + '</details>';
    return '<div style="' + P_ + '"><b>' + n + ' · line ' + l + ' · ' + esc(L.label) + '</b></div>'
      + '<div style="' + P_ + '"><i>' + esc(L.statement) + '</i></div>' + more;
  }
  function lineText(n, l, label, noReading, age) {
    var b = lineBody(n, l, noReading, false, age); if (!b) return '';
    return '<details style="margin-top:6px;"><summary style="cursor:pointer;font-size:12px;color:#4527a0;font-weight:600;">📖 ' + label + '</summary>' + b + '</details>';
  }
  function cycleTable(title, cy, y0, nowAge, hx) {
    var TD = 'padding:4px 6px;';
    var h = '<div style="font-size:12px;font-weight:600;color:#4527a0;margin:8px 0 3px;">' + title + '</div><table style="border-collapse:collapse;font-size:12px;width:100%;">'
      + '<tr style="color:#777;text-align:left;"><th style="' + TD + '">Line</th><th style="' + TD + '"></th><th style="' + TD + '">Age</th><th style="' + TD + '">Years (Winter Solstice → Winter Solstice)</th></tr>';
    cy.forEach(function (c) {
      var on = nowAge >= c.from && nowAge <= c.to, id = 'hl-cy-' + (++_cycN);
      h += '<tr onclick="xkdgHLCycle(\'' + id + '\')" style="cursor:pointer;' + (on ? 'background:#fff3e0;font-weight:600;' : '') + 'border-top:2px solid #b39ddb;"><td style="' + TD + '">' + c.line + '</td><td style="' + TD + '">' + (c.yang ? 'yang · 9' : 'yin · 6') + '</td>'
        + '<td style="' + TD + '">' + c.from + '–' + c.to + '</td><td style="' + TD + '">Dec ' + (y0 + c.from - 2) + ' → Dec ' + (y0 + c.to - 1) + (on ? ' ◀ now' : '') + '</td></tr>'
        + '<tr id="' + id + '" style="display:none;"><td colspan="4" style="padding:2px 6px 8px;">' + cycleHexSvg(hx, c.line, cy)
        + '<div style="text-align:center;font-size:11px;color:#555;">' + hx.n + ' ' + esc(hexName(hx.n)) + ' · line ' + c.line + ' · age ' + c.from + '–' + c.to + '</div>' + lineBody(hx.n, c.line, false, false, (c.from + c.to) / 2) + '</td></tr>';
    });
    return h + '</table>';
  }
  // Annual + monthly section (phase 2). _hlY = Heluo year shown (null = the current one).
  var _hlY = null, _hlLon = NaN; // _hlLon: longitude of the person shown (fallback when there is no GPS)
  root.xkdgHLYear = function (d) { _hlY = d === 0 ? null : (_hlY || heluoYearOf()) + d; render(); };
  function fmtD(dt) { return dt.getUTCDate() + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][dt.getUTCMonth()]; }
  function annualSection(R) { var pv = _sphT; try { return annualSection_(R); } finally { _sphT = pv; } }
  function annualSection_(R) {
    var Y = _hlY || heluoYearOf(), a = annual(R, Y), B = 'padding:3px 9px;border:1px solid #b39ddb;border-radius:5px;background:#fff;cursor:pointer;font-size:12px;';
    var h = '<div style="font-size:12px;font-weight:600;color:#4527a0;margin:12px 0 4px;">Annual and monthly hexagrams</div>'
      + '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;font-size:12px;"><button style="' + B + '" onclick="xkdgHLYear(-1)">◀</button>'
      + '<b>Heluo year ' + Y + '</b> <span style="color:#777;">(Winter Solstice ' + (Y - 1) + ' → ' + Y + ')</span>'
      + '<button style="' + B + '" onclick="xkdgHLYear(1)">▶</button>' + (_hlY ? '<button style="' + B + '" onclick="xkdgHLYear(0)">now</button>' : '') + '</div>';
    if (a.none) return h + '<div style="font-size:12px;color:#888;">Age ' + a.age + ': outside the Xian Tian / Hou Tian cycles.</div>';
    var ybS = BRANCHES[((Y - 4) % 12 + 12) % 12]; _sphT = { y: ybS };
    var per = a.period, isXT = a.periodHex === R.xianTian, me = personEl(a.periodHex, per.line);
    var lonA = NaN; try { lonA = root.XKDGSolarTime.currentLonTz().lonDeg; } catch (e) {} if (!isFinite(lonA)) lonA = _hlLon;
    var aPer = null; try { aPer = annualPeriods(msTST(Y, lonA)); } catch (e) {}
    h += '<div style="font-size:12px;color:#333;line-height:1.6;margin-bottom:6px;">Age <b>' + a.age + '</b> · ' + (isXT ? 'Xian Tian' : 'Hou Tian') + ' ' + a.periodHex.n
      + ' line ' + per.line + ' (' + (per.yang ? 'yang · 9' : 'yin · 6') + ', age ' + per.from + '–' + per.to + ') · year <b>' + a.k + '</b> of ' + a.len
      + ' · person <b>' + me + '</b>' + (per.yang && a.k === 1 && a.yangStart ? '<br><span style="color:#6a1b9a;">Period starting in a yang year: the first year keeps the hexagram unchanged.</span>' : '') + '</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;">' + fmtCard('Annual ' + Y + ' · ' + a.hex.n + ' ' + esc(hexName(a.hex.n)) + ' · age ' + a.age + ' · moved line ' + a.moved, a.hex, a.moved, aPer, me,
          (oppInvTag(R, a.hex, isXT).length ? '<div style="font-size:11px;color:#b71c1c;margin-top:5px;">✗ Unauspicious: ' + oppInvTag(R, a.hex, isXT).join(', ') + '</div>' : '')
          + sixAnnTag(a.hex.n)
          + '<div style="font-size:11px;color:#555;margin-top:5px;">Changed from ' + a.periodHex.n + ': ' + (a.changed.length ? 'lines ' + a.changed.join(', ') : 'none') + '</div>'
          + hexText(a.hex.n) + lineText(a.hex.n, a.moved, 'Line ' + a.moved + ' (moved this year)', 'year', a.age)) + '</div>';
    // Edu: ALWAYS true solar time. Month starts and the days of the month are counted in the TRUE SOLAR TIME of the
    // current place (GPS longitude; the person's birth place if no GPS), never in Beijing dates.
    var ST_ = root.XKDGSolarTime, lonT = NaN; try { lonT = ST_.currentLonTz().lonDeg; } catch (e) {}
    if (!isFinite(lonT)) lonT = _hlLon;
    function tstOf(utcMs) { var t = ST_.convert(utcMs, lonT).tst; return new Date(Date.UTC(t.y, t.mo - 1, t.d, t.h, t.mi, t.s)); }
    function bj2tst(dt) { return dt ? tstOf(dt.getTime() - 8 * 3600000) : dt; }
    var ms; try { ms = monthStarts(Y).map(function (m) { return { index: m.index, start: bj2tst(m.start), end: bj2tst(m.end) }; }); } catch (e) { ms = null; }
    var now = tstOf(Date.now()), TD = 'padding:3px 6px;', D = 86400000;
    var tb = '<table style="border-collapse:collapse;font-size:12px;width:100%;margin-top:8px;"><tr style="color:#777;text-align:left;"><th style="' + TD + '">Month</th><th style="' + TD + '">From</th><th style="' + TD + '">Line</th><th style="' + TD + '"></th><th style="' + TD + '">Hexagram</th></tr>';
    var today = '';
    // Months of the Heluo year (Edu, 10/11/2026): 12 whole months from the 中氣, month 1 from the Winter Solstice.
    for (var i = 0; i < 12; i++) {
      _sphT = { y: ybS, m: BRANCHES[(a.months[i].index - 1) % 12] };
      var mo = a.months[i], from = ms ? ms[i].start : null, to = ms ? (ms[i + 1].start || ms[i + 1].end) : null, on = from && now >= from && now < to;
      var id = 'hl-mo-' + (++_cycN), blocks = '', mPer = null;
      if (from) {
        // Daily hexagrams (Edu, 10/11/2026, Lord of the Block): 5 days per line of the monthly hexagram from the day of
        // the 中氣 (days 1-5 line 1 … 26-30 line 6, day 31 line 1 again); that line changes on the monthly -> block
        // hexagram; each day changes one of the other lines on it (dailyHex). The day of the next 中氣 opens the next month.
        var d0 = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()), startDay = d0;
        var endDay = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
        var nowDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
        mPer = monthPeriods(d0, startDay, endDay);
        for (var k = 0; d0 + k * 5 * D < endDay; k++) {
          var bS = d0 + k * 5 * D, bE = Math.min(bS + 5 * D, endDay);
          var onB = nowDay >= bS && nowDay < bE, bk = dailyHex(mo.hex.lines, k * 5 + 1), seq = [];
          for (var q = bS; q < bE; q += D) {
            var dq = dailyHex(mo.hex.lines, (q - d0) / D + 1), isT = q === nowDay;
            seq.push('<span title="' + fmtD(new Date(q)) + ': line ' + dq.line + '"' + (isT ? ' style="color:#e65100;text-decoration:underline;"' : '') + '>' + dq.hex.n + (SIX_ANN[dq.hex.n] ? '<span style="color:#b71c1c;" title="Six Clashes">⚡</span>' : '') + '</span>');
          }
          blocks += '<tr style="' + (onB ? 'background:#fff3e0;font-weight:600;' : '') + '"><td style="padding:2px 6px;white-space:nowrap;">' + fmtR(bS, bE - D) + '</td><td style="padding:2px 6px;white-space:nowrap;">Lord l' + bk.lord + ' → <b>' + bk.block.n + '</b>' + (SIX_ANN[bk.block.n] ? ' <span style="color:#b71c1c;" title="Six Clashes">⚡</span>' : '') + (onB ? ' ◀ today' : '') + '</td><td style="padding:2px 6px;">days: ' + seq.join(' · ') + '</td></tr>';
          if (onB) {
            var dd = dailyHex(mo.hex.lines, (nowDay - d0) / D + 1);
            today = '<div style="font-size:12px;margin:8px 0 2px;padding:6px 8px;background:#fff3e0;border-radius:6px;"><b>Today</b>: month <b>' + mo.index + '</b> (' + QI_EN[i] + ', line ' + mo.line + ' of the annual) · monthly <b>' + mo.hex.n + '</b> ' + esc(hexName(mo.hex.n)) + sixTag(mo.hex.n) + ' · day ' + ((nowDay - d0) / D + 1) + ' of the month'
              + '<br>Block: Lord of the Block <b>line ' + dd.lord + '</b> → <b>' + dd.block.n + '</b> ' + esc(hexName(dd.block.n)) + sixTag(dd.block.n) + ' (day ' + dd.dayInBlock + ' of 5)'
              + '<br>Day: <b>line ' + dd.line + '</b> → <b>' + dd.hex.n + '</b> ' + esc(hexName(dd.hex.n)) + sixTag(dd.hex.n)
              + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">' + fmtCard('Monthly ' + mo.hex.n + ' · Lord line ' + dd.lord, mo.hex, dd.lord, mPer, me)
              + fmtCard('Block ' + dd.block.n + ' · day line ' + dd.line, dd.block, dd.line, blockPeriods(dd.lord, bS, startDay, endDay), me) + fmtCard('Day ' + dd.hex.n + ' · line ' + dd.line, dd.hex, dd.line, dayPeriods(dd.line, nowDay), me) + '</div>'
              + lineText(dd.block.n, dd.line, 'Primary (cause, action): line ' + dd.line + ' of ' + dd.block.n + ' (block)', 'day', a.age)
              + lineText(dd.hex.n, dd.line, 'Secondary (effect, outcome): line ' + dd.line + ' of ' + dd.hex.n + ' (day)', 'day', a.age)
              + lineText(dd.block.n, dd.lord, 'Line ' + dd.lord + ' of ' + dd.block.n + ' (Lord of the Block)', 'day', a.age) + '</div>';
          }
        }
      }
      tb += '<tr onclick="xkdgHLCycle(\'' + id + '\')" style="cursor:pointer;border-top:1px solid #eee;' + (on ? 'background:#fff3e0;font-weight:600;' : '') + '"><td style="' + TD + '">' + mo.index + ' · ' + QI_EN[i] + '</td>'
        + '<td style="' + TD + 'white-space:nowrap;">' + (from ? fmtD(from) : '') + (on ? ' ◀ now' : '') + '</td>'
        + '<td style="' + TD + 'white-space:nowrap;">l' + mo.line + (mo.changed.length > 1 ? ' + l' + mo.changed[1] : '') + '</td>'
        + '<td style="' + TD + '">' + miniHex(mo.hex.lines) + '</td><td style="' + TD + '"><b>' + mo.hex.n + '</b> ' + esc(hexName(mo.hex.n)) + sixTag(mo.hex.n) + '</td></tr>'
        + '<tr id="' + id + '" style="display:none;"><td colspan="5" style="padding:2px 6px 8px;">'
        + fmtCard('Monthly ' + mo.hex.n + ' ' + esc(hexName(mo.hex.n)) + ' · month ' + mo.index + ' · line ' + mo.line + ' of the annual', mo.hex, 0, mPer, me)
        + (SIX_ANN[mo.hex.n] ? '<div style="font-size:11px;margin:3px 0;">' + sixTag(mo.hex.n) + ' month: what is tied can come apart; sudden moves.</div>' : '')
        + (blocks ? '<div style="font-size:11px;color:#777;margin:6px 0 2px;">Daily hexagrams: 5-day blocks (Lord of the Block → block hexagram), one line per day changes on it</div><table style="border-collapse:collapse;font-size:12px;">' + blocks + '</table>' : '')
        + hexText(mo.hex.n) + '</td></tr>';
    }
    return h + today + tb + '</table><div style="font-size:10px;color:#999;margin-top:4px;line-height:1.5;">Twelve whole months from the 中氣, month 1 from the Winter Solstice. Line k of the annual rules months 2k−1 and 2k: odd month = annual with line k changed, even month = also its correlate (1↔4, 2↔5, 3↔6). Dates and days of the month in true solar time (longitude ' + (Math.round(lonT * 100) / 100) + '°).</div>';
  }
  // ── Natal reading (session 47): Edu's slides "Heluo Lishu", from the general to the particular ──
  var EL_BR = ['Water','Earth','Wood','Wood','Earth','Fire','Fire','Earth','Metal','Metal','Earth','Water'];
  var GEN_ = { Wood:'Fire', Fire:'Earth', Earth:'Metal', Metal:'Water', Water:'Wood' };
  var CTL_ = { Wood:'Earth', Earth:'Water', Water:'Fire', Fire:'Metal', Metal:'Wood' };
  var YANG_TRI = { Qian:1, Zhen:1, Kan:1, Gen:1 };
  var LINE_CHAR = {
    1: 'line of new beginnings',
    2: 'protected line, in support position with the 5th',
    3: 'at the edge of the lower trigram, ready to enter the upper one: the risk-taker line, it needs support to succeed',
    4: 'line of the minister: close to the king but subject to his whims',
    5: 'line of the Emperor: yang, protected, watching everything from above, the best line',
    6: 'topmost line: very visible, easily isolated and exposed to attacks'
  };
  function relOf(me, other) { // what `other` element is for `me`
    if (me === other) return 'Companion'; if (GEN_[me] === other) return 'Output'; if (CTL_[me] === other) return 'Wealth';
    if (CTL_[other] === me) return 'Officer / Ghost'; return 'Resource';
  }
  function timeliness(tri, monthBr) { // 旺相休囚死 of the trigram element in the birth month
    var se = EL_BR[monthBr], e = TRI_EL[tri];
    if (e === se) return { k: 2, t: 'very timely (旺)' };
    if (GEN_[se] === e) return { k: 1, t: 'timely (相)' };
    if (GEN_[e] === se) return { k: 0, t: 'resting (休)' };
    if (CTL_[e] === se) return { k: -1, t: 'untimely, trapped (囚)' };
    return { k: -2, t: 'untimely, weak (死)' };
  }
  function flowTxt(lo, up) {
    var a = TRI_EL[lo], b = TRI_EL[up];
    if (a === b) return [1, 'one single element (' + a + '): unique qi'];
    if (GEN_[a] === b) return [1, 'lower ' + a + ' generates upper ' + b + ': good qi flow, the lower trigram nourishes the upper'];
    if (GEN_[b] === a) return [0, 'upper ' + b + ' generates lower ' + a + ': qi flows downward'];
    return [-1, (CTL_[a] === b ? 'lower ' + a + ' controls upper ' + b : 'upper ' + b + ' controls lower ' + a) + ': conflicting energy'];
  }
  function natalReading(R, male) {
    var N = R.numbers, p = R.input.p, mb = p.branches[1], avg = N.monthAvg, xt = R.xianTian, ht = R.houTian ? R.houTian.hex : null;
    var good = 0, bad = 0, out = [];
    function it(v, txt) { if (v > 0) good++; else if (v < 0) bad++;
      out.push('<li style="margin:3px 0;list-style:none;"><span style="display:inline-block;width:16px;color:' + (v > 0 ? '#1b5e20' : v < 0 ? '#b71c1c' : '#777') + ';">' + (v > 0 ? '✓' : v < 0 ? '✗' : '•') + '</span>' + txt + '</li>'); }
    function hd(t) { out.push('<li style="list-style:none;font-weight:600;color:#4527a0;margin:8px 0 2px;">' + t + '</li>'); }
    var pct = function (x) { return (x >= 0 ? '+' : '') + Math.round(x * 100) + '%'; };
    var yangMonth = mb >= 2 && mb <= 7;

    hd('1 · Yin / Yang proportion');
    var dH = N.devHeaven, dE = N.devEarth;
    it(0, 'Yang (Heaven) number <b>' + N.heaven + '</b>, balance 25 (' + (dH >= 0 ? '+' : '') + dH + ') · Yin (Earth) number <b>' + N.earth + '</b>, balance 30 (' + (dE >= 0 ? '+' : '') + dE + ').');
    if (Math.abs(dH - dE) <= 2) it(-1, 'Both numbers deviate almost equally from their balance: no yin-yang lead, confusion and lack of direction.');
    else it(1, 'Clear ' + (dH > dE ? 'yang' : 'yin') + ' lead over the balance numbers: a clear direction in life.');
    if (N.total > 78) it(-1, 'Total ' + N.total + ': too high compared with the balance 55.');
    else if (N.total >= 55) it(1, 'Total ' + N.total + ': similar to or above the balance 55, favourable.');
    else it(-1, 'Total ' + N.total + ': below the balance 55, low level of energy.');
    var leadOk = yangMonth ? N.heaven > N.earth : N.earth > N.heaven;
    it(leadOk ? 1 : -1, 'Born in a ' + (yangMonth ? 'yang' : 'yin') + ' month (' + BRANCHES[mb] + ' ' + BR_PY[mb] + '): the ' + (yangMonth ? 'yang' : 'yin') + ' number should be higher. '
      + (leadOk ? 'It is: auspicious.' : 'It is not: the dominant qi goes against the season.'));
    var rY = N.heaven / avg.yang - 1, rE = N.earth / avg.yin - 1;
    var lvl = function (r) { return Math.abs(r) <= 0.25 ? 0 : -1; };
    it(lvl(rY), 'Yang qi vs the ' + avg.month + ' average ' + avg.yang + ': ' + pct(rY) + (rY < -0.25 ? ' (underperforms)' : rY > 0.25 ? ' (overperforms, excess)' : ' (in line)') + '.');
    it(lvl(rE), 'Yin qi vs the ' + avg.month + ' average ' + avg.yin + ': ' + pct(rE) + (rE < -0.25 ? ' (underperforms)' : rE > 0.25 ? ' (overperforms, excess)' : ' (in line)') + '.');
    [['Xian Tian', xt], ['Hou Tian', ht]].forEach(function (g) {
      if (!g[1]) return; var ny = g[1].lines.reduce(function (a, b) { return a + b; }, 0), ni = 6 - ny, t = [];
      if (ny) t.push('each of the ' + ny + ' yang lines receives ' + (Math.round(N.heaven / ny * 10) / 10) + ' instead of ' + (Math.round(avg.yang / ny * 10) / 10));
      if (ni) t.push('each of the ' + ni + ' yin lines receives ' + (Math.round(N.earth / ni * 10) / 10) + ' instead of ' + (Math.round(avg.yin / ni * 10) / 10));
      it(0, g[0] + ' ' + g[1].n + ': ' + t.join('; ') + '. The effect shows when going through those lines.');
    });
    var tris = [xt.upper, xt.lower], hasY = tris.some(function (t) { return YANG_TRI[t]; }), hasI = tris.some(function (t) { return !YANG_TRI[t]; });
    if (rE > 0.25 && !hasI) it(-1, 'Yin qi is excessive but the Xian Tian has no yin trigram (Kun, Xun, Li, Dui): it cannot be expressed well; an annual or monthly hexagram can fill the gap.');
    if (rY > 0.25 && !hasY) it(-1, 'Yang qi is excessive but the Xian Tian has no yang trigram (Qian, Zhen, Kan, Gen): it cannot be expressed well; an annual or monthly hexagram can fill the gap.');
    if (rY < -0.25 && hasY) it(-1, 'Yang qi is too low: the yang trigram' + (tris.filter(function (t) { return YANG_TRI[t]; }).length > 1 ? 's' : '') + ' of the Xian Tian (' + tris.filter(function (t) { return YANG_TRI[t]; }).join(', ') + ') cannot function well and need to be generated.');
    if (rE < -0.25 && hasI) it(-1, 'Yin qi is too low: the yin trigram' + (tris.filter(function (t) { return !YANG_TRI[t]; }).length > 1 ? 's' : '') + ' of the Xian Tian (' + tris.filter(function (t) { return !YANG_TRI[t]; }).join(', ') + ') cannot function well and need to be generated.');
    var nyX = xt.lines.reduce(function (a, b) { return a + b; }, 0);
    if (nyX === 3) it(0, 'Xian Tian with 3 yang and 3 yin lines.');
    else it((male ? nyX > 3 : nyX < 3) ? 1 : -1, 'Xian Tian with ' + nyX + ' yang and ' + (6 - nyX) + ' yin lines: for a ' + (male ? 'man more yang' : 'woman more yin') + ' lines are best.');

    hd('2 · Moving line');
    [['Xian Tian', xt, R.moving.line, R.positionXT, R.supportXT, R.prevailingXT], ['Hou Tian', ht, ht && R.houTian.line, R.positionHT, R.supportHT, R.prevailingHT]].forEach(function (g) {
      if (!g[1] || !g[2]) return; var l = g[2], y = g[1].lines[l - 1], o = l <= 3 ? l + 3 : l - 3;
      it(g[3] ? 1 : -1, g[0] + ' line ' + l + ' (' + (y ? 'yang' : 'yin') + ') in a ' + (l % 2 ? 'yang' : 'yin') + ' position: ' + (g[3] ? 'proper position, auspicious.' : 'improper position.'));
      it(g[4] ? 1 : -1, 'Line ' + o + ' is ' + (g[1].lines[o - 1] ? 'yang' : 'yin') + ': ' + (g[4] ? 'proper support.' : 'no support (same polarity).'));
      it(l === 5 ? 1 : l === 2 ? 1 : l === 3 || l === 6 ? -1 : 0, 'Line ' + l + ': ' + LINE_CHAR[l] + '.');
      if (g[5]) { var yp = /pure yang|single yang/.test(g[5]), fit = yp === !!male;
        it(fit ? (g[3] ? 1 : 0) : -1, 'Prevailing hexagram (' + g[5] + '): ' + (fit ? 'favourable for a ' + (male ? 'man' : 'woman') + (g[3] ? ', moving line in proper position.' : ', but the moving line is not in proper position.') : 'it suits a ' + (male ? 'woman' : 'man') + ' more.')); }
    });

    hd('3 · Strength and relation of the trigrams');
    [['Xian Tian', xt], ['Hou Tian', ht]].forEach(function (g) {
      if (!g[1]) return; var u = timeliness(g[1].upper, mb), lo = timeliness(g[1].lower, mb), f = flowTxt(g[1].lower, g[1].upper);
      it(u.k > 0 ? 1 : u.k < 0 ? -1 : 0, g[0] + ' upper (external) ' + triLbl(g[1].upper) + ' ' + TRI_EL[g[1].upper] + ': ' + u.t + ' in ' + BRANCHES[mb] + ' month.');
      it(lo.k > 0 ? 1 : lo.k < 0 ? -1 : 0, g[0] + ' lower (internal) ' + triLbl(g[1].lower) + ' ' + TRI_EL[g[1].lower] + ': ' + lo.t + '.');
      it(f[0], g[0] + ': ' + f[1] + '.');
    });
    if (ht) it(0, 'From Xian Tian to Hou Tian what was external becomes internal and vice versa: it often marks a drastic change in life (age ' + R.cyclesHT[0].from + ').');

    hd('4 · Wu Xing: the person in the hexagram');
    if (TRI_EL[xt.upper] === TRI_EL[xt.lower]) {
      var me = TRI_EL[xt.upper], rel = ['Wood','Fire','Earth','Metal','Water'].filter(function (e) { return e !== me; }).map(function (e) { return e + ' = ' + relOf(me, e); });
      it(0, 'The Xian Tian has one element: the person is ' + me + '. ' + rel.join(', ') + '. Year branches will have an impact.');
    } else {
      var mt = R.moving.line <= 3 ? xt.lower : xt.upper, ot = R.moving.line <= 3 ? xt.upper : xt.lower, me2 = TRI_EL[mt];
      it(0, 'Two elements: the moving line represents the person. At birth (line ' + R.moving.line + ') the person is ' + me2 + ' (' + triLbl(mt) + '); the ' + (R.moving.line <= 3 ? 'upper' : 'lower') + ' trigram ' + triLbl(ot) + ' (' + TRI_EL[ot] + ') is the ' + relOf(me2, TRI_EL[ot]) + '. The focus moves with the cycles from one trigram to the other.');
    }

    hd('5 · The three Luck trigrams');
    var L = R.luck, natT = [xt.upper, xt.lower].concat(ht ? [ht.upper, ht.lower] : []), huT = [R.huXT.upper, R.huXT.lower].concat(R.huHT ? [R.huHT.upper, R.huHT.lower] : []);
    [['Heaven Luck (year stem)', 'heaven'], ['Earth Luck (year branch)', 'earth'], ['Fame Luck (season)', 'fame']].forEach(function (k) {
      var t = L[k[1]], tm = timeliness(t, mb), inN = natT.indexOf(t) >= 0, inH = huT.indexOf(t) >= 0, op = L.opposite[k[1]], opN = natT.indexOf(op) >= 0;
      it(inN || inH ? 1 : 0, k[0] + ' ' + triLbl(t) + ' (' + TRI_EL[t] + ', ' + tm.t + '): ' + (inN ? 'present in the native hexagrams, blessed' : inH ? 'present in the Hu Gua, blessed' : 'not in the native hexagrams or Hu Gua; it comes with the years, months and days that carry it') + '.');
      if (opN) it(-1, 'Its opposite ' + triLbl(op) + ' is part of the native hexagrams: like a clash, it can challenge or remove this luck; risk of inconsistency and contradiction.');
    });
    // Lines whose Na Jia branch carries a Luck trigram or its opposite (WWG, slides on Diana and Edu)
    if (NJ()) [['Xian Tian', xt], ['Hou Tian', ht]].forEach(function (g) {
      var d = g[1] && NJ()[g[1].n]; if (!d) return; var hits = [];
      d.lines.forEach(function (ln, i) { var t = BR_TRI[BRANCHES.indexOf(ln.branch)], v = 0, w = [];
        ['heaven','earth','fame'].forEach(function (k) { var K = k[0].toUpperCase() + k.slice(1);
          if (t === L[k]) { v++; w.push(K + ' Luck'); }
          if (t === L.opposite[k]) { v--; w.push('opposite of the ' + K + ' Luck'); } });
        if (w.length) hits.push([v, 'line ' + (i + 1) + ' ' + ln.branch + ' carries ' + triLbl(t) + ' = ' + w.join(' and ')]); });
      hits.forEach(function (h) { it(h[0], g[0] + ' ' + g[1].n + ': ' + h[1] + ' — ' + (h[0] > 0 ? 'its cycle years are favoured.' : h[0] < 0 ? 'its cycle years are challenged.' : 'mixed effect in its cycle years.')); });
    });
    it(0, 'Heaven Luck is yang, Earth Luck is yin: their effect depends on the yin/yang balance above (yang ' + pct(rY) + ', yin ' + pct(rE) + ') and on their timeliness.');

    hd('6 · Hu Gua, opposite and inverse');
    it(0, 'Hu Gua Xian Tian ' + R.huXT.n + ' ' + esc(hexName(R.huXT.n)) + (R.huHT ? ', Hou Tian ' + R.huHT.n + ' ' + esc(hexName(R.huHT.n)) : '') + ': inner aspects of the person and unexpected events.');
    var oi = function (o, v, h) { return 'opposite ' + o.n + ' ' + esc(hexName(o.n)) + (v.n !== h.n ? ', inverse ' + v.n + ' ' + esc(hexName(v.n)) : ' (no inverse: symmetric)'); };
    it(0, 'Xian Tian ' + oi(R.oppositeXT, R.inverseXT, xt) + (R.oppositeHT ? ' · Hou Tian ' + oi(R.oppositeHT, R.inverseHT, ht) : '') + ': obstacles on the path of life; the opposite is more evident, the inverse more deceptive. A year or month with these hexagrams is unauspicious, each only in its own half of life (Xian Tian or Hou Tian).');

    return '<details open style="margin-top:12px;border:1px solid #d1c4e9;border-radius:8px;padding:8px;"><summary style="cursor:pointer;font-size:13px;font-weight:700;color:#4527a0;">Natal reading · ' + good + ' favourable, ' + bad + ' unfavourable</summary>'
      + '<ul style="padding:0;margin:4px 0;font-size:12px;color:#333;line-height:1.5;">' + out.join('') + '</ul>'
      + '<div style="font-size:10px;color:#999;margin-top:4px;">Rules from the slides “Heluo Lishu”: first the natal chart, then the effect of the cycles.</div></details>';
  }
  // Natal reading with analysis (part A, Edu 11/11/2026): replaces the old ✓/✗ "Natal reading" and the "Cycle reading".
  // Yin/Yang balance at the top of the chart (Edu, 11/11/2026: "it does not tell me if I am balanced or not").
  // Same measure as the reading below and as the Cures: each number against the average of the birth month, in line within ±25%.
  // Edu, 11/11/2026: the month average decides (not the fixed 25 and 30, shown for reference only).
  function yyBalance(N) {
    var av = N.monthAvg, rY = N.heaven / av.yang - 1, rE = N.earth / av.yin - 1;
    function st(r) { return r > 0.25 ? 'in excess' : r < -0.25 ? 'deficient' : 'in line'; }
    function pc(r) { return (r >= 0 ? '+' : '−') + Math.abs(Math.round(r * 100)) + '%'; }
    function col(r) { return Math.abs(r) <= 0.25 ? '#2e7d32' : '#c62828'; }
    function sg(n) { return (n >= 0 ? '+' : '−') + Math.abs(n); }
    var needYang = rY < -0.25 || rE > 0.25, needYin = rE < -0.25 || rY > 0.25, v, ok = !needYang && !needYin;
    if (ok) v = 'Balanced: yin and yang are both in line. No cure needed.';
    else if (needYang && !needYin) v = 'Not balanced: ' + (rY < -0.25 ? 'yang is deficient' : 'yin is in excess') + (rY < -0.25 && rE > 0.25 ? ' and yin is in excess' : '') + '. The chart needs <b>yang</b>.';
    else if (needYin && !needYang) v = 'Not balanced: ' + (rE < -0.25 ? 'yin is deficient' : 'yang is in excess') + (rE < -0.25 && rY > 0.25 ? ' and yang is in excess' : '') + '. The chart needs <b>yin</b>.';
    else v = 'Not balanced: yang is ' + st(rY) + ' and yin is ' + st(rE) + '. No single cure: both need care.';
    return '<div style="border:1px solid ' + (ok ? '#a5d6a7' : '#ef9a9a') + ';background:' + (ok ? '#f1f8e9' : '#fdecea') + ';border-radius:8px;padding:6px 8px;margin:0 0 8px;font-size:12px;line-height:1.55;">'
      + '<b style="color:' + (ok ? '#2e7d32' : '#c62828') + ';">Yin/Yang · ' + v + '</b><br>'
      + 'Yang ' + N.heaven + ' · average for ' + av.month + ' ' + av.yang + ' · <span style="color:' + col(rY) + ';">' + pc(rY) + ', ' + st(rY) + '</span><br>'
      + 'Yin ' + N.earth + ' · average for ' + av.month + ' ' + av.yin + ' · <span style="color:' + col(rE) + ';">' + pc(rE) + ', ' + st(rE) + '</span><br>'
      + '<span style="color:#888;font-size:11px;">The average of the birth month decides. Fixed balance for reference only: yang 25 (' + sg(N.devHeaven) + '), yin 30 (' + sg(N.devEarth) + '), total 55 (' + sg(N.total - 55) + ').</span></div>';
  }
  // «Now» with arrows (Edu 18/12/2026): move back and forth between the periods (the lines of 6 or 9 years), the years,
  // the months, the 5-day blocks and the single days, to read the forecast of any date. _nowT = the date shown (UTC
  // midnight of the calendar day), null = today. Only the «Now» box is drawn again, the page does not jump.
  var _nowT = null, _nowCtx = null, _nowSec = 7, DAYMS = 86400000;
  function nowToday() { var d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }
  function nowPe(t) { var d = new Date(t); return root.XKDGHeluoDSCore.pillarsTstNoon(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), _nowCtx.lon); }
  function nowCycles() { var R = _nowCtx.A.R; return (R.cyclesXT || []).concat(R.cyclesHT || []).slice().sort(function (a, b) { return a.from - b.from; }); }
  function nowBox() {
    var NA = root.XKDGHeluoNatal, DC = root.XKDGHeluoDSCore, t = _nowT == null ? nowToday() : _nowT, today = t === nowToday();
    var Pe = nowPe(t), pr = DC.predict(_nowCtx.A.R, Pe, _nowCtx.lon), d = new Date(t), iso = d.toISOString().slice(0, 10);
    var BT = 'width:38px;height:30px;border:1px solid #b39ddb;border-radius:6px;background:#f3eefc;color:#4527a0;font-size:15px;cursor:pointer;padding:0;';
    var row = function (k, name, txt) { return '<tr><td style="padding:2px 6px 2px 0;font-size:11px;color:#777;white-space:nowrap;">' + name + '</td>'
      + '<td style="padding:2px 0;"><button title="Back" onclick="xkdgHLNow(\'' + k + '\',-1)" style="' + BT + '">◀</button></td>'
      + '<td style="padding:2px 8px;font-size:12px;text-align:center;min-width:120px;">' + txt + '</td>'
      + '<td style="padding:2px 0;"><button title="Forward" onclick="xkdgHLNow(\'' + k + '\',1)" style="' + BT + '">▶</button></td></tr>'; };
    var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var dn = pr.none ? 0 : ((pr.daily.line - pr.daily.lord - 1) % 6 + 6) % 6 + 1;
    var nav = '<div style="border:1px solid #d1c4e9;border-radius:8px;padding:6px 8px;margin:4px 0 8px;background:#faf8ff;"><table style="border-collapse:collapse;margin:0 auto;">'
      + row('period', 'Period', pr.none ? '—' : '<b>line ' + pr.per.line + '</b> · age ' + pr.per.from + '–' + pr.per.to)
      + row('year', 'Year', '<b>' + (pr.year || d.getUTCFullYear()) + '</b> · age ' + pr.age)
      + row('month', 'Month', pr.none ? esc(Pe.month) : '<b>month ' + pr.month.index + '</b> ' + esc(Pe.month))
      + row('block', 'Block', pr.none ? '—' : '<b>block ' + pr.daily.block.n + '</b> · day ' + dn + ' of 5')
      + row('day', 'Day', '<b>' + WD[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MN[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + '</b> ' + esc(Pe.day))
      + '</table><div style="display:flex;gap:8px;justify-content:center;align-items:center;margin-top:5px;flex-wrap:wrap;">'
      + '<button onclick="xkdgHLNow(\'today\',0)" style="padding:5px 12px;border:1px solid #b39ddb;border-radius:6px;background:' + (today ? '#5e35b1;color:#fff' : '#fff;color:#4527a0') + ';font-size:12px;cursor:pointer;">Today</button>'
      + '<input type="date" value="' + iso + '" onchange="xkdgHLNow(\'date\',this.value)" style="padding:4px;border:1px solid #b39ddb;border-radius:6px;font-size:12px;"></div></div>';
    return NA.nowHtml(_nowCtx.A, Pe, _nowCtx.lon, { nav: nav, date: today ? '' : iso });
  }
  root.xkdgHLNow = function (k, dir) {
    if (!_nowCtx) return;
    var t = _nowT == null ? nowToday() : _nowT, d = new Date(t), i, n;
    try {
      if (k === 'today') t = null;
      else if (k === 'date') { var m = String(dir).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return; t = Date.UTC(+m[1], +m[2] - 1, +m[3]); if (+m[1] < 100) { var dd = new Date(t); dd.setUTCFullYear(+m[1]); t = dd.getTime(); } }
      else if (k === 'day') t += dir * DAYMS;
      else if (k === 'block') t += dir * 5 * DAYMS;
      else if (k === 'month') { // to the first day of the next / previous He Luo month (from the 中氣)
        i = qiMonth(nowPe(t)).index; for (n = 0; n < 40 && qiMonth(nowPe(t)).index === i; n++) t += dir * DAYMS;
        if (dir < 0) { i = qiMonth(nowPe(t)).index; for (n = 0; n < 40 && qiMonth(nowPe(t)).index === i; n++) t -= DAYMS; t += DAYMS; }
      }
      else if (k === 'year') { d.setUTCFullYear(d.getUTCFullYear() + dir); t = d.getTime(); }
      else if (k === 'period') { // to the first year of the next / previous line
        var C = nowCycles(), age = root.XKDGHeluoDSCore.predict(_nowCtx.A.R, nowPe(t), _nowCtx.lon).age, ix = -1, tg = null;
        C.forEach(function (c, j) { if (age >= c.from && age <= c.to) ix = j; });
        if (ix >= 0) tg = C[ix + dir]; else if (C.length) tg = dir < 0 && age > C[C.length - 1].to ? C[C.length - 1] : dir > 0 && age < C[0].from ? C[0] : null;
        if (!tg) return;
        d.setUTCFullYear(d.getUTCFullYear() + (tg.from - age)); t = d.getTime();
      }
      _nowT = (t != null && t === nowToday()) ? null : t;
      var box = $('hl-now'); if (box) box.innerHTML = nowBox().replace(/>\d+ · (Now|On )/, '>' + _nowSec + ' · $1');
    } catch (e) { var bx = $('hl-now'); if (bx) bx.insertAdjacentHTML('afterbegin', '<div style="color:#c0392b;font-size:12px;">This date could not be drawn: ' + esc(String(e && e.message || e)) + '</div>'); }
  };
  function newNatalReading(R, male, lon) {
    var NA = root.XKDGHeluoNatal, DC = root.XKDGHeluoDSCore;
    if (!NA || !DC || !NJ() || !root.XKDG_HELUO_SCORES || !root.XKDG_HELUO_READINGS) return '<div style="font-size:12px;color:#999;margin-top:10px;">Loading the natal reading…</div>';
    try {
      var A = NA.analyze(R, R.input.Pn, male), nb = '';
      _nowCtx = { A: A, lon: lon };
      try { nb = nowBox(); } catch (e) { nb = ''; }
      var all = NA.html(A, nb ? '<div id="hl-now">' + nb + '</div>' : ''), ms = all.match(/>(\d+) · (?:Now|On )/); if (ms) _nowSec = +ms[1];
      return '<details open style="margin-top:12px;border:1px solid #d1c4e9;border-radius:8px;padding:8px;"><summary style="cursor:pointer;font-size:13px;font-weight:700;color:#4527a0;">Natal reading</summary>'
        + all + '</details>';
    } catch (e) { return '<div style="font-size:12px;color:#c0392b;margin-top:10px;">Natal reading failed: ' + esc(e && e.message) + '</div>'; }
  }
  // which native hexagram (if any) the given one is opposite / inverse of
  // Edu 15/11/2026: annual Six Clashes (六冲卦) = year of separations (famous: 5 of 11 separations, ~18% of all years)
  var SIX_ANN = { 1: 1, 2: 1, 29: 1, 30: 1, 51: 1, 52: 1, 57: 1, 58: 1, 25: 1, 34: 1 };
  // Edu 15/11/2026 («vai», 15:38): Six Clashes marked wherever a hexagram appears — month, block, day (hours in heluo-ds.js)
  function sixTag(n) { return SIX_ANN[n] ? ' <span style="color:#b71c1c;font-weight:600;white-space:nowrap;" title="Six Clashes hexagram (六冲卦): what is tied can come apart — relationships, agreements; sudden moves. With a favourable line text: a shake-up that moves things on.">⚡ Six Clashes</span>' : ''; }
  function sixNat(R) { var a = []; if (SIX_ANN[R.xianTian.n]) a.push('Xian Tian ' + R.xianTian.n + ' ' + hexName(R.xianTian.n)); if (R.houTian && SIX_ANN[R.houTian.hex.n]) a.push('Hou Tian ' + R.houTian.hex.n + ' ' + hexName(R.houTian.hex.n));
    return a.length ? '<div style="font-size:11px;color:#b71c1c;margin-top:6px;">⚡ Six Clashes (六冲卦) in the birth chart: ' + esc(a.join(' and ')) + ' — a nature of sudden moves, quick starts and clean cuts; ties hold only if they are chosen again and again. It colours the whole half of life of that chart.</div>' : ''; }
  function sixAnnTag(n, fs) { return SIX_ANN[n] ? '<div style="font-size:' + (fs || 11) + 'px;color:#b71c1c;margin-top:5px;">⚡ Six Clashes annual: a year of separations — watch the couple and close ties (what is tied can come apart).</div>' : ''; }
  // Edu 18/11/2026: only against the chart the person is living in — no Hou Tian opposite/inverse while life is still in the Xian Tian (and vice versa)
  function oppInvTag(R, hx, isXT) {
    var t = [];
    if (isXT) { if (hx.n === R.oppositeXT.n) t.push('opposite of the Xian Tian'); if (hx.n === R.inverseXT.n && R.inverseXT.n !== R.xianTian.n) t.push('inverse of the Xian Tian'); return t; }
    if (R.oppositeHT && hx.n === R.oppositeHT.n) t.push('opposite of the Hou Tian'); if (R.inverseHT && hx.n === R.inverseHT.n && R.inverseHT.n !== R.houTian.hex.n) t.push('inverse of the Hou Tian');
    return t;
  }
  function render() {
    if (_tab === 'fam') { renderFam(); return; }
    var out = $('hl-out'), c = current();
    _chart = null;
    if (!c) { out.innerHTML = '<div style="font-size:12px;color:#888;">Load a person with birth date and hour (Person A or a saved person).</div>'; renderDS(); return; }
    if (!c.date || !c.time) { out.innerHTML = '<div style="font-size:12px;color:#c0392b;">This person needs the birth date and the birth hour.</div>'; renderDS(); return; }
    var g = $('hl-g').value;
    if (g !== 'M' && g !== 'F') { out.innerHTML = '<div style="font-size:12px;color:#b26a00;">Choose the gender: it decides the trigram on top and the moving line.</div>'; renderDS(); return; }
    var R; try { R = compute(c, g === 'M'); } catch (e) { out.innerHTML = '<div style="color:#c0392b;font-size:12px;">Calculation failed: ' + esc(e && e.message) + '</div>'; return; }
    if (!R) { out.innerHTML = '<div style="color:#c0392b;font-size:12px;">No birth longitude: set the GPS or the person\'s birth place.</div>'; renderDS(); return; }
    _hlLon = c.lon; _chart = { c: c, R: R, male: g === 'M', Pn: R.input.Pn };
    try { var Pb = R.input.Pn; _sphT = { y: String(Pb.year).charAt(1), m: String(Pb.month).charAt(1), d: String(Pb.day).charAt(1) }; } catch (e) { _sphT = null; }
    if (_tab === 'ds') { renderDS(); return; }
    var I = R.input, p = I.p, N = R.numbers, y0 = I.o.year, nowAge = heluoYearOf() - y0 + 1;
    var lineNow = function (cy, mv) { var l = mv; (cy || []).forEach(function (c) { if (nowAge >= c.from && nowAge <= c.to) l = c.line; }); return l; };
    var col = function (lbl, i) {
      return '<div style="text-align:center;min-width:52px;"><div style="font-size:10px;color:#777;">' + lbl + '</div><div style="font-size:20px;line-height:1.2;">' + STEMS[p.stems[i]] + '<br>' + BRANCHES[p.branches[i]] + '</div>'
        + '<div style="font-size:10px;color:#777;">' + STEM_PY[p.stems[i]] + ' ' + BR_PY[p.branches[i]] + '</div></div>';
    };
    // Edu 13/11: advance notice of severe and critical days (next 30 days) at the opening of the chart
    var alarmTop = ''; try { alarmTop = root.XKDGHeluoDS && root.XKDGHeluoDS.alarmAheadHtml ? root.XKDGHeluoDS.alarmAheadHtml(_chart) : ''; } catch (e) { alarmTop = ''; }
    // Edu 23/11/2026: the three Luck and their opposites right at the start of the chart (they were at the bottom)
    // Year Luck in bold; the Luck from the day smaller and only on request (Edu 23/11/2026, 14:18)
    var luckRow = function (r, small) { var S = R[r[2]]; if (!S) return '';
      var td = 'padding:2px 8px;' + (small ? '' : 'font-weight:700;');
      return '<tr style="border-top:1px solid #eee;"><td style="' + td + '">' + r[0] + '</td><td style="' + td + '">' + triLbl(S[r[1]]) + ' · ' + TRI_EL[S[r[1]]] + '</td><td style="' + td + '">' + triLbl(S.opposite[r[1]]) + '</td></tr>'; };
    var luckDayRows = [['Heaven (day stem)', 'heaven', 'luckDay'], ['Earth (day branch)', 'earth', 'luckDay']].map(function (r) { return luckRow(r, true); }).join('');
    var luckTop = '<div style="margin-bottom:8px;"><div style="font-size:12px;font-weight:600;color:#4527a0;margin:2px 0 3px;">The three Luck and their opposites</div>'
      + '<table style="border-collapse:collapse;font-size:12px;"><tr style="color:#777;text-align:left;"><th style="padding:2px 8px;"></th><th style="padding:2px 8px;">Trigram</th><th style="padding:2px 8px;">Opposite (counter-Luck)</th></tr>'
      + [['Heaven (year stem)', 'heaven', 'luck'], ['Earth (year branch)', 'earth', 'luck'], ['Fame (season)', 'fame', 'luck']].map(function (r) { return luckRow(r, false); }).join('') + '</table>'
      + (luckDayRows ? '<details style="margin-top:3px;"><summary style="font-size:10px;color:#999;cursor:pointer;">Luck from the day</summary>'
        + '<table style="border-collapse:collapse;font-size:10px;color:#666;">' + luckDayRows + '</table>'
        + '<div style="font-size:10px;color:#999;margin-top:3px;">Year Luck: what you obtain (money, clients), used for every purpose. Day Luck: what you are (study, writing, teaching), used for Speak and Support (Edu, 12/11/2026).</div></details>' : '')
      + '</div>';
    var h = alarmTop + '<div style="font-size:12px;color:#555;margin-bottom:6px;"><b>' + esc(c.name) + '</b> · ' + esc(c.date) + ' ' + esc(c.time)
      + ' · TST ' + String(I.tst.h).padStart(2, '0') + ':' + String(I.tst.mi).padStart(2, '0') + ' · ' + (g === 'M' ? 'man' : 'woman')
      + (c.noGeo ? ' · <span style="color:#b26a00;">birth place not saved: current GPS used</span>' : '') + '</div>'
      + '<div style="display:flex;gap:6px;margin-bottom:6px;">' + col('Hour', 3) + col('Day', 2) + col('Month', 1) + col('Year', 0) + '</div>'
      + (I.heluoYearPillar !== I.solarYearPillar ? '<div style="font-size:11px;color:#6a1b9a;margin-bottom:6px;">Born after the Winter Solstice: Heluo year ' + I.heluoYearPillar + ' (solar year pillar ' + I.solarYearPillar + ').</div>' : '')
      + '<div style="font-size:12px;color:#333;line-height:1.6;margin-bottom:8px;">'
      + 'Heaven number <b>' + N.heaven + '</b> (' + N.odd.join('+') + ') → <b>' + triLbl(R.heavenTrigram) + '</b>' + (R.five ? ' (5 · ' + R.fiveCycle + ' cycle)' : '') + '<br>'
      + 'Earth number <b>' + N.earth + '</b> (' + N.even.join('+') + ') → <b>' + triLbl(R.earthTrigram) + '</b><br>'
      + 'Heaven trigram ' + (R.heavenUp ? 'on top' : 'below') + ' · ' + (I.o.yangDun ? 'Yang Dun' : 'Yin Dun') + ' · ' + SEASON[I.o.season] + '</div>'
      + luckTop
      + yyBalance(N)
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
      + fmtCard('Xian Tian ' + R.xianTian.n + ' ' + esc(hexName(R.xianTian.n)) + ' · moving line ' + R.moving.line, R.xianTian, lineNow(R.cyclesXT, R.moving.line), R.cyclesXT, null,
          '<div style="font-size:11px;color:#555;">Proper position ' + yn(R.positionXT) + ' · proper support ' + yn(R.supportXT) + (R.prevailingXT ? '<br>Prevailing: ' + R.prevailingXT : '') + '</div>' + hexText(R.xianTian.n))
      + (R.houTian ? fmtCard('Hou Tian ' + R.houTian.hex.n + ' ' + esc(hexName(R.houTian.hex.n)) + ' · moving line ' + R.houTian.line + (R.houTian.rule === 'special' ? ' · special 29/3/39' : ''), R.houTian.hex, lineNow(R.cyclesHT, R.houTian.line), R.cyclesHT, null,
          '<div style="font-size:11px;color:#555;">Proper position ' + yn(R.positionHT) + ' · proper support ' + yn(R.supportHT) + (R.prevailingHT ? '<br>Prevailing: ' + R.prevailingHT : '') + '</div>' + hexText(R.houTian.hex.n)) : '')
      + '</div>' + sixNat(R)
      // Edu, 11/11/2026: each derived hexagram next to its mother — one row for the Xian Tian, one for the Hou Tian
      + '<div style="font-size:11px;font-weight:600;color:#4527a0;margin-top:10px;">From the Xian Tian</div>'
      + '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:3px;">'
      + small('Xian Tian', R.xianTian, 'XT', 'mother') + small('Hu Gua', R.huXT, 'XT', 'hu') + small('Opposite', R.oppositeXT, 'XT', 'opp') + small('Inverse', R.inverseXT, 'XT', 'inv') + '</div>'
      + (R.houTian ? '<div style="font-size:11px;font-weight:600;color:#4527a0;margin-top:10px;">From the Hou Tian</div>'
        + '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:3px;">'
        + small('Hou Tian', R.houTian.hex, 'HT', 'mother') + (R.huHT ? small('Hu Gua', R.huHT, 'HT', 'hu') : '') + (R.oppositeHT ? small('Opposite', R.oppositeHT, 'HT', 'opp') + small('Inverse', R.inverseHT, 'HT', 'inv') : '') + '</div>' : '')
      + newNatalReading(R, g === 'M', c.lon)
      + (root.XKDGHeluoDS && root.XKDGHeluoDS.plannerHtml ? root.XKDGHeluoDS.plannerHtml(_chart) : '')
      + (R.cyclesXT.length ? cycleTable('Xian Tian cycles · age ' + nowAge + ' now · tap a line', R.cyclesXT, y0, nowAge, R.xianTian) + cycleTable('Hou Tian cycles', R.cyclesHT, y0, nowAge, R.houTian.hex) + annualSection(R) : '<div style="color:#c0392b;font-size:12px;">No moving line found.</div>');

    out.innerHTML = h;
  }

  root.XKDGHeluo = { natal: natal, fromPillars: fromPillars, heluoYearOf: heluoYearOf, seasonTerms: seasonTerms, hexOf: hexOf, hexFrom: hexFrom,
    TRI: TRI, TRI_CN: TRI_CN, TRI_EL: TRI_EL, STEMS: STEMS, BRANCHES: BRANCHES, STEM_PY: STEM_PY, BR_PY: BR_PY,
    heavenTrigram: heavenTrigram, earthTrigram: earthTrigram, lineBranches: lineBranches, houTian: houTian,
    properPosition: properPosition, properSupport: properSupport, huGua: huGua, cycles: cycles,
    annual: annual, annualHex: annualHex, monthlyHex: monthlyHex, qiMonth: qiMonth, QI_EN: QI_EN, dailyHex: dailyHex, monthStarts: monthStarts, open: open,
    currentChart: function () { return _chart; },
    periods: { months: msTST, annual: annualPeriods, month: monthPeriods, block: blockPeriods, day: dayPeriods, dayMs: dayMs },
    ui: { sphTime: sphTime, sphereInfo: sphereInfo, sphOpts: sphOpts, sphGet: sphGet, qiYun: qiYun, cycleHexSvg: cycleHexSvg, lineBody: lineBody, readAge: readAge, timeReading: timeReading, hexName: hexName, najiaLine: najiaLine } };
  root.openHeluoLishu = open;
  // ── He Luo inside the XKDG Date Selection (Edu, 11/11/2026): Person A's chart without opening the window ──
  // chartA() → { c, R, male, Pn } or { err } ; ensure(cb) loads Na Jia, texts and the Date Selection files, then calls cb.
  root.XKDGHeluo.chartA = function () {
    var date = ($('person-date') || {}).value, time = ($('person-time') || {}).value; if (!date || !time) return { err: 'birth' };
    var nm = (($('person-name') || {}).value || '').trim() || 'Person A', g = genderGet(nm); if (g !== 'M' && g !== 'F') return { err: 'gender' };
    var geo = null; try { geo = root._personBirthGeo('A'); } catch (e) {}
    var lon0 = parseFloat(($('longitude') || {}).value), utc0 = parseFloat(($('utc-offset') || {}).value) || 0;
    var c = { name: nm, date: date, time: time, lon: geo ? geo.lon : lon0, utc: geo ? geo.utc : utc0, dst: !!(geo && geo.dst) }, R = null;
    try { R = compute(c, g === 'M'); } catch (e) {}
    return R ? { c: c, R: R, male: g === 'M', Pn: R.input.Pn } : { err: 'longitude' };
  };
  // chartOf('A'|'B') (Edu 15/11/2026, session 52): the same for Person B; memoised on the birth data, for the date scans.
  var _chMemo = {};
  root.XKDGHeluo.chartOf = function (who) {
    var B = who === 'B', date = ($(B ? 'person-date-b' : 'person-date') || {}).value, time = ($(B ? 'person-time-b' : 'person-time') || {}).value; if (!date || !time) return { err: 'birth' };
    var nm = (($(B ? 'person-name-b' : 'person-name') || {}).value || '').trim() || (B ? 'Person B' : 'Person A'), g = genderGet(nm); if (g !== 'M' && g !== 'F') return { err: 'gender' };
    var geo = null; try { geo = root._personBirthGeo(B ? 'B' : 'A'); } catch (e) {}
    var lon0 = parseFloat(($('longitude') || {}).value), utc0 = parseFloat(($('utc-offset') || {}).value) || 0;
    var c = { name: nm, date: date, time: time, lon: geo ? geo.lon : lon0, utc: geo ? geo.utc : utc0, dst: !!(geo && geo.dst) };
    var key = [B ? 'B' : 'A', date, time, g, c.lon, c.utc, c.dst].join('|'), hit = _chMemo[B ? 'B' : 'A']; if (hit && hit.key === key) return hit;
    var R = null; try { R = compute(c, g === 'M'); } catch (e) {}
    var out = R ? { c: c, R: R, male: g === 'M', Pn: R.input.Pn, key: key } : { err: 'longitude' };
    if (R) _chMemo[B ? 'B' : 'A'] = out;
    return out;
  };
  var _ensQ = null;
  root.XKDGHeluo.ready = function () { return !!(NJ() && TX() && root.XKDGHeluoDS && root.XKDG_HELUO_SCORES); };
  root.XKDGHeluo.ensure = function (cb) {
    if (root.XKDGHeluo.ready()) { cb(); return; }
    if (_ensQ) { _ensQ.push(cb); return; }
    _ensQ = [cb]; loadNajia(); loadTexts(); loadDS();
    var n = 0, iv = setInterval(function () {
      if (!root.XKDGHeluo.ready() && ++n < 150) return;
      clearInterval(iv); var q = _ensQ; _ensQ = null; if (root.XKDGHeluo.ready()) q.forEach(function (f) { try { f(); } catch (e) {} });
    }, 100);
  };
  // ── Session 53 (Edu 16/11/2026): He Luo is not finished — closed to the students (app-bazi.js xkdgHeluoAllowed).
  // Without these entry points every He Luo use in the app (Charts menu, ☯ buttons and chips of the scan, the mother
  // hexagram of the persons, ◎ HLLS Mother, Luck / Correct purposes, the Assistant's He Luo tools) stays off.
  try {
    var _allowed = typeof root.xkdgHeluoAllowed === 'function' ? root.xkdgHeluoAllowed() : true;
    if (!_allowed) {
      root.XKDGHeluo = undefined; root.openHeluoLishu = undefined; root.openHeluoLishuFor = undefined;
      var _hideHL = function () {
        try {
          ['[data-filter="hlls-mother"]', '#hlls-line', '#p-mother'].forEach(function (q) { var el = document.querySelector(q); if (el) el.style.display = 'none'; });
          var ps = document.querySelectorAll('option[value="luck"], option[value="correct"]');
          Array.prototype.forEach.call(ps, function (o) { var sel = o.parentNode; var was = o.selected; o.remove(); if (was && sel) { sel.selectedIndex = 0; } });
        } catch (e) {}
      };
      if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _hideHL); else _hideHL(); }
    }
  } catch (e) {}
})(typeof window !== 'undefined' ? window : globalThis);
