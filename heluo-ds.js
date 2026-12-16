// He Luo Li Shu — Date Selection "a cascata" + cycle reading (Edu, 10/11/2026; HLLS project docs:
// hlls-regole-lettura-wealth.md, hlls-luck-cascata.md, hlls-piano-software.md).
// Port of the Node prototypes heluo-test/cmp/ds_cascata.js (option luck2, rule of 旺) and luck.js with their
// DEFAULT options; weights FIXED (Edu, 10/11: fixed until the test on a new group of 20–30 events).
// Needs: XKDGHeluo (heluo-lishu.js), HeluoNaJia (heluo-najia.js), XKDG_HELUO_SCORES (heluo-scores.js),
// XKDGSolarTime (solar-time.js), lunar-javascript (Solar). Always TRUE SOLAR TIME of the place; never Beijing dates.
// The core is pure and runs in Node too (heluo-test/cmp/ds_app_check.js compares it with the prototype).
(function (root) {
  'use strict';
  function H() { return root.XKDGHeluo; }
  function NJ() { return root.HeluoNaJia; }
  function SC() { return root.XKDG_HELUO_SCORES; }
  function STm() { return root.XKDGSolarTime; }
  function SOL() { return root.Solar || (root.Lunar && root.Lunar.Solar); }

  var BR = '子丑寅卯辰巳午未申酉戌亥', ST = '甲乙丙丁戊己庚辛壬癸';
  var TRI_EL = { Qian: 'Metal', Dui: 'Metal', Li: 'Fire', Zhen: 'Wood', Xun: 'Wood', Kan: 'Water', Gen: 'Earth', Kun: 'Earth' };
  var BR_EL = { 子: 'Water', 丑: 'Earth', 寅: 'Wood', 卯: 'Wood', 辰: 'Earth', 巳: 'Fire', 午: 'Fire', 未: 'Earth', 申: 'Metal', 酉: 'Metal', 戌: 'Earth', 亥: 'Water' };
  var GEN = { Wood: 'Fire', Fire: 'Earth', Earth: 'Metal', Metal: 'Water', Water: 'Wood' };
  var CTRL = { Wood: 'Earth', Earth: 'Water', Water: 'Fire', Fire: 'Metal', Metal: 'Wood' };
  var LIUHE = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  var SANHE = ['申子辰', '亥卯未', '寅午戌', '巳酉丑'];
  var BR_TRI = ['Kan', 'Gen', 'Gen', 'Zhen', 'Xun', 'Xun', 'Li', 'Kun', 'Kun', 'Dui', 'Qian', 'Qian']; // Time 1
  var CLASH_TRI = { Kan: 'Li', Li: 'Kan', Gen: 'Kun', Kun: 'Gen', Zhen: 'Dui', Dui: 'Zhen', Xun: 'Qian', Qian: 'Xun' };
  var EL_BR = ['Water', 'Earth', 'Wood', 'Wood', 'Earth', 'Fire', 'Fire', 'Earth', 'Metal', 'Metal', 'Earth', 'Water'];
  var REL = { P: 'Parent', W: 'Wealth', G: 'Ghost', C: 'Children', B: 'Brothers' };
  function clash(b) { return BR[(BR.indexOf(b) + 6) % 12]; }
  // Cures (Edu, 11/11/2026): yin/yang of a hexagram from its trigrams, as in the natal reading — Qian, Zhen, Kan, Gen are
  // yang, Kun, Xun, Li, Dui yin. Two yang trigrams = yang, two yin = yin, one and one = neutral.
  var YANG_T = { Qian: 1, Zhen: 1, Kan: 1, Gen: 1 };
  function yyTri(h) { var n = (YANG_T[h.upper] ? 1 : 0) + (YANG_T[h.lower] ? 1 : 0); return n === 2 ? 'yang' : n === 0 ? 'yin' : null; }
  // Natal voids (Edu, 11/11/2026): counted from the DAY pillar. A void branch that stands in the bazi NEXT to the branch
  // that clashes it (hour–day, day–month, month–year) comes out of the void; far apart (e.g. month and hour) it does not.
  // → { all: the two void branches, out: those released by the adjacent clash, list: the ones still void }
  function natalVoids(Pn) {
    var v = voids(Pn.day), br = [Pn.hour[1], Pn.day[1], Pn.month[1], Pn.year[1]], out = [];
    v.forEach(function (b) { for (var i = 0; i < 3; i++) if ((br[i] === b && br[i + 1] === clash(b)) || (br[i + 1] === b && br[i] === clash(b))) { if (out.indexOf(b) < 0) out.push(b); } });
    return { all: v, out: out, list: v.filter(function (b) { return out.indexOf(b) < 0; }) };
  }
  function brTri(b) { return BR_TRI[BR.indexOf(b)]; }

  // relation of element `el` for the person `pers`
  function rel(pers, el) {
    if (el === pers) return 'B';
    if (GEN[pers] === el) return 'C';
    if (CTRL[pers] === el) return 'W';
    if (CTRL[el] === pers) return 'G';
    return 'P';
  }
  // HLLS rule 1: one-element hexagram = that element; two elements = trigram of the line
  function persona(hx, line) { var u = TRI_EL[hx.upper], l = TRI_EL[hx.lower]; return u === l ? u : (line <= 3 ? l : u); }

  // ── Fixed weights (ds_cascata.js) ─────────────────────────────────────────
  var PURPOSES = {
    wealth:  { label: 'Wealth · income, sale, contract',      w: { W: 2, C: 1, P: 0, G: 0, B: -1 } }, // 食傷生財; 比劫奪財
    output:  { label: 'Output · launch, creation, giving',     w: { C: 2, B: 1, W: 0, G: 0, P: -1 } }, // 梟神奪食
    parent:  { label: 'Parent · contracts, documents, study',  w: { P: 2, G: 1, B: 0, C: 0, W: -1 } }, // 官生印; 財壞印
    officer: { label: 'Officer · appointment, position',       w: { G: 2, W: 1, P: 0, B: 0, C: -1 } }  // 財生官; 傷官見官
  };
  // Timeliness (Edu, 9/11): Earth in 辰未戌丑 and in summer; the others in their season and in that of who generates them
  var SEASON = { 寅: 'Wood', 卯: 'Wood', 辰: 'Wood', 巳: 'Fire', 午: 'Fire', 未: 'Fire', 申: 'Metal', 酉: 'Metal', 戌: 'Metal', 亥: 'Water', 子: 'Water', 丑: 'Water' };
  function timely(el, mb) {
    var earthM = '辰未戌丑'.indexOf(mb) >= 0;
    if (el === 'Earth') return earthM || SEASON[mb] === 'Fire';
    var genBy = Object.keys(GEN).filter(function (k) { return GEN[k] === el; })[0];
    if (SEASON[mb] === el || SEASON[mb] === genBy) return true;
    return genBy === 'Earth' && earthM;
  }
  // 旺: the element in its own season; Earth in 辰未戌丑 (Edu, 10/11)
  function wang(el, mb) { return el === 'Earth' ? '辰未戌丑'.indexOf(mb) >= 0 : ({ 寅: 'Wood', 卯: 'Wood', 巳: 'Fire', 午: 'Fire', 申: 'Metal', 酉: 'Metal', 亥: 'Water', 子: 'Water' })[mb] === el; }
  function voids(p) { var x = ((BR.indexOf(p[1]) - ST.indexOf(p[0])) % 12 + 12) % 12; return [BR[(x + 10) % 12], BR[(x + 11) % 12]]; }

  // Edu, 11/11/2026 (Microsoft listing): 1) directional combination (三會): if the line branch completes 寅卯辰 Wood,
  // 巳午未 Fire, 申酉戌 Metal or 亥子丑 Water with the year, month and day branches, the line takes the element of the
  // combination (relation on the person included) and is very strong (+1); the branches of the combination do not
  // control it. 2) a branch void in the natal chart comes out of the void on the day with the same branch (填實).
  // 3) a control by a time branch whose element is the relation of the purpose (Wealth for a Wealth event) is no penalty.
  // 4) the line of the annual that rules the month (line k for months 2k-1 and 2k) is scored as its own level, read in
  //    the monthly hexagram.
  var SANHUI = { Wood: '寅卯辰', Fire: '巳午未', Metal: '申酉戌', Water: '亥子丑' };
  function sanhui(b, T) {
    var have = b + T.y + T.m + T.d;
    for (var el in SANHUI) if (SANHUI[el].indexOf(b) >= 0 && SANHUI[el].split('').every(function (x) { return have.indexOf(x) >= 0; })) return el;
    return null;
  }
  // ── Voids in time (Edu, 12/11/2026) ──
  // A void timely in the birth month is STILL void, but comes out easily: with the same branch in the year, month or day
  // (填實), with a clash from the time by a branch that is timely (in the season of the date), or when a moving line of the
  // time carries the branch (what moves cannot be void). An untimely void hardly comes out: it needs a year AND a month
  // that make it timely; then the same three ways. At birth (V.birth) nothing releases it (only the adjacent clash, natalVoids).
  // V = { list: natal voids, mb: birth month branch, moved: branches of the moving lines, birth: true|false }
  function voidExit(b, mbBirth, T, moved) {
    var el = BR_EL[b], cl = clash(b), Ts = [T.y, T.m, T.d], easy = timely(el, mbBirth);
    var gate = easy || (!!T.y && !!T.m && timely(el, T.y) && timely(el, T.m));
    var how = !gate ? null : Ts.indexOf(b) >= 0 ? 'same' : (Ts.indexOf(cl) >= 0 && T.m && timely(BR_EL[cl], T.m)) ? 'clash' : (moved && moved.indexOf(b) >= 0) ? 'moved' : null;
    return { easy: easy, gate: gate, out: !!how, how: how };
  }
  // branches of the moving lines of the time: annual moved line, line of the month, line of the day (block hexagram)
  function movedBranches(p) {
    var br = function (n, l) { return n && l ? NJ()[n].lines[l - 1].branch : null; };
    return [br(p.id.year[0], p.id.year[1]), br(p.month.hex.n, p.month.line), br(p.id.day[0], p.id.day[1])].filter(Boolean);
  }
  var VOID_HOW = { same: 'filled by the same branch', clash: 'clashed by a timely branch', moved: 'it moves' };
  // time judgement of branch b against year, month, day branches (T = { y, m, d }); natVoids = list or V (see voidExit)
  function tempo(b, T, natVoids, favEl) {
    var sh = sanhui(b, T), el = sh || BR_EL[b], note = [], t = 0;
    if (sh) { t += 1; note.push('三會 ' + sh + ' combination'); }
    if (timely(el, T.m)) { t += 1; note.push('timely'); }
    [['Y', T.y], ['M', T.m], ['D', T.d]].forEach(function (kx) {
      var k = kx[0], x = kx[1];
      if (x === b) { t += 1; note.push('same ' + k); }
      else if (sh && SANHUI[sh].indexOf(x) >= 0) { /* same combination: ally */ }
      else if (LIUHE[b] === x) { t += 1; note.push('六合 ' + k); }
      else if (clash(b) === x) {
        // an element at full strength (旺) clashed by an untimely branch is not broken: it is excited (Edu, 10/11)
        if (wang(el, T.m) && !timely(BR_EL[x], T.m)) { t += 1; note.push('冲 ' + k + ' (excites)'); }
        else { t -= 2; note.push('冲 ' + k); }
      }
      else if (SANHE.some(function (s) { return s.indexOf(b) >= 0 && s.indexOf(x) >= 0; })) { t += 0.5; note.push('三合 ' + k); }
      var forte = wang(el, T.m);
      if (x !== b && CTRL[BR_EL[x]] === el && !(forte && !timely(BR_EL[x], T.m))) {
        if (favEl && BR_EL[x] === favEl) note.push('剋 ' + k + ' by the purpose relation (no penalty)'); else { t -= 0.5; note.push('剋 ' + k); } }
    });
    var V = natVoids && natVoids.list ? natVoids : { list: natVoids || [], birth: true };
    if (V.list.indexOf(b) >= 0) {
      var vx = V.birth ? { easy: V.mb ? timely(BR_EL[b], V.mb) : false, out: false } : voidExit(b, V.mb, T, V.moved);
      if (vx.out) note.push('void out (' + VOID_HOW[vx.how] + ')');
      else { t -= 1; note.push('空 void'); note.push(vx.easy ? 'void easy to leave (timely at birth)' : 'void hard to leave (untimely at birth)'); }
    }
    return { t: t, note: note };
  }
  // Qi flow between hexagrams in a row, general rule (Edu, 12/11/2026, afternoon): what is on the left strengthens what is
  // on its right in the same place if it generates it or is the same element (×1.5), weakens it if it controls it (×0.5);
  // every other case ×1. Trigrams: lower with lower, upper with upper. Lines: same position (line 3 of the cycle → line 3
  // of the annual). Row: cycle → annual → monthly → block → day. (The Luck keep their own flowMul: ×0.5 in all other cases.)
  function flowEl(a, b) { return !a || !b ? 1 : a === b || GEN[a] === b ? 1.5 : CTRL[a] === b ? 0.5 : 1; }
  // isVoid(branch) → true while the branch is void and has not come out: a void line feeds nobody (Edu 13/11, 43 l5 酉)
  function lineFlow(prevN, curN, pos, isVoid) { if (!prevN) return 1; var P = NJ()[prevN].lines[pos - 1];
    return isVoid && isVoid(P.branch) ? 1 : flowEl(P.el, NJ()[curN].lines[pos - 1].el); }
  // Speak (Edu 13/11, his 2026: 16 l5 申 B in Zhen = Heaven Luck, matching HT 43 l5 酉 B void): criticism of the Brothers
  // that falls in a Luck trigram, on a line whose twin in the cycle hexagram is a void Brothers, has no substance — warning only
  function critEmpty(ctx, pers, n, l, perN, isVoid) {
    if (!perN) return false;
    var t = TRI_OF(n)[l > 3 ? 0 : 1], P = NJ()[perN].lines[l - 1];
    var lk = ['heaven', 'earth', 'fame'].map(function (k) { return ctx.prof.K[k].t; }).concat(ctx.profD ? ['heaven', 'earth', 'fame'].map(function (k) { return ctx.profD.K[k].t; }) : []);
    return lk.indexOf(t) >= 0 && rel(pers, P.el) === 'B' && isVoid(P.branch);
  }
  // ── The purpose in the trigrams (Edu 12/11/2026, on his Wealth years 2009–13) ──
  // Not only the line: the relation of the purpose also lives in the trigrams and in the Hu of the hexagrams of the time,
  // each one strengthened or weakened by the trigram in the same place of the hexagram on its left (flowEl; the Hu flows
  // from its own hexagram). Relation of the purpose +, the price (XK_ATT) −. Wealth feeds the Ghost (財生殺): for a Wealth
  // purpose, Ghost trigrams take away when Wealth is there (on a line or in a trigram) — his 2005–08: Wealth on the cycle
  // line, Fire in every annual, no peak. Weights chosen by Claude (to be confirmed).
  // seq = [[label, hexN, prevN|null, weight, which]] — which: 'both' (default), 'other:upper'/'other:lower' for a native
  // (only the half where the person is not), huLines = [lo, up] booleans for the Hu trigrams counted (null = both)
  function triRows(seq) {
    var out = [];
    seq.forEach(function (x) {
      var tr = TRI_OF(x[1]), pv = x[2] ? TRI_OF(x[2]) : null, w = x[3], which = x[4] || 'both', nx = x[6] ? TRI_OF(x[6]) : null;
      [0, 1].forEach(function (i) {
        if (which !== 'both' && which !== (i ? 'lower' : 'upper')) return;
        // backward flow (Edu 13/11): the trigram in the same place of the smaller hexagram on the right generates it → ×1.5
        var fb = nx && GEN[TRI_EL[nx[i]]] === TRI_EL[tr[i]] ? 1.5 : 1;
        out.push({ n: x[1], lbl: (i ? 'lower ' : 'upper ') + tr[i] + ' of ' + x[0] + ' ' + x[1], t: tr[i], f: (pv ? flowEl(TRI_EL[pv[i]], TRI_EL[tr[i]]) : 1) * fb, fb: fb, from: nx ? nx[i] : null, prevT: pv ? pv[i] : null, w: w });
      });
      var hu = H().huGua(H().hexFrom(tr[0], tr[1]).lines), hl = x[5] || [true, true];
      [[hu.upper, tr[0], hl[1], 'upper'], [hu.lower, tr[1], hl[0], 'lower']].forEach(function (h) {
        if (h[2]) out.push({ n: x[1], lbl: h[3] + ' Hu ' + h[0] + ' of ' + x[0] + ' ' + x[1], t: h[0], f: flowEl(TRI_EL[h[1]], TRI_EL[h[0]]), w: w / 2 });
      });
    });
    return out;
  }
  // wHex = hexagrams with Wealth on the line read; the Ghost takes away only inside a hexagram that also holds Wealth
  // Void trigram (Edu 12/11, on his Dui = 酉): a trigram whose branches (Time 1) are all natal voids counts nothing, neither
  // help nor price, until one of them comes out (voidExit: same branch, timely clash, moving line). V = { list, mb, T, moved, birth }
  function triVoid(t, V) {
    if (!V || !V.list || !TRI_BR[t].every(function (b) { return V.list.indexOf(b) >= 0; })) return false;
    return V.birth || !TRI_BR[t].some(function (b) { return voidExit(b, V.mb, V.T, V.moved).out; });
  }
  // Brothers strong in hexagram n: a direct Brothers trigram that is not void (Edu 13/11, with o2.bro = Brothers on the line read)
  function broIn(pers, n, V) { return TRI_OF(n).some(function (t) { return rel(pers, TRI_EL[t]) === 'B' && !triVoid(t, V); }); }
  // o2 (Edu 13/11, all optional): opp = trigrams that do not count as Wealth (opposites of the year Luck, for Edu Xun: they
  // neither help nor feed the Fire); bro = hexagrams with Brothers on the line read; near = { hexN: [neighbour hexN] } in
  // the row; luckD = Luck trigrams of the day pillar (Speak, Support): never a price, they count + ("in harmony with that Luck")
  function triScore(pers, X, A, rows, wHex, V, o2) {
    o2 = o2 || {};
    var o = { plus: [], minus: [], ghost: [], voidT: [], oppW: [], chain: [], ctl: [], s: 0, gOn: false };
    if (!X) return o;
    var opp = o2.opp || [], lD = o2.luckD || [];
    rows.forEach(function (x) { var r = rel(pers, TRI_EL[x.t]), hu = x.lbl.indexOf('Hu') >= 0;
      if ((r === X || r === A || (X === 'W' && r === 'G')) && triVoid(x.t, V)) { o.voidT.push(x); return; }
      if (r === X) { if (X === 'W' && opp.indexOf(x.t) >= 0) o.oppW.push(x); else o.plus.push(x); }
      if (A && r === A) {
        if (lD.indexOf(x.t) >= 0) { x.dl = true; o.plus.push(x); }
        // Wealth (Edu 13/11): Brothers that feed the Children of the bigger hexagram on the left are not a price (B → C → W)
        else if (X === 'W' && !hu && x.prevT && rel(pers, TRI_EL[x.prevT]) === 'C') o.chain.push(x);
        else o.minus.push(x);
      }
      // 財生殺 only from a direct Fire trigram, not from the Hu (Edu 12–13/11)
      if (X === 'W' && r === 'G' && !hu) o.ghost.push(x); });
    function sum(a) { return a.reduce(function (z, x) { return z + x.w * x.f; }, 0); }
    var wh = (wHex || []).concat(o.plus.map(function (x) { return x.n; }));
    o.ghost = o.ghost.filter(function (x) { return wh.indexOf(x.n) >= 0; });
    // "when the Brothers are strong, the Ghost is needed to control them" (Edu 13/11): Fire in the same hexagram as strong
    // Brothers, or in the hexagram next to it in the row (6/9/2011: Qian of block 11 → Li of day 36), controls them
    var bro = o2.bro || [], near = o2.near || {};
    function strong(n) { return bro.indexOf(n) >= 0 || broIn(pers, n, V); }
    o.ctl = o.ghost.filter(function (x) { return strong(x.n) || (near[x.n] || []).some(strong); });
    o.ghost = o.ghost.filter(function (x) { return o.ctl.indexOf(x) < 0; }); o.gOn = o.ghost.length > 0;
    o.s = Math.round((sum(o.plus) - sum(o.minus) - (o.gOn ? sum(o.ghost) : 0)) * 100) / 100;
    return o;
  }
  function fArr(f, fb) { return (fb > 1 ? ' ↩' : '') + (f / (fb || 1) > 1 ? ' ↑' : f / (fb || 1) < 1 ? ' ↓' : ''); }
  // one level of the cascade: line `line` of hexagram hexN; text score moved ±1 towards the version chosen by time;
  // prevN = hexagram on its left in the row: the relation of the line counts ×fl (lineFlow)
  function level(hexN, line, pers, purpose, T, natVoids, prevN) {
    var favEl = Object.keys(GEN).filter(function (e) { return PURPOSES[purpose].w[rel(pers, e)] === 2; })[0];
    var L = NJ()[hexN].lines[line - 1], sh = sanhui(L.branch, T), r = rel(pers, sh || L.el), tm = tempo(L.branch, T, natVoids, favEl);
    var s = SC()[hexN].l[line], V = Math.sign(tm.t), txt = Math.max(-2, Math.min(2, s + V)), rs = PURPOSES[purpose].w[r], fl = lineFlow(prevN, hexN, line);
    return { hexN: hexN, line: line, b: L.branch, el: sh || L.el, r: r, rs: rs, fl: fl, tm: tm, s: s, V: V, txt: txt, fushen: L.fushen, tot: rs * fl + tm.t + txt };
  }

  // ── Moment → cascade (heluo_cmp.js predict, method A, monthly rule 'edu') ─────────────────────
  function bjMs(P) { var b = P.meta.beijing; return Date.UTC(b.y, b.mo - 1, b.d, b.h, b.mi, b.s || 0); }
  function wsYear(P) { var y = P.meta.beijing.y; return bjMs(P) >= H().seasonTerms(y).WS.getTime() ? y + 1 : y; }
  // TST calendar day (ms at 00:00) of a Beijing-naive instant (the 中氣 that opened the month)
  function tstDay(bjDate, lon) {
    var utc = bjDate.getTime() - 8 * 3600000, tst = new Date(utc + (lon * 4 + STm().equationOfTimeMinutes(new Date(utc))) * 60000);
    return Date.UTC(tst.getUTCFullYear(), tst.getUTCMonth(), tst.getUTCDate());
  }
  function predict(R, Pe, lon) {
    var Y = wsYear(Pe), y0 = R.input.o.year, age = Y - y0 + 1, per = null, hx = null, phase = null;
    R.cyclesXT.forEach(function (c) { if (age >= c.from && age <= c.to) { per = c; hx = R.xianTian; phase = 'XT'; } });
    if (!per && R.houTian) R.cyclesHT.forEach(function (c) { if (age >= c.from && age <= c.to) { per = c; hx = R.houTian.hex; phase = 'HT'; } });
    try { if (U().readAge) U().readAge(age); } catch (e) {} // readings by age of life (heluo-texts-age.js)
    if (!per) return { age: age, none: true };
    var k = age - per.from + 1, startYear = y0 + per.from - 1;
    var a = H().annualHex(hx.lines, per.line, k, startYear % 2 === 0);
    // monthly (Edu, 10/11/2026): month index from the 中氣, line k of the annual for months 2k-1 and 2k
    var qm = H().qiMonth(Pe), mo = H().monthlyHex(a.hex.lines, qm.index);
    var t = Pe.meta.tst, tday = Date.UTC(t.y, t.mo - 1, t.d);
    var dayIdx = Math.max(0, Math.round((tday - tstDay(qm.qi, lon)) / 86400000)), dh = H().dailyHex(mo.hex.lines, dayIdx + 1);
    return { age: age, year: Y, phase: phase, hx: hx, per: per, k: k, annual: a, month: mo, daily: dh, dayOfMonth: dayIdx + 1,
      id: { cycle: [hx.n, per.line], year: [a.hex.n, a.moved], month: [mo.hex.n, 0], lord: [dh.block.n, dh.lord], day: [dh.block.n, dh.line], dayHex: [dh.hex.n, dh.line] } };
  }

  // ── The three Luck (luck.js, defaults: vuoti on, exit only by clashing branches, no opposites from branches, bridge 'esa') ──
  var LW = { A: { a: 0.25, m: 0.5, g: 1 }, B: { c: 0.25, a: 0.5, g: 1 }, C: { c: 0.25, h: 0.25, a: 0.25, m: 0.5, b: 0.5, g: 0.75 } };
  var YY = { low: 1.5, high: { M: { heaven: 0.5, earth: -0.5 }, F: { heaven: -0.5, earth: 0.5 } } };
  var TM = { 2: 1.5, 1: 1.25, 0: 1, '-1': 0.75, '-2': 0.5 };
  var TMK = { 2: '旺', 1: '相', 0: '休', '-1': '囚', '-2': '死' };
  var TRI_BR = {}; BR_TRI.forEach(function (t, i) { (TRI_BR[t] = TRI_BR[t] || []).push(BR[i]); });
  var _triOf = null;
  function TRI_OF(n) {
    if (!_triOf) { _triOf = {}; Object.keys(TRI_EL).forEach(function (u) { Object.keys(TRI_EL).forEach(function (l) { var h = H().hexFrom(u, l); _triOf[h.n] = [h.upper, h.lower]; }); }); }
    return _triOf[n];
  }
  function timeK(tri, mbi) { var se = EL_BR[mbi], e = TRI_EL[tri]; return e === se ? 2 : GEN[se] === e ? 1 : GEN[e] === se ? 0 : CTRL[e] === se ? -1 : -2; }
  function triVuoto(t, dp, yb, mb) {
    var v = voids(dp);
    return TRI_BR[t].every(function (b) { return v.indexOf(b) >= 0 && !timely(TRI_EL[t], mb) && clash(b) !== yb; });
  }
  function profile(R, Pn, male, LS) { // LS: set of Luck (default R.luck, from the year; R.luckDay from the day pillar)
    LS = LS || R.luck;
    var N = R.numbers, mbi = BR.indexOf(Pn.month[1]);
    var rY = N.heaven / N.monthAvg.yang - 1, rE = N.earth / N.monthAvg.yin - 1;
    var xt = R.xianTian, ht = R.houTian && R.houTian.hex;
    var nat = [xt.upper, xt.lower, R.huXT.upper, R.huXT.lower].concat(ht ? [ht.upper, ht.lower, R.huHT.upper, R.huHT.lower] : []);
    var yb = BR[R.input.p.branches[0]], K = {};
    ['heaven', 'earth', 'fame'].forEach(function (k) {
      var t = LS[k], op = LS.opposite[k], tk = timeK(t, mbi), yy = 1, yt = 'in line';
      if (k === 'heaven') { if (rY < -0.25) { yy = YY.low; yt = 'yang deficient'; } else if (rY > 0.25) { yy = YY.high[male ? 'M' : 'F'].heaven; yt = 'yang in excess'; } }
      if (k === 'earth') { if (rE < -0.25) { yy = YY.low; yt = 'yin deficient'; } else if (rE > 0.25) { yy = YY.high[male ? 'M' : 'F'].earth; yt = 'yin in excess'; } }
      if (k === 'fame') yt = '—';
      var m = yy * TM[tk], vu = triVuoto(t, Pn.day, yb, Pn.month[1]);
      K[k] = { t: t, op: op, inNat: nat.indexOf(t) >= 0, opNat: nat.indexOf(op) >= 0, tk: tk, tkCn: TMK[tk], yy: yy, yt: yt, m: vu ? 0 : m, mPieno: m, vuoto: vu };
    });
    return { K: K, rY: rY, rE: rE };
  }
  function bridge(L, tr) { // Water–Fire Luck/opposite reconciled by Wood in the same hexagram (通關)
    if (!(['Kan', 'Li'].indexOf(L.t) >= 0 && ['Kan', 'Li'].indexOf(L.op) >= 0)) return false;
    return tr.some(function (t) { return t === 'Zhen' || t === 'Xun'; });
  }
  // Qi flow (Edu, 12/11/2026): hexagrams in a row, left to right (cycle → annual → monthly → block → day; the Hu of the
  // cycle is a side branch cycle → Hu). Lower with lower, upper with upper. The trigram on the right is strengthened (×1.5)
  // if the one on the left generates it or is the same element, weakened (×0.5) otherwise. First of the row ×1.
  function flowMul(prev, cur) {
    if (!prev) return [1, 1];
    return [0, 1].map(function (i) { var a = TRI_EL[prev[i]], b = TRI_EL[cur[i]]; return a === b || GEN[a] === b ? 1.5 : 0.5; });
  }
  // row of a day: [level, hexagram number, [upper, lower], flow multipliers]; Hu of the cycle only on lines 2–5
  function luckRow(p, levels) {
    var out = [], prev = null, cy = p.id.cycle[0];
    [['c', cy], ['a', p.id.year[0]], ['m', p.id.month[0]], ['b', p.id.lord[0]], ['g', p.id.dayHex[0]]].forEach(function (x) {
      var tr = TRI_OF(x[1]); if (!levels || levels.indexOf(x[0]) >= 0) out.push([x[0], x[1], tr, flowMul(prev, tr)]); prev = tr; });
    if ((!levels || levels.indexOf('h') >= 0) && p.id.cycle[1] >= 2 && p.id.cycle[1] <= 5) {
      var hu = H().huGua(H().hexFrom(TRI_OF(cy)[0], TRI_OF(cy)[1]).lines), tr = [hu.upper, hu.lower];
      out.splice(levels ? 0 : 1, 0, ['h', hu.n, tr, flowMul(TRI_OF(cy), tr)]);
    }
    return out;
  }
  // multipliers of a Luck for what adds (pos) and what takes away (neg). Void Luck (Edu, 12/11): adds nothing, but its
  // opposite still takes away (it lowers the natural Luck everyone has). Out of the void with a clashing branch of the time.
  function luckMuls(P, T, w) {
    var M = {};
    ['heaven', 'earth', 'fame'].forEach(function (k) {
      var L = P.K[k]; M[k] = { pos: L.m, neg: L.mPieno };
      if (!L.vuoto || !T) return;
      var sc = CLASH_TRI[L.t];
      if ([T.y, T.m, T.d].some(function (b) { return b && brTri(b) === sc; })) { M[k].pos = L.mPieno; if (w) w.push(cap(k) + ' Luck out of the void (' + sc + ')'); }
    });
    return M;
  }
  var LV_NAME = { c: 'cycle', h: 'Hu of the cycle', a: 'annual', m: 'monthly', b: 'block', g: 'day hex' };
  // V (Edu 12/11 evening, his Dui = 酉): an opposite whose branches are natal voids takes nothing away until it comes out
  function luckDay(P, p, T, V) {
    var tot = 0, w = [], M = luckMuls(P, T, w);
    function add(k, v, src) { if (!v) return; var m = v > 0 ? M[k].pos : M[k].neg; tot += v * m; if (m) w.push(src + ' ' + (v > 0 ? '+' : '−') + cap(k)); }
    var row = luckRow(p);
    ['heaven', 'earth', 'fame'].forEach(function (k) {
      var L = P.K[k];
      [['year', T.y, LW.A.a], ['month', T.m, LW.A.m], ['day', T.d, LW.A.g]].forEach(function (x) { if (L.inNat && brTri(x[1]) === L.t) add(k, x[2], x[0] + ' ' + x[1]); });
      [['cycle line', p.id.cycle, LW.B.c], ['annual line', p.id.year, LW.B.a], ['day line', p.id.day, LW.B.g]].forEach(function (x) {
        var b = NJ()[x[1][0]].lines[x[1][1] - 1].branch; if (brTri(b) === L.t) add(k, x[2], x[0] + ' ' + b); });
      row.forEach(function (x) {
        var br = bridge(L, x[2]);
        x[2].forEach(function (t, i) {
          var f = x[3][i], tag = LV_NAME[x[0]] + ' ' + x[1] + (f > 1 ? '↑' : f < 1 ? '↓' : '');
          if (t === L.t) add(k, LW.C[x[0]] * f, tag);
          if (t === L.op && !br && !triVoid(t, V)) add(k, -LW.C[x[0]] * f, tag);
        });
      });
    });
    return { tot: Math.round(tot * 100) / 100, w: w };
  }
  function cap(k) { return k.charAt(0).toUpperCase() + k.slice(1); }

  // ── Context and day score ──────────────────────────────────────────────────
  // R = XKDGHeluo.fromPillars(Pn, male); Pn = birth pillars (XKDGSolarTime)
  function context(R, Pn, male) {
    return { R: R, Pn: Pn, male: !!male, natVoids: natalVoids(Pn).list,   // Edu, 11/11/2026: from the DAY pillar only, minus those released by an adjacent clash in the bazi
       prof: profile(R, Pn, male), profD: R.luckDay ? profile(R, Pn, male, R.luckDay) : null };
  }
  // Two sets of Luck (Edu, 12/11/2026): from the YEAR = what one obtains (money, clients), the default; from the DAY = what
  // one is (study, writing, teaching), for Speak and Support in XKDG, Output and Parent in the old Date Selection.
  var DAY_LUCK = { speak: 1, support: 1, output: 1, parent: 1 };
  function profFor(ctx, key) { return DAY_LUCK[key] && ctx.profD ? ctx.profD : ctx.prof; }
  function scoreDay(ctx, Pe, lon, purpose) {
    var p = predict(ctx.R, Pe, lon); if (p.none) return null;
    var pers = persona(p.hx, p.per.line), T = { y: Pe.year[1], m: Pe.month[1], d: Pe.day[1] };
    var V = { list: ctx.natVoids, mb: ctx.Pn.month[1], moved: movedBranches(p) };
    // Qi flow on the lines (Edu 12/11): each line from the line in the same place of the hexagram on its left
    var c = level(p.id.cycle[0], p.id.cycle[1], pers, purpose, T, V);
    var a = level(p.id.year[0], p.id.year[1], pers, purpose, T, V, p.id.cycle[0]);
    var m = level(p.month.hex.n, p.month.line, pers, purpose, T, V, p.id.year[0]);
    // secondary text (Edu, 11/11/2026): the same line in the changed (day) hexagram, the outcome, at half weight;
    // the primary text is the day line in the block hexagram (cause, action)
    var s2 = level(p.id.dayHex[0], p.id.dayHex[1], pers, purpose, T, V, p.id.lord[0]);
    var d = level(p.id.day[0], p.id.day[1], pers, purpose, T, V, p.month.hex.n);
    // Edu 12/11 (Greece 2019): the line of the annual that rules the month, read in the annual, at half weight
    var am = level(p.id.year[0], p.month.line, pers, purpose, T, V, p.id.cycle[0]);
    var L = luckDay(profFor(ctx, purpose), p, T, { list: V.list, mb: V.mb, T: T, moved: V.moved });
    var tot = Math.round((c.tot + a.tot + 0.5 * am.tot + m.tot + d.tot + 0.5 * s2.tot + L.tot) * 100) / 100;
    var warn = [];
    if (d.r === 'G') warn.push('Ghost on the day line');
    [['cycle', c], ['annual', a], ['month', m], ['day', d]].forEach(function (x) {
      x[1].tm.note.forEach(function (n) { if (/^冲/.test(n) && !/excites/.test(n)) warn.push(x[0] + ' line ' + x[1].b + ' ' + n); });
      if (x[1].tm.note.indexOf('空 void') >= 0) { var sm = x[1].tm.note.filter(function (n) { return /^same /.test(n); }).map(function (n) { return n.slice(5); });
        warn.push(x[0] + ' line ' + x[1].b + ' in true void' + (sm.length ? ' (same branch as ' + sm.join(', ') + ')' : '')); }
    });
    return { Pe: Pe, p: p, pers: pers, T: T, c: c, a: a, am: am, m: m, d: d, s2: s2, L: L, tot: tot, warn: warn };
  }
  // pillars at true-solar noon of a TST calendar date (no time zone needed)
  function pillarsTstNoon(y, mo, d, lon) {
    var ST_ = STm(), tst = Date.UTC(y, mo - 1, d, 12, 0, 0), eot = ST_.equationOfTimeMinutes(new Date(tst - lon * 4 * 60000));
    return ST_.pillarsFromUtc(tst - (lon * 4 + eot) * 60000, lon);
  }
  // scan [fromMs, toMs] (UTC midnights of TST dates), max 366 days
  function scan(ctx, fromMs, toMs, lon, purpose) {
    var out = [], D = 86400000;
    for (var t = fromMs, n = 0; t <= toMs && n < 366; t += D, n++) {
      var dt = new Date(t), Pe = pillarsTstNoon(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), lon);
      var g = Pe && scoreDay(ctx, Pe, lon, purpose); if (g) { g.date = t; out.push(g); }
    }
    var sorted = out.slice().sort(function (x, y) { return y.tot - x.tot; });
    out.forEach(function (g) {
      var above = out.filter(function (x) { return x.tot > g.tot; }).length, same = out.filter(function (x) { return x.tot === g.tot; }).length;
      g.rank = above + (same + 1) / 2; g.n = out.length;
    });
    return { days: out, sorted: sorted };
  }

  // ── Cycle reading (rules 1–4 of hlls-regole-lettura-wealth.md) ────────────
  function cycleRows(R) {
    var rows = [], y0 = R.input.o.year;
    [['XT', R.xianTian, R.cyclesXT, R.huXT], ['HT', R.houTian && R.houTian.hex, R.cyclesHT, R.huHT]].forEach(function (g) {
      var hx = g[1]; if (!hx) return;
      g[2].forEach(function (c) {
        var me = persona(hx, c.line), L = NJ()[hx.n].lines[c.line - 1], r = rel(me, L.el), src = [];
        if (r === 'W') src.push({ k: 'W', t: 'cycle line ' + L.branch + ' is Wealth (rule 3.0)' });
        var two = TRI_EL[hx.upper] !== TRI_EL[hx.lower], other = c.line <= 3 ? hx.upper : hx.lower;
        if (two) { var ro = rel(me, TRI_EL[other]); src.push({ k: ro, t: (c.line <= 3 ? 'above: ' : 'below: ') + other + ' = ' + REL[ro] + (ro === 'W' ? ' (rule 3.1)' : '') }); }
        var hu = g[3], inLo = c.line >= 2 && c.line <= 4, inUp = c.line >= 3 && c.line <= 5;
        if (inLo) { var rl = rel(me, TRI_EL[hu.lower]); src.push({ k: rl, t: 'lower Hu ' + hu.lower + ' = ' + REL[rl] + (rl === 'W' ? ' (rule 3.2)' : '') }); }
        if (inUp) { var ru = rel(me, TRI_EL[hu.upper]); src.push({ k: ru, t: 'upper Hu ' + hu.upper + ' = ' + REL[ru] + (ru === 'W' ? ' (rule 3.2)' : '') }); }
        if (L.fushen) { var rf = rel(me, L.fushen.el); src.push({ k: rf, t: 'hidden ' + L.fushen.branch + ' = ' + REL[rf] + (rf === 'W' ? ' (rule 3.5, activated by the year branch)' : '') }); }
        var lk = [];
        ['heaven', 'earth', 'fame'].forEach(function (k) {
          if (brTri(L.branch) === R.luck[k]) lk.push('+' + cap(k));
        });
        src.forEach(function (o) { o.t = o.t.replace(/= (Parent|Wealth|Ghost|Children|Brothers)/, function (m, w) { return '= ' + w.charAt(0); }).replace(' is Wealth', ' = W'); });
        rows.push({ phase: g[0], hx: hx, c: c, me: me, L: L, r: r, src: src, luck: lk, y1: y0 + c.from - 1, y2: y0 + c.to - 1 });
      });
    });
    return rows;
  }

  // ── He Luo thread inside the XKDG Date Selection (Edu, 11/11/2026) ───────────────────────────────
  // He Luo does not choose days alone: it raises or lowers days ALREADY favourable for XKDG, with its month, block and
  // day system only (cycle and annual belong to the chart analysis). Thread of the purpose: the relation of the purpose
  // on the line of the month (1), the Lord of the Block (2), the primary line of the day (3) and its outcome (3); a
  // hidden line under the line read counts half; the relation that attacks the purpose (the price) takes the same away.
  // A void line (voids from the birth DAY pillar, see voidExit) is not a penalty: "fruits later". Thread / 3 = ☯ points, from −3 to +3; in the scan each point is 5% of the XKDG score (app-bazi.js _hlApply).
  // Edu 16/11/2026 («upload generale»): the relations a date looks for come from the ONE table of spheres and Purposes
  // (heluo-readings.js spheres.table); the fallback below is the same table, for when heluo-readings.js is not loaded.
  // Relationship = partner (W man, G woman) + Parent (the bond) 0.5; Speak and Legal by variant (localStorage xkdg_xk_variant_<key>).
  var XK_REL = { wealth: 'W', career: 'G', speak: 'C', legal: 'P', health: 'C', journey: 'C', support: 'P' }; // relationship: W man, G woman
  var XK_FALL = { relationship: { M: [['W', 1], ['P', 0.5]], F: [['G', 1], ['P', 0.5]] }, speak: { convince: [['G', 1], ['P', 1]], show: [['C', 1]], reassure: [['P', 1]] }, legal: { defend: [['P', 1]], act: [['G', 1], ['W', 0.5]] } };
  var XK_VDEF = { speak: 'show', legal: 'defend' };
  var _xkForce = null; // [purpose, variant] while the Date Selection tab of the He Luo window scans an experimental purpose (expScan)
  // Edu 25/11/2026: Sell, ★ Fame, $ and $$ live ONLY in the Date Selection tab of the He Luo window (no menu next to PURPOSE);
  // a value left in localStorage from the days when they were next to PURPOSE (22–24/11) is ignored.
  var XK_EXPERIMENTAL = /^(money2?|fame|sell)$/;
  function xkVar(key) { if (_xkForce && _xkForce[0] === key) return _xkForce[1]; var v = ''; try { v = localStorage.getItem('xkdg_xk_variant_' + key) || ''; } catch (e) {} return XK_EXPERIMENTAL.test(v) ? '' : v; }
  function xkRels(key, male) {
    var S = (root.XKDG_HELUO_READINGS || {}).spheres, E = S && S.resolve && S.table[key] && !S.table[key].reading ? S.resolve(key, male, xkVar(key)) : null;
    if (E) return E.score;
    if (XK_FALL[key]) { var f = XK_FALL[key]; if (key === 'relationship') return f[male ? 'M' : 'F']; var v = xkVar(key); return f[f[v] ? v : XK_VDEF[key]]; }
    return XK_REL[key] ? [[XK_REL[key], 1]] : null;
  }
  var XK_ATT = { W: 'B', P: 'W', C: 'P', G: 'C', B: 'G' }, XK_W = { am: 1, m: 1, lord: 2, d: 3, s2: 3 };
  // Edu 12/11/2026, from the Greece seminar 2019 (good month, then a sudden turn): four rules, weights chosen by Claude.
  // 1) the line of the annual that rules the month (line k for months 2k−1, 2k) is read too: relation and text;
  // 2) a void branch that comes out of the void = something hidden surfaces suddenly (what, from its relation);
  // 3) a good month followed by a bad one: what is obtained can turn at the change of the 中氣;
  // 4) Speak: Brothers on a line of the time (colleagues, rivals: criticism) and Dui trigrams (the mouth) take away.
  var REL_MEAN = { B: 'colleagues, rivals, people like you (criticism, competition)', G: 'pressure, authority, accusations', W: 'money, the partner', C: 'students, projects, what you create', P: 'documents, contracts, protection, reputation' };
  var XK_AM = { rel: 1, txt: 0.5 }, XK_CRIT = 0.5;
  // Edu 12/11 evening (after 8/12/2015): texts of the day line (primary, outcome) and 兄弟劫財 on Lord / day line
  var XK_TXT = { d: 1, s2: 0.5 }, XK_STEAL = 1.5;
  var ST_EL = ['Wood', 'Wood', 'Fire', 'Fire', 'Earth', 'Earth', 'Metal', 'Metal', 'Water', 'Water'];
  var XK_LBL = { am: 'annual line of the month', m: 'month line', lord: 'Lord of the Block', d: 'day line (primary)', s2: 'day line (outcome)' };
  function xkRel(key, male) { var r = xkRels(key, male); return r ? r[0][0] : null; } // the main relation (★)
  function xkRel2(key, male) { var r = xkRels(key, male); return r && r[1] ? r[1] : null; } // the second relation [rel, weight]
  // Luck · $ — windfall: lottery ticket, prize, a win (Edu 22/11/2026; from eight lottery and gambling wins, study notes
  // claude/hlls-occasionometro.md in the HLLS project). Chosen next to PURPOSE: 🍀 Luck → "$" (localStorage xkdg_xk_variant_luck = money).
  // 1) PERIOD (the switch, lasts the 6 or 9 years of the cycle line): ON if the person controls the other trigram of the period
  //    hexagram (stronger if that trigram is also the Heaven or Earth Luck); one-element hexagram: ON if the person sits in a
  //    Luck and the other trigram is a Luck too; AGAINST if the person is the one controlled; OFF otherwise.
  // 2) WINDOW: month line Wealth, Lord of the Block Wealth, Wealth trigram in the block hexagram (1 each).
  // 3) DAY: Wealth trigram in the day hexagram; day line Wealth, primary or outcome (1 each).
  // Levels: good = day ≥ 1 and window ≥ 1; strong = day ≥ 1 and window ≥ 2; best = day 2 and window ≥ 2.
  // 4) Wealth day for the person's day stem (from the XKDG «Ke» chip, condition 1): one level up, see below.
  // A Wealth trigram that is the opposite of a Luck from the year does not count (as for the Wealth purpose, Edu 12/11).
  // ☯ = level (0–3) + 1 with the period on, − 1 with the period against. Weights and thresholds chosen by Claude.
  // CAUTION: on the eight winners only the PERIOD stands out from random days; window and day are not proven yet.
  var MONEY_LV = ['', 'good', 'strong', 'best'];
  function moneyMeter(ctx, p, pers, Ls, Pe) {
    var hx = p.hx, ln = p.per.line, mine = ln <= 3 ? hx.lower : hx.upper, oth = ln <= 3 ? hx.upper : hx.lower, K = ctx.prof.K, KS = ['heaven', 'earth', 'fame'];
    function lkOf(t) { return KS.filter(function (k) { return K[k].t === t; }); }
    function opOf(t) { return KS.filter(function (k) { return K[k].op === t; }); }
    function lkTxt(t) { var a = lkOf(t); return a.length ? ', also your ' + a.map(cap).join(' and ') + ' Luck' : ''; }
    var one = TRI_EL[hx.upper] === TRI_EL[hx.lower], ro = rel(pers, TRI_EL[oth]), per = 0, perTxt;
    if (!one) {
      if (ro === 'W') { var he = lkOf(oth).filter(function (k) { return k !== 'fame'; }); per = he.length ? 2 : 1;
        perTxt = 'ON: in ' + mine + ' you control ' + oth + ' (Wealth' + lkTxt(oth) + ') in the period hexagram ' + hx.n; }
      else if (ro === 'G') { per = -1; perTxt = 'AGAINST: in ' + mine + ' you are controlled by ' + oth + ' (Ghost) in the period hexagram ' + hx.n; }
      else perTxt = 'OFF: in the period hexagram ' + hx.n + ' the other trigram ' + oth + ' is ' + REL[ro] + ', not Wealth';
    } else if (lkOf(mine).length && lkOf(oth).length) { per = 1; perTxt = 'ON: one-element period hexagram ' + hx.n + ' with a Luck in both trigrams (' + mine + ', ' + oth + ')'; }
    else perTxt = 'OFF: the period hexagram ' + hx.n + ' has one element only (' + pers + '), no trigram to control and no Luck in both trigrams';
    var why = [], skip = [];
    function wTri(h, name) { var n = 0; [[h.upper, 'upper'], [h.lower, 'lower']].forEach(function (x) {
        if (rel(pers, TRI_EL[x[0]]) !== 'W') return;
        var o = opOf(x[0]); if (o.length) { skip.push(x[0] + ' (' + x[1] + ', ' + name + ' hexagram) is Wealth but the opposite of your ' + o.map(cap).join(' and ') + ' Luck: not counted'); return; }
        n++; why.push('Wealth trigram ' + x[0] + ' ' + x[1] + ' in the ' + name + ' hexagram' + lkTxt(x[0])); });
      return n ? 1 : 0; }
    var win = 0, day = 0;
    if (Ls[1].r === 'W') { win++; why.push('month line ' + Ls[1].b + ' Wealth'); }
    if (Ls[2].r === 'W') { win++; why.push('Lord of the Block ' + Ls[2].b + ' Wealth'); }
    win += wTri(p.daily.block, 'block');
    day += wTri(p.daily.hex, 'day');
    if (Ls[3].r === 'W' || Ls[4].r === 'W') { day++; why.push('day line Wealth (' + (Ls[3].r === 'W' ? 'primary ' + Ls[3].b : 'outcome ' + Ls[4].b) + ')'); }
    var lv = day >= 2 && win >= 2 ? 3 : day >= 1 && win >= 2 ? 2 : day >= 1 && win >= 1 ? 1 : 0;
    // 4) THE DAY IS WEALTH FOR THE PERSON'S DAY STEM (Edu 23/11/2026, «fai l'integrazione»): the first condition of the XKDG
    //    «Ke» chip — the stem of the birth day controls the stem of the day of the date. On the eight wins 4 had it (chance 1 in 5),
    //    both known ticket days included; the rest of the Ke count is like chance (claude/hlls-ke-vincite-famosi.md).
    //    It raises the level by one step and lists the day even without a He Luo window.
    var STEMS = '甲乙丙丁戊己庚辛壬癸', sp = STEMS.indexOf((ctx.Pn.day || '')[0]), sd = STEMS.indexOf(((Pe || {}).day || '')[0]), stemW = false;
    // «$$» (xkdg_xk_variant_luck = money2; Edu 23/11/2026, «la versione che pesa di più», he will also use the hour): two steps
    // instead of one here, and in the scan each Ke condition of the HOUR adds a ☯ point (app-bazi.js _hlApply, max +2).
    var heavy = xkVar('luck') === 'money2';
    if (sp >= 0 && sd >= 0 && CTRL[ST_EL[sp]] === ST_EL[sd]) { stemW = true; lv = Math.min(3, lv + (heavy ? 2 : 1));
      why.unshift('Wealth day for your day stem: ' + ctx.Pn.day[0] + ' (' + ST_EL[sp] + ') controls the day stem ' + Pe.day[0] + ' (' + ST_EL[sd] + ')'); }
    return { per: per, perTxt: perTxt, win: win, day: day, stemW: stemW, heavy: heavy, lv: lv, level: MONEY_LV[lv], why: why, skip: skip,
      adj: Math.max(-3, Math.min(3, lv + (per > 0 ? 1 : per < 0 ? -1 : 0))) };
  }
  // Luck · ★ Fame — public recognition: an election, a prize, a public triumph (Edu 24/11/2026; study notes in the HLLS
  // project: claude/hlls-fame-luck-famosi.md, hlls-fame-ghost-parent.md, hlls-fame-eventi-pubblici.md, hlls-fame-giorno.md).
  // Chosen next to PURPOSE: 🍀 Luck → "★ Fame" (localStorage xkdg_xk_variant_luck = fame).
  // 1) YEAR (the switch): ON if the moved line of the annual hexagram sits in the Fame Luck trigram (15 of 68 first-fame
  //    dates and 14 of 62 public events, chance 9); STRONG if that line is Parent (11 cases in the two tests, chance 4).
  // 2) DAY: the day line (primary, block hexagram) or its outcome (day hexagram) sits in the Fame Luck trigram (22 of 62
  //    public events, chance 15–16: a tendency). Period, monthly hexagram and Lord of the Block: like chance, not used.
  // ☯ = year (0, 1, 2) + day (0, 1). Weights chosen by Claude. Presentations of products do not follow this (see Wealth · Sell).
  var FAME_LV = ['no', 'good', 'strong', 'best'];
  function fameMeter(ctx, p, pers, Ls) {
    var F = ctx.prof.K.fame.t, a = p.annual, dh = p.daily, tri = function (h, l) { return l <= 3 ? h.lower : h.upper; };
    var La = NJ()[a.hex.n].lines[a.moved - 1], ra = rel(pers, La.el), yr = 0, yrTxt, why = [];
    if (tri(a.hex, a.moved) === F) { yr = ra === 'P' ? 2 : 1;
      yrTxt = (yr === 2 ? 'ON, strong' : 'ON') + ': the moved line of the annual hexagram ' + a.hex.n + ' (line ' + a.moved + ' ' + La.branch + ', ' + REL[ra] + ') sits in ' + F + ', your Fame Luck' + (yr === 2 ? ' — Parent there: recognition given by others' : ''); }
    else yrTxt = 'OFF: the moved line of the annual hexagram ' + a.hex.n + ' (line ' + a.moved + ' ' + La.branch + ') is not in ' + F + ', your Fame Luck';
    if (tri(dh.block, dh.line) === F) why.push('day line ' + Ls[3].b + ' in ' + F + ' (block hexagram ' + dh.block.n + ')');
    if (tri(dh.hex, dh.line) === F) why.push('outcome of the day line ' + Ls[4].b + ' in ' + F + ' (day hexagram ' + dh.hex.n + ')');
    var day = why.length ? 1 : 0, lv = Math.min(3, yr + day);
    return { F: F, yr: yr, yrTxt: yrTxt, day: day, why: why, lv: lv, level: FAME_LV[lv], adj: lv };
  }
  // Wealth · Sell — a sale, a contract in which one sells something of one's own (Edu 24/11/2026; study notes
  // claude/hlls-vendite-famosi.md and hlls-presentazioni-prodotti.md). localStorage xkdg_xk_variant_wealth = sell.
  // The days are scored as for Wealth (Wealth on month line, Lord, day line; Brothers the price: what the 23 sales confirm —
  // month line Wealth 11 of 23, chance 5; Brothers on the month line 1, chance 5). New here, the switch of YEAR and PERIOD:
  // the line of the period is Wealth (8, chance 4–5), the moved line of the year is Wealth (7, chance 4), the Heaven or Earth
  // Luck trigram is in the annual hexagram (10 and 11, chance 6). ON = one of them: +1 ☯. Weight chosen by Claude; no minus
  // when it is off (the sales show nothing against).
  function sellMeter(ctx, p, pers) {
    var hx = p.hx, ln = p.per.line, a = p.annual, Lp = NJ()[hx.n].lines[ln - 1], La = NJ()[a.hex.n].lines[a.moved - 1], K = ctx.prof.K, why = [], n = 0;
    if (rel(pers, Lp.el) === 'W') { n++; why.push('the line of the period is Wealth (' + hx.n + ' line ' + ln + ' ' + Lp.branch + ')'); }
    if (rel(pers, La.el) === 'W') { n++; why.push('the moved line of the year is Wealth (' + a.hex.n + ' line ' + a.moved + ' ' + La.branch + ')'); }
    var lk = ['heaven', 'earth'].filter(function (k) { return !K[k].vuoto && (a.hex.upper === K[k].t || a.hex.lower === K[k].t); });
    if (lk.length) why.push('your ' + lk.map(cap).join(' and ') + ' Luck (' + lk.map(function (k) { return K[k].t; }).filter(function (t, i, A) { return A.indexOf(t) === i; }).join(', ') + ') is in the annual hexagram ' + a.hex.n);
    var lv = n >= 2 || (n === 1 && lk.length) ? 2 : (n === 1 || lk.length) ? 1 : 0;
    return { lv: lv, level: ['off', 'on', 'on, strong'][lv], why: why, adj: lv ? 1 : 0 };
  }
  function thread(ctx, Pe, lon, key) {
    var p = predict(ctx.R, Pe, lon); if (p.none) return null;
    var pers = persona(p.hx, p.per.line), T = [Pe.year[1], Pe.month[1], Pe.day[1]], yv = natalVoids(ctx.Pn).list, mb0 = ctx.Pn.month[1];
    var X = xkRel(key, ctx.male), A = X ? XK_ATT[X] : null;
    // Edu 16/11/2026: a second relation of the purpose (Relationship: Parent, the bond; Speak · convince: Parent; Legal · act:
    // Wealth) counts with its weight; its price only when the price is not itself wanted (man: Wealth controls Parent = she
    // holds the agreement, not a price).
    var X2r = xkRel2(key, ctx.male), X2 = X2r ? X2r[0] : null, w2 = X2r ? X2r[1] : 0, A2 = X2 && XK_ATT[X2] !== X ? XK_ATT[X2] : null;
    if (A === X2) A = null;
    // Edu, 12/11/2026: voids, see voidExit (timely at birth = still void, but easy to leave; untimely = needs year and month in season)
    var TT = { y: T[0], m: T[1], d: T[2] }, mv = movedBranches(p);
    var vNow = function (b) { return yv.indexOf(b) >= 0 && !voidExit(b, mb0, TT, mv).out; };
    // fl = Qi flow from the line in the same place of the hexagram on the left (Edu 12/11): annual → monthly → block → day
    function li(k, n, l, prevN) { var L = NJ()[n].lines[l - 1], v = yv.indexOf(L.branch) >= 0, vx = v ? voidExit(L.branch, mb0, TT, mv) : null;
      return { k: k, n: n, l: l, b: L.branch, el: L.el, r: rel(pers, L.el), hid: L.fushen ? { b: L.fushen.branch, r: rel(pers, L.fushen.el) } : null,
        voidL: v, easy: v && vx.easy, filled: v && vx.out, how: vx && vx.how, byClash: v && vx.how === 'clash',
        fl: lineFlow(prevN, n, l, vNow), from: prevN ? NJ()[prevN].lines[l - 1] : null }; }
    var Ls = [li('am', p.id.year[0], p.month.line, p.id.cycle[0]), li('m', p.month.hex.n, p.month.line, p.id.year[0]), li('lord', p.id.lord[0], p.id.lord[1], p.month.hex.n), li('d', p.id.day[0], p.id.day[1], p.month.hex.n), li('s2', p.id.dayHex[0], p.id.dayHex[1], p.id.lord[0])];
    // Backward flow (Edu 13/11): the master line of the smaller hexagram (the line read: month, Lord, day) that generates
    // the line crossed in the bigger one strengthens it ×1.5, only while the smaller lasts. Row: am ← m ← lord ← d ← s2.
    // Wealth: Brothers on the smaller that feed Children on the bigger are not a price (Brothers → Children → Wealth).
    [[0, 1], [1, 2], [2, 3], [3, 4]].forEach(function (q) { var Lb = Ls[q[0]], Lsm = Ls[q[1]];
      var off = Lsm.voidL && !Lsm.filled; // a void line feeds nobody until it comes out
      Lb.fb = !off && GEN[Lsm.el] === Lb.el ? 1.5 : 1; if (Lb.fb > 1) Lb.bk = Lsm;
      if (!off && X === 'W' && Lsm.r === 'B' && Lb.r === 'C') Lsm.chain = Lb; });
    Ls[4].fb = 1;
    var t = 0, on2 = [], price2 = [], on = [], price = [], later = [], crit = [], critE = [], surprise = [], chain = [], collab = [];
    // Edu 13/11/2026: for Wealth, Brothers with a favourable text ON THE ACTION (day line, outcome) are collaborators, not a price nor 劫財; neutral Brothers on
    // the day line too when the outcome is Brothers with a favourable text (Belgrade 8/10/2011) — the same rule as Favour.
    var scL = function (L) { return SC() && SC()[L.n] ? SC()[L.n].l[L.l] : 0; };
    Ls.forEach(function (L) { if (key === 'wealth' && L.r === 'B' && (L.k === 'd' || L.k === 's2') && (scL(L) > 0 || (L.k === 'd' && scL(L) === 0 && Ls[4].r === 'B' && scL(Ls[4]) > 0))) { L.collab = true; collab.push(L); } });
    Ls.forEach(function (L) {
      if (X && L.r === X) { t += XK_W[L.k] * L.fl * L.fb; on.push(L); if (L.voidL && !L.filled) later.push(L); }
      else if (X && L.hid && L.hid.r === X) { t += XK_W[L.k] / 2; on.push({ k: L.k, b: L.hid.b, r: X, hidden: true }); }
      else if (X2 && L.r === X2) { t += XK_W[L.k] * w2 * L.fl * L.fb; on2.push(L); if (L.voidL && !L.filled) later.push(L); }
      if (A && L.r === A && !L.collab) { if (L.chain) chain.push(L); else { t -= XK_W[L.k] * L.fl * L.fb; price.push(L); } }
      else if (A2 && L.r === A2 && !L.collab && L.r !== X) { t -= XK_W[L.k] * w2 * L.fl * L.fb; price2.push(L); }
      // rule 4 (Edu 12/11): for Speak, Brothers on a line of the time = criticism from colleagues and rivals
      //   — only when its text is unfavourable or it comes out of the void (a good Brothers text = good colleagues: 15 l3, June 2019)
      if (key === 'speak' && L.r === 'B' && ((SC() && SC()[L.n] && SC()[L.n].l[L.l] < 0) || (L.voidL && L.filled))) {
        if (critEmpty(ctx, pers, L.n, L.l, p.hx.n, vNow)) { L.critEmpty = true; critE.push(L); } else { t -= XK_W[L.k] * XK_CRIT * L.fl; crit.push(L); } }
      // rule 2 (Edu 12/11): a natal void that comes out now = something hidden surfaces suddenly
      if (L.voidL && L.filled) surprise.push(L);
    });
    // rule 1 (Edu 12/11): the text of the annual line that rules the month
    var amS = SC() && SC()[p.id.year[0]] ? SC()[p.id.year[0]].l[p.month.line] : 0;
    if (X) t += amS * XK_AM.txt;
    // Corrections after 8/12/2015 (Edu 12/11 evening, weights proposed by Claude and approved):
    // (a) the texts of the day line enter the score: primary ×1 per point, outcome ×0.5;
    // (b) 兄弟劫財: for Wealth and Relationship (man) Brothers on the Lord or on the day line steal the Wealth: price ×1.5;
    // (c) the relation of the purpose on a line with an unfavourable text = "in play, but at a loss": no plus, a warning;
    // (e) the purpose on the outcome after an unfavourable primary = the same warning, no plus.
    var sc = function (L) { return SC() && SC()[L.n] ? SC()[L.n].l[L.l] : 0; };
    var Ld = Ls[3], Lo = Ls[4], sd = sc(Ld), so = sc(Lo), loss = [], steal = [];
    var furto = key === 'wealth' || (key === 'relationship' && ctx.male);
    if (X) {
      t += sd * XK_TXT.d + so * XK_TXT.s2;
      Ls.forEach(function (L) {
        if (furto && L.r === 'B' && !L.chain && !L.collab && (L.k === 'lord' || L.k === 'd')) { t -= XK_W[L.k] * L.fl * (XK_STEAL - 1); steal.push(L); }
        if (L.r === X && sc(L) < 0) { t -= XK_W[L.k] * L.fl * L.fb; loss.push(L); }
        else if (X2 && L.r === X2 && sc(L) < 0) { t -= XK_W[L.k] * w2 * L.fl * L.fb; loss.push(L); }
      });
      if (sd < 0 && Lo.r === X && so >= 0) { t -= XK_W.s2 * Lo.fl; loss.push(Lo); }
    }
    // rule 4: Dui trigrams (the mouth) in monthly, block and day hexagram, for Speak (a void Dui does not count)
    if (key === 'speak') triRows([['monthly', p.month.hex.n, p.id.year[0], 0.5], ['block', p.id.lord[0], p.month.hex.n, 1], ['day', p.id.dayHex[0], p.id.lord[0], 1]])
      .forEach(function (x) { if (x.t === 'Dui' && x.lbl.indexOf('Hu') < 0 && !triVoid('Dui', { list: yv, mb: mb0, T: TT, moved: mv })) { t -= x.w * x.f * XK_CRIT; crit.push({ k: 'tri', lbl: x.lbl, f: x.f }); } });
    // rule 3 (Edu 12/11): a good month followed by a bad one for the purpose — what is obtained can turn at the next 中氣
    var turn = null;
    function moVal(i) {
      var mo = H().monthlyHex(p.annual.hex.lines, i), Lm = NJ()[mo.hex.n].lines[mo.line - 1], La = NJ()[p.id.year[0]].lines[mo.line - 1], v = 0;
      [[Lm, mo.hex.n], [La, p.id.year[0]]].forEach(function (z) { var r = rel(pers, z[0].el); if (r === X) v += 1; if (r === A) v -= 1; if (X2 && r === X2) v += w2; if (A2 && r === A2) v -= w2; if (key === 'speak' && r === 'B' && (SC() && SC()[z[1]] ? SC()[z[1]].l[mo.line] : 0) < 0) v -= XK_CRIT; v += (SC() && SC()[z[1]] ? SC()[z[1]].l[mo.line] : 0) * 0.5; });
      return v;
    }
    if (X && p.month.index < 12) {
      var v0 = moVal(p.month.index), v1 = moVal(p.month.index + 1);
      if (v0 > 0 && v1 < 0) { var nx = null; try { nx = H().monthStarts(p.year)[p.month.index].start; } catch (e) {} turn = { now: v0, next: v1, from: nx }; }
    }
    // the purpose in the trigrams and Hu of monthly (0.5), block (1) and day hexagram (1), with the Qi flow (Edu 12/11)
    var hM = p.month.hex.n, hB = p.id.lord[0], hD = p.id.dayHex[0], nearX = {};
    nearX[hM] = [hB]; nearX[hB] = (nearX[hB] || []).concat([hM, hD]); nearX[hD] = (nearX[hD] || []).concat([hB]);
    var oppL = ['heaven', 'earth', 'fame'].map(function (k) { return ctx.prof.K[k].op; });
    var lDay = DAY_LUCK[key] && ctx.profD ? ['heaven', 'earth', 'fame'].filter(function (k) { return !ctx.profD.K[k].vuoto; }).map(function (k) { return ctx.profD.K[k].t; }) : [];
    var tri = triScore(pers, X, A, triRows([['monthly', hM, p.id.year[0], 0.5, null, null, hB], ['block', hB, hM, 1, null, null, hD], ['day', hD, hB, 1]]),
      X === 'W' ? on.filter(function (L) { return !L.hidden; }).map(function (L) { return L.n; }) : [], { list: yv, mb: mb0, T: TT, moved: mv },
      // (d) Edu 12/11 evening: for the Wealth purpose, Wealth in a trigram that is the opposite of a Luck from the year (for
      // Edu Xun: 1997–2000, 2010 not good) does not count, nor does it feed the Fire. Gen + for Speak/Support (Edu 13/11).
      { opp: key === 'wealth' ? oppL : [], bro: Ls.filter(function (L) { return L.r === 'B' && L.k !== 'am'; }).map(function (L) { return L.n; }), near: nearX, luckD: lDay });
    t += tri.s;
    // the three Luck (Heaven, Earth, Fame) and their opposites in the monthly, block and day hexagram, each trigram with the
    // Qi flow from the hexagram on its left (cycle → annual → monthly → block → day; Edu 12/11): ×1.5 strengthened, ×0.5 weakened.
    // A void Luck adds nothing (unless a clashing branch of the time brings it out), its opposite still takes away (Edu 12/11).
    function luckTri(P) {
    var HN = { m: 'monthly', b: 'block', g: 'day' }, lk = [], opp = [], lkS = 0, opS = 0, LM = luckMuls(P, TT), VV = { list: yv, mb: mb0, T: TT, moved: mv };
    luckRow(p, ['m', 'b', 'g']).forEach(function (x) { ['heaven', 'earth', 'fame'].forEach(function (k) {
      var L = P.K[k], br = bridge(L, x[2]);
      x[2].forEach(function (tr, i) {
        var f = x[3][i], fl = f > 1 ? ', strengthened' : f < 1 ? ', weakened' : '', pos = i ? 'lower' : 'upper';
        if (tr === L.t) { if (LM[k].pos) { lkS += f; lk.push(cap(k) + ' Luck (' + tr + ') ' + pos + ' in the ' + HN[x[0]] + ' hexagram' + fl); }
          else lk.push(cap(k) + ' Luck (' + tr + ') in the ' + HN[x[0]] + ' hexagram: void, does not count'); }
        if (tr === L.op && !br) { if (triVoid(tr, VV)) opp.push('opposite of ' + cap(k) + ' Luck (' + tr + ') in the ' + HN[x[0]] + ' hexagram: void, does not take away');
          else { opS += f; opp.push('opposite of ' + cap(k) + ' Luck (' + tr + ') ' + pos + ' in the ' + HN[x[0]] + ' hexagram' + fl); } }
      });
    }); });
    return { lk: lk, opp: opp, s: Math.round(lkS - opS) };
    }
    var LT = luckTri(profFor(ctx, key)), lk = LT.lk, opp = LT.opp, LD = key === 'luck' && ctx.profD ? luckTri(ctx.profD) : null;
    // Cures: what the natal chart needs to come back into balance (yang or yin), from the block and day hexagram
    var pr = ctx.prof, need = (pr.rY < -0.25 || pr.rE > 0.25) && !(pr.rE < -0.25 || pr.rY > 0.25) ? 'yang' : (pr.rE < -0.25 || pr.rY > 0.25) && !(pr.rY < -0.25 || pr.rE > 0.25) ? 'yin' : null, cure = [];
    function yy(h) { return yyTri(h); }
    // Critical day (Edu 12/11 evening, from 8/12/2015 — Ying's letter to all clients): five signals for Wealth
    // (and Relationship for a man). 5 = severe; 4 = light warning, critical with a sixth signal: a natal void that
    // comes out on the day (or in an hour, see hoursOfDay), or the palace of the spouse (natal day branch) hit by the day.
    var alarm = null;
    if (X === 'W' && furto) {
      var Pn = ctx.Pn, nb = [['hour', Pn.hour[1]], ['day', Pn.day[1]], ['month', Pn.month[1]], ['year', Pn.year[1]]];
      var wEl = CTRL[ST_EL[ST.indexOf(Pn.day[0])]], dB = Pe.day[1], sig = [];
      var hit = nb.filter(function (x) { return BR_EL[x[1]] === wEl && clash(x[1]) === dB; });
      if (hit.length) sig.push('the day ' + dB + ' clashes the natal ' + wEl + ' (' + hit.map(function (x) { return x[0] + ' ' + x[1]; }).join(', ') + '): money and partner');
      if (steal.length) sig.push('Brothers steal the Wealth (兄弟劫財) on ' + steal.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(', '));
      if (sd <= -2) sig.push('very unfavourable primary text (' + Ld.n + ' l' + Ld.l + ')');
      if (amS < 0) sig.push('unfavourable annual line of the month (' + p.id.year[0] + ' l' + p.month.line + ')');
      if (sd < 0 && Lo.r === X) sig.push('Wealth on the outcome after an unfavourable primary');
      var six = [];
      yv.forEach(function (b) { if ((dB === b || dB === clash(b)) && voidExit(b, mb0, TT, mv).out) six.push('the natal void ' + b + ' comes out on the day'); });
      if (dB === Pn.day[1] || dB === clash(Pn.day[1])) six.push('the palace of the spouse (' + Pn.day[1] + ') is ' + (dB === Pn.day[1] ? 'present' : 'clashed') + ' on the day');
      var lvl = sig.length >= 5 ? 'severe' : sig.length === 4 ? (six.length ? 'critical' : 'light') : null;
      if (lvl) alarm = { level: lvl, n: sig.length, sig: sig, six: six };
    }
    var money = key === 'luck' && /^money2?$/.test(xkVar('luck')) ? moneyMeter(ctx, p, pers, Ls, Pe) : null; // Luck · $ (Edu 22/11/2026)
    var fame = key === 'luck' && xkVar('luck') === 'fame' ? fameMeter(ctx, p, pers, Ls) : null; // Luck · ★ Fame (Edu 24/11/2026)
    var sell = key === 'wealth' && xkVar('wealth') === 'sell' ? sellMeter(ctx, p, pers) : null; // Wealth · Sell (Edu 24/11/2026)
    var adj = 0;
    if (key === 'luck') adj = money ? money.adj : fame ? fame.adj : LT.s;
    else if (key === 'cure') { if (need) [[p.daily.hex, 2, 'day'], [p.daily.block, 1, 'block']].forEach(function (x) { var q = yy(x[0]); if (q) { adj += q === need ? x[1] : -x[1]; cure.push(x[2] + ' hexagram: two ' + q + ' trigrams' + (q === need ? ' (what the chart needs)' : ' (the chart has too much of it)')); } }); }
    else adj = Math.round(t / 3) + (sell ? sell.adj : 0);
    adj = Math.max(-3, Math.min(3, adj));
    return { p: p, pers: pers, Pe: Pe, key: key, X: X, A: A, X2: X2, w2: w2, A2: A2, on2: on2, price2: price2, variant: XK_FALL[key] && key !== 'relationship' ? (xkVar(key) || XK_VDEF[key]) : sell ? 'sell' : fame ? 'fame' : null, lines: Ls, t: t, adj: adj, money: money, fame: fame, sell: sell, on: on, price: price, later: later, tri: tri, luck: lk, opp: opp, luckD: LD, am: { n: p.id.year[0], l: p.month.line, s: amS }, crit: crit, surprise: surprise, turn: turn, dayLuck: !!(DAY_LUCK[key] && ctx.profD), need: need, cure: cure, yv: yv, loss: loss, steal: steal, collab: collab, alarm: alarm, sd: sd, so: so, chain: chain, critE: critE };
  }
  // Hexagram of the hour (Edu 12/11 evening, version A, provisional): line k of the day hexagram rules two hours on the
  // branches (line 1 = 子丑 … line 6 = 戌亥; the 子 hour from 23:00 belongs to the next day). Odd hour = the day hexagram
  // with line k changed; even hour = also the correlated line (as the month from the annual). Base = the day hexagram (outcome).
  // Not in the score: text and warnings only (a natal void that comes out in the hour = sixth signal of the critical day).
  var HOUR_TST = ['23–01', '01–03', '03–05', '05–07', '07–09', '09–11', '11–13', '13–15', '15–17', '17–19', '19–21', '21–23'];
  // ── Active lines of the day and relations between levels (Edu 13/11/2026) ──
  // Five active lines: cycle line, annual line of the month, month line, Lord of the Block, day line (primary). Prevalence = the
  // relation that comes most often. Relations only between NEIGHBOURING levels (cycle ← annual ← month ← block ← day): who
  // generates whom and who controls whom. Bigger controls smaller → relieved if the next smaller level generates the
  // controlled one (month G controls block B, day P feeds B). Smaller controls bigger → it lasts as long as the smaller; the
  // bridge element (controller generates it, it generates the controlled) is the advice (annual P controls cycle C: use
  // collaborators and friends, the Brothers, to create new projects).
  var CTL = { Wood: 'Earth', Earth: 'Water', Water: 'Fire', Fire: 'Metal', Metal: 'Wood' };
  var REL_WHO = { B: 'collaborators, colleagues and friends', C: 'creating, teaching, students and new projects', W: 'money, clients and the partner (man)', G: 'authority, bosses and discipline', P: 'mentors, study, documents and support' };
  var PREV_PURP = { P: ['support', 'legal'], C: ['speak', 'health', 'journey'], W: ['wealth'], G: ['career'], B: [] };
  function levelsOfDay(th) {
    if (!th || !th.p) return null;
    var p = th.p, pers = th.pers, cy = NJ()[p.hx.n].lines[p.per.line - 1];
    var lv = [{ k: 'cycle', lbl: 'cycle ' + p.phase + ' ' + p.hx.n + ' l' + p.per.line, b: cy.branch, el: cy.el }];
    ['am', 'm', 'lord', 'd'].forEach(function (k) { var L = th.lines.filter(function (x) { return x.k === k; })[0];
      if (L) lv.push({ k: k, lbl: (k === 'am' ? 'annual ' : k === 'm' ? 'month ' : k === 'lord' ? 'block (Lord) ' : 'day ') + L.n + ' l' + L.l, b: L.b, el: L.el }); });
    lv.forEach(function (x) { x.r = rel(pers, x.el); });
    var cnt = {}; lv.forEach(function (x) { cnt[x.r] = (cnt[x.r] || 0) + 1; });
    var mx = Math.max.apply(null, Object.keys(cnt).map(function (k) { return cnt[k]; }));
    var prev = mx > 1 ? Object.keys(cnt).filter(function (k) { return cnt[k] === mx; }) : [];
    var pairs = [];
    for (var i = 0; i + 1 < lv.length; i++) {
      var A = lv[i], B = lv[i + 1], C = lv[i + 2], o = { big: A, small: B };
      if (A.el === B.el) o.type = 'same';
      else if (GEN[A.el] === B.el) o.type = 'big feeds small';
      else if (GEN[B.el] === A.el) o.type = 'small feeds big';
      else if (CTL[A.el] === B.el) { o.type = 'big controls small'; if (C && GEN[C.el] === B.el) o.relief = C; }
      else if (CTL[B.el] === A.el) { o.type = 'small controls big'; var br = GEN[B.el]; o.bridge = rel(pers, br); o.advice = REL_WHO[o.bridge]; o.long = i === 0; }
      pairs.push(o);
    }
    return { lines: lv, count: cnt, prevalence: prev, pairs: pairs };
  }
  function levelsText(LV) {
    return LV.pairs.filter(function (o) { return o.type !== 'same'; }).map(function (o) {
      var a = o.big, b = o.small, A = a.lbl.split(' ')[0], B = b.lbl.split(' ')[0];
      if (o.type === 'big feeds small') return A + ' ' + a.b + ' ' + REL[a.r] + ' feeds ' + B + ' ' + b.b + ' ' + REL[b.r];
      if (o.type === 'small feeds big') return B + ' ' + b.b + ' ' + REL[b.r] + ' feeds ' + A + ' ' + a.b + ' ' + REL[a.r] + ' (backward, good)';
      if (o.type === 'big controls small') return A + ' ' + a.b + ' ' + REL[a.r] + ' controls ' + B + ' ' + b.b + ' ' + REL[b.r] + (o.relief ? ', relieved by the ' + o.relief.lbl.split(' ')[0] + ' ' + o.relief.b + ' ' + REL[o.relief.r] + ' that feeds it' : '');
      return B + ' ' + b.b + ' ' + REL[b.r] + ' controls ' + A + ' ' + a.b + ' ' + REL[a.r] + (o.long ? ' — for the whole year: nothing to do but ' : ' — while it lasts: ') + 'rely on ' + o.advice + ' (' + REL[o.bridge] + ')';
    });
  }
  function hoursOfDay(ctx, th) {
    if (!th) return [];
    var p = th.p, dh = p.daily.hex, pers = th.pers, mb0 = ctx.Pn.month[1], yv = th.yv || natalVoids(ctx.Pn).list, mv = movedBranches(p);
    var ds = ST.indexOf(th.Pe.day[0]), out = [];
    for (var i = 0; i < 12; i++) {
      var hb = BR[i], hs = ST[(ds % 5 * 2 + i) % 10], mo = H().monthlyHex(dh.lines, i + 1), L = NJ()[mo.hex.n].lines[mo.line - 1];
      var vo = yv.filter(function (b) { return (hb === b || hb === clash(b)) && voidExit(b, mb0, { y: th.Pe.year[1], m: th.Pe.month[1], d: hb }, mv).out; });
      // Edu 13/11: the hour that clashes (or is) the palace of the spouse = sixth signal, Relationship only (no 己/劫財 of the hour)
      var sp = th.key === 'relationship' && (hb === ctx.Pn.day[1] || hb === clash(ctx.Pn.day[1]));
      out.push({ i: i, b: hb, pillar: hs + hb, spouse: sp, tst: HOUR_TST[i], n: mo.hex.n, hex: mo.hex, l: mo.line, lb: L.branch, el: L.el, r: rel(pers, L.el),
        s: SC() && SC()[mo.hex.n] ? SC()[mo.hex.n].l[mo.line] : 0, voidOut: vo,
        xk: xkMotherBond([th.Pe.year, th.Pe.month, th.Pe.day, hs + hb], xkMother(p.hx && p.hx.n)) });
    }
    // Edu 13/11: an hour that brings the element that controls the prevailing relation relieves an excess (his 13/11/2026:
    // Parent prevails → a Wealth hour; the 卯 hour is too early, so also the Wood trigrams of the hour hexagram).
    // grade 3 = the line of the hour, 2 = both trigrams, 1 = one trigram; best = highest grade, then the best text.
    // Edu 13/11/2026 (Correct/Favour): an hour relieves ONLY with a favourable text (8/12/2015 gave 丙辰 57 l3, unfavourable).
    try {
      var LV = levelsOfDay(th), ELS = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'];
      LV.prevalence.forEach(function (pr) {
        var prEl = ELS.filter(function (e) { return rel(pers, e) === pr; })[0], ce = ELS.filter(function (e) { return CTL[e] === prEl; })[0], cr = rel(pers, ce);
        out.forEach(function (h) {
          var nt = TRI_OF(h.n).filter(function (t) { return TRI_EL[t] === ce; }).length, g = h.el === ce ? 3 : nt === 2 ? 2 : nt;
          if (g && h.s > 0 && (!h.relief || h.relief.grade < g)) h.relief = { grade: g, of: pr, by: cr, how: g === 3 ? 'line ' + h.lb + ' ' + REL[cr] : (nt === 2 ? 'both trigrams' : 'one trigram') + ' ' + ce };
        });
      });
      var rk = out.filter(function (h) { return h.relief; }).sort(function (a, b) { return b.relief.grade - a.relief.grade || b.s - a.s; });
      if (rk.length) rk[0].relief.best = true;
      var rp = rk.filter(function (h) { return h.i >= 4; }); // practical: from the 辰 hour (07:00) to 23:00
      if (rp.length && !rp[0].relief.best) rp[0].relief.practical = true;
    } catch (e) {}
    return out;
  }
  // ── A branch of the time that clashes a QUIET line (Edu 13/11/2026, rule of the Yi Jing) ──
  // The year branch hits a quiet line of the annual and of the life hexagram (XT/HT); the day branch hits a quiet line of
  // the monthly and of the block hexagram. The MONTH decides: line timely in the month = activated, it becomes a moving line
  // (read its text and what it turns into: hexagram, branch and relation of the changed line, and whether it feeds or attacks
  // the line it comes from); not timely = eliminated (e.g. untimely Brothers in a deal: the competitors are removed).
  // Reading only, no score (Edu: the score after seeing it at work). Edu's years: 1994 OLIS, 1998, 2000, 2010, 2014, 2016, 2019.
  var REL_GONE = { B: 'rivals and competitors removed', W: 'money or clients lost', C: 'what you produce stops (students, projects)', P: 'support, documents or protection fail', G: 'pressure and authority removed' };
  function clashQuiet(pers, hexes, br, mb) { // hexes: [[label, hx, movingLines[]]], br: clashing branch, mb: month branch
    var out = [], seen = {};
    hexes.forEach(function (g) { var hx = g[1]; if (!hx || !NJ()[hx.n]) return;
      NJ()[hx.n].lines.forEach(function (L, i) {
        var l = i + 1; if (L.branch !== clash(br) || g[2].indexOf(l) >= 0) return;
        var tri = (i < 3 ? hx.lines.slice(0, 3) : hx.lines.slice(3)).join('') + (i < 3 ? 'lo' : 'up'), k = l + L.branch + tri;
        if (seen[k]) { seen[k].also.push(g[0]); return; }
        var o = { lv: g[0], also: [], hx: hx, n: hx.n, l: l, b: L.branch, el: L.el, r: rel(pers, L.el), on: timely(L.el, mb), s: SC() && SC()[hx.n] ? SC()[hx.n].l[l] : 0 };
        if (o.on) { var nl = hx.lines.slice(); nl[i] = nl[i] ? 0 : 1; var nh = H().hexOf(nl), N = NJ()[nh.n].lines[i];
          o.to = { hx: nh, n: nh.n, b: N.branch, el: N.el, r: rel(pers, N.el), s: SC() && SC()[nh.n] ? SC()[nh.n].l[l] : 0,
            back: GEN[N.el] === L.el ? 'turns back and feeds it' : CTL[N.el] === L.el ? 'turns back and attacks it' : N.el === L.el ? 'same element' : GEN[L.el] === N.el ? 'drains it' : 'controlled by it' }; }
        seen[k] = o; out.push(o);
      }); });
    return out;
  }
  function yearClash(R, Y, pers, a, mb) { // a = H().annual(R, Y)
    if (!a || a.none) return [];
    return clashQuiet(pers, [['annual', a.hex, [a.moved]], [(a.periodHex === R.xianTian ? 'XT' : 'HT') + ' ' + a.periodHex.n, a.periodHex, [a.period.line]]], BR[((Y - 4) % 12 + 12) % 12], mb);
  }
  function dayClash(th) {
    if (!th || !th.p) return [];
    var p = th.p; return clashQuiet(th.pers, [['block', p.daily.block, [p.id.lord[1], p.id.day[1]]], ['month', p.month.hex, [p.month.line]]], th.Pe.day[1], th.Pe.month[1]);
  }
  // ── The «film» of the day (Edu 13/11/2026, tried on 8/12/2015 and 13/11/2026) ──
  // scenario = cycle + annual (moved line), and the year branch that clashes them; backdrop = annual line of the month +
  // month line; actor = Lord of the block; action = day line + outcome, and the day branch that clashes them; hours = when
  // the actor enters (hour with the Lord's branch) and the answer (hour where the natal void comes out).
  // A clash on an ACTIVE line: timely in the month = it comes alive (its text acts strongly now: in 2015 the day 午 made
  // 29 l6 子 explode); not timely = it gives way (in 2015 the year 未 broke the «brake of bronze» 44 l1 丑, weak in winter).
  // Quiet lines keep clashQuiet (activated / eliminated). Reading only, no score.
  function filmOfDay(th) {
    if (!th || !th.p) return null;
    var p = th.p, pers = th.pers, mb = th.Pe.month[1], yb = BR[((p.year - 4) % 12 + 12) % 12], db = th.Pe.day[1];
    function line(n, l) { var L = NJ()[n].lines[l - 1]; return { n: n, l: l, b: L.branch, el: L.el, r: rel(pers, L.el), on: timely(L.el, mb), s: SC() && SC()[n] ? SC()[n].l[l] : 0 }; }
    function hit(o, br, who) { if (o.b !== clash(br)) return null; return { by: who + ' ' + br, n: o.n, l: o.l, b: o.b, r: o.r, alive: o.on }; }
    var cyc = line(p.hx.n, p.per.line), ann = line(p.annual.hex.n, p.annual.moved), yh = [], dh = [];
    [['cycle', cyc], ['annual moved line', ann]].forEach(function (x) { var h = hit(x[1], yb, 'year'); if (h) { h.lv = x[0]; yh.push(h); } });
    var A = { hex: p.annual.hex, moved: p.annual.moved, periodHex: p.hx, period: p.per };
    var yq = clashQuiet(pers, [['annual', A.hex, [A.moved]], [p.phase + ' ' + p.hx.n, p.hx, [p.per.line]]], yb, mb);
    var LBL = { am: 'annual line of the month', m: 'month line', lord: 'Lord of the block', d: 'day line', s2: 'outcome' }, by = {};
    th.lines.forEach(function (L) { var o = line(L.n, L.l); by[L.k] = o; var h = hit(o, db, 'day'); if (h) { h.lv = LBL[L.k]; dh.push(h); } });
    return { yb: yb, mb: mb, db: db, cycle: cyc, annual: ann, yearHits: yh, yearQuiet: yq, dayHits: dh, dayQuiet: dayClash(th), lines: by, lord: by.lord };
  }
  // ── Legacy / will (Edu 13/11/2026, case of Thao: a will signed in her favour before the lawyer on 22/9/2026; famous cases in
  //    the HLLS 1 project, claude/hlls-eredita.md: Marx 1863–64, King 1967, Churchill 1921, Hitler 1911, Diana 1979) ──
  // A Ghost on a bigger level (annual line of the month, month line, Lord) feeds a Parent on a smaller one (Lord, day line,
  // outcome, or hidden under one of them): authority or the end of a cycle produces a DOCUMENT (will, deed, donation, contract).
  // Wealth must be there too (a read line, a hidden line, or a quiet Parent clashed by the year or the day that turns into
  // Wealth: the document becomes assets). Brothers hidden under the Parent, or Brothers with a favourable text on the backdrop
  // or on the actor = from a person close as a peer, not a relative (Thao: 32 l2 亥 Parent with 寅 Brothers hidden, the month
  // 34 l5 申 Ghost «loses the goat with ease»; Marx/Wolff, King/Parker); otherwise from an elder or a relative. A Wealth line
  // with an unfavourable text = the assets come, but must not be rushed (Thao: Lord 32 l1 «seeking duration too hastily»).
  // Reading only: no score.
  // ── Notes of the day (Edu 14/11/2026, «vai» of 15:22; HLLS 1 project: claude/hlls-giorno-completa.md, hlls-inverse-opposite.md,
  //    hlls-six-clashes.md). Reading only, no score:
  // △ TRINE (三合): two branches of the trine sit on the active lines and the day branch brings the third = positive.
  // ∞ INTERFERENCE (六合) between active lines of neighbouring levels (cycle–annual, annual–month, month–Lord, Lord–day):
  //   the two lines are tied; who commands depends on the elements: big controls small = the text of the big commands; big
  //   generates small = harmony, both count; small generates big = the small empties itself, its text commands, attention;
  //   small controls big = lasts as long as the small, the advice is the bridge element.
  // ⚡ SIX CLASHES hexagram (六冲卦: the 8 pure ones + 25 + 34) on any level: «always to be pointed out» (Edu) — what is tied can come apart.
  // ⇅ INVERSE / OPPOSITE of the active natal hexagram on annual, month, block or day: Inverse = sudden breaks; Opposite = turning point.
  var SANHE = [['申子辰', 'Water'], ['亥卯未', 'Wood'], ['寅午戌', 'Fire'], ['巳酉丑', 'Metal']];
  var HE6 = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  var BR_EL = { 子: 'Water', 亥: 'Water', 寅: 'Wood', 卯: 'Wood', 巳: 'Fire', 午: 'Fire', 申: 'Metal', 酉: 'Metal', 辰: 'Earth', 戌: 'Earth', 丑: 'Earth', 未: 'Earth' };
  var SIX6 = { 1: 1, 2: 1, 29: 1, 30: 1, 51: 1, 52: 1, 57: 1, 58: 1, 25: 1, 34: 1 };
  // ◎ XKDG HOUR + MOTHER HEXAGRAM (Edu, 15/11/2026; HLLS project: claude/hlls-madre-xkdg.md). The person in the XKDG is the
  // active natal He Luo hexagram (Xian Tian before the change, Hou Tian after), read as its XKDG Qi and Yun. A good hour =
  // the four pillars (year, month, day, hour) close into a whole XKDG bond (Blood Link, Partial BL, Two-Family, Pure / Hetu /
  // Adding on Elements or Periods, via the app's analyzeXkdg) AND the mother hexagram joins that same network (same dimension
  // and language, or the same family). Test on the famous with known hours: lucky events about twice as often as chance;
  // unlucky events as chance (it does not protect). Read only, no score.
  var XK_FULL = { 'Two-Family Bond': 1, 'Pure Qi': 1, 'Pure Qi Elements': 1, 'Pure Qi Periods': 1, 'Pure Hetu': 1, 'Hetu Elements': 1, 'Hetu Periods': 1,
    'Pure Adding': 1, 'Adding Elements': 1, 'Adding Periods': 1, 'Pure Adding Elements': 1, 'Pure Adding Periods': 1, 'Pure Hetu Elements': 1, 'Pure Hetu Periods': 1 };
  var XK_FAMS = ['Qian-Kun', 'Kan-Li', 'Zhen-Xun', 'Gen-Dui', 'Pi-Tai', 'JiJi-WeiJi', 'Heng-Yi', 'Sun-Xian'];
  function xkEng() {
    try {
      var T = typeof XKDG_TABLE !== 'undefined' ? XKDG_TABLE : root.XKDG_TABLE, A = typeof analyzeXkdg === 'function' ? analyzeXkdg : root.analyzeXkdg,
        F = typeof getJiaZiFamilies === 'function' ? getJiaZiFamilies : root.getJiaZiFamilies, FH = typeof getJiaZiFamiliesByHex === 'function' ? getJiaZiFamiliesByHex : root.getJiaZiFamiliesByHex;
      return T && A && F ? { T: T, A: A, F: F, FH: FH || function (s, b) { return F(s, b); } } : null;
    } catch (e) { return null; }
  }
  var _xkQY = null;
  function xkMother(n) {
    var E = xkEng(); if (!E || !n) return null;
    if (!_xkQY) { _xkQY = {}; Object.keys(E.T).forEach(function (jz) { var r = E.T[jz]; if (r.hex && !_xkQY[r.hex]) _xkQY[r.hex] = { qi: r.qi, yun: r.yun, jz: jz }; if (r.alt && r.alt.hex && !_xkQY[r.alt.hex]) _xkQY[r.alt.hex] = { qi: r.alt.qi, yun: r.alt.yun, jz: jz }; }); }
    var q = _xkQY[n]; if (!q) return null;
    return { n: n, qi: q.qi, yun: q.yun, fam: E.FH(q.jz[0], q.jz[1], n) || [] };
  }
  function xkHet(a, b) { var x = Math.min(a, b), y = Math.max(a, b); return y - x === 5 && x >= 1 && x <= 4; }
  // renamed 16/11/2026: as XK_REL it overwrote the relations of the purposes (same scope, var hoisting)
  var XK_BREL = { add: function (a, b) { return a + b === 5 || a + b === 10 || a + b === 15; }, hetu: xkHet, eq: function (a, b) { return a === b; } };
  function xkWhole(N, d, lg) {
    var seen = [0], i = 0;
    while (i < seen.length) { var a = N[seen[i++]]; for (var b = 0; b < N.length; b++) { if (seen.indexOf(b) >= 0) continue; var B = N[b];
      if (lg !== 'eq' && a.branch && B.branch && clash(a.branch) === B.branch) continue; if (XK_BREL[lg](a[d], B[d])) seen.push(b); } }
    return seen.length === N.length;
  }
  // gz = [year, month, day, hour] pillars ('丙午'…), M = xkMother(n). Returns null (no engine) or { pos, mom, mode }.
  function xkMotherBond(gz, M) {
    var E = xkEng(); if (!E || !M) return null;
    try {
      var P = gz.map(function (g) { var r = E.T[g] || {}; return { stem: g[0], branch: g[1], qi: r.qi, yun: r.yun, hex: r.hex, fam: E.F(g[0], g[1]) || [] }; });
      if (P.some(function (x) { return x.qi == null || x.yun == null; })) return null;
      var r = E.A({ year: P[0], month: P[1], day: P[2], hour: P[3] }) || {}, pos = false, mom = false, mode = '';
      if (r.sameFamily) { pos = true; mode = 'Blood Link'; if (XK_FAMS.some(function (f) { return P.every(function (x) { return x.fam.indexOf(f) >= 0; }) && M.fam.indexOf(f) >= 0; })) mom = true; }
      (r.items || []).forEach(function (it) { if (it && XK_FULL[it.text]) { pos = true; mode = mode || it.text; } });
      XK_FAMS.forEach(function (f) {
        var inF = [0, 1, 2, 3].filter(function (k) { return P[k].fam.indexOf(f) >= 0; }); if (inF.length !== 3) return;
        var lp = P[[0, 1, 2, 3].filter(function (k) { return inF.indexOf(k) < 0; })[0]];
        var con = inF.some(function (k) { var fp = P[k]; return xkHet(lp.qi, fp.qi) || xkHet(lp.yun, fp.yun) || XK_BREL.add(lp.qi, fp.qi) || XK_BREL.add(lp.yun, fp.yun) || lp.qi === fp.qi || lp.yun === fp.yun; });
        var nc = inF.every(function (k) { return clash(lp.branch) !== P[k].branch; });
        if (con && nc) { pos = true; mode = mode || 'Partial BL (' + f + ')'; if (M.fam.indexOf(f) >= 0) mom = true; }
      });
      if (pos) ['qi', 'yun'].forEach(function (d) { ['add', 'hetu', 'eq'].forEach(function (lg) { if (xkWhole(P, d, lg) && xkWhole(P.concat([M]), d, lg)) mom = true; }); });
      return { pos: pos, mom: pos && mom, mode: mode };
    } catch (e) { return null; }
  }
  function notesOfDay(F, th) {
    if (!F || !th || !th.p) return [];
    var p = th.p, pers = th.pers, L = F.lines, out = [];
    var act = [['cycle', F.cycle], ['annual', F.annual], ['annual line of the month', L.am], ['month', L.m], ['actor', L.lord], ['day line', L.d], ['outcome', L.s2]].filter(function (x) { return x[1]; });
    // trine closed by the day branch
    SANHE.forEach(function (g) {
      if (g[0].indexOf(F.db) < 0 || act.some(function (x) { return x[1].b === F.db; })) return;
      var oth = g[0].split('').filter(function (b) { return b !== F.db; }), has = oth.map(function (b) { return act.filter(function (x) { return x[1].b === b; })[0]; });
      if (!has[0] || !has[1]) return;
      out.push({ k: 'trine', icon: '△', good: true, text: 'Trine ' + g[0] + ' (' + g[1] + ' = ' + REL[rel(pers, g[1])] + ') closed by the day ' + F.db + ' with the ' + has[0][0] + ' ' + has[0][1].b + ' and the ' + has[1][0] + ' ' + has[1][1].b + ': the lines work together — favourable.' });
    });
    // interference between neighbouring levels
    [['cycle', F.cycle, 'annual', F.annual], ['annual', F.annual, 'month', L.m], ['month', L.m, 'actor', L.lord], ['actor', L.lord, 'day line', L.d]].forEach(function (x) {
      var A = x[1], B = x[3]; if (!A || !B || HE6[A.b] !== B.b) return;
      var ea = BR_EL[A.b], eb = BR_EL[B.b], t;
      if (CTRL[ea] === eb) t = 'the ' + x[0] + ' controls the ' + x[2] + ': the text of the ' + x[0] + ' commands, the ' + x[2] + ' has no voice';
      else if (GEN[ea] === eb) t = 'the ' + x[0] + ' generates the ' + x[2] + ': harmony, both texts count (the ' + x[0] + ' more)';
      else if (GEN[eb] === ea) t = 'the ' + x[2] + ' generates the ' + x[0] + ' and empties itself: the text of the ' + x[2] + ' commands — attention';
      else if (CTRL[eb] === ea) { var br = GEN[eb]; t = 'the ' + x[2] + ' controls the ' + x[0] + ': neither text stands out, it lasts as long as the ' + x[2] + '; the bridge is ' + br + ' (' + REL[rel(pers, br)] + ')'; }
      else t = 'the two lines are tied';
      out.push({ k: 'interference', icon: '∞', text: 'Combination ' + A.b + '+' + B.b + ' between the ' + x[0] + ' (' + REL[A.r] + ') and the ' + x[2] + ' (' + REL[B.r] + '): they interfere with each other — ' + t + '.' });
    });
    // «Do not disturb the opposite branch» (Edu 15/11/2026, 15:34 — IN TEST: one known case, his own 15/11/2026; the famous neither
    // confirm nor deny). A) the Ghost with the branch of the day on the same line of 3+ levels (annual, month, block, day) → go gently
    // with the branch the day clashes (sector of the house + things of its element). B) the day clashes / harms the line of the cycle,
    // whose branch is repeated (also hidden) in the same position on 3+ levels → the cycle text can come true to the letter.
    try {
      var lv4 = [p.annual.hex, p.month.hex, p.daily && p.daily.block, p.daily && p.daily.hex].filter(Boolean), gdb = F.db;
      if (lv4.length === 4 && gdb) {
        var SECT = { 子: 'North', 丑: 'North-East (towards North)', 寅: 'North-East (towards East)', 卯: 'East', 辰: 'South-East (towards East)', 巳: 'South-East (towards South)', 午: 'South', 未: 'South-West (towards South)', 申: 'South-West (towards West)', 酉: 'West', 戌: 'North-West (towards West)', 亥: 'North-West (towards North)' };
        var THG = { Water: 'water, liquids and their containers', Fire: 'fire, heat and electrical things', Wood: 'plants, wood and paper', Metal: 'metal objects, blades and tools', Earth: 'ceramics, stone and walls' };
        var HARM = { 子: '未', 未: '子', 丑: '午', 午: '丑', 寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯', 申: '亥', 亥: '申', 酉: '戌', 戌: '酉' };
        var ELB = function (b) { return BR_EL[b] || 'Earth'; }, gl = 0;
        for (var gi = 0; gi < 6; gi++) { var gk = lv4.filter(function (hx) { var l = NJ()[hx.n].lines[gi]; return l.branch === gdb && rel(pers, l.el) === 'G'; }).length; if (gk >= 3) gl = gi + 1; }
        var ci = p.per.line - 1, cb = NJ()[p.hx.n].lines[ci].branch;
        var cc = lv4.filter(function (hx) { var l = NJ()[hx.n].lines[ci]; return l.branch === cb || (l.fushen && l.fushen.branch === cb); }).length;
        var hrs = ' Most delicate hours: ' + clash(cb) + ' and ' + HARM[cb] + '.';
        if (gl) { var ob = clash(gdb), oe = ELB(ob), same = cc >= 3 && oe === ELB(cb);
          out.push({ k: 'gentle', icon: '🫧', text: 'In test — do not disturb the opposite branch: the Ghost ' + gdb + ' repeats on line ' + gl + ' of three or more levels and today is a ' + gdb + ' day. Go gently with ' + ob + ': sector ' + SECT[ob] + ' of the house, ' + THG[oe] + ' — no force, something can break.'
            + (same ? ' Stronger today: ' + oe + ' is the element of the line of the cycle (' + cb + '), repeated in the same position on ' + cc + ' levels.' + hrs : '') }); }
        var hitC = gdb === clash(cb) ? 'clashes' : HARM[gdb] === cb ? 'harms (六害)' : '';
        if (hitC && cc >= 3) out.push({ k: 'gentle', icon: '🫧', text: 'In test — the day ' + gdb + ' ' + hitC + ' the line of the cycle ' + cb + ', repeated (also hidden) in the same position on ' + cc + ' levels: the text of the cycle line can come true to the letter today. Go gently in the sector ' + SECT[cb] + ' and with ' + THG[ELB(cb)] + '.' + hrs });
      }
    } catch (e) {}
    // Six Clashes hexagrams and Inverse / Opposite of the active natal hexagram
    var HX = [['cycle', p.hx], ['annual', p.annual.hex], ['month', p.month.hex], ['block', p.daily && p.daily.block], ['day', p.daily && p.daily.hex]].filter(function (x) { return x[1]; });
    var six = HX.slice(1).filter(function (x) { return SIX6[x[1].n]; }); // not the cycle: the natal hexagram is always there
    if (six.length) out.push({ k: 'six', icon: '⚡', text: 'Six Clashes hexagram on the ' + six.map(function (x) { return x[0] + ' (' + x[1].n + ')'; }).join(', ') + ': what is tied can come apart — relationships, agreements; sudden moves.' 
      + (six.some(function (x) { return x[0] === 'annual'; }) ? ' On the annual: a year of separations — watch the couple and close ties (Edu 15/11/2026).' : '') });
    var nat = p.hx.lines; if (nat) HX.slice(1).forEach(function (x) { var l = x[1].lines; if (!l) return;
      var op = l.every(function (v, i) { return !!v !== !!nat[i]; }), inv = l.every(function (v, i) { return !!v === !!nat[5 - i]; }) && x[1].n !== p.hx.n;
      if (inv) out.push({ k: 'inverse', icon: '⇅', text: 'The ' + x[0] + ' hexagram ' + x[1].n + ' is the Inverse of the natal ' + p.hx.n + ': the chart turned upside down — sudden meetings and breaks.' });
      else if (op) out.push({ k: 'opposite', icon: '⇅', text: 'The ' + x[0] + ' hexagram ' + x[1].n + ' is the Opposite of the natal ' + p.hx.n + ': a turning point — watch for losses.' }); });
    return out;
  }
  function notesHtml(F, th, st) { var N = []; try { N = notesOfDay(F, th); } catch (e) {}
    return N.map(function (n) { return '<div style="' + (st || '') + 'color:' + (n.good ? '#2e7d32' : n.k === 'interference' ? '#00695c' : '#6a1b9a') + ';">' + n.icon + ' ' + esc(n.text) + '</div>'; }).join(''); }
  var LG_ORD = ['am', 'm', 'lord', 'd', 's2'], LG_LBL = { am: 'annual line of the month', m: 'month line', lord: 'actor (Lord)', d: 'day line', s2: 'outcome' };
  function legacyOfDay(F, th) {
    if (!F || !th) return null;
    var L = F.lines, pers = th.pers, ks = LG_ORD.filter(function (k) { return L[k]; });
    function hid(o) { var f = NJ()[o.n].lines[o.l - 1].fushen; return f ? { b: f.branch, el: f.el, r: rel(pers, f.el) } : null; }
    var gs = [], ps = [];
    ks.forEach(function (k, i) { var o = L[k], h = hid(o);
      if (o.r === 'G' && o.s > -2 && i < 3) gs.push({ k: k, i: i, o: o });
      if (o.r === 'P' && o.s >= 0 && i >= 2) ps.push({ k: k, i: i, o: o, b: o.b, hid: h, hidden: false });
      else if (h && h.r === 'P' && i >= 2 && o.s >= 0) ps.push({ k: k, i: i, o: o, b: h.b, hid: null, hidden: true }); });
    var pair = null; gs.forEach(function (g) { ps.forEach(function (q) { if (!pair && g.i < q.i) pair = { g: g, p: q }; }); });
    if (!pair) return null;
    var wl = ks.filter(function (k) { return L[k].r === 'W'; }).map(function (k) { return { k: k, o: L[k] }; });
    var wh = ks.filter(function (k) { var h = hid(L[k]); return h && h.r === 'W'; });
    var turn = (F.yearQuiet || []).concat(F.dayQuiet || []).filter(function (c) { return c.r === 'P' && c.on && c.to && c.to.r === 'W'; });
    if (!wl.length && !wh.length && !turn.length) return null;
    var affine = (pair.p.hid && pair.p.hid.r === 'B') || ['am', 'm', 'lord'].some(function (k) { return L[k] && L[k].r === 'B' && L[k].s > 0; });
    var rush = wl.filter(function (x) { return x.o.s < 0; });
    var t = 'Legacy / document: the Ghost ' + pair.g.o.b + ' of the ' + LG_LBL[pair.g.k] + ' feeds the Parent ' + pair.p.b + (pair.p.hidden ? ' hidden under the ' : ' of the ') + LG_LBL[pair.p.k]
      + ' — someone with authority, or at the end of a cycle, puts something in writing for this person (will, deed, donation, contract).';
    t += affine ? ' Brothers ' + (pair.p.hid && pair.p.hid.r === 'B' ? 'hidden under the Parent (' + pair.p.hid.b + ')' : 'on the backdrop or the actor') + ': from a person close as a peer, not a relative.' : ' From an elder or a relative.';
    t += ' Wealth: ' + [wl.map(function (x) { return x.o.b + ' on the ' + LG_LBL[x.k]; }).join(', '), wh.length ? 'hidden under the ' + wh.map(function (k) { return LG_LBL[k]; }).join(', ') : '', turn.map(function (c) { return 'the Parent ' + c.b + ' (' + c.lv + ') clashed and activated turns into Wealth ' + c.to.b + ': the document becomes assets'; }).join('; ')].filter(Boolean).join('; ') + '.';
    if (rush.length) t += ' The Wealth ' + rush.map(function (x) { return x.o.b; }).join('') + ' has an unfavourable text: the assets come, but do not rush or press for them.';
    return { ghost: pair.g, parent: pair.p, affine: !!affine, wealth: wl.length + wh.length + turn.length, turn: turn.length > 0, rush: rush.length > 0, text: t };
  }
  // ── Date Selection «Correct» and «Favour» (Edu 13/11/2026, tried on his dates: claude/hlls-ds-cf-prova.md) ──
  // Text of a line: positive (score > 0) = the cure / the purpose counts; 0 = neutral, read it in the film; negative = it does not count.
  // CORRECT: the app finds the problem = the relation that prevails among the active lines (cycle, annual of the month, month,
  //   Lord, day) when at least half of its texts are unfavourable (Parent with bad texts = disputes over agreements already
  //   made: 8/12/2015). Out of season → control it (the element that controls it, or the day branch that clashes one of its
  //   lines: quiet = eliminated, active = gives way); in season → drain it forward (B→C, G→P, W→G, C→W, P→B). The cure must sit on
  //   the Lord, the day line or the outcome with a POSITIVE text. Discarded: critical days, day line with a negative text that
  //   is not the cure, a Lord with a very unfavourable text (≤ −2: 3/12/2015 «the ridgepole sags»). Hour: only an hour (07–23)
  //   whose line has the cure element and a positive text — otherwise «no particular hour».
  // FAVOUR (W, C, P, G, B): the purpose (or what feeds it) on the Lord with a positive text, or the purpose on the day line or
  //   the outcome with a positive text; the price on the action blocks — but for Wealth Brothers with a positive text are
  //   collaborators, not a price (Edu: 7/9 and 8/10/2011). Hour: when the actor enters (Lord's branch), if its text is not
  //   negative; the answer = the hour where a natal void comes out.
  var CF_KEY = { W: 'wealth', C: 'speak', P: 'legal', G: 'career', B: 'wealth' };
  var CF_PROB = { P: 'disputes over agreements already made: someone overturns the table and imposes new conditions', B: 'rivals and competition, money drained by others', G: 'pressure, accusations, legal trouble', C: 'much output and few results; trouble with authority', W: 'money pressure that attacks support, documents and agreements' };
  var CF_DO = { W: 'contact the clients, redefine the agreements with concrete terms, settle money matters', G: 'set firm rules, involve an authority or a lawyer, put things in writing', C: 'write, explain, teach, launch something new', P: 'sign, document, study, ask a mentor or protector for support', B: 'rely on collaborators, colleagues and friends, team up' };
  var CF_LBL = { lord: 'actor (Lord of the block)', d: 'day line', s2: 'outcome' };
  function cfElOf(pers, r) { return ['Wood', 'Fire', 'Earth', 'Metal', 'Water'].filter(function (e) { return rel(pers, e) === r; })[0]; }
  function cfBase(ctx, Pe, lon, key) {
    var th = thread(ctx, Pe, lon, key); if (!th) return null;
    var F = filmOfDay(th); return { th: th, F: F, L: F.lines, pers: th.pers, hours: hoursOfDay(ctx, th) };
  }
  function correctDay(ctx, Pe, lon) {
    var B = cfBase(ctx, Pe, lon, 'wealth'); if (!B) return null;
    var th = B.th, L = B.L, LV = levelsOfDay(th), mb = Pe.month[1], out = { Pe: Pe, th: th, F: B.F, problems: [], ok: false, why: [], no: [] };
    LV.prevalence.forEach(function (r) {
      var ls = LV.lines.filter(function (x) { return x.r === r; }).map(function (x) { var m = x.lbl.match(/(\d+) l(\d)/); return SC() && SC()[+m[1]] ? SC()[+m[1]].l[+m[2]] : 0; });
      var neg = ls.filter(function (s) { return s < 0; }).length; if (neg * 2 >= ls.length) out.problems.push({ r: r, n: ls.length, neg: neg });
    });
    if (!out.problems.length) { out.no.push('no problem to correct (no prevailing relation with unfavourable texts)'); return out; }
    var P = out.problems[0].r, eP = cfElOf(B.pers, P), season = timely(eP, mb);
    var eC = season ? GEN[eP] : Object.keys(CTRL).filter(function (e) { return CTRL[e] === eP; })[0], rC = rel(B.pers, eC);
    out.problem = P; out.season = season; out.cure = rC; out.how = season ? 'in season: drain it towards ' + REL[rC] : 'out of season: control it with ' + REL[rC];
    if (th.alarm) out.no.push('critical day');
    var cur = ['d', 's2', 'lord'].filter(function (k) { return L[k].el === eC; }), pos = cur.filter(function (k) { return L[k].s > 0; }), neu = cur.filter(function (k) { return L[k].s === 0; });
    var clash = [];
    if (!season) {
      B.F.dayHits.forEach(function (h) { if (h.r === P && !h.alive) clash.push({ t: 'gives way', n: h.n, l: h.l, b: h.b }); });
      B.F.dayQuiet.forEach(function (c) { if (c.r === P && !c.on) clash.push({ t: 'eliminated', n: c.n, l: c.l, b: c.b }); });
    }
    if (!pos.length && !neu.length && !clash.length) out.no.push(cur.length ? 'the cure is there but with an unfavourable text' : 'no cure on the day');
    if (L.d.s < 0 && pos.indexOf('d') < 0) out.no.push('unfavourable day line');
    if (L.lord.s <= -2) out.no.push('the actor has a very unfavourable text');
    if (out.no.length) return out;
    out.ok = true; out.neutral = !pos.length && !clash.length;
    pos.forEach(function (k) { out.why.push(REL[rC] + ' on the ' + CF_LBL[k] + ' with a favourable text'); });
    neu.forEach(function (k) { out.why.push(REL[rC] + ' on the ' + CF_LBL[k] + ' (neutral text: read the film)'); });
    clash.forEach(function (c) { out.why.push('the day ' + Pe.day[1] + ' clashes ' + REL[P] + ' ' + c.n + ' l' + c.l + ' ' + c.b + ': ' + c.t); });
    out.v = pos.reduce(function (s, k) { return s + (k === 'd' ? 3 : k === 's2' ? 2 : 1); }, 0) + clash.length * 2;
    out.todo = CF_DO[rC];
    out.hours = B.hours.filter(function (h) { return h.i >= 4 && h.el === eC && h.s > 0; });
    return out;
  }
  // Levels (Edu 13/11/2026, claude/hlls-ds-favorire-fino.md): GOOD = the rule above; STRONG = the line that carries the
  //   purpose has a full text (+2) and no negative text among actor, action and outcome; BEST ★ = strong + a sign of the day
  //   itself (actor and action together, purpose in season, lit by the day branch); ★★ = best + the backdrop helps (annual line
  //   of the month and month line with favourable texts, no price). The backdrop only helps, never penalises, and alone it is
  //   not enough (it is the same for the whole month). Wealth: Brothers neutral on the day line are collaborators too when the
  //   other line of the action is Brothers with a favourable text (Belgrade 8/10/2011 with Ying); collaborators on the action
  //   with a favourable text are enough to let the day in.
  var CF_LV = ['', 'good', 'strong', 'best'];
  function favourDay(ctx, Pe, lon, X) {
    var B = cfBase(ctx, Pe, lon, CF_KEY[X]); if (!B) return null;
    var th = B.th, L = B.L, A = XK_ATT[X], eX = cfElOf(B.pers, X), out = { Pe: Pe, th: th, F: B.F, X: X, ok: false, why: [], no: [], lv: 0 };
    var acts = [L.d, L.s2], bGood = function (o) { return o.r === 'B' && o.s > 0; };
    var collab = function (o) { return X === 'W' && o.r === 'B' && (o.s > 0 || (o.s === 0 && acts.some(function (z) { return z !== o && bGood(z); }))); };
    if (th.alarm) out.no.push('critical day');
    if (L.d.s < 0) out.no.push('unfavourable day line');
    [['d', L.d], ['s2', L.s2]].forEach(function (x) { if (x[1].r === A && !collab(x[1])) out.no.push('the price (' + REL[A] + ') on the ' + CF_LBL[x[0]]); });
    var actor = (L.lord.r === X || GEN[L.lord.el] === eX) && L.lord.s > 0, act = ['d', 's2'].filter(function (k) { return L[k].r === X && L[k].s > 0; });
    var col = ['d', 's2'].filter(function (k) { return collab(L[k]) && L[k].s > 0; });
    if (!actor && !act.length && !col.length) out.no.push('the purpose is neither on the actor nor on the action');
    if (out.no.length) return out;
    out.ok = true; out.lv = 1;
    if (actor) out.why.push('the actor ' + (L.lord.r === X ? 'brings ' + REL[X] : 'feeds ' + REL[X]) + ' with a favourable text');
    act.forEach(function (k) { out.why.push(REL[X] + ' on the ' + CF_LBL[k] + ' with a favourable text'); });
    if (['d', 's2'].some(function (k) { return collab(L[k]); })) out.why.push('Brothers on the action: collaborators');
    var carry = (actor ? [L.lord] : []).concat(act.concat(col).map(function (k) { return L[k]; }));
    if (carry.some(function (o) { return o.s >= 2; }) && [L.lord, L.d, L.s2].every(function (o) { return o.s >= 0; })) {
      out.lv = 2; out.why.push('full text on the purpose and no unfavourable text in the film');
      var own = [];
      if (actor && carry.length > 1) own.push('actor and action together');
      if (carry.some(function (o) { return o.on; })) own.push(REL[X] + ' in season');
      if (B.F.dayHits.some(function (h) { return h.r === X && h.alive; })) own.push('the day branch lights it up');
      if (own.length) { out.lv = 3; out.why = out.why.concat(own); }
    }
    if (L.am && L.am.s > 0 && L.m && L.m.s > 0 && L.m.r !== A) { out.why.push('the backdrop helps (annual and month)'); out.bg = true; }
    out.best = out.lv === 3; out.stars = out.lv === 3 ? (out.bg ? 2 : 1) : 0; out.level = CF_LV[out.lv]; out.v = out.lv * 2 + (out.bg ? 1 : 0);
    var a = B.hours.filter(function (h) { return h.b === L.lord.b && h.i >= 4 && h.s >= 0; })[0], r = B.hours.filter(function (h) { return h.voidOut.length && h.i >= 4; })[0];
    out.hours = { actor: a || null, answer: r || null };
    return out;
  }
  function cfScan(ctx, fromMs, toMs, lon, mode) {
    var out = [], D = 86400000;
    for (var t = fromMs, n = 0; t <= toMs && n < 366; t += D, n++) {
      var dt = new Date(t), Pe = pillarsTstNoon(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), lon);
      var g = Pe && (mode === 'correct' ? correctDay(ctx, Pe, lon) : favourDay(ctx, Pe, lon, mode.slice(4))); if (g) { g.date = t; out.push(g); }
    }
    return out;
  }
  root.XKDGHeluoDSCore = { legacyOfDay: legacyOfDay, correctDay: correctDay, favourDay: favourDay, cfScan: cfScan, filmOfDay: filmOfDay, clashQuiet: clashQuiet, dayClash: dayClash, yearClash: yearClash, levelsOfDay: levelsOfDay, levelsText: levelsText, triVoid: triVoid, hoursOfDay: hoursOfDay, flowEl: flowEl, lineFlow: lineFlow, flowMul: flowMul, thread: thread, xkRel: xkRel, tempo: tempo, timely: timely, wang: wang, predict: predict, profile: profile, cycleRows: cycleRows, rel: rel, persona: persona, voids: voids, natalVoids: natalVoids, pillarsTstNoon: pillarsTstNoon, sanhui: sanhui, voidExit: voidExit, movedBranches: movedBranches, VOID_HOW: VOID_HOW };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { xkMother: xkMother, xkMotherBond: xkMotherBond, legacyOfDay: legacyOfDay, correctDay: correctDay, favourDay: favourDay, cfScan: cfScan, filmOfDay: filmOfDay, levelsOfDay: levelsOfDay, levelsText: levelsText, PREV_PURP: PREV_PURP, triVoid: triVoid, hoursOfDay: hoursOfDay, triRows: triRows, triScore: triScore, flowEl: flowEl, lineFlow: lineFlow, flowMul: flowMul, thread: thread, context: context, scoreDay: scoreDay, scan: scan, predict: predict, profile: profile, luckDay: luckDay, pillarsTstNoon: pillarsTstNoon,
      cycleRows: cycleRows, PURPOSES: PURPOSES, rel: rel, persona: persona, voids: voids, natalVoids: natalVoids, tempo: tempo, timely: timely, wang: wang, voidExit: voidExit, movedBranches: movedBranches };
  }
  if (typeof document === 'undefined') return;

  // ── UI (English only, Edu 10/11) ───────────────────────────────────────────
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function U() { return H().ui || {}; }
  var EL_CN = { Wood: '木', Fire: '火', Earth: '土', Metal: '金', Water: '水' };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function fmtDate(ms) { var d = new Date(ms); return WD[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function isoDay(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function sgn(x) { return (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(Math.round(x * 100) / 100); }
  var RC = { W: '#2e7d32', C: '#1565c0', P: '#6a1b9a', G: '#c62828', B: '#795548' };
  function relTag(r) { return '<b style="color:' + RC[r] + ';">' + r + '</b>'; }
  var S_ = 'font-size:12px;color:#333;line-height:1.55;';

  // Reading block for the Chart tab: cycles with person, relation, Wealth sources, line statement; next years.
  function readingHtml(R, male) {
    if (!NJ()) return '';
    var rows = cycleRows(R), nowY = H().heluoYearOf(), y0 = R.input.o.year, nowAge = nowY - y0 + 1, TD = 'padding:3px 5px;vertical-align:top;';
    var h = '<details open style="margin-top:12px;border:1px solid #d1c4e9;border-radius:8px;padding:8px;"><summary style="cursor:pointer;font-size:13px;font-weight:700;color:#4527a0;">Cycle reading · person, relations, Wealth</summary>'
      + '<div style="font-size:11px;color:#666;margin:4px 0;">Relations on the person (rule 2): the person is the element of the trigram that holds the cycle line (rule 1). Tap a row for the drawing and the line text.</div>'
      + '<table style="border-collapse:collapse;font-size:12px;width:100%;"><tr style="color:#777;text-align:left;"><th style="' + TD + '">Age · years</th><th style="' + TD + '">Line</th><th style="' + TD + '">Person</th><th style="' + TD + '">Branch</th></tr>';
    rows.forEach(function (x, i) {
      var on = nowAge >= x.c.from && nowAge <= x.c.to, id = 'hl-rd-' + i, w = x.r === 'W' || x.src.some(function (s) { return s.k === 'W'; });
      h += '<tr onclick="xkdgHLCycle(\'' + id + '\')" style="cursor:pointer;border-top:1px solid #eee;' + (on ? 'background:#fff3e0;font-weight:600;' : w ? 'background:#f1f8e9;' : '') + '">'
        + '<td style="' + TD + 'white-space:nowrap;"><b>' + x.c.from + '–' + x.c.to + '</b>' + (on ? ' ◀' : '') + '<div style="font-size:10px;color:#888;">' + x.y1 + '–' + x.y2 + '</div></td>'
        + '<td style="' + TD + 'white-space:nowrap;">' + x.phase + ' ' + x.hx.n + ' l' + x.c.line + '</td><td style="' + TD + 'white-space:nowrap;">' + x.me + '</td>'
        + '<td style="' + TD + 'white-space:nowrap;">' + x.L.branch + ' ' + relTag(x.r) + (x.luck.length ? ' <span style="color:#e65100;">' + x.luck.join(' ') + '</span>' : '') + '</td>'
        + '</tr>' + (x.src.length ? '<tr onclick="xkdgHLCycle(\'' + id + '\')" style="cursor:pointer;' + (on ? 'background:#fff3e0;' : w ? 'background:#f1f8e9;' : '') + '"><td></td><td colspan="3" style="padding:0 5px 4px;font-size:11px;">' + x.src.map(function (s) { return '<span style="color:' + RC[s.k] + ';">' + esc(s.t) + '</span>'; }).join(' · ') + '</td></tr>' : '')
        + '<tr id="' + id + '" style="display:none;"><td colspan="4" style="padding:2px 6px 8px;">' + (U().cycleHexSvg ? U().cycleHexSvg(x.hx, x.c.line, x.phase === 'XT' ? R.cyclesXT : R.cyclesHT) : '')
        + (U().lineBody ? U().lineBody(x.hx.n, x.c.line, false, false, (x.c.from + x.c.to) / 2) : '') + '</td></tr>';
    });
    h += '</table>';
    // single-element natives: Wealth from the year branches (rule 3.3) and Output that generates Wealth (rule 3.6)
    [['Xian Tian', R.xianTian], ['Hou Tian', R.houTian && R.houTian.hex]].forEach(function (g) {
      var hx = g[1]; if (!hx || TRI_EL[hx.upper] !== TRI_EL[hx.lower]) return;
      var me = TRI_EL[hx.upper], wEl = CTRL[me], oEl = GEN[me], wBr = BR.split('').filter(function (b) { return BR_EL[b] === wEl; }).join('');
      var hu = g[0] === 'Xian Tian' ? R.huXT : R.huHT, huW = [hu.upper, hu.lower].some(function (t) { return TRI_EL[t] === wEl; });
      h += '<div style="' + S_ + 'margin-top:6px;">' + g[0] + ' ' + hx.n + ' has one element: the person is ' + me + ', Wealth is ' + wEl + (huW ? ' (present in the Hu Gua, rule 3.2)' : ' (not in the trigrams or the Hu Gua)')
        + '. Years with branch ' + wBr + ' bring Wealth (rule 3.3); with no Wealth in the native, look for Output (' + oEl + ') in the annual hexagrams: money made by creating (rule 3.6), if the cycle line is not Ghost.</div>';
    });
    // next years: annual hexagram, moved line, relation, elements of the trigrams, Luck trigrams (with age)
    h += '<div style="font-size:12px;font-weight:600;color:#4527a0;margin:10px 0 3px;">This year and the next ones</div>'
      + '<table style="border-collapse:collapse;font-size:12px;width:100%;"><tr style="color:#777;text-align:left;"><th style="' + TD + '">Year · age</th><th style="' + TD + '">Annual</th><th style="' + TD + '">Moved line</th><th style="' + TD + '">Trigrams · Luck</th></tr>';
    for (var Y = nowY; Y < nowY + 10; Y++) {
      var a = H().annual(R, Y); if (a.none) continue;
      var me = persona(a.periodHex, a.period.line), L = NJ()[a.hex.n].lines[a.moved - 1], r = rel(me, L.el), id2 = 'hl-ry-' + Y;
      var tr = [a.hex.upper, a.hex.lower], lk = [];
      ['heaven', 'earth', 'fame'].forEach(function (k) { if (tr.indexOf(R.luck[k]) >= 0) lk.push('<span style="color:#2e7d32;">+' + cap(k) + '</span>'); if (tr.indexOf(R.luck.opposite[k]) >= 0) lk.push('<span style="color:#c62828;">−' + cap(k) + '</span>'); });
      h += '<tr onclick="xkdgHLCycle(\'' + id2 + '\')" style="cursor:pointer;border-top:1px solid #eee;' + (Y === nowY ? 'background:#fff3e0;font-weight:600;' : '') + '"><td style="' + TD + 'white-space:nowrap;">' + Y + ' · ' + a.age + '</td>'
        + '<td style="' + TD + '">' + a.hex.n + ' ' + esc(U().hexName ? U().hexName(a.hex.n) : '') + '</td><td style="' + TD + 'white-space:nowrap;">l' + a.moved + ' ' + L.branch + ' ' + relTag(r) + '</td>'
        + '<td style="' + TD + 'font-size:11px;">' + a.hex.upper + ' ' + relTag(rel(me, TRI_EL[a.hex.upper])) + ' / ' + a.hex.lower + ' ' + relTag(rel(me, TRI_EL[a.hex.lower])) + (lk.length ? '<br>' + lk.join(' ') : '') + '</td></tr>'
        + '<tr id="' + id2 + '" style="display:none;"><td colspan="4" style="padding:2px 6px 8px;">' + (U().cycleHexSvg ? U().cycleHexSvg(a.hex, a.moved, yPer(a), me) : '') + (U().lineBody ? U().lineBody(a.hex.n, a.moved, 'year', false, a.age) : '') + '</td></tr>';
    }
    h += '</table>' + luckProfileHtml(R, context(R, R.input.Pn || null, male)) + '</details>';
    return h;
  }
  function yPer(a) { // months of each line of an annual hexagram (true solar time: GPS, else birth place)
    try { var lon = NaN; try { lon = STm().currentLonTz().lonDeg; } catch (e) {} if (!isFinite(lon)) lon = H().currentChart().c.lon;
      return H().periods.annual(H().periods.months(a.year, lon)); } catch (e) { return null; }
  }
  function luckProfileHtml(R, ctx) {
    if (!ctx || !ctx.prof) return '';
    var TD = 'padding:3px 6px;', h = '';
    [[ctx.prof, 'The three Luck in the Date Selection · from the year pillar', 'What you obtain (money, clients): every purpose except Speak and Support.'],
     [ctx.profD, 'Luck from the day pillar', 'What you are (study, writing, teaching): Speak and Support (Edu, 12/11/2026).']].forEach(function (g) {
      if (!g[0]) return;
      var K = g[0].K;
      h += '<div style="font-size:12px;font-weight:600;color:#4527a0;margin:10px 0 3px;">' + g[1] + '</div><div style="font-size:11px;color:#666;margin-bottom:2px;">' + g[2] + '</div><table style="border-collapse:collapse;font-size:12px;width:100%;">'
        + '<tr style="color:#777;text-align:left;"><th style="' + TD + '"></th><th style="' + TD + '">Trigram</th><th style="' + TD + '">In the native</th><th style="' + TD + '">Yin/yang</th><th style="' + TD + '">Time</th><th style="' + TD + '">Weight</th></tr>';
      ['heaven', 'earth', 'fame'].forEach(function (k) {
        var L = K[k];
        h += '<tr style="border-top:1px solid #eee;"><td style="' + TD + '">' + cap(k) + ' Luck</td><td style="' + TD + '">' + L.t + ' <span style="color:#999;">(opp. ' + L.op + ')</span></td>'
          + '<td style="' + TD + '">' + (L.inNat ? 'yes' : 'no') + (L.opNat ? ', opposite too' : '') + '</td><td style="' + TD + '">' + L.yt + ' ×' + L.yy + '</td><td style="' + TD + '">' + L.tkCn + ' ×' + TM[L.tk] + '</td>'
          + '<td style="' + TD + '"><b>' + (L.vuoto ? '0 (void)' : '×' + (Math.round(L.m * 1000) / 1000)) + '</b></td></tr>';
      });
      h += '</table>';
    });
    return h + '<div style="font-size:10px;color:#999;margin-top:3px;">A void Luck (all its branches true void from the birth day) counts again when the year, month or day branch clashes them. Fixed weights (Edu, 10/11/2026).</div>';
  }

  // ── Date Selection tab ─────────────────────────────────────────────────────
  // Experimental purposes (Edu 24/11/2026: «sono sperimentali … mettili tutte nella scheda sopra»): the same readings as next
  // to PURPOSE in the XKDG Date Selection (Wealth · Sell, Luck · ★ Fame, $ and $$), here on every day of the range — no XKDG
  // filter of favourable dates and no hour (so «$$» is only the day stem ×2, without the Ke of the hour).
  // id → [purpose of thread(), variant, label]
  // Edu 28/11/2026 («così è solo confusionario»): Wealth and Sell are ONE entry (Wealth, with the switch of year and period
  // of the sales shown on top and in the day) and the two windfalls are ONE entry ($; a day that is also Wealth for the day
  // stem is marked «$$» and comes first among equal scores). Old ids are mapped by EXP_ALIAS.
  var EXP_PURP = { fame: ['luck', 'fame', '★ Fame · election, prize, recognition (experimental)'],
    money: ['luck', 'money', '$ Windfall · ticket, prize (experimental)'] };
  var EXP_ALIAS = { sell: 'wealth', money2: 'money' };
  // «＋ XKDG» (Edu 25/11/2026: «una date selection solo HLLS ma che abbia un pulsante che aggiunge il XKDG solito già
  // implementato nel resto del software»). Off: the He Luo days alone. On: the usual XKDG Date Selection (app-bazi.js
  // runScanner, with Person A, place, FILTER and Feng Shui settings as they are in the main panel) is run on the same range
  // with the matching XKDG purpose; each He Luo day then shows its favourable XKDG hours, and the list of the best keeps
  // only the days that have one. He Luo ranks the days, XKDG gives the hours. The main panel is left on that range and purpose.
  var XK_OF = { wealth: 'wealth', sell: 'wealth', output: 'speak', parent: 'legal', officer: 'career', fame: 'luck', money: 'luck', money2: 'luck' };
  function xkdgRun(fromIso, n, id) {
    var st = $('scan-start'), sd = $('scan-days'), ps = $('purpose-select'), pu = XK_OF[id] || '';
    if (typeof root.runScanner !== 'function' || !st || !sd) return { err: 'the XKDG Date Selection is not available here' };
    try {
      st.value = fromIso; sd.value = n;
      if (ps && ps.value !== pu) { ps.value = pu; if (typeof root.onPurposeChange === 'function') root.onPurposeChange(); }
      root.runScanner();
    } catch (e) { return { err: 'the XKDG scan failed: ' + (e && e.message) }; }
    if (root._scanError) return { err: String(root._scanError) };
    var time = {}, ke = {}, by = {}, lab = (ps && ps.selectedIndex >= 0 && ps.options[ps.selectedIndex]) ? ps.options[ps.selectedIndex].text : pu;
    try { if (typeof _scanResults !== 'undefined') _scanResults.forEach(function (r) { ke[r.isoDate + '|' + r.hourIndex] = [r.keScore || 0, r.hour || '']; }); } catch (e) {}
    (root._lastScanResults || []).forEach(function (r) {
      if (!(r.score > 0) || r.hourIndex == null) return; var k = r.isoDate + '|' + r.hourIndex, x = ke[k] || [0, ''];
      (by[r.isoDate] = by[r.isoDate] || []).push({ h: r.hourIndex, lab: x[1], time: r.time, score: Math.round(r.score * 10) / 10, ke: x[0] });
    });
    Object.keys(by).forEach(function (d) { by[d].sort(function (a, b) { return b.score - a.score || b.ke - a.ke || a.h - b.h; }); });
    return { by: by, purpose: lab, applied: ps ? ps.value === pu : true };
  }
  function xkRows(dateMs) { var X = _st.res && _st.res.xk; return X && X.by ? (X.by[isoDay(dateMs)] || []) : null; }
  // Hours shown to the user (Edu 16/12/2026: «non riesco a capire quali sono le ore consigliate… evidenziare le ore»):
  // name of the hour and its span in CLOCK time. r.time of the scanner is the clock time 30 minutes after the start of the hour.
  function xkName(lab) { return String(lab || '').replace(/\s*\(.*$/, ''); }
  function xkSpan(t) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return t || '';
    var c = +m[1] * 60 + +m[2], f = function (v) { v = ((v % 1440) + 1440) % 1440; return ('0' + Math.floor(v / 60)).slice(-2) + ':' + ('0' + (v % 60)).slice(-2); };
    return f(c - 30) + '–' + f(c + 90);
  }
  function xkLine(dateMs) {
    var a = xkRows(dateMs); if (a === null) return '';
    if (!a.length) return '<div style="font-size:11px;color:#999;">XKDG: no favourable hour</div>';
    return '<div style="font-size:12px;color:#1565c0;line-height:1.5;">XKDG: ' + a.slice(0, 3).map(function (x, i) { return '<span style="white-space:nowrap;' + (i ? '' : 'background:#e3f2fd;border-radius:6px;padding:0 4px;') + '"><b>' + esc(xkName(x.lab)) + ' ' + xkSpan(x.time) + '</b> <span style="color:#555;">' + x.score + '</span>' + (x.ke ? ' <span style="color:#b8860b;">Ke+' + x.ke + '</span>' : '') + '</span>'; }).join(' · ') + (a.length > 3 ? ' · +' + (a.length - 3) + ' more' : '') + '</div>';
  }
  // the 15 best He Luo days; with ＋ XKDG only those that have a favourable XKDG hour
  // The list of the best keeps only favourable days (Edu 16/12/2026, on a Windfall day «☯ −1 · no window»: «non dovrebbe essere
  // listata questa data»): He Luo score above zero, and for the windfall a real level (not «no window»). «show all days» lists the rest.
  function hlGood(g) { if (g.th) return g.adj > 0 && !(g.th.money && !g.th.money.lv); return !(g.tot <= 0); }
  function xkBest(sorted) { var X = _st.res && _st.res.xk; return (X && X.by ? sorted.filter(function (g) { return (X.by[isoDay(g.date)] || []).length; }) : sorted).filter(hlGood).slice(0, 15); }
  function xkHead(n, days) {
    var X = _st.res && _st.res.xk; if (!X) return '';
    if (X.err) return '<div style="font-size:11px;color:#c62828;margin:2px 0;">＋ XKDG: ' + esc(X.err) + '. He Luo days only.</div>';
    var m = days.filter(function (g) { return (X.by[isoDay(g.date)] || []).length; }).length;
    return '<div style="font-size:11px;color:#1565c0;margin:2px 0;">＋ XKDG · purpose ' + esc(X.purpose) + (X.applied ? '' : ' (not accepted by the main panel: Person A missing?)') + ' · ' + m + ' of ' + n + ' days have a favourable XKDG hour. Hours in clock time, with the XKDG score.</div>';
  }
  function expScan(ctx, fromMs, toMs, lon, id) {
    var E = EXP_PURP[id], out = [], D = 86400000, prev = _xkForce;
    _xkForce = [E[0], E[1]];
    try {
      for (var t = fromMs, n = 0; t <= toMs && n < 366; t += D, n++) {
        var dt = new Date(t), Pe = pillarsTstNoon(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), lon), th = null;
        try { th = Pe && thread(ctx, Pe, lon, E[0]); } catch (e) { th = null; }
        if (th) out.push({ date: t, Pe: Pe, th: th, adj: th.adj || 0, sum: xkSummary(th) });
      }
    } finally { _xkForce = prev; }
    function stW(g) { return g.th.money && g.th.money.stemW ? 1 : 0; }
    return { id: id, days: out, sorted: out.slice().sort(function (x, y) { return y.adj - x.adj || stW(y) - stW(x) || x.date - y.date; }) };
  }
  // Order of the list (Edu 28/11/2026: «un selettore che ordini by date oltre l'ordine per punteggio»)
  function pick(days, sorted) {
    var a = _st.all ? (_st.sort === 'date' ? days : sorted) : xkBest(sorted);
    return _st.sort === 'date' ? a.slice().sort(function (x, y) { return x.date - y.date; }) : a;
  }
  function listHead(n, m, what) {
    var B = 'font-size:11px;padding:3px 9px;border-radius:10px;border:1px solid #5e35b1;cursor:pointer;', on = 'background:#5e35b1;color:#fff;', off = 'background:#fff;color:#5e35b1;', d = _st.sort === 'date';
    return '<div style="font-size:12px;color:#333;margin:4px 0;">' + (_st.all ? 'All ' + n + ' days' : m ? 'Best ' + m + ' of ' + n + ' days (favourable only)' : 'No favourable day among these ' + n) + ' · ' + what + ' · '
      + '<a href="javascript:void 0" onclick="xkdgHLDSAll()" style="color:#5e35b1;">' + (_st.all ? 'show the best' : 'show all days') + '</a></div>'
      + '<div style="display:flex;gap:6px;align-items:center;margin:2px 0 6px;font-size:11px;color:#666;">Order: <button onclick="xkdgHLDSSort(\'score\')" style="' + B + (d ? off : on) + '">🏆 By score</button>'
      + '<button onclick="xkdgHLDSSort(\'date\')" style="' + B + (d ? on : off) + '">📅 By date</button></div>';
  }
  // The five hexagrams of the day at a glance (Edu 28/11/2026: «cliccando la data dovrebbero apparire gli esagrammi»)
  function miniHex(lines, mv) {
    var w = 44, lh = 5, gap = 4, pad = 6, bw = w - 2 * pad, h = 6 * lh + 5 * gap, s = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="display:block;margin:0 auto;">';
    for (var i = 0; i < 6; i++) { var y = (5 - i) * (lh + gap), c = mv === i + 1 ? '#c62828' : '#222';
      s += lines[i] ? '<rect x="' + pad + '" y="' + y + '" width="' + bw + '" height="' + lh + '" fill="' + c + '"/>'
        : '<rect x="' + pad + '" y="' + y + '" width="' + (bw * 0.43) + '" height="' + lh + '" fill="' + c + '"/><rect x="' + (pad + bw * 0.57) + '" y="' + y + '" width="' + (bw * 0.43) + '" height="' + lh + '" fill="' + c + '"/>';
      if (mv === i + 1) s += '<circle cx="2.5" cy="' + (y + lh / 2) + '" r="2.2" fill="#c62828"/>'; }
    return s + '</svg>';
  }
  function dayHexes(p) { var dh = p.daily; return [['Cycle', p.hx, p.per.line], ['Annual', p.annual.hex, p.annual.moved], ['Monthly', p.month.hex, dh.lord], ['Block', dh.block, dh.line], ['Day', dh.hex, dh.line]]; }
  function hexStrip(p, me, full) {
    var h = '<div style="display:flex;gap:4px;justify-content:space-between;margin:4px 0 6px;">';
    dayHexes(p).forEach(function (x) { var nm = U().hexName ? U().hexName(x[1].n) : '', q = ($('hl-qy') || {}).checked && U().qiYun && U().qiYun(x[1].n);
      h += '<div style="flex:1;min-width:0;text-align:center;font-size:10px;color:#777;line-height:1.35;">' + x[0] + miniHex(x[1].lines, x[2])
        + '<b style="font-size:12px;color:#222;">' + x[1].n + '</b> <span style="color:#c62828;">l' + x[2] + '</span><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(nm) + '</div>'
        + (q ? '<div>Qi <b style="color:#c62828;">' + q[0] + '</b> Yun <b style="color:#1565c0;">' + q[1] + '</b></div>' : '') + '</div>'; });
    h += '</div>';
    if (full && U().cycleHexSvg) { h += '<details style="margin:2px 0 6px;"><summary style="cursor:pointer;font-size:12px;color:#4527a0;font-weight:600;">☰ Lines of the five hexagrams · branches and relations</summary>';
      dayHexes(p).forEach(function (x) { h += '<div style="font-size:11px;color:#4527a0;font-weight:600;margin-top:6px;">' + x[0] + ' · ' + x[1].n + ' ' + esc(U().hexName ? U().hexName(x[1].n) : '') + ' · line ' + x[2] + '</div>' + U().cycleHexSvg(x[1], x[2], null, me); });
      h += '</details>'; }
    return h;
  }
  // «XKDG in Main» (Edu 28/11/2026: «vedere anche la configurazione XKDG in Main, e poi tornare indietro»): the day (true-solar
  // noon) or one of its favourable XKDG hours goes to the main panel; the He Luo window is hidden, not closed, and a floating
  // button brings it back as it was.
  function mainBtns(dateMs) {
    if (typeof document === 'undefined' || !document.getElementById('date')) return '';
    var iso = isoDay(dateMs), B = 'font-size:11px;padding:4px 10px;border-radius:10px;border:1px solid #1565c0;background:#fff;color:#1565c0;cursor:pointer;', rows = xkRows(dateMs) || [];
    var h = '<div onclick="event.stopPropagation()" style="margin:4px 0 8px;">';
    if (rows.length) {
      h += '<div style="font-size:12px;font-weight:700;color:#0d47a1;margin-bottom:4px;">Favourable hours · clock time <span style="font-weight:400;color:#777;">(best first · tap to see it in Main)</span></div><div style="display:flex;flex-direction:column;gap:5px;margin-bottom:8px;">';
      rows.slice(0, 6).forEach(function (x, i) {
        h += '<button onclick="xkdgHLDSMain(\'' + iso + '\',' + x.h + ')" title="' + esc(x.lab) + ' in true solar time · XKDG score ' + x.score + '" style="display:flex;align-items:baseline;gap:8px;text-align:left;padding:7px 10px;border-radius:10px;cursor:pointer;border:1px solid #1565c0;' + (i ? 'background:#fff;color:#0d47a1;' : 'background:#1565c0;color:#fff;') + '">'
          + '<b style="font-size:15px;min-width:46px;">' + (i ? '' : '★ ') + esc(xkName(x.lab)) + '</b><b style="font-size:15px;">' + xkSpan(x.time) + '</b>'
          + '<span style="margin-left:auto;font-size:11px;white-space:nowrap;">score <b>' + x.score + '</b>' + (x.ke ? ' · <span style="color:' + (i ? '#b8860b' : '#ffe082') + ';">Ke+' + x.ke + '</span>' : '') + '</span></button>'; });
      h += '</div>';
    } else if (xkRows(dateMs) !== null) h += '<div style="font-size:12px;color:#999;margin-bottom:6px;">XKDG: no favourable hour on this day</div>';
    h += '<button onclick="xkdgHLDSMain(\'' + iso + '\',-1)" style="' + B + 'background:#fff;color:#1565c0;" title="Show this day in the main panel; a button brings you back here">▦ Whole day in Main</button>';
    return h + '</div>';
  }
  root.xkdgHLDSMain = function (iso, hi) {
    try {
      if (typeof root.loadDateIntoMain === 'function') root.loadDateIntoMain(iso, hi >= 0 ? hi : 6);
      else { document.getElementById('date').value = iso; if (document.getElementById('time')) document.getElementById('time').value = '12:00'; if (typeof root.calculateBazi === 'function') root.calculateBazi(); }
    } catch (e) {}
    var ov = document.getElementById('hl-overlay'); if (ov) ov.style.display = 'none';
    var old = document.getElementById('back-to-results'); if (old) old.style.display = 'none';
    var b = document.getElementById('back-to-heluo');
    if (!b) {
      b = document.createElement('button'); b.id = 'back-to-heluo'; b.textContent = '↩ Back to He Luo';
      b.setAttribute('style', 'position:fixed;left:16px;bottom:16px;z-index:99998;padding:10px 14px;border:0;border-radius:22px;background:#5e35b1;color:#fff;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.3);');
      b.addEventListener('click', function () { var o = document.getElementById('hl-overlay'); if (o) o.style.display = 'flex'; b.style.display = 'none'; });
      document.body.appendChild(b);
    }
    b.style.display = 'block';
  };
  // Wealth: the switch of year and period of the sales (sellMeter), shown and not added to the score
  function sellHead(days) {
    var seg = []; days.forEach(function (g) { if (!g.sell) return; var k = g.sell.level + '|' + g.sell.why.join(' · '), l = seg[seg.length - 1]; if (l && l.k === k) l.to = g.date; else seg.push({ k: k, s: g.sell, from: g.date, to: g.date }); });
    if (!seg.length) return '';
    return '<div style="font-size:11px;margin:2px 0 6px;line-height:1.5;"><b>Selling (a sale, a contract)</b> · year and period: ' + seg.map(function (x) {
      return (seg.length > 1 ? fmtDate(x.from) + ' → ' + fmtDate(x.to) + ' ' : '') + '<b style="color:' + (x.s.lv ? '#2e7d32' : '#777') + ';">' + x.s.level + '</b>' + (x.s.why.length ? ' — ' + esc(x.s.why.join(' · ')) : ''); }).join('<br>') + '</div>';
  }
  function expDetail(g) {
    var th = g.th, G = 'color:#2e7d32;', Rd = 'color:#c62828;', a = [];
    if (th.fame) { var F = th.fame;
      a.push('<div style="' + (F.yr ? G : 'color:#777;') + '">Year ' + esc(F.yrTxt) + '</div>');
      a.push(F.why.length ? '<div style="' + G + '">▲ ' + esc(F.why.join(' · ')) + '</div>' : '<div>The day line and its outcome are not in ' + F.F + ', your Fame Luck.</div>'); }
    if (th.money) { var M = th.money;
      a.push('<div>window ' + M.win + '/3 · day ' + M.day + '/2' + (M.stemW ? ' · <b style="color:#b8860b;">$$ day stem Wealth</b>' : '') + '</div>');
      a.push('<div style="' + (M.per > 0 ? G : M.per < 0 ? Rd : 'color:#777;') + '">Period ' + esc(M.perTxt) + '</div>');
      a.push(M.why.length ? '<div style="' + G + '">▲ ' + esc(M.why.join(' · ')) + '</div>' : '<div>No Wealth on the month line, the Lord, the day line, in the trigrams of block and day, or on the day stem.</div>');
      if (M.skip.length) a.push('<div style="color:#777;">' + esc(M.skip.join(' · ')) + '</div>'); }
    if (th.sell) { var S = th.sell;
      a.push('<div style="' + (S.lv ? G : 'color:#777;') + '">Year and period ' + S.level + (S.why.length ? ': ' + esc(S.why.join(' · ')) : ': neither the line of the period nor the moved line of the year is Wealth, and no Heaven or Earth Luck in the annual hexagram') + '</div>');
      if (th.on.length) a.push('<div style="' + G + '">▲ Wealth on ' + esc(th.on.map(function (L) { return XK_LBL[L.k] + ' ' + L.b + (L.hidden ? ' (hidden)' : ''); }).join(' · ')) + '</div>');
      if (th.price.length) a.push('<div style="' + Rd + '">▼ Brothers (the price) on ' + esc(th.price.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(' · ')) + '</div>');
      if (th.steal && th.steal.length) a.push('<div style="' + Rd + '">▼ Brothers steal the Wealth (兄弟劫財) on ' + esc(th.steal.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(' · ')) + '</div>');
      if (th.loss && th.loss.length) a.push('<div style="' + Rd + '">▼ in play, but at a loss (unfavourable text)</div>');
      if (th.alarm) a.push('<div style="' + Rd + '">⚠ ' + esc(th.alarm.level + ' day: ' + th.alarm.sig.join('; ')) + '</div>'); }
    var p = th.p;
    a.push('<div style="color:#777;margin-top:3px;">cycle ' + p.id.cycle[0] + ' l' + p.id.cycle[1] + ' · annual ' + p.id.year[0] + ' l' + p.id.year[1] + ' · monthly ' + p.month.hex.n + ' l' + p.month.line + ' · block ' + p.id.lord[0] + ' Lord l' + p.id.lord[1] + ' · day line l' + p.id.day[1] + ' → day ' + p.id.dayHex[0] + '</div>');
    // Edu 16/12/2026: the explanation is folded under «Details»; the hours come first
    return '<div style="border:1px solid #b39ddb;background:#f7f3fd;border-radius:8px;padding:8px;font-size:12px;line-height:1.55;">' + mainBtns(g.date) + hexStrip(p, th.pers, true)
      + '<details style="margin:2px 0;"><summary style="cursor:pointer;font-size:12px;color:#4527a0;font-weight:600;">Details · why this day</summary>' + a.join('') + '</details></div>';
  }
  function expResults(chart, r) {
    var E = EXP_PURP[r.id], n = r.days.length;
    if (!n) return '<div style="font-size:12px;color:#888;">No day inside the Xian Tian / Hou Tian cycles.</div>';
    var list = pick(r.days, r.sorted);
    var h = listHead(n, list.length, '<b>' + esc(E[2]) + '</b>') + xkHead(n, r.days);
    list.forEach(function (g) {
      var on = _st.open === g.date;
      h += '<div onclick="xkdgHLDSOpen(' + g.date + ')" style="cursor:pointer;border-top:1px solid #eee;padding:5px 4px;' + (on ? 'background:#ede7f6;' : '') + '">'
        + '<b>' + fmtDate(g.date) + '</b> <span style="font-size:10px;color:#999;">' + g.Pe.day + ' day · ' + g.Pe.month + ' month</span> · <b style="color:' + (g.adj > 0 ? '#2e7d32' : g.adj < 0 ? '#c62828' : '#777') + ';">☯ ' + sgn(g.adj) + '</b>' + (g.th.money && g.th.money.stemW ? ' <b style="color:#b8860b;" title="Wealth day for your day stem">$$</b>' : '')
        + '<div style="font-size:11px;color:#444;">' + esc(g.sum) + '</div>' + xkLine(g.date) + '</div>';
      if (on) h += '<div style="padding:2px 4px 10px;">' + expDetail(g) + cmtBox(isoDay(g.date)) + '</div>';
    });
    return h + '<div style="font-size:10px;color:#999;margin-top:6px;line-height:1.5;">Experimental (Edu, 24–25/11/2026). Every day of the range, He Luo only; «＋ XKDG» adds the favourable hours of the usual XKDG Date Selection. ☯ = the points this reading would add to the XKDG score (5% each). Tendencies seen on a few dozen cases, not rules.</div>';
  }
  var _st = { mode: 'score', purpose: 'wealth', from: null, to: null, place: 'gps', res: null, open: null, xk: false, sort: 'score' };
  // pre-fill from the XKDG Date Selection (heluo-lishu.js openHeluoLishuFor) and run at the next render
  root.xkdgHLDSPreset = function (o) {
    if (o.purpose && EXP_ALIAS[o.purpose]) o.purpose = EXP_ALIAS[o.purpose];
    if (o.purpose && (PURPOSES[o.purpose] || EXP_PURP[o.purpose])) _st.purpose = o.purpose;
    if (o.from) { _st.from = o.from; _st.to = o.to || o.from; }
    _st.res = null; _st.open = null; _st.autorun = true;
  };
  function placeLon(c) {
    if (_st.place === 'birth' && c && isFinite(c.lon)) return { lon: c.lon, lbl: 'birth place' };
    var lon = NaN; try { lon = STm().currentLonTz().lonDeg; } catch (e) {}
    if (isFinite(lon)) return { lon: lon, lbl: 'current GPS' };
    return c && isFinite(c.lon) ? { lon: c.lon, lbl: 'birth place (no GPS)' } : null;
  }
  function render(box, chart) {
    if (!chart || !chart.R) { box.innerHTML = '<div style="font-size:12px;color:#888;">Choose a person with birth date, hour and gender in the Chart tab first.</div>'; return; }
    if (!_st.from) { var t = new Date(), d0 = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()); _st.from = isoDay(d0); _st.to = isoDay(d0 + 30 * 86400000); }
    var F = 'padding:5px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;', Lb = 'font-size:11px;color:#666;display:block;margin-bottom:2px;';
    var pl = placeLon(chart.c);
    var h = '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:8px;">'
      + '<div><label style="' + Lb + '">Mode</label><select id="hlds-mo" style="' + F + 'max-width:100%;">' + CF_MODES.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === _st.mode ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></div>'
      + '<div><label style="' + Lb + '">Purpose (score mode)</label><select id="hlds-pu" style="' + F + '">' + Object.keys(PURPOSES).map(function (k) { return '<option value="' + k + '"' + (k === _st.purpose ? ' selected' : '') + '>' + PURPOSES[k].label + '</option>'; }).join('')
        + Object.keys(EXP_PURP).map(function (k) { return '<option value="' + k + '"' + (k === _st.purpose ? ' selected' : '') + '>' + EXP_PURP[k][2] + '</option>'; }).join('') + '</select></div>'
      + '<div><label style="' + Lb + '">From</label><input id="hlds-from" type="date" value="' + _st.from + '" style="' + F + '"></div>'
      + '<div><label style="' + Lb + '">To (max 1 year)</label><input id="hlds-to" type="date" value="' + _st.to + '" style="' + F + '"></div>'
      + '<div><label style="' + Lb + '">Place</label><select id="hlds-pl" style="' + F + '"><option value="gps"' + (_st.place === 'gps' ? ' selected' : '') + '>Current GPS</option><option value="birth"' + (_st.place === 'birth' ? ' selected' : '') + '>Birth place</option></select></div>'
      + '<button onclick="xkdgHLDSRun()" style="padding:6px 14px;border:none;border-radius:6px;background:#5e35b1;color:#fff;font-size:13px;cursor:pointer;">Find days</button>'
      + '<button id="hlds-xk" onclick="xkdgHLDSXk()" title="Add the usual XKDG Date Selection: favourable hours of each He Luo day (score mode)" style="padding:6px 12px;border:1px solid #1565c0;border-radius:6px;font-size:13px;cursor:pointer;' + (_st.xk ? 'background:#1565c0;color:#fff;' : 'background:#fff;color:#1565c0;') + '">' + (_st.xk ? '✓ XKDG added' : '＋ XKDG') + '</button></div>'
      + '<div id="hlds-info" style="font-size:11px;color:#666;margin-bottom:6px;">' + esc(chart.c.name) + ' · ' + (chart.male ? 'man' : 'woman') + (pl ? ' · days in true solar time at ' + pl.lbl + ' (longitude ' + Math.round(pl.lon * 100) / 100 + '°)' : ' · <span style="color:#c0392b;">no longitude: set the GPS</span>') + '</div>'
      + '<div id="hlds-res"></div>';
    box.innerHTML = h;
    if (_st.autorun && pl) { _st.autorun = false; setTimeout(function () { root.xkdgHLDSRun(); }, 0); return; }
    if (_st.res && _st.res.key === key(chart)) results(chart);
  }
  function key(chart) { return chart.c.name + '|' + chart.c.date + '|' + chart.c.time + '|' + chart.male + '|' + _st.mode + '|' + _st.purpose + '|' + _st.from + '|' + _st.to + '|' + _st.place + '|' + (_st.xk ? 'x' : ''); }
  root.xkdgHLDSRun = function () {
    var chart = H().currentChart && H().currentChart(); if (!chart || !chart.R) return;
    _st.mode = $('hlds-mo') ? $('hlds-mo').value : 'score'; _st.purpose = $('hlds-pu').value; if (EXP_ALIAS[_st.purpose]) _st.purpose = EXP_ALIAS[_st.purpose]; _st.from = $('hlds-from').value; _st.to = $('hlds-to').value; _st.place = $('hlds-pl').value; _st.open = null;
    var a = Date.parse(_st.from + 'T00:00:00Z'), b = Date.parse(_st.to + 'T00:00:00Z'), out = $('hlds-res');
    if (!isFinite(a) || !isFinite(b) || b < a) { out.innerHTML = '<div style="color:#c0392b;font-size:12px;">Check the dates.</div>'; return; }
    if (b - a > 365 * 86400000) { b = a + 365 * 86400000; _st.to = isoDay(b); $('hlds-to').value = _st.to; }
    var pl = placeLon(chart.c); if ($('hlds-info') && pl) $('hlds-info').innerHTML = esc(chart.c.name) + ' · ' + (chart.male ? 'man' : 'woman') + ' · days in true solar time at ' + pl.lbl + ' (longitude ' + Math.round(pl.lon * 100) / 100 + '°)';
    if (!pl) { out.innerHTML = '<div style="color:#c0392b;font-size:12px;">No longitude: set the GPS or the birth place.</div>'; return; }
    out.innerHTML = '<div style="font-size:12px;color:#888;">Calculating…</div>';
    setTimeout(function () {
      try {
        var ctx = context(chart.R, chart.Pn, chart.male), r = _st.mode === 'score' ? (EXP_PURP[_st.purpose] ? { exp: expScan(ctx, a, b, pl.lon, _st.purpose) } : scan(ctx, a, b, pl.lon, _st.purpose)) : { cf: cfScan(ctx, a, b, pl.lon, _st.mode) };
        if (_st.mode === 'score' && _st.purpose === 'wealth' && r.days) r.days.forEach(function (g) { try { g.sell = sellMeter(ctx, g.p, g.pers); } catch (e) {} });
        _st.res = { key: key(chart), r: r, lon: pl.lon, xk: _st.xk && _st.mode === 'score' ? xkdgRun(_st.from, Math.round((b - a) / 86400000) + 1, _st.purpose) : null }; results(chart);
      } catch (e) { out.innerHTML = '<div style="color:#c0392b;font-size:12px;">Calculation failed: ' + esc(e && e.message) + '</div>'; }
    }, 20);
  };
  // ＋ XKDG on / off: redo the search with the fields as they are
  root.xkdgHLDSXk = function () {
    _st.xk = !_st.xk; var b = $('hlds-xk');
    if (b) { b.style.background = _st.xk ? '#1565c0' : '#fff'; b.style.color = _st.xk ? '#fff' : '#1565c0'; b.textContent = _st.xk ? '✓ XKDG added' : '＋ XKDG'; }
    if (_st.res || _st.xk) root.xkdgHLDSRun();
  };
  root.xkdgHLDSOpen = function (t) { _st.open = _st.open === t ? null : t; var chart = H().currentChart(); if (chart) results(chart); };
  root.xkdgHLDSAll = function () { _st.all = !_st.all; var chart = H().currentChart(); if (chart) results(chart); };
  root.xkdgHLDSSort = function (k) { _st.sort = k === 'date' ? 'date' : 'score'; var chart = H().currentChart(); if (chart) results(chart); };
  function results(chart) {
    var out = $('hlds-res'), r = _st.res.r; if (!out) return;
    if (r.cf) { out.innerHTML = cfResults(chart, r.cf); return; }
    if (r.exp) { out.innerHTML = expResults(chart, r.exp); return; }
    if (!r.days.length) { out.innerHTML = '<div style="font-size:12px;color:#888;">No day inside the Xian Tian / Hou Tian cycles.</div>'; return; }
    var list = pick(r.days, r.sorted), TD = 'padding:4px 5px;', n = r.days.length;
    var h = listHead(n, list.length, 'purpose <b>' + _st.purpose + '</b>') + sellHead(r.days) + xkHead(n, r.days)
      + '<table style="border-collapse:collapse;font-size:12px;width:100%;"><tr style="color:#777;text-align:left;"><th style="' + TD + '">Day</th><th style="' + TD + '">Score</th><th style="' + TD + '">Day · month · annual · cycle line</th></tr>';
    list.forEach(function (g) {
      var on = _st.open === g.date, pct = Math.max(1, Math.round(100 * g.rank / g.n));
      h += '<tr onclick="xkdgHLDSOpen(' + g.date + ')" style="cursor:pointer;border-top:1px solid #eee;' + (on ? 'background:#ede7f6;' : '') + '">'
        + '<td style="' + TD + 'white-space:nowrap;">' + fmtDate(g.date) + '<div style="font-size:10px;color:#999;">' + g.Pe.day + ' day · ' + g.Pe.month + ' month · age ' + g.p.age + '</div></td>'
        + '<td style="' + TD + '"><b>' + sgn(g.tot) + '</b><div style="font-size:10px;color:#999;">top ' + pct + '%</div></td>'
        + '<td style="' + TD + 'font-size:11px;line-height:1.5;">' + g.d.hexN + ' l' + g.d.line + ' ' + g.d.b + ' ' + relTag(g.d.r) + ' ' + sgn(g.d.tot)
        + ' · ' + g.m.b + ' ' + relTag(g.m.r) + ' ' + sgn(g.m.tot) + ' · ' + g.a.b + ' ' + relTag(g.a.r) + ' ' + sgn(g.a.tot) + ' · ' + g.c.b + ' ' + relTag(g.c.r) + ' ' + sgn(g.c.tot)
        + '<br>Luck ' + sgn(g.L.tot) + (g.warn.length ? ' <span style="color:#c62828;">⚠ ' + esc(g.warn.join('; ')) + '</span>' : '') + xkLine(g.date) + '</td></tr>';
      if (on) h += '<tr><td colspan="3" style="padding:4px 4px 10px;">' + mainBtns(g.date) + hexStrip(g.p, g.pers, false)
        + '<details style="margin:2px 0;"><summary style="cursor:pointer;font-size:12px;color:#4527a0;font-weight:600;">Details · why this day</summary>'
        + (g.sell ? '<div style="font-size:12px;margin:2px 0 6px;color:' + (g.sell.lv ? '#2e7d32' : '#777') + ';">Selling · year and period ' + g.sell.level + (g.sell.why.length ? ': ' + esc(g.sell.why.join(' · ')) : '') + '</div>' : '')
        + detail(chart, g) + '</details></td></tr>';
    });
    out.innerHTML = h + '</table><div style="font-size:10px;color:#999;margin-top:6px;line-height:1.5;">Score = cycle line + moved line of the annual + line of the month in the monthly hexagram + day line in the block hexagram (primary) + half of the same line in the day hexagram (secondary) (relation for the purpose, time of the branch against year, month and day, line text) + the three Luck. '
      + 'Relations: ' + Object.keys(REL).map(function (k) { return k + ' ' + REL[k]; }).join(', ') + '. Fixed weights (Edu, 10/11/2026). Test on 30 new events (11/11/2026): the event day ranks like a random day, so read the texts, not only the score.</div>';
  }
  // ── «Correct» and «Favour» (Edu 13/11/2026): the days, what to do, the film in a few lines, the hour ──
  var CF_MODES = [['score', 'Score (purpose →)'], ['correct', 'Correct a problem'], ['fav-W', 'Favour Wealth (money)'], ['fav-C', 'Favour Children (projects, journeys)'], ['fav-P', 'Favour Parent (contracts, support)'], ['fav-G', 'Favour Ghost (job, status)'], ['fav-B', 'Favour Brothers (friends)']];
  function cfStmt(n, l) { try { return (((root.XKDG_HELUO_TEXTS || {})[n] || {}).lines || {})[l].statement || ''; } catch (e) { return ''; } }
  function cfBazi(h, Pe) { // bazi in columns, Chinese order: Hour, Day, Month, Year
    var cols = [['Hour', h ? h.pillar : null], ['Day', Pe.day], ['Month', Pe.month], ['Year', Pe.year]];
    return '<div style="display:flex;gap:12px;margin:4px 0;">' + cols.map(function (c) { return '<div style="text-align:center;font-size:11px;color:#777;">' + c[0] + '<div style="font-size:16px;color:#222;line-height:1.25;">' + (c[1] ? c[1].charAt(0) + '<br>' + c[1].charAt(1) : '·<br>·') + '</div></div>'; }).join('') + '</div>';
  }
  // Sphere of life (heluo-lishu.js sphereHtml): the time of the day decides the side of the sphere reading
  function sphW(Pe, f) { var u = U(), pv, on = u && u.sphTime; try { if (on) pv = u.sphTime(Pe ? { y: String(Pe.year).charAt(1), m: String(Pe.month).charAt(1), d: String(Pe.day).charAt(1) } : null); return f(); } finally { if (on) u.sphTime(pv); } }
  // the sphere chosen in the He Luo window, for the Assistant
  function sphAI(male) {
    try { var sp = localStorage.getItem('xkdg_hl_sphere'), S = (root.XKDG_HELUO_READINGS || {}).spheres; if (!sp || !S || !S.resolve) return undefined;
      var E = S.resolve(sp, male, xkVar(S.old[sp] || sp)); if (!E) return undefined; sp = E.key;
      var pr = function (t) { return String(t).replace(/\{he\}/g, male ? 'he' : 'she').replace(/\{He\}/g, male ? 'He' : 'She').replace(/\{his\}|\{him\}/g, male ? 'his' : 'her'); };
      var m = {}, dy = {}; Object.keys(E.rel).forEach(function (k) { m[REL[k]] = pr(E.rel[k]); }); Object.keys(E.dyn).forEach(function (k) { dy[REL[k]] = pr(E.dyn[k]); });
      // Edu 16/11/2026: the relation of the line is the subject; a written reading holds only for the relation it was written for
      var NJ_ = root.HeluoNaJia, wr;
      if (S.lines[sp]) { wr = {}; Object.keys(S.lines[sp]).forEach(function (n) { wr[n] = {}; Object.keys(S.lines[sp][n]).forEach(function (l) { var t = S.lines[sp][n][l], d = NJ_ && NJ_[n], o = { strong: t.strong, weak: t.weak };
        if (d && S.handFor) o.only_when_the_line_is = REL[rel(S.handFor, d.lines[l - 1].el)]; wr[n][l] = o; }); }); }
      return { chosen: E.label + (E.variantLabel ? ' · ' + E.variantLabel : ''), variant_note: E.note || undefined, what_each_relation_means_in_this_sphere: m,
        how_each_relation_moves_in_this_sphere: dy, what_an_absence_says: E.absent.length ? E.absent : undefined, the_round: E.round || undefined,
        relations_that_carry_the_heart_of_this_sphere: E.core ? E.core.map(function (k) { return REL[k]; }) : undefined, heart_of_this_sphere: E.heart || undefined,
        the_three_luck: E.luck3 || undefined, written_readings_by_hexagram_and_line: wr, five_principles_of_edu: S.principles,
        instruction: 'The user chose this SPHERE OF LIFE in the He Luo window: read every line inside THIS sphere, but the RELATION of the active line (Parent, Children, Wealth, Ghost, Brothers for this person) is the SUBJECT of the reading and the sphere is only the field (Edu 16/11/2026). First take the relation of the line, then what_each_relation_means_in_this_sphere, then apply the image of the line text to THAT subject. NEVER read the heart of the sphere on a line whose relation is not in relations_that_carry_the_heart_of_this_sphere (e.g. in Relationship a Brothers line is the man himself or friends and rivals, never a love affection). Then read the MOVEMENT among the active relations with five_principles_of_edu and how_each_relation_moves_in_this_sphere: who feeds whom, who drains, who attacks, and what is ABSENT (what_an_absence_says); judge who generates only after checking the strength of the receiver (timely, not void, not clashed). Use a written reading only when the line has, for this person, the relation named in its only_when_the_line_is (strong = the time helps the line, weak = the time hurts it). If the question is plainly about another sphere, follow the question.' };
    } catch (e) { return undefined; }
  }
  // ── Comment to a line text (Edu 25/11/2026) ────────────────────────────────────────────────────────────────────────
  // Fixed comment: the reading already written for the line (heluo-readings.js), in the sphere chosen, on the side the
  // time gives it. Shown where no hexagram is drawn under the text (a drawn hexagram already carries it).
  function cmtFixed(n, l, me, male) {
    var I = U().sphereInfo ? U().sphereInfo(n, l, me, male) : null; if (!I || !(I.strong || I.meaning)) return '';
    var body = I.side > 0 ? esc(I.strong) : I.side < 0 ? esc(I.weak) : (I.strong ? '<span style="color:#2e7d32;">▲ with the time in favour:</span> ' + esc(I.strong) + ' <span style="color:#c62828;">▼ against:</span> ' + esc(I.weak) : '');
    return '<div style="font-size:12px;line-height:1.5;margin:2px 0 6px;padding:5px 8px;background:#fff8e1;border-left:3px solid #f9a825;border-radius:4px;color:#333;">💬 '
      + (I.sphere ? '<b>' + I.icon + ' ' + esc(I.sphere) + '</b> · ' + I.relation + ' = ' + esc(I.meaning) + '.' + (I.off ? ' <span style="color:#b26a00;">Read the line about this, not about ' + esc(I.off) + '.</span>' : '') + (body ? '<br>' : '') : '')
      + body + (I.hand ? '' : ' <span style="color:#999;font-size:10px;">(general image)</span>') + '</div>';
  }
  // «💬 Comment» (Edu 25/11/2026, «fissi + Assistant a richiesta»): the Assistant writes a real comment of the day — it
  // ties actor, action and outcome in the sphere chosen, and explains a fact or an intention the user writes in the note.
  // One request, only when the button is pressed (XKDGAIOneShot: the same route and cost as the chat). The facts are those
  // of aiDay (the Assistant's own tool); nothing is scored here.
  var CMT_SYS = 'You are the He Luo Li Shu reader inside the XKDG app of Edu (Chinese metaphysics teacher). You receive the FACTS of ONE day for ONE person, computed by the app (JSON), the SPHERE OF LIFE chosen, and sometimes a NOTE written by the user: something that happened that day, or something the user intends to do.\n'
    + 'Write a short comment that INTERPRETS the day. Rules:\n'
    + '1. Go to the essence: what kind of day this is for the person in the chosen sphere, and what to do or to watch. Plain words, short paragraphs or a few short bullets. No numbers, no scores, no tables. Name a line once (for example «30 line 4») and then speak of what it means.\n'
    // Order of Edu, 28/11/2026: the Lord of the block is the general influence of the five days, not the main actor.
    + '2. How the day is built. In the facts, film.actor is the LORD OF THE BLOCK: it stays the same for the five days of the block and is only the general climate of these days, NOT the main actor of today. The MAIN ACTOR of today is the day line (film.action.day_line), the line that moves: what happens, who or what acts. Its HELPER is its corresponding line in the same hexagram (lines 1-4, 2-5, 3-6), only when one is yin and the other yang: it shows who or what helps, often the way out. The ENDING is the hexagram of the day as a whole (its name and judgment), with a note on its line (film.action.outcome). Cycle, year and month are the backdrop. Read in this order: climate of the five days (short), main actor, helper if any, ending.\n'
    + '3. The RELATION of each line for this person (Parent, Children, Wealth, Ghost, Brothers) is the SUBJECT of the reading; the sphere is only the field. Take the meaning of the relation in the sphere from sphere_of_life, then apply the IMAGE of the line text to that subject, quoting a few words of the text. Never read the heart of the sphere on a line whose relation does not carry it.\n'
    + '4. A text shows its good side when the time helps the line (timely in the month, same branch as the day or month) and its hard side when the line is clashed, void or not timely. A good result with a dark text has a price: say which. A void line says «later», not «nothing».\n'
    + '5. Use the notes of the day, the clashes, a natal void that comes out and the film hours only when they add something; give the hours as they are written in the facts, saying they are true solar time.\n'
    + '6. NOTE with a fact: explain the fact with the texts, as literally as the images allow; say which line speaks of it and say plainly what does not fit. Do not force a match. NOTE with an intention: say whether the day suits it, in which hour, and what to watch.\n'
    + '7. Never invent rules, stars or meanings that are not in the facts. Do not propose other dates. Follow reading_rules in the facts when they do not contradict these rules.\n'
    // Rule of Edu, 26/11/2026 (the day shut at home by the snow, 55 line 6): «a volte bisogna considerare che il testo possa descrivere una situazione oggettiva».
    + '7b. A line text is not always advice or a risk to avoid: it can simply DESCRIBE an objective situation of that day. When the image is concrete (a house shut, a journey, a meeting, something lost or received, someone arriving), give it also as a plain possible fact, not only as a warning; with a NOTE of a fact, check first whether a text describes that fact literally.\n'
    + '8. Close with one short line: this is a reading of one day, not a certainty.\n';
  function cmtBox(iso) {
    if (typeof root.XKDGAIOneShot !== 'function') return '';
    var F = 'padding:5px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;';
    return '<div class="hl-cmt" onclick="event.stopPropagation()" style="margin-top:6px;border:1px solid #b39ddb;border-radius:8px;padding:6px 8px;background:#faf7ff;">'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;"><select class="hl-cmt-sph" title="Sphere of life" onchange="XKDGHeluoDS.cmtSphere(this.value)" style="' + F + '">' + (U().sphOpts ? U().sphOpts() : '<option value="">General</option>') + '</select>'
      + '<button onclick="XKDGHeluoDS.comment(\'' + iso + '\', this)" style="' + F + 'background:#5e35b1;color:#fff;font-weight:600;cursor:pointer;">💬 Comment</button>'
      + '<span style="font-size:10px;color:#999;">written by the Assistant, on request</span></div>'
      + '<textarea class="hl-cmt-note" rows="2" placeholder="Optional: what happened that day, or what you want to do (any language)" style="width:100%;box-sizing:border-box;margin-top:5px;' + F + '"></textarea>'
      + '<div class="hl-cmt-out" style="display:none;white-space:pre-wrap;font-size:13px;line-height:1.55;color:#222;margin-top:6px;padding-top:6px;border-top:1px dashed #ccc;"></div></div>';
  }
  // the sphere of the comment: stored like the Sphere of the He Luo window (same key), without redrawing the page
  function cmtSphere(v) {
    try { localStorage.setItem('xkdg_hl_sphere', v || ''); } catch (e) {}
    try { var m = document.getElementById('hl-sph'); if (m) m.value = v || ''; Array.prototype.forEach.call(document.querySelectorAll('.hl-cmt-sph'), function (x) { x.value = v || ''; }); } catch (e) {}
    try { if (typeof root.xkdgHLSphereSync === 'function') root.xkdgHLSphereSync(v || ''); } catch (e) {}
  }
  var LANG_NAME = { it: 'Italian', en: 'English', fr: 'French', de: 'German', es: 'Spanish', pt: 'Portuguese', vi: 'Vietnamese', zh: 'Chinese' };
  function comment(iso, btn) {
    var box = btn && btn.closest ? btn.closest('.hl-cmt') : null; if (!box) return;
    var out = box.querySelector('.hl-cmt-out'), note = ((box.querySelector('.hl-cmt-note') || {}).value || '').trim();
    function say(t, col) { out.style.display = 'block'; out.style.color = col || '#222'; out.textContent = t; }
    if (typeof root.XKDGAIOneShot !== 'function') { say('The Assistant is not available on this device.', '#c62828'); return; }
    var cur = H().currentChart && H().currentChart(), A = H().chartA ? H().chartA() : { err: 'birth' };
    var open = false; try { var ov = document.getElementById('hl-overlay'); open = !!(ov && ov.style.display !== 'none' && ov.offsetParent !== null); } catch (e) {}
    if (open && cur && cur.c && A.c && (cur.c.date !== A.c.date || cur.c.time !== A.c.time)) { say('The comment reads Person A (' + A.c.name + '). Load this person as Person A to comment this chart.', '#c62828'); return; }
    var D; try { D = aiDay(iso, null, true); } catch (e) { D = { error: String(e && e.message || e) }; }
    if (!D || D.error) { say((D && D.error) || 'No reading for this day.', '#c62828'); return; }
    try { delete D.person; delete D.alarms_next_30_days; } catch (e) {}
    var sph = D.sphere_of_life && D.sphere_of_life.chosen ? D.sphere_of_life.chosen : 'General (no sphere chosen: read the day as a whole)';
    var lg = 'English'; try { lg = LANG_NAME[String(navigator.language || 'en').slice(0, 2).toLowerCase()] || 'English'; } catch (e) {}
    var sys = CMT_SYS + '9. Language: write in the language of the NOTE; when there is no note, write in ' + lg + '.';
    var txt = 'SPHERE: ' + sph + '\nNOTE: ' + (note || '(none)') + '\nFACTS OF THE DAY ' + iso + ':\n' + JSON.stringify(D);
    btn.disabled = true; btn.style.opacity = '0.6'; say('Reading the day…', '#777');
    var done = function () { btn.disabled = false; btn.style.opacity = '1'; };
    try {
      root.XKDGAIOneShot(sys, txt, 1400, { onText: function (t) { if (t) say(t); } })
        .then(function (t) { say(String(t || '').trim() || 'Empty reply.'); done(); })
        .catch(function (e) { say('The Assistant did not answer: ' + String(e && e.message || e), '#c62828'); done(); });
    } catch (e) { say('The Assistant did not answer: ' + String(e && e.message || e), '#c62828'); done(); }
  }
  function cfFilm(chart, g) { return '<div style="padding:0 4px;">' + mainBtns(g.date) + '</div>' + sphW(g.Pe, function () { return cfFilm_(chart, g); }); }
  function cfFilm_(chart, g) {
    var sphOn = !!(U().sphGet && U().sphGet()), drawn = { d: 1, s2: 1 };   // action and outcome are drawn above: with a sphere the drawing carries their comment
    var p = g.th.p, dh = p.daily, me = g.th.pers, L = g.F.lines, ln = function (k, lbl) { var o = L[k]; return '<div style="' + S_ + '"><b>' + lbl + '</b> · ' + o.n + ' ' + esc(U().hexName ? U().hexName(o.n) : '') + ' line ' + o.l + ' ' + o.b + ' ' + relTag(o.r) + (o.s > 0 ? ' · favourable' : o.s < 0 ? ' · unfavourable' : ' · neutral') + '<br><i>«' + esc(cfStmt(o.n, o.l)) + '»</i></div>' + (sphOn && drawn[k] ? '' : cmtFixed(o.n, o.l, me, chart && chart.male)); };
    var hr = g.hours && g.hours.length ? g.hours[0] : g.hours && g.hours.actor ? g.hours.actor : null;
    return '<div style="border:1px solid #e0d7f0;border-radius:8px;padding:6px;margin:4px 0;">' + cfBazi(hr, g.Pe)
      + '<div style="display:flex;flex-wrap:wrap;">' + (U().cycleHexSvg ? '<div style="flex:1;min-width:130px;">' + U().cycleHexSvg(dh.block, dh.line, null, me) + '</div><div style="flex:1;min-width:130px;">' + U().cycleHexSvg(dh.hex, dh.line, null, me) + '</div>' : '') + '</div>'
      + '<div style="font-size:10px;color:#999;">Left: block hexagram with the day line (action; the actor is its line ' + dh.lord + '). Right: day hexagram (outcome).</div>'
      + ln('lord', 'Actor') + ln('d', 'Action') + ln('s2', 'Outcome') + (function () { var lg = legacyOfDay(g.F, g.th); return lg ? '<div style="' + S_ + 'color:#5e35b1;margin-top:3px;">📜 ' + esc(lg.text) + '</div>' : ''; })() + notesHtml(g.F, g.th, S_ + 'margin-top:3px;') + cmtBox(isoDay(g.date)) + '</div>';
  }
  function cfResults(chart, days) {
    var ok = days.filter(function (g) { return g.ok; }), h = '';
    if (_st.mode === 'correct') {
      var cnt = {}, any = 0; days.forEach(function (g) { if (g.problems && g.problems.length) { any++; g.problems.forEach(function (q) { cnt[q.r] = (cnt[q.r] || 0) + 1; }); } });
      var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
      h += '<div style="' + S_ + 'margin:4px 0;">' + (top.length ? top.map(function (r) { return '<b>Too much ' + REL[r] + '</b> with unfavourable texts on ' + cnt[r] + ' of ' + days.length + ' days: ' + CF_PROB[r]; }).join('<br>') : 'No problem to correct in this period: no prevailing relation with unfavourable texts.') + '</div>';
    }
    h += '<div style="font-size:12px;color:#333;margin:6px 0;">' + ok.length + ' good day' + (ok.length === 1 ? '' : 's') + ' of ' + days.length + (_st.mode === 'correct' ? '' : ' · levels: good, strong, ★ best, ★★ best with the backdrop that helps') + ' · tap a day for its film</div>';
    ok.forEach(function (g) {
      var on = _st.open === g.date, hrs = '';
      if (_st.mode === 'correct') hrs = g.hours.length ? 'Hour: ' + g.hours.slice(0, 2).map(function (x) { return x.pillar + ' ' + x.tst; }).join(', ') : 'No particular hour';
      else hrs = [g.hours.actor ? 'the actor enters ' + g.hours.actor.pillar + ' ' + g.hours.actor.tst : '', g.hours.answer ? 'the answer ' + g.hours.answer.pillar + ' ' + g.hours.answer.tst : ''].filter(Boolean).join(' · ') || 'No particular hour';
      h += '<div onclick="xkdgHLDSOpen(' + g.date + ')" style="cursor:pointer;border-top:1px solid #eee;padding:5px 4px;' + (on ? 'background:#ede7f6;' : '') + '">'
        + '<div style="font-size:13px;"><b>' + fmtDate(g.date) + '</b>' + (g.lv ? ' <span style="font-size:11px;font-weight:600;color:' + (g.lv === 3 ? '#c77700' : g.lv === 2 ? '#2e7d32' : '#777') + ';">' + (g.stars ? (g.stars === 2 ? '★★ ' : '★ ') : '') + g.level + '</span>' : '') + ' <span style="font-size:11px;color:#999;">' + g.Pe.day + ' day · age ' + g.th.p.age + '</span></div>'
        + (g.todo ? '<div style="font-size:12px;color:#2e7d32;">Do: ' + esc(g.todo) + ' (' + esc(g.how) + ')</div>' : '')
        + '<div style="font-size:11px;color:#555;">' + esc(g.why.join(' · ')) + '</div><div style="font-size:11px;color:#5e35b1;">' + esc(hrs) + '</div></div>';
      if (on) h += cfFilm(chart, g);
    });
    return h + '<div style="font-size:10px;color:#999;margin-top:6px;line-height:1.5;">Rules of Edu (13/11/2026). Correct: the app finds the problem (the relation that prevails among the active lines with unfavourable texts); out of season it is controlled, in season it is drained forward; the cure counts only with a favourable text. Favour: the purpose (or what feeds it) on the actor, or the purpose on the action, with a favourable text; the price on the action excludes the day (for Wealth, Brothers with a favourable text are collaborators, and neutral Brothers on the day line too when the outcome is Brothers with a favourable text). Strong = full text on the purpose and no unfavourable text among actor, action and outcome; best ★ = strong + actor and action together, or in season, or lit by the day branch; ★★ = best + the backdrop helps (it never penalises). Critical days are always excluded. Reading only, the score of the other modes is unchanged.</div>';
  }
  function lvlHtml(title, x, hx, cy, me, unit) {
    var tl = x.V > 0 ? 'favourable version' : x.V < 0 ? 'unfavourable version' : 'neutral';
    return '<div style="border:1px solid #e0d7f0;border-radius:8px;padding:6px;margin:6px 0;">'
      + '<div style="font-size:12px;font-weight:600;color:#4527a0;">' + title + ' · ' + x.hexN + ' ' + esc(U().hexName ? U().hexName(x.hexN) : '') + ' line ' + x.line + ' · ' + sgn(x.tot) + '</div>'
      + (U().cycleHexSvg ? U().cycleHexSvg(hx, x.line, cy, me) : '')
      + '<div style="' + S_ + '">' + x.b + ' ' + x.el + ' = ' + x.r + ' for the person ' + me + ' (' + sgn(x.rs) + (x.fl && x.fl !== 1 ? (x.fl > 1 ? ' ×1.5 ↑ strengthened' : ' ×0.5 ↓ weakened') + ' by the same line on the left' : '') + ') · time ' + sgn(x.tm.t) + ' [' + (x.tm.note.join(', ') || '—') + '] · text ' + x.s + ' → ' + x.txt + ' (' + tl + ')</div>'
      + (U().lineBody ? U().lineBody(x.hexN, x.line, unit || true) : '') + '</div>';
  }
  function detail(chart, g) {
    var p = g.p, R = chart.R, me = g.pers, dh = p.daily, HX = H(), PD = HX.periods, D = 86400000, lon = _st.res.lon;
    // period of every line (true solar time at the place): months of the annual, blocks of the monthly, days of the block
    var aP = null, mP = null, bP = null, dP = null;
    try {
      var ms = PD.months(p.year, lon), i = p.month.index - 1;
      var d0 = g.date - (p.dayOfMonth - 1) * D, endDay = PD.dayMs(ms[i + 1].start || ms[i + 1].end), startDay = d0;
      var bS = d0 + Math.floor((p.dayOfMonth - 1) / 5) * 5 * D;
      aP = PD.annual(ms); mP = PD.month(d0, startDay, endDay); bP = PD.block(dh.lord, bS, startDay, endDay); dP = PD.day(dh.line, g.date);
    } catch (e) {}
    var h = '<div style="' + S_ + '"><b>' + fmtDate(g.date) + '</b> · age ' + p.age + ' · Heluo year ' + p.year + ' · ' + p.phase + ' ' + p.hx.n + ' line ' + p.per.line + ' (age ' + p.per.from + '–' + p.per.to + ') · person <b>' + me + '</b>'
      + '<br>Pillars (Day · Month · Year, true-solar noon): ' + g.Pe.day + ' · ' + g.Pe.month + ' · ' + g.Pe.year + ' · day ' + p.dayOfMonth + ' of month ' + p.month.index + ' (' + H().QI_EN[p.month.index - 1] + ') · rank ' + g.rank + ' of ' + g.n + '</div>';
    if (g.warn.length) h += '<div style="font-size:12px;color:#c62828;margin:4px 0;">⚠ ' + esc(g.warn.join(' · ')) + '</div>';
    h += lvlHtml('1 · Cycle', g.c, p.hx, p.phase === 'XT' ? R.cyclesXT : R.cyclesHT, me)
      + lvlHtml('2 · Annual (moved line)', g.a, p.annual.hex, aP, me, 'year')
      + (g.am ? lvlHtml('2b · Line ' + p.month.line + ' of the annual, which rules this month (half weight)', g.am, p.annual.hex, aP, me, 'year') : '')
      + lvlHtml('3 · Month ' + p.month.index + ' (line ' + p.month.line + ' of the annual rules months ' + (2 * p.month.line - 1) + '–' + (2 * p.month.line) + ')', g.m, p.month.hex, mP, me, 'month')
      + '<div style="border:1px solid #e0d7f0;border-radius:8px;padding:6px;margin:6px 0;"><div style="font-size:12px;font-weight:600;color:#4527a0;">Block: monthly ' + p.month.hex.n + ' → Lord of the Block line ' + dh.lord + ' → block ' + dh.block.n + ' ' + esc(U().hexName ? U().hexName(dh.block.n) : '') + '</div>'
      + (U().cycleHexSvg ? U().cycleHexSvg(p.month.hex, dh.lord, mP, me) + U().cycleHexSvg(dh.block, dh.lord, bP, me) : '') + (U().lineBody ? U().lineBody(dh.block.n, dh.lord, 'day') : '') + '</div>'
      + lvlHtml('4 · Day line in the block hexagram — primary text: cause, action', g.d, dh.block, bP, me, 'day')
      + lvlHtml('5 · Same line in the changed (day) hexagram — secondary text: effect, outcome (half weight)', g.s2, dh.hex, dP, me, 'day')
      + '<div style="' + S_ + '"><b>Luck ' + sgn(g.L.tot) + '</b>: ' + (esc(g.L.w.join(' · ')) || 'none') + '</div>';
    return h;
  }

  // ── He Luo in the XKDG Date Selection: adjustment per day and reading of the day (Edu, 11/11/2026) ──────────
  var XK_PL = { wealth: 'Wealth', career: 'Career', relationship: 'Relationship', speak: 'Speak', legal: 'Legal', health: 'Health', journey: 'Journey', support: 'Support', luck: 'Luck', cure: 'Cures' };
  var BR_MON = { 子: 'December', 丑: 'January', 寅: 'February', 卯: 'March', 辰: 'April', 巳: 'May', 午: 'June', 未: 'July', 申: 'August', 酉: 'September', 戌: 'October', 亥: 'November' };
  var _xk = { key: null, by: {}, chart: null, lon: NaN };
  function xkLon(c) { var lon = NaN; try { lon = STm().currentLonTz().lonDeg; } catch (e) {} return isFinite(lon) ? lon : (c && c.lon); }
  // isoDates: days of the XKDG scan; key: XKDG purpose ('' = reading only). → { status, by: { iso: thread } }
  function xkScan(isoDates, key) {
    var ch = H().chartA ? H().chartA() : { err: 'birth' }; if (ch.err) return { status: ch.err, by: {} };
    var lon = xkLon(ch.c); if (!isFinite(lon)) return { status: 'longitude', by: {} };
    var k = [ch.c.name, ch.c.date, ch.c.time, ch.male, key, xkVar(key), Math.round(lon * 100)].join('|');
    if (_xk.key !== k) _xk = { key: k, by: {}, chart: ch, lon: lon, ctx: context(ch.R, ch.Pn, ch.male), purpose: key };
    isoDates.forEach(function (iso) {
      if (iso in _xk.by) return;
      var d = iso.split('-').map(Number), th = null;
      try { var Pe = pillarsTstNoon(d[0], d[1], d[2], lon); th = Pe && thread(_xk.ctx, Pe, lon, key === 'correct' ? 'wealth' : key); } catch (e) { th = null; }
      // Edu 13/11/2026: Favour (levels) and Correct inside the XKDG Date Selection
      if (th) try {
        if (key === 'correct') { th.key = 'correct'; th.cf = correctDay(_xk.ctx, Pe, lon); th.adj = 0; }
        else { var X = xkRel(key, _xk.ctx.male); if (X && X !== 'B') { th.fav = favourDay(_xk.ctx, Pe, lon, X); th.fvPts = th.fav && th.fav.ok ? XK_FV[th.fav.lv] + (th.fav.stars === 2 ? 1 : 0) : 0; } }
      } catch (e) {}
      _xk.by[iso] = th;
    });
    return { status: 'ok', by: _xk.by };
  }
  // Favour level inside the XKDG Date Selection (Edu 13/11/2026, «label + score»): strong +1 ☯ point (5%), ★ best +2, ★★ +3,
  // added to the He Luo ☯ of the purpose; the total He Luo stays within ±4 points (±20%), so XKDG keeps the lead.
  var XK_FV = [0, 0, 1, 2];
  function xkPts(th) { return Math.max(-4, Math.min(4, (th.adj || 0) + (th.fvPts || 0))); }
  // Correct inside the XKDG Date Selection: the problem of the period (prevailing relation with unfavourable texts)
  function xkCorrectHead(by, isos) {
    var cnt = {}, n = 0; isos.forEach(function (i) { var th = by[i]; if (!th || !th.cf) return; n++; (th.cf.problems || []).forEach(function (q) { cnt[q.r] = (cnt[q.r] || 0) + 1; }); });
    var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
    return top.length ? top.map(function (r) { return 'Too much ' + REL[r] + ' with unfavourable texts (' + cnt[r] + ' of ' + n + ' days): ' + CF_PROB[r]; }).join(' · ') : 'No problem to correct in this period: no prevailing relation with unfavourable texts.';
  }
  function xkSummary(th) { // one line for the row of the scan
    var a = [];
    if (th.key === 'correct' && th.cf) { var c = th.cf;
      if (c.ok) { a.push('✚ day to correct ' + REL[c.problem] + ' (' + c.how + ')'); a.push('Do: ' + c.todo); a.push(c.hours && c.hours.length ? 'hour ' + c.hours.slice(0, 2).map(function (x) { return x.pillar + ' ' + x.tst; }).join(', ') : 'no particular hour'); }
      return a.join(' · '); }
    if (th.fav && th.fav.ok) a.push((th.fav.stars ? (th.fav.stars === 2 ? '★★ ' : '★ ') : '') + th.fav.level + ' for ' + REL[th.fav.X]);
    if (th.key === 'luck' && th.money) { var M$ = th.money; a.push('$ ' + (M$.lv ? M$.level : 'no window')); } // Edu 23/11/2026: no period or counts in the row, the score shows it
    else if (th.key === 'luck' && th.fame) a.push('★ Fame ' + th.fame.level + (th.fame.yr ? '' : ' · year off'));
    else if (th.key === 'luck') { if (th.luck.length) a.push(th.luck.length + ' Luck'); if (th.opp.length) a.push(th.opp.length + ' opposite');
      if (th.luckD) a.push('day Luck ' + (th.luckD.s > 0 ? '+' : th.luckD.s < 0 ? '−' : '±') + Math.abs(th.luckD.s)); }
    else if (th.key === 'cure') { if (th.adj) a.push(th.adj > 0 ? 'brings the ' + th.need + ' the chart needs' : 'against the balance (chart needs ' + th.need + ')'); }
    else if (th.X) { if (th.on.length) a.push(REL[th.X] + ' on ' + th.on.map(function (L) { return L.b + (L.hidden ? ' (hidden)' : ''); }).join(' ')); if (th.X2 && th.on2.length) a.push(REL[th.X2] + ' on ' + th.on2.map(function (L) { return L.b; }).join(' ')); if (th.tri && th.tri.plus.length) a.push(REL[th.X] + ' in ' + th.tri.plus.length + ' trigram' + (th.tri.plus.length > 1 ? 's' : '')); if (th.price.length || (th.tri && th.tri.minus.length)) a.push('price: ' + REL[th.A]); if (th.tri && th.tri.gOn) a.push('Wealth feeds the Ghost'); if (th.later.length) a.push('fruits later');
      if (th.crit && th.crit.length) a.push('criticism'); if (th.surprise && th.surprise.length) a.push('⚡ hidden ' + th.surprise.map(function (L) { return L.b; }).join('')); if (th.turn) a.push('⚠ turn of the month');
      if (th.loss && th.loss.length) a.push('in play, but at a loss'); if (th.collab && th.collab.length) a.push('collaborators ' + th.collab.map(function (L) { return L.b; }).join('')); }
    if (th.sell) a.push('Sell: year ' + th.sell.level);
    if (th.alarm && th.alarm.level !== 'light') a.unshift(th.alarm.level === 'severe' ? '⚠⚠ SEVERE DAY' : '⚠ CRITICAL DAY');
    else if (th.alarm) a.push('⚠ 4 danger signals');
    return a.join(' · ');
  }
  function xkDayHtml(th, iso) { return sphW(th.Pe, function () { return xkDayHtml_(th, iso); }); }
  function xkDayHtml_(th, iso) {
    var ch = _xk.chart, p = th.p, me = th.pers, dh = p.daily, PD = H().periods, D = 86400000, lon = _xk.lon, date = Date.parse(iso + 'T00:00:00Z');
    var aP = null, mP = null, bP = null, dP = null;
    try {
      var ms = PD.months(p.year, lon), i = p.month.index - 1, d0 = date - (p.dayOfMonth - 1) * D, endDay = PD.dayMs(ms[i + 1].start || ms[i + 1].end);
      var bS = d0 + Math.floor((p.dayOfMonth - 1) / 5) * 5 * D;
      mP = PD.month(d0, d0, endDay); bP = PD.block(dh.lord, bS, d0, endDay); dP = PD.day(dh.line, date);
    } catch (e) {}
    var y0 = ch.R.input.o.year, G = 'color:#2e7d32;', Rd = 'color:#c62828;', O = 'color:#e65100;';
    var h = '<div style="' + S_ + '"><b>' + fmtDate(date) + '</b> · ' + esc(ch.c.name) + ' · age ' + p.age + ' · person <b>' + me + '</b>'
      + '<div style="margin:4px 0;font-size:12px;">Day ' + th.Pe.day + '<br>Month ' + th.Pe.month + '<br>Year ' + th.Pe.year + '</div></div>';
    // Edu 13/11: active lines, prevalence and relations between neighbouring levels
    try { var LV = levelsOfDay(th);
      if (LV) h += '<div style="' + S_ + 'font-size:12px;line-height:1.6;"><b>Active lines</b>: ' + LV.lines.map(function (x) { return esc(x.lbl) + ' ' + x.b + ' ' + REL[x.r]; }).join(' · ')
        + '<br><b>Prevalence</b>: ' + (LV.prevalence.length ? LV.prevalence.map(function (r) { return REL[r] + ' ×' + LV.count[r] + (REL_WHO[r] ? ' (' + REL_WHO[r] + ')' : ''); }).join(', ') : 'none')
        + levelsText(LV).map(function (t) { return '<br>' + (t.indexOf('controls') >= 0 ? '<span style="' + O + '">⚖ ' : '<span style="' + G + '">↺ ') + esc(t) + '</span>'; }).join('') + '</div>';
    } catch (e) {}
    // what He Luo says for the purpose
    var box = '';
    try { var nX = notesHtml(filmOfDay(th), th, 'margin-bottom:3px;'); if (nX) box += '<div style="margin-bottom:5px;padding-bottom:4px;border-bottom:1px dashed #ccc;">' + nX + '</div>'; } catch (e) {}
    try { var lgX = legacyOfDay(filmOfDay(th), th); if (lgX) box += '<div style="margin-bottom:5px;padding-bottom:4px;border-bottom:1px dashed #ccc;color:#5e35b1;">📜 ' + esc(lgX.text) + '</div>'; } catch (e) {}
    // Edu 13/11/2026: Correct and Favour inside the XKDG Date Selection
    if (th.key === 'correct' && th.cf) { var c = th.cf;
      box += '<div style="margin-bottom:5px;padding-bottom:4px;border-bottom:1px dashed #ccc;"><b>Correct a problem</b>' + (c.problem ? ' · too much <b>' + REL[c.problem] + '</b> with unfavourable texts: ' + esc(CF_PROB[c.problem]) + ' · ' + esc(c.how) : '') + '<br>'
        + (c.ok ? '<span style="' + G + '">✚ A day to correct it.</span> <b>Do:</b> ' + esc(c.todo) + '<br>' + esc(c.why.join(' · ')) + '<br>' + (c.hours && c.hours.length ? 'Hour: ' + c.hours.slice(0, 2).map(function (x) { return x.pillar + ' ' + x.tst; }).join(', ') : 'No particular hour')
          : '<span style="' + Rd + '">Not a day to correct it: ' + esc(c.no.join('; ')) + '</span>') + '</div>'; }
    if (th.fav) { var f = th.fav;
      box += '<div style="margin-bottom:5px;padding-bottom:4px;border-bottom:1px dashed #ccc;"><b>Favour ' + REL[f.X] + '</b> · '
        + (f.ok ? '<span style="' + (f.lv >= 2 ? G : '') + 'font-weight:600;">' + (f.stars ? (f.stars === 2 ? '★★ ' : '★ ') : '') + f.level + '</span>' + (th.fvPts ? ' (+' + th.fvPts * 5 + '% to the score)' : '') + '<br>' + esc(f.why.join(' · '))
          + '<br>' + ([f.hours.actor ? 'the actor enters ' + f.hours.actor.pillar + ' ' + f.hours.actor.tst : '', f.hours.answer ? 'the answer ' + f.hours.answer.pillar + ' ' + f.hours.answer.tst : ''].filter(Boolean).join(' · ') || 'No particular hour')
          : '<span style="color:#777;">not favoured: ' + esc(f.no.join('; ')) + '</span>') + '</div>'; }
    if (th.sell) { var SL = th.sell;
      box += '<div style="margin-bottom:5px;padding-bottom:4px;border-bottom:1px dashed #ccc;"><b>Sell</b> (a sale, a contract) · year and period <span style="' + (SL.lv ? G : 'color:#777;') + 'font-weight:600;">' + SL.level + '</span>' + (SL.adj ? ' (+5% to the score)' : '')
        + (SL.why.length ? '<div style="' + G + '">▲ ' + esc(SL.why.join(' · ')) + '</div>' : '<div style="color:#777;">Neither the line of the period nor the moved line of the year is Wealth, and no Heaven or Earth Luck in the annual hexagram.</div>')
        + '<div style="font-size:10px;color:#999;">From 23 large sales: Wealth on the line (month line first), Brothers almost never on the month line. The days below are read as for Wealth. A tendency, not a rule.</div></div>'; }
    if (th.key === 'luck') {
      if (th.fame) { var FM = th.fame;
        box += '<div style="margin-bottom:5px;padding-bottom:4px;border-bottom:1px dashed #ccc;"><b>★ Fame</b> (election, prize, public recognition) · <span style="' + (FM.lv >= 2 ? G : '') + 'font-weight:600;">' + FM.level + '</span>'
          + '<div style="' + (FM.yr ? G : 'color:#777;') + '">Year ' + esc(FM.yrTxt) + '</div>'
          + (FM.why.length ? '<div style="' + G + '">▲ ' + esc(FM.why.join(' · ')) + '</div>' : '<div>The day line and its outcome are not in ' + FM.F + ', your Fame Luck.</div>')
          + '<div style="font-size:10px;color:#999;">From 130 dates of famous people: the year is the part that stands out (above all elections), the day line is a tendency. Not for the launch of a product (see Wealth · Sell). The ☯ score uses this reading.</div></div>'; }
      if (th.money) { var M = th.money;
        box += '<div style="margin-bottom:5px;padding-bottom:4px;border-bottom:1px dashed #ccc;"><b>$ Windfall</b> (ticket, prize) · <span style="' + (M.lv >= 2 ? G : '') + 'font-weight:600;">' + (M.lv ? M.level : 'no window') + '</span> · window ' + M.win + '/3 · day ' + M.day + '/2' + (M.stemW ? ' · day stem Wealth' : '')
          + '<div style="' + (M.per > 0 ? G : M.per < 0 ? Rd : 'color:#777;') + '">Period ' + esc(M.perTxt) + '</div>'
          + (M.why.length ? '<div style="' + G + '">▲ ' + esc(M.why.join(' · ')) + '</div>' : '<div>No Wealth on the month line, the Lord, the day line, in the trigrams of block and day, or on the day stem.</div>')
          + (M.skip.length ? '<div style="color:#777;">' + esc(M.skip.join(' · ')) + '</div>' : '')
          + '<div style="font-size:10px;color:#999;">Days that resemble those of eight winners, not a probability of winning. Only the period is supported by the cases; window and day are not proven yet. The ☯ score uses this reading.</div></div>'; }
      box += th.luck.length ? '<div style="' + G + '">▲ ' + esc(th.luck.join(' · ')) + '</div>' : '<div>None of the three Luck in the hexagrams of this day.</div>';
      if (th.opp.length) box += '<div style="' + Rd + '">▼ ' + esc(th.opp.join(' · ')) + '</div>';
      if (th.luckD) { var D2 = th.luckD;
        box += '<div style="margin-top:5px;padding-top:4px;border-top:1px dashed #ccc;"><b>Luck from the day pillar</b> (what you are: study, writing, teaching) · ' + (D2.s > 0 ? '+' : D2.s < 0 ? '−' : '±') + Math.abs(D2.s) + '</div>'
          + (D2.lk.length ? '<div style="' + G + '">▲ ' + esc(D2.lk.join(' · ')) + '</div>' : '<div>None of the day Luck in the hexagrams of this day.</div>')
          + (D2.opp.length ? '<div style="' + Rd + '">▼ ' + esc(D2.opp.join(' · ')) + '</div>' : '')
          + '<div style="font-size:10px;color:#999;">Above: Luck from the year pillar (what you obtain: money, clients); the ☯ score uses those.</div>'; }
    } else if (th.key === 'cure') {
      box += th.need ? '<div>The natal chart needs <b>' + th.need + '</b> to come back into balance.</div>' + (th.cure.length ? '<div>' + esc(th.cure.join(' · ')) + '</div>' : '<div>Block and day hexagram are balanced: no help, no harm.</div>')
        : '<div>Yin and yang of the natal chart are in line: no cure needed from the day.</div>';
    } else if (th.X && th.key !== 'correct') {
      box += th.on.length ? '<div style="' + G + '">▲ ' + REL[th.X] + ' (' + XK_PL[th.key] + ') on: ' + th.on.map(function (L) { return XK_LBL[L.k] + ' ' + L.b + (L.hidden ? ' hidden' : '') + (L.fl > 1 ? ' ↑' : L.fl < 1 ? ' ↓' : ''); }).join(' · ') + '</div>'
        : '<div>' + REL[th.X] + ' (' + XK_PL[th.key] + ') is not on the lines of this day.</div>';
      if (th.collab && th.collab.length) box += '<div style="' + G + '">▲ Brothers with a favourable text = collaborators, not a price: ' + th.collab.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(' · ') + '</div>';
      if (th.price.length) box += '<div style="' + Rd + '">▼ The price: ' + REL[th.A] + ', which attacks ' + REL[th.X] + ', on ' + th.price.map(function (L) { return XK_LBL[L.k] + ' ' + L.b + (L.fl > 1 ? ' ↑' : L.fl < 1 ? ' ↓' : ''); }).join(' · ') + '</div>';
      // Edu 16/11/2026: the second relation of the purpose (Relationship: Parent; Speak · convince: Parent; Legal · act: Wealth)
      if (th.X2) box += (th.on2.length ? '<div style="' + G + '">▲ ' + REL[th.X2] + ' (×' + th.w2 + ') on: ' + th.on2.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(' · ') + '</div>' : '<div>' + REL[th.X2] + ' (second relation of the purpose) is not on the lines of this day.</div>')
        + (th.price2.length ? '<div style="' + Rd + '">▼ ' + REL[th.A2] + ', which attacks ' + REL[th.X2] + ' (×' + th.w2 + '), on ' + th.price2.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(' · ') + '</div>' : '');
      var TR = th.tri, tl = function (a) { return a.map(function (x) { return x.lbl + (x.dl ? ' (day Luck: not a price)' : '') + fArr(x.f, x.fb); }).join(' · '); };
      if (TR && TR.plus.length) box += '<div style="' + G + '">▲ ' + REL[th.X] + ' also in the trigrams: ' + esc(tl(TR.plus)) + '</div>';
      if (TR && TR.minus.length) box += '<div style="' + Rd + '">▼ The price (' + REL[th.A] + ') in the trigrams: ' + esc(tl(TR.minus)) + '</div>';
      if (TR && TR.voidT.length) box += '<div style="' + O + '">⏳ Void trigrams, not counted (all their branches are empty): ' + esc(tl(TR.voidT)) + '</div>';
      if (TR && TR.gOn) box += '<div style="' + Rd + '">▼ Wealth feeds the Ghost (財生殺): money can turn into pressure — ' + esc(tl(TR.ghost)) + '</div>';
      if (TR && TR.ctl && TR.ctl.length) box += '<div style="' + G + '">▲ The Fire controls the strong Brothers (no 財生殺): ' + esc(tl(TR.ctl)) + ' — what competes for the money is kept in check.</div>';
      if (TR && TR.chain && TR.chain.length) box += '<div style="' + G + '">▲ Brothers feed the Children of the hexagram on the left: ' + esc(tl(TR.chain)) + ' — not a price.</div>';
      if (th.chain && th.chain.length) box += '<div style="' + G + '">▲ Brothers feed the Children (' + th.chain.map(function (L) { return XK_LBL[L.k] + ' ' + L.b + ' → ' + L.chain.b; }).join(' · ') + '): colleagues who make you productive, not a price.</div>';
      var bkL = th.lines.filter(function (L) { return L.fb > 1 && L.bk && (L.r === th.X || L.r === th.A); });
      if (bkL.length) box += '<div>' + bkL.map(function (L) { return '<span style="' + (L.r === th.X ? G : Rd) + '">↩ ' + XK_LBL[L.k] + ' ' + L.b + ' ' + REL[L.r] + ' strengthened by ' + XK_LBL[L.bk.k] + ' ' + L.bk.b + ' (backward flow, while it lasts)</span>'; }).join('<br>') + '</div>';
      if (TR && (TR.plus.length || TR.minus.length || TR.gOn)) box += '<div style="font-size:10px;color:#999;">↩ strengthened by the smaller hexagram on the right (backward flow). ↑ strengthened, ↓ weakened by the trigram in the same place of the hexagram on the left.</div>';
      th.later.forEach(function (L) {
        var Y = +iso.slice(0, 4) + 1; while (BR[((Y - 4) % 12 + 12) % 12] !== L.b) Y++;
        box += '<div style="' + O + '">⏳ ' + XK_LBL[L.k] + ' ' + L.b + ' is void: not a no, the fruits come later, when ' + L.b + ' comes out — '
          + (L.easy ? 'easy (in season at birth): the ' + L.b + ' month (' + BR_MON[L.b] + '), the year ' + Y + ' (age ' + (Y - y0 + 1) + '), a timely clash (' + clash(L.b) + ') or when it moves.'
            : 'hard (out of season at birth): only in a year and a month that put ' + L.el + ' in season, then with ' + L.b + ', a clash or when it moves.') + '</div>';
      });
      // Edu 12/11 (Greece 2019): annual line of the month, criticism (Speak), surprises from the void, turn of the month
      if (th.am) { var amL = NJ()[th.am.n].lines[th.am.l - 1], amR = rel(me, amL.el), amT = '';
        try { amT = (window.XKDG_HELUO_TEXTS[th.am.n].lines[th.am.l] || {}).statement || ''; } catch (e) {}
        box += '<div style="' + (th.am.s > 0 ? G : th.am.s < 0 ? Rd : '') + '">' + (th.am.s > 0 ? '▲' : th.am.s < 0 ? '▼' : '·') + ' Annual line of the month: ' + th.am.n + ' l' + th.am.l + ' ' + amL.branch + ' ' + REL[amR] + (amT ? ' — «' + esc(amT) + '»' : '') + '</div>'; }
      if (th.critE && th.critE.length) box += '<div style="' + O + '">⚠ Criticism without substance: ' + th.critE.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(' · ') + ' (Brothers in a Luck trigram, void Brothers in the cycle) — it does not take away.</div>';
      if (th.crit && th.crit.length) box += '<div style="' + Rd + '">▼ Criticism from colleagues and rivals (Brothers' + (th.crit.some(function (c) { return c.k === 'tri'; }) ? ', Dui = the mouth' : '') + '): ' + th.crit.map(function (c) { return c.k === 'tri' ? c.lbl + fArr(c.f) : XK_LBL[c.k] + ' ' + c.b + (c.fl > 1 ? ' ↑' : c.fl < 1 ? ' ↓' : ''); }).join(' · ') + '</div>';
      (th.surprise || []).forEach(function (L) { box += '<div style="' + O + '">⚡ ' + XK_LBL[L.k] + ' ' + L.b + ' comes out of the void (' + VOID_HOW[L.how] + '): something hidden surfaces suddenly — ' + REL[L.r] + ': ' + REL_MEAN[L.r] + '.</div>'; });
      if (th.turn) box += '<div style="' + Rd + '">⚠ Turn of the month: this month is good for ' + XK_PL[th.key] + ', the next one is against it' + (th.turn.from ? ' (from ' + th.turn.from.getUTCDate() + ' ' + MON[th.turn.from.getUTCMonth()] + ')' : '') + '. What you obtain now can be reversed: close and secure it before the change.</div>';
      var cl = th.lines.filter(function (L) { return (L.k === 'd' || L.k === 's2') && th.Pe.day[1] === clash(L.b); });
      if (cl.length) box += '<div style="' + Rd + '">The day branch ' + th.Pe.day[1] + ' clashes ' + cl.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(' · ') + '</div>';
      // Edu 12/11 evening (8/12/2015): texts of the day line, Wealth stolen, purpose at a loss
      if (th.steal && th.steal.length) box += '<div style="' + Rd + '">▼ Brothers steal the Wealth (兄弟劫財) on ' + th.steal.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(' · ') + ': a partner, a rival or a third person takes what is yours.</div>';
      if (th.loss && th.loss.length) box += '<div style="' + Rd + '">▼ ' + REL[th.X] + ' is in play, but at a loss: ' + th.loss.map(function (L) { return XK_LBL[L.k] + ' ' + L.b; }).join(' · ') + ' (unfavourable text' + (th.sd < 0 ? ', after an unfavourable primary text' : '') + ').</div>';
      if (th.sd || th.so) box += '<div style="' + (th.sd + th.so / 2 > 0 ? G : th.sd + th.so / 2 < 0 ? Rd : '') + '">' + (th.sd + th.so / 2 > 0 ? '▲' : th.sd + th.so / 2 < 0 ? '▼' : '·') + ' Texts of the day: primary ' + sgn(th.sd) + ', outcome ' + sgn(th.so) + '.</div>';
    } else if (th.key !== 'correct') box += '<div>No purpose chosen: reading only.</div>';
    // Critical day (Edu 12/11 evening): 5 signals = severe; 4 = critical with a sixth signal, otherwise a light warning
    if (th.alarm) { var AL = th.alarm, sev = AL.level === 'severe', crt = AL.level === 'critical';
      box = '<div style="border:2px solid ' + (sev ? '#b71c1c' : crt ? '#c62828' : '#e65100') + ';background:' + (sev ? '#ffebee' : crt ? '#fff3f0' : '#fff8e1') + ';border-radius:6px;padding:6px;margin-bottom:6px;">'
        + '<b style="color:' + (sev ? '#b71c1c' : crt ? '#c62828' : '#e65100') + ';">' + (sev ? '⚠⚠ SEVERE DAY' : crt ? '⚠ CRITICAL DAY' : '⚠ Four danger signals') + '</b> — ' + (sev ? 'all five signals: break with the partner, money and clients lost. Do not choose this day; protect what you have.' : crt ? 'four signals and a sixth one: serious risk for money and partner. Avoid it.' : 'four of the five signals: be careful with money and partner.')
        + '<div style="font-size:11px;margin-top:3px;">' + AL.sig.map(function (x) { return '• ' + esc(x); }).join('<br>') + (AL.six.length ? '<br>' + AL.six.map(function (x) { return '• ' + esc(x); }).join('<br>') : '') + '</div>'
        + '</div>' + box; }
    if (th.key !== 'luck' && (th.luck.length || th.opp.length)) box += '<div style="font-size:11px;color:#555;margin-top:3px;">' + (th.dayLuck ? '<b>Luck from the day pillar</b> (study, teaching): ' : '') + (th.luck.length ? '<span style="' + G + '">' + esc(th.luck.join(' · ')) + '</span>' : '') + (th.luck.length && th.opp.length ? ' · ' : '') + (th.opp.length ? '<span style="' + Rd + '">' + esc(th.opp.join(' · ')) + '</span>' : '') + '</div>';
    var pos = dh.line === 1 ? 'Line 1: a beginning — good for what starts (launch, wedding, first step).' : dh.line === 6 ? 'Line 6: an end or a completion — good for what closes (sale, closing, conclusion).' : '';
    if (pos) box += '<div style="font-size:11px;color:#555;margin-top:3px;">' + pos + '</div>';
    h += '<div style="border:1px solid #b39ddb;background:#f7f3fd;border-radius:8px;padding:8px;margin:6px 0;font-size:12px;line-height:1.55;">'
      + '<div style="font-weight:700;color:#4527a0;">He Luo for ' + (XK_PL[th.key] ? XK_PL[th.key] + (th.variant ? ' · ' + th.variant : '') : (th.key === 'correct' ? 'correcting a problem' : 'this day')) + (xkPts(th) ? ' · ' + sgn(xkPts(th) * 5) + '% on the XKDG score' + (th.fvPts ? ' (purpose ' + sgn(th.adj * 5) + '%, Favour +' + th.fvPts * 5 + '%' + (xkPts(th) !== th.adj + th.fvPts ? ', capped at ±20%' : '') + ')' : '') : ' · no change to the XKDG score') + '</div>' + box + '</div>';
    function lv(title, L, hx, cy) {
      return '<div style="border:1px solid #e0d7f0;border-radius:8px;padding:6px;margin:6px 0;"><div style="font-size:12px;font-weight:600;color:#4527a0;">' + title + ' · ' + L.n + ' ' + esc(U().hexName ? U().hexName(L.n) : '') + ' line ' + L.l + '</div>'
        + (U().cycleHexSvg ? U().cycleHexSvg(hx, L.l, cy, me) : '')
        + '<div style="' + S_ + '">' + L.b + ' ' + L.el + ' = ' + relTag(L.r) + ' ' + REL[L.r] + (L.hid ? ' · hidden ' + L.hid.b + ' ' + relTag(L.hid.r) : '') + (L.fl && L.fl !== 1 && L.from ? ' · <span style="' + (L.fl > 1 ? G : Rd) + '">' + (L.fl > 1 ? '↑ strengthened' : '↓ weakened') + ' by ' + L.from.branch + ' ' + L.from.el + ' (same line on the left)</span>' : '')
        + (L.fb > 1 && L.bk ? ' · <span style="' + G + '">↩ strengthened by ' + L.bk.b + ' ' + L.bk.el + ' (' + XK_LBL[L.bk.k] + ', backward flow)</span>' : '')
        + (L.chain ? ' · <span style="' + G + '">feeds ' + L.chain.b + ' Children: not a price</span>' : '')
        + (L.voidL ? (L.filled ? ' · void, out today (' + VOID_HOW[L.how] + ')' : ' · <span style="' + O + '">void: later' + (L.easy ? ' (easy to leave)' : ' (hard to leave)') + '</span>') : '') + '</div>'
        + (U().lineBody ? U().lineBody(L.n, L.l, L.k === 'm' ? 'month' : 'day', true) : '') + '</div>';
    }
    var LK = {}; th.lines.forEach(function (L) { LK[L.k] = L; });
    var DC = dayClash(th), dcH = '';
    if (DC.length) dcH = '<div style="border:1px solid #ce93d8;background:#fbf5fd;border-radius:8px;padding:6px 8px;margin:6px 0;font-size:12px;line-height:1.6;"><b style="color:#6a1b9a;">The day ' + th.Pe.day[1] + ' hits a quiet line</b> (timely in the month ' + th.Pe.month[1] + ' = activated, otherwise eliminated)<br>'
      + DC.map(function (o) { return clashSpan(o, th.X, th.A); }).join('<br>') + clashDetail(DC, me, 'day') + '</div>';
    h += lv('1 · Month ' + p.month.index + ' — the line of the month', LK.m, p.month.hex, mP)
      + lv('2 · Lord of the Block (5 days) — the background of these days', LK.lord, dh.block, bP)
      + lv('3 · Day line in the block hexagram — primary text: cause, action', LK.d, dh.block, bP)
      + lv('4 · Same line in the day hexagram — outcome', LK.s2, dh.hex, dP)
      + dcH
      + hoursHtml(th, me)
      + cmtBox(iso)
      + '<div style="font-size:10px;color:#999;line-height:1.5;">He Luo raises or lowers days already favourable for XKDG (month, block, day only; from −3 to +3). The texts show the shape of the day — also the price of a success — not a plus or a minus. Years and months: see the He Luo chart reading.</div>';
    return h;
  }
  // 5 · the hours (Edu 12/11 evening, version A: hours on the branches, true solar time). Text and warnings, no score.
  function hoursHtml(th, me) {
    var hs = []; try { hs = hoursOfDay(_xk.ctx, th); } catch (e) { hs = []; }
    if (!hs.length) return '';
    var G = 'color:#2e7d32;', Rd = 'color:#c62828;', O = 'color:#e65100;', AL = th.alarm, out = '';
    var span = {}; for (var j = 1; j <= 6; j++) span[j] = HOUR_TST[2 * j - 2].split('–')[0] + '–' + HOUR_TST[2 * j - 1].split('–')[1];
    var uT = U(), dT = uT.sphTime ? uT.sphTime() : null;
    hs.forEach(function (h) {
      if (uT.sphTime && dT) uT.sphTime({ y: dT.y, m: dT.m, d: dT.d, h: h.b });
      var col = h.s > 0 ? G : h.s < 0 ? Rd : '', mk = [];
      if (th.X && h.r === th.X) mk.push('<span style="' + G + '">' + REL[h.r] + '</span>');
      if (th.A && h.r === th.A) mk.push('<span style="' + Rd + '">' + REL[h.r] + ' (the price)</span>');
      if (h.voidOut.length) mk.push('<span style="' + O + '">⚡ void ' + h.voidOut.join('') + ' comes out</span>');
      if (h.relief) mk.push('<span style="' + G + (h.relief.best ? 'font-weight:700;' : '') + '">✚ relieves the ' + REL[h.relief.of] + ' (' + esc(h.relief.how) + ')' + (h.relief.best ? ' · best hour for it' : h.relief.practical ? ' · best practical hour (07–23)' : '') + '</span>');
      if (h.spouse) mk.push('<span style="' + O + '">palace of the spouse ' + (h.b === _xk.ctx.Pn.day[1] ? 'present' : 'clashed') + '</span>');
      if (SIX6[h.n]) mk.push('<span style="' + Rd + '" title="Six Clashes hexagram (六冲卦): what is tied can come apart; sudden moves">⚡ Six Clashes</span>');
      if (h.xk && h.xk.mom) mk.push('<span style="' + G + 'font-weight:700;" title="The four pillars of this hour close into an XKDG bond (' + esc(h.xk.mode) + ') and the mother hexagram of the person joins it">◎ XKDG + mother</span>');
      var six = h.voidOut.length || h.spouse;
      if (six && AL && AL.level === 'light') mk.push('<span style="' + Rd + ';font-weight:700;">⚠ critical in this hour</span>');
      if (six && AL && AL.level !== 'light') mk.push('<span style="' + Rd + ';font-weight:700;">⚠ the worst hour</span>');
      out += '<details style="border-top:1px solid #eee;padding:3px 0;"><summary style="cursor:pointer;font-size:12px;">'
        + '<b>' + h.pillar + '</b> ' + h.tst + (h.i === 0 ? ' (from the evening before)' : '') + ' · ' + h.n + ' ' + esc(U().hexName ? U().hexName(h.n) : '') + ' l' + h.l + ' ' + h.lb + ' ' + relTag(h.r)
        + ' <span style="' + col + '">' + (h.s > 0 ? '▲' : h.s < 0 ? '▼' : '·') + '</span>' + (mk.length ? ' · ' + mk.join(' · ') : '') + '</summary>'
        + (U().cycleHexSvg ? U().cycleHexSvg(h.hex, h.l, { span: span, cap: (function () { var c = {}; c[h.l] = h.tst; return c; })() }, me) : '')
        + '<div style="' + S_ + '">Hour ' + h.pillar + ' · ' + h.lb + ' ' + h.el + ' = ' + relTag(h.r) + ' ' + REL[h.r] + '</div>'
        + (U().lineBody ? U().lineBody(h.n, h.l, 'hour', true) : '') + '</details>';
    });
    if (uT.sphTime) uT.sphTime(dT);
    return '<div style="border:1px solid #e0d7f0;border-radius:8px;padding:6px;margin:6px 0;"><div style="font-size:12px;font-weight:600;color:#4527a0;">5 · The hours (true solar time) — line k of the day hexagram rules two hours</div>'
      + '<div style="font-size:11px;color:#555;line-height:1.5;margin:2px 0 4px;">Odd hour: the day hexagram with line k changed; even hour: also the correlated line. The 子 hour starts the day at 23:00 of the evening before. Tap an hour for its hexagram and text. Not in the score.</div>'
      + motherNote(th, hs)
      + out + '</div>';
  }
  // ◎ line under the hours: the mother hexagram and how many hours carry it (Edu 15/11/2026).
  function motherNote(th, hs) {
    var M = xkMother(th.p.hx && th.p.hx.n); if (!M) return '';
    var ok = hs.filter(function (h) { return h.xk && h.xk.mom; }).map(function (h) { return h.pillar; });
    var nm = U().hexName ? U().hexName(M.n) : '', ph = /HT|hou/i.test(String(th.p.phase || '')) ? 'Hou Tian' : 'Xian Tian';
    return '<div style="font-size:11px;color:#2e7d32;line-height:1.5;margin:2px 0 4px;">◎ Mother hexagram (' + ph + ', active now): ' + M.n + ' ' + esc(nm) + ' = Qi ' + M.qi + ' · Yun ' + M.yun + '. '
      + (ok.length ? 'XKDG hours that include it: <b>' + ok.join(' ') + '</b> — best for acting (lucky events about twice as often as chance in the test on the famous; it does not protect from accidents).' : 'No XKDG hour of this day includes it.') + '</div>';
  }
  root.xkdgHLDay = function (iso) {
    var th = _xk.by[iso]; if (!th) return;
    var ov = $('hlxk-ov');
    if (!ov) { ov = document.createElement('div'); ov.id = 'hlxk-ov'; ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10050;overflow:auto;padding:10px;';
      ov.onclick = function (e) { if (e.target === ov) ov.style.display = 'none'; }; document.body.appendChild(ov); }
    ov.innerHTML = '<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:10px;padding:10px 12px;">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><b style="color:#4527a0;font-size:14px;">☯ He Luo · the day</b>'
      + '<button onclick="document.getElementById(\'hlxk-ov\').style.display=\'none\'" style="border:none;background:#eee;border-radius:6px;padding:4px 10px;font-size:13px;cursor:pointer;">Close</button></div>'
      + xkDayHtml(th, iso) + '</div>';
    ov.style.display = 'block'; ov.scrollTop = 0;
  };
  // ── Purpose planner in the chart reading (Edu, 11/11/2026): the wide Date Selection — periods of years, the single
  // year, the month — lives here, not in the XKDG day scan. Same purposes as XKDG. For each period (cycle line), year
  // (moved line of the annual) and month (line of the month in the monthly hexagram): ▲ the relation of the purpose on
  // the line (or hidden under it), ▼ the relation that attacks it (the price), ⏳ void line (fruits later), the three Luck.
  var _pl = { key: null, y0: null, openY: null, openM: null, openC: null };
  // lines hit by the year / day branch (Edu 13/11): ⚡ activated (timely in the month), ✕ eliminated (not timely)
  function clashSpan(o, X, A) {
    var w = o.lv + (o.also.length ? ' + ' + o.also.join(' + ') : '') + ' l' + o.l + ' ' + o.b + ' ' + REL[o.r];
    if (o.on) return '<span style="color:' + (o.s > 0 ? '#2e7d32' : o.s < 0 ? '#c62828' : '#555') + ';">⚡ ' + w + ' activated → ' + o.to.n + ' l' + o.l + ' ' + o.to.b + ' ' + REL[o.to.r] + ' (' + o.to.back + ')</span>';
    return '<span style="color:' + (X && o.r === X ? '#c62828' : A && o.r === A ? '#2e7d32' : '#777') + ';">✕ ' + w + ' eliminated: ' + REL_GONE[o.r] + '</span>';
  }
  function clashDetail(list, me, unit) {
    return list.filter(function (o) { return o.on; }).map(function (o) {
      return '<div style="border:1px solid #e0d7f0;border-radius:8px;padding:6px;margin:6px 0;"><div style="font-size:12px;font-weight:600;color:#4527a0;">⚡ Activated: ' + (/\d/.test(o.lv) ? o.lv : o.lv + ' ' + o.n) + ' ' + esc(U().hexName ? U().hexName(o.n) : '') + ' line ' + o.l + ' ' + o.b + ' ' + REL[o.r] + '</div>'
        + (U().cycleHexSvg ? U().cycleHexSvg(o.hx, o.l, null, me) : '') + (U().lineBody ? U().lineBody(o.n, o.l, unit, true) : '')
        + '<div style="font-size:12px;font-weight:600;color:#4527a0;margin-top:6px;">→ turns into ' + o.to.n + ' ' + esc(U().hexName ? U().hexName(o.to.n) : '') + ' line ' + o.l + ' ' + o.to.b + ' ' + REL[o.to.r] + ' (' + o.to.back + ')</div>'
        + (U().cycleHexSvg ? U().cycleHexSvg(o.to.hx, o.l, null, me) : '') + (U().lineBody ? U().lineBody(o.to.n, o.l, unit, true) : '') + '</div>';
    }).join('');
  }
  var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function plMark(ch, ctx, key, me, hx, line, yearBranch, monthBranch, prev, prevLine, perHex) {
    var L = NJ()[hx.n].lines[line - 1], X = xkRel(key, ch.male), A = X ? XK_ATT[X] : null, r = rel(me, L.el), m = [], sc = 0;
    var yv = natalVoids(ch.Pn).list, G = 'color:#2e7d32;font-weight:bold;', Rd = 'color:#c62828;font-weight:bold;', O = 'color:#e65100;';
    // Qi flow on the line (Edu 12/11): from the line in the same place of the hexagram on the left (period → year → month)
    var vNow = function (b) { return yv.indexOf(b) >= 0 && (!yearBranch || !voidExit(b, ch.Pn.month[1], { y: yearBranch, m: monthBranch, d: null }, [L.branch]).out); };
    var fl = prev ? lineFlow(prev.n, hx.n, line, vNow) : 1, fa = fl > 1 ? ' ↑' : fl < 1 ? ' ↓' : '';
    // backward flow (Edu 13/11): the master line of this year (its moved line) or month that generates the line crossed in
    // the bigger one (the period line; for a month the annual line that rules it) strengthens it for this year / month only.
    // Wealth: Brothers here that feed Children there are not a price (Brothers → Children → Wealth). His 2026 (67):
    // annual 16 l5 申 Brothers feeds the 子 Children of HT 43 l1 — productive with the help of collaborators.
    var LB = prev && prevLine ? NJ()[prev.n].lines[prevLine - 1] : null, rB = LB ? rel(me, LB.el) : null, chainL = false;
    if (LB && GEN[L.el] === LB.el && !vNow(L.branch)) {
      var bw = monthBranch ? XK_AM.rel * 2 * 0.5 : 2 * 0.5, wh = monthBranch ? 'the annual line ' + LB.branch : 'the period line ' + LB.branch;
      if (X && rB === X) { sc += bw; m.push('<span style="color:#2e7d32;">↩ ' + L.branch + ' ' + REL[r] + ' feeds ' + wh + ' ' + REL[rB] + ' (+' + REL[X] + ' while it lasts)</span>'); }
      else if (A && rB === A) { sc -= bw; m.push('<span style="color:#c62828;">↩ ' + L.branch + ' ' + REL[r] + ' feeds ' + wh + ' ' + REL[rB] + ' (the price grows)</span>'); }
      else if (rB) m.push('<span style="color:#555;">↩ ' + L.branch + ' ' + REL[r] + ' feeds ' + wh + ' ' + REL[rB] + '</span>');
    }
    if (X === 'W' && r === 'B' && rB === 'C' && !vNow(L.branch)) chainL = true;
    if (X && r === X) { m.push('<span style="' + G + '">▲ ' + REL[X] + fa + '</span>'); sc += 2 * fl; }
    else if (X && L.fushen && rel(me, L.fushen.el) === X) { m.push('<span style="' + G + '">▲ ' + REL[X] + ' hidden (' + L.fushen.branch + ')</span>'); sc += 1; }
    if (A && r === A && chainL) m.push('<span style="color:#2e7d32;">Brothers feed the Children (' + LB.branch + '): not a price</span>');
    else if (A && r === A) { m.push('<span style="' + Rd + '">▼ price: ' + REL[A] + fa + '</span>'); sc -= 2 * fl; }
    // Edu 12/11 (Greece 2019), rule 4: Speak — Brothers on the line = criticism from colleagues; Dui trigrams = the mouth
    var sL = SC() && SC()[hx.n] ? SC()[hx.n].l[line] : 0, outV = yv.indexOf(L.branch) >= 0 && !!yearBranch && (!monthBranch ? timely(L.el, ch.Pn.month[1]) : voidExit(L.branch, ch.Pn.month[1], { y: yearBranch, m: monthBranch, d: null }, [L.branch]).out);
    if (key === 'speak' && r === 'B' && (sL < 0 || outV)) {
      if (yearBranch && critEmpty(ctx, me, hx.n, line, perHex ? perHex.n : null, vNow)) m.push('<span style="' + O + '">⚠ Brothers: criticism without substance (in a Luck trigram, void Brothers in the cycle)</span>');
      else { m.push('<span style="' + Rd + '">▼ Brothers: criticism from colleagues' + fa + '</span>'); sc -= 2 * XK_CRIT * fl; } }
    if (key === 'speak' && yearBranch) { var nD = [hx.upper, hx.lower].filter(function (t) { return t === 'Dui'; }).length;
      if (nD && !triVoid('Dui', { list: yv, mb: ch.Pn.month[1], T: { y: yearBranch, m: monthBranch, d: null }, moved: [L.branch] })) { m.push('<span style="color:#c62828;">−Dui (the mouth: criticism)' + (nD > 1 ? ' ×2' : '') + '</span>'); sc -= nD * XK_CRIT; } }
    // rule 1: in a month row, the line of the annual that rules this month (prev = annual): relation and text
    // line value (relations and texts of the month line and of the annual line, no trigrams): for the turn of the month (rule 3)
    var lv = X ? (r === X ? 1 : 0) - (A && r === A ? 1 : 0) - (key === 'speak' && r === 'B' && sL < 0 ? XK_CRIT : 0) + sL * 0.5 : 0;
    if (monthBranch && prev) {
      var LA = NJ()[prev.n].lines[line - 1], rA = rel(me, LA.el), sA = SC() && SC()[prev.n] ? SC()[prev.n].l[line] : 0, aw = [];
      if (X && rA === X) { aw.push('+' + REL[X]); sc += XK_AM.rel * 2; }
      if (A && rA === A) { aw.push('−' + REL[A]); sc -= XK_AM.rel * 2; }
      if (key === 'speak' && rA === 'B' && sA < 0) { aw.push('−Brothers'); sc -= 2 * XK_CRIT; }
      if (X) { sc += sA * XK_AM.txt * 2; lv += (rA === X ? 1 : 0) - (A && rA === A ? 1 : 0) - (key === 'speak' && rA === 'B' && sA < 0 ? XK_CRIT : 0) + sA * 0.5; }
      if (X && (aw.length || sA)) m.push('<span style="' + (sA > 0 ? 'color:#2e7d32;' : sA < 0 ? 'color:#c62828;' : 'color:#555;') + '">annual l' + line + ' ' + LA.branch + ' ' + rA + (aw.length ? ' ' + aw.join(' ') : '') + (sA ? ', text ' + (sA > 0 ? '+' : '−') + Math.abs(sA) : '') + '</span>');
    }
    // the purpose in the trigrams and Hu (Edu 12/11): period = the other half of the native and the Hu that holds the line;
    // year = annual (flow from the period), month = monthly (flow from the annual); trigram 1, Hu 0.5
    if (X) {
      var seq;
      if (!yearBranch) { var two = TRI_EL[hx.upper] !== TRI_EL[hx.lower];
        seq = [['period', hx.n, null, 1, two ? (line <= 3 ? 'upper' : 'lower') : 'none', [line >= 2 && line <= 4, line >= 3 && line <= 5]]]; }
      else seq = [[monthBranch ? 'month' : 'year', hx.n, prev ? prev.n : null, 1]];
      var nr = {}; if (prev && yearBranch) nr[hx.n] = [prev.n];
      var lDp = DAY_LUCK[key] && ctx.profD ? ['heaven', 'earth', 'fame'].filter(function (k) { return !ctx.profD.K[k].vuoto; }).map(function (k) { return ctx.profD.K[k].t; }) : [];
      var Vp = !yearBranch ? { list: yv, birth: true } : { list: yv, mb: ch.Pn.month[1], T: { y: yearBranch, m: monthBranch, d: null }, moved: [L.branch] };
      var tq = triScore(me, X, A, triRows(seq), X === 'W' && r === 'W' ? [hx.n] : [], Vp,
        { opp: key === 'wealth' ? ['heaven', 'earth', 'fame'].map(function (k) { return ctx.prof.K[k].op; }) : [], bro: r === 'B' ? [hx.n] : [], near: nr, luckD: lDp });
      function tl(a) { var o = [], n = {}; a.forEach(function (x) { var k = x.t + (x.lbl.indexOf('Hu') >= 0 ? ' (Hu)' : '') + (x.dl ? ' (day Luck)' : '') + fArr(x.f, x.fb); if (!n[k]) o.push(k); n[k] = (n[k] || 0) + 1; }); return o.map(function (k) { return k + (n[k] > 1 ? ' ×' + n[k] : ''); }).join(', '); }
      if (tq.plus.length) m.push('<span style="color:#2e7d32;">+' + REL[X] + ' in ' + tl(tq.plus) + '</span>');
      if (tq.minus.length) m.push('<span style="color:#c62828;">−' + REL[A] + ' in ' + tl(tq.minus) + '</span>');
      if (tq.gOn) m.push('<span style="color:#c62828;">−Ghost fed by the Wealth: ' + tl(tq.ghost) + '</span>');
      if (tq.ctl.length) m.push('<span style="color:#2e7d32;">Fire controls the Brothers (no 財生殺): ' + tl(tq.ctl) + '</span>');
      if (tq.chain.length) m.push('<span style="color:#2e7d32;">Brothers feed the Children: ' + tl(tq.chain) + ' (not a price)</span>');
      if (tq.oppW.length) m.push('<span style="color:#777;">Wealth in the opposite of a Luck, not counted: ' + tl(tq.oppW) + '</span>');
      if (tq.voidT.length) m.push('<span style="' + O + '">⏳ void, not counted: ' + tl(tq.voidT) + '</span>');
      sc += tq.s;
    }
    // voids (Edu, 12/11): the year and month rows read a MOVING line (what moves cannot be void); the period line does not move
    if (yv.indexOf(L.branch) >= 0) {
      var easy = timely(L.el, ch.Pn.month[1]), vt = '';
      if (!yearBranch) vt = easy ? ': easy to leave (same branch, a timely clash or a moving line)' : ': hard to leave (needs a year and a month in its season)';
      else if (!monthBranch) vt = easy ? ', out this year (it moves)' : timely(L.el, yearBranch) ? ': this year can bring it out, in the months of its season' : ': stays void this year (out of season)';
      else { var vx = voidExit(L.branch, ch.Pn.month[1], { y: yearBranch, m: monthBranch, d: null }, [L.branch]);
        vt = vx.out ? ', out this month (' + VOID_HOW[vx.how] + ')' : ': stays void (year and month not both in its season)'; }
      m.push('<span style="' + O + '">⏳ ' + L.branch + ' void' + vt + '</span>');
      // rule 2 (Edu 12/11): out of the void now = something hidden surfaces suddenly
      if (yearBranch && /out this (month|year)/.test(vt)) m.push('<span style="' + O + '">⚡ hidden ' + REL[r] + ' surfaces suddenly: ' + REL_MEAN[r] + '</span>');
    }
    // Luck (Edu 12/11): each trigram with the Qi flow from the hexagram on its left (period → year → month; Hu of the
    // period on lines 2–5); a void Luck adds nothing unless a clashing branch of the time brings it out; opposites always count
    var rows = [[hx, prev ? flowMul([prev.upper, prev.lower], [hx.upper, hx.lower]) : [1, 1], '']];
    if (!yearBranch && line >= 2 && line <= 5) { var hu = H().huGua(hx.lines); rows[0][2] = ' (' + hx.n + ')'; rows.push([hu, flowMul([hx.upper, hx.lower], [hu.upper, hu.lower]), ' (Hu ' + hu.n + ')']); }
    function cnt(a) { var o = [], n = {}; a.forEach(function (x) { if (!n[x]) o.push(x); n[x] = (n[x] || 0) + 1; }); return o.map(function (x) { return x + (n[x] > 1 ? ' ×' + n[x] : ''); }).join(', '); }
    // two sets of Luck (Edu 12/11): year (default), day (Speak, Support); the Luck purpose shows both, the score from the year
    function luckPl(P, lbl) {
      var LM = luckMuls(P, { y: yearBranch, m: monthBranch, d: null }), lk = [], op = [], lkS = 0, opS = 0;
      // Edu 12/11 evening: a void opposite (his Dui = 酉) takes nothing away; periods stay void, years and months use voidExit
      var VP = { list: yv, mb: ch.Pn.month[1], T: { y: yearBranch, m: monthBranch, d: null }, moved: [L.branch], birth: !yearBranch };
      rows.forEach(function (x) { ['heaven', 'earth', 'fame'].forEach(function (k) {
        var Lk = P.K[k], br = bridge(Lk, [x[0].upper, x[0].lower]);
        [x[0].upper, x[0].lower].forEach(function (t, i) {
          var f = x[1][i], fl = f > 1 ? ' ↑' : f < 1 ? ' ↓' : '';
          if (t === Lk.t) { if (LM[k].pos) { lkS += f; lk.push(cap(k) + x[2] + fl); } else lk.push(cap(k) + x[2] + ' (void)'); }
          if (t === Lk.op && !br) { if (triVoid(t, VP)) op.push(cap(k) + x[2] + ' (void, 0)'); else { opS += f; op.push(cap(k) + x[2] + fl); } }
        });
      }); });
      if (lk.length) m.push('<span style="' + (key === 'luck' ? G : 'color:#2e7d32;') + '">' + (key === 'luck' ? '▲ ' : '+') + lbl + 'Luck: ' + cnt(lk) + '</span>');
      if (op.length) m.push('<span style="' + (key === 'luck' ? Rd : 'color:#c62828;') + '">' + (key === 'luck' ? '▼ ' : '−') + 'opposite of ' + lbl + 'Luck: ' + cnt(op) + '</span>');
      return Math.round(lkS - opS);
    }
    var dl = DAY_LUCK[key] && ctx.profD, lsY = luckPl(dl ? ctx.profD : ctx.prof, dl ? 'day ' : key === 'luck' && ctx.profD ? 'year ' : '');
    if (key === 'luck') { sc = lsY; if (ctx.profD) { var lsD = luckPl(ctx.profD, 'day '); if (lsD) m.push('<span style="color:#555;">day Luck ' + (lsD > 0 ? '+' : lsD < 0 ? '−' : '±') + Math.abs(lsD) + '</span>'); } }
    if (key === 'cure') {
      var pr = ctx.prof, need = (pr.rY < -0.25 || pr.rE > 0.25) && !(pr.rE < -0.25 || pr.rY > 0.25) ? 'yang' : (pr.rE < -0.25 || pr.rY > 0.25) && !(pr.rY < -0.25 || pr.rE > 0.25) ? 'yin' : null;
      var q = yyTri(hx);
      if (need && q) { m.unshift(q === need ? '<span style="' + G + '">▲ two ' + q + ' trigrams: what the chart needs</span>' : '<span style="' + Rd + '">▼ two ' + q + ' trigrams: the chart has too much</span>'); sc = q === need ? 2 : -2; }
      else if (!need) m.unshift('<span style="color:#777;">chart in balance</span>');
    }
    return { L: L, r: r, html: m.join(' · '), sc: sc, lv: lv };
  }
  // Advance notice (Edu 13/11): severe and critical days in the next 30 days (Wealth, and Relationship for a man), shown
  // at the opening of the He Luo chart and in the planner. Warning only, no score.
  var _al = { k: null, list: [] };
  function alarmsAhead(ch, days) {
    if (!ch || !ch.R || !ch.Pn || !NJ()) return [];
    days = days || 30;
    var lon = xkLon(ch.c); if (!isFinite(lon)) return [];
    var t = new Date(), d0 = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()), D = 86400000;
    var k = [ch.c.name, ch.c.date, ch.c.time, ch.male, Math.round(lon * 10), d0, days].join('|');
    if (_al.k === k) return _al.list;
    var ctx = context(ch.R, ch.Pn, ch.male), keys = ['wealth'].concat(ch.male ? ['relationship'] : []), by = {};
    for (var i = 0; i <= days; i++) {
      var dt = new Date(d0 + i * D), Pe = null;
      try { Pe = pillarsTstNoon(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), lon); } catch (e) { continue; }
      keys.forEach(function (key) { var th = null; try { th = thread(ctx, Pe, lon, key); } catch (e) {}
        if (!th || !th.alarm || th.alarm.level === 'light') return;
        var g = by[i] || (by[i] = { ms: d0 + i * D, inDays: i, level: th.alarm.level, keys: [], pillar: Pe.day });
        if (th.alarm.level === 'severe') g.level = 'severe'; g.keys.push(XK_PL[key]); });
    }
    _al = { k: k, list: Object.keys(by).map(function (x) { return by[x]; }).sort(function (a, b) { return a.ms - b.ms; }) };
    return _al.list;
  }
  function alarmAheadHtml(ch) {
    var L = []; try { L = alarmsAhead(ch, 30); } catch (e) { L = []; }
    if (!L.length) return '';
    return '<div style="border:2px solid #c62828;background:#fff3f0;border-radius:8px;padding:6px 8px;margin:6px 0;font-size:12px;line-height:1.6;">'
      + L.map(function (g) { var sev = g.level === 'severe';
        return '<div style="color:' + (sev ? '#b71c1c' : '#c62828') + ';"><b>' + (sev ? '⚠⚠ Severe day ahead' : '⚠ Critical day ahead') + '</b>: ' + fmtDate(g.ms) + ' (' + g.pillar + ' day), '
          + (g.inDays === 0 ? 'today' : g.inDays === 1 ? 'tomorrow' : 'in ' + g.inDays + ' days') + ' · ' + g.keys.join(', ') + '</div>'; }).join('')
      + '<div style="font-size:10px;color:#777;">Money and partner at risk: do not start or sign anything important that day; protect clients and what you have. Details in the XKDG day window (He Luo).</div></div>';
  }
  function plBg(sc, on) { return on ? 'background:#fff3e0;' : sc > 0 ? 'background:#f1f8e9;' : sc < 0 ? 'background:#fdecea;' : ''; }
  function plBody(ch) {
    var R = ch.R, ctx = context(R, ch.Pn, ch.male), key = _pl.key, y0b = R.input.o.year, nowY = H().heluoYearOf(), nowAge = nowY - y0b + 1;
    var TD = 'padding:4px 5px;vertical-align:top;', X = xkRel(key, ch.male), lon = xkLon(ch.c);
    var F = 'padding:5px;border:1px solid #b39ddb;border-radius:5px;font-size:13px;';
    var h = alarmAheadHtml(ch) + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin:6px 0;"><div><label style="font-size:11px;color:#666;display:block;">Purpose</label><select onchange="xkdgHLPlan(\'key\',this.value)" style="' + F + '">'
      + Object.keys(XK_PL).map(function (k) { return '<option value="' + k + '"' + (k === key ? ' selected' : '') + '>' + XK_PL[k] + '</option>'; }).join('') + '</select></div>'
      + '<div style="font-size:11px;color:#555;line-height:1.5;max-width:330px;">' + (X ? XK_PL[key] + ' = <b>' + REL[X] + '</b>' + (xkRel2(key, ch.male) ? ' + ' + REL[xkRel2(key, ch.male)[0]] + ' ×' + xkRel2(key, ch.male)[1] + ' (in the Date Selection)' : '') + (key === 'relationship' ? ' (' + (ch.male ? 'man' : 'woman') + ')' : '') + '; the price is ' + REL[XK_ATT[X]] + '.' : key === 'luck' ? 'Where the Heaven, Earth and Fame Luck trigrams appear.' : 'What brings the natal chart back into balance (yin and yang).') + ' ▲ helps · ▼ price · ⏳ void: later.</div></div>';
    // 1 · periods of years
    h += '<div style="font-size:12px;font-weight:600;color:#4527a0;margin:8px 0 3px;">1 · Periods of years</div><table style="border-collapse:collapse;font-size:12px;width:100%;">';
    cycleRows(R).forEach(function (x, i) {
      var on = nowAge >= x.c.from && nowAge <= x.c.to, mk = plMark(ch, ctx, key, x.me, x.hx, x.c.line, null), id = 'c' + i, op = _pl.openC === id;
      h += '<tr onclick="xkdgHLPlan(\'c\',\'' + id + '\')" style="cursor:pointer;border-top:1px solid #eee;' + plBg(mk.sc, on) + '"><td style="' + TD + 'white-space:nowrap;"><b>age ' + x.c.from + '–' + x.c.to + '</b>' + (on ? ' ◀' : '') + '<div style="font-size:10px;color:#888;">' + x.y1 + '–' + x.y2 + '</div></td>'
        + '<td style="' + TD + 'white-space:nowrap;">' + x.phase + ' ' + x.hx.n + ' l' + x.c.line + '<br>' + mk.L.branch + ' ' + relTag(mk.r) + '</td><td style="' + TD + 'font-size:11px;line-height:1.5;">' + (mk.html || '<span style="color:#aaa;">—</span>') + '</td></tr>';
      if (op) h += '<tr><td colspan="3" style="padding:2px 6px 8px;">' + (U().cycleHexSvg ? U().cycleHexSvg(x.hx, x.c.line, x.phase === 'XT' ? R.cyclesXT : R.cyclesHT) : '') + (U().lineBody ? U().lineBody(x.hx.n, x.c.line, false, true, (x.c.from + x.c.to) / 2) : '') + '</td></tr>';
    });
    h += '</table>';
    // 2 · the years, 3 · the months of the open year
    var Y0 = _pl.y0 || nowY, B = 'border:1px solid #b39ddb;background:#fff;color:#5e35b1;border-radius:6px;padding:3px 9px;font-size:12px;cursor:pointer;';
    h += '<div style="display:flex;align-items:center;gap:8px;margin:12px 0 3px;"><span style="font-size:12px;font-weight:600;color:#4527a0;">2 · The years · tap a year for its months</span>'
      + '<button onclick="xkdgHLPlan(\'y0\',' + (Y0 - 12) + ')" style="' + B + '">◀ 12</button><button onclick="xkdgHLPlan(\'y0\',' + nowY + ')" style="' + B + '">now</button><button onclick="xkdgHLPlan(\'y0\',' + (Y0 + 12) + ')" style="' + B + '">12 ▶</button></div>'
      + '<table style="border-collapse:collapse;font-size:12px;width:100%;">';
    for (var Y = Y0; Y < Y0 + 12; Y++) {
      var a = H().annual(R, Y); if (a.none) continue;
      var me = persona(a.periodHex, a.period.line), yb = BR[((Y - 4) % 12 + 12) % 12], mk = plMark(ch, ctx, key, me, a.hex, a.moved, yb, null, a.periodHex, a.period.line, a.periodHex), op = _pl.openY === Y;
      var XY = xkRel(key, ch.male), AY = XY ? XK_ATT[XY] : null, yc = yearClash(R, Y, me, a, 'x');
      if (yc.length) mk.html += (mk.html ? ' · ' : '') + '<span style="color:#6a1b9a;">⚡ the year ' + yb + ' hits ' + yc.map(function (o) { return o.lv + (o.also.length ? ' + ' + o.also.join(' + ') : '') + ' l' + o.l + ' ' + o.b + ' ' + REL[o.r]; }).join(', ') + ': activated in the months of its season, eliminated in the others</span>';
      h += '<tr onclick="xkdgHLPlan(\'y\',' + Y + ')" style="cursor:pointer;border-top:1px solid #eee;' + plBg(mk.sc, Y === nowY) + (op ? 'outline:2px solid #5e35b1;' : '') + '"><td style="' + TD + 'white-space:nowrap;"><b>' + Y + '</b> · age ' + a.age + (Y === nowY ? ' ◀' : '') + '<div style="font-size:10px;color:#888;">' + yb + ' year</div></td>'
        + '<td style="' + TD + 'white-space:nowrap;">' + a.hex.n + ' ' + esc(U().hexName ? U().hexName(a.hex.n) : '') + '<br>l' + a.moved + ' ' + mk.L.branch + ' ' + relTag(mk.r) + '</td><td style="' + TD + 'font-size:11px;line-height:1.5;">' + (mk.html || '<span style="color:#aaa;">—</span>') + '</td></tr>';
      if (!op) continue;
      var ms = null, aP = null; try { ms = H().periods.months(Y, lon); aP = H().periods.annual(ms); } catch (e) {}
      h += '<tr><td colspan="3" style="padding:4px 4px 10px;background:#faf8ff;">' + (U().cycleHexSvg ? U().cycleHexSvg(a.hex, a.moved, aP, me) : '') + (U().lineBody ? U().lineBody(a.hex.n, a.moved, 'year', true, a.age) : '')
        + '<div style="font-size:12px;font-weight:600;color:#4527a0;margin:8px 0 3px;">3 · The months of ' + Y + ' (age ' + a.age + ')</div><table style="border-collapse:collapse;font-size:12px;width:100%;">';
      var MK = a.months.map(function (mo) { return plMark(ch, ctx, key, me, mo.hex, mo.line, yb, BR[(mo.index - 1) % 12], a.hex, mo.line, a.periodHex); });
      var YC = a.months.map(function (mo) { return yearClash(R, Y, me, a, BR[(mo.index - 1) % 12]); });
      MK.forEach(function (mm, i) { if (YC[i].length) mm.html += (mm.html ? ' · ' : '') + YC[i].map(function (o) { return clashSpan(o, XY, AY); }).join(' · '); });
      a.months.forEach(function (mo, i) {
        var mm = MK[i], opM = _pl.openM === mo.index, per = '';
        try { var s = ms[i].start, e = new Date((ms[i + 1].start || ms[i + 1].end).getTime() - 86400000); per = s.getUTCDate() + ' ' + MON3[s.getUTCMonth()] + '–' + e.getUTCDate() + ' ' + MON3[e.getUTCMonth()]; } catch (e2) {}
        h += '<tr onclick="event.stopPropagation();xkdgHLPlan(\'m\',' + mo.index + ')" style="cursor:pointer;border-top:1px solid #eee;' + plBg(mm.sc, false) + '"><td style="' + TD + 'white-space:nowrap;"><b>' + per + '</b></td>'
          + '<td style="' + TD + 'white-space:nowrap;">' + mo.hex.n + ' l' + mo.line + ' ' + mm.L.branch + ' ' + relTag(mm.r) + '</td><td style="' + TD + 'font-size:11px;line-height:1.5;">' + (i > 0 && MK[i - 1].lv > 0 && mm.lv < 0 && key !== 'luck' && key !== 'cure' ? '<span style="color:#c62828;font-weight:bold;">⚠ turn: after a good month, this one can reverse what was obtained</span> · ' : '') + (mm.html || '<span style="color:#aaa;">—</span>') + '</td></tr>';
        if (opM) { var mP = null; try { var d0 = H().periods.dayMs(ms[i].start); mP = H().periods.month(d0, d0, H().periods.dayMs(ms[i + 1].start || ms[i + 1].end)); } catch (e3) {}
          h += '<tr onclick="event.stopPropagation()"><td colspan="3" style="padding:2px 6px 8px;">' + (U().cycleHexSvg ? U().cycleHexSvg(mo.hex, mo.line, mP, me) : '') + (U().lineBody ? U().lineBody(mo.hex.n, mo.line, 'month', true, a.age) : '') + clashDetail(YC[i], me, 'month') + '</td></tr>'; }
      });
      h += '</table></td></tr>';
    }
    return h + '</table><div style="font-size:10px;color:#999;margin-top:6px;line-height:1.5;">Periods: the cycle line. Years: the moved line of the annual hexagram (the year runs from the Winter Solstice). Months: the line of the month in the monthly hexagram. Green rows help the purpose, red rows carry its price. For the single days use the XKDG Date Selection (☯ on the favourable dates).</div>';
  }
  function plannerHtml(ch) {
    if (!ch || !ch.R || !NJ()) return '';
    if (!_pl.key) { var pk = ''; try { pk = document.getElementById('purpose-select').value; } catch (e) {} _pl.key = XK_PL[pk] ? pk : 'wealth'; }
    var body = ''; try { body = plBody(ch); } catch (e) { body = '<div style="font-size:12px;color:#c0392b;">Planner failed: ' + esc(e && e.message) + '</div>'; }
    return '<details id="hl-plan-d"' + (_pl.opened ? ' open' : '') + ' ontoggle="xkdgHLPlan(\'tog\',this.open)" style="margin-top:12px;border:1px solid #d1c4e9;border-radius:8px;padding:8px;"><summary style="cursor:pointer;font-size:13px;font-weight:700;color:#4527a0;">Purpose planner · periods, years, months</summary><div id="hl-plan">' + body + '</div></details>';
  }
  root.xkdgHLPlan = function (what, v) {
    if (what === 'tog') { _pl.opened = !!v; return; }
    if (what === 'key') { _pl.key = v; } else if (what === 'y0') { _pl.y0 = v; _pl.openY = null; _pl.openM = null; }
    else if (what === 'y') { _pl.openY = _pl.openY === v ? null : v; _pl.openM = null; } else if (what === 'm') { _pl.openM = _pl.openM === v ? null : v; }
    else if (what === 'c') { _pl.openC = _pl.openC === v ? null : v; }
    var box = $('hl-plan'), ch = H().currentChart && H().currentChart(); if (box && ch) { try { box.innerHTML = plBody(ch); } catch (e) {} }
  };
  // ── For the XKDG Assistant (Edu 13/11/2026): Person A's He Luo Li Shu day as plain data ──
  // aiDay('2026-11-13', ['wealth','speak'], true) → the same engine as the XKDG day window (thread), one block per purpose.
  // ── He Luo reading of YEARS for the Assistant (Edu, 14/11/2026: «the AI answers as if we asked for a date selection. To know
  // if I will buy a house in 2027 it is enough to read the biggest hexagram and then the year; the month only if we want to
  // know which month is more favourable»). Biggest first: cycle line → annual moved line → (on request) the 12 months. No days.
  var SIX_CLASH = { 1: 1, 2: 1, 29: 1, 30: 1, 51: 1, 52: 1, 57: 1, 58: 1, 25: 1, 34: 1 };
  var LIUHE = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  function aiYears(yFrom, yTo, withMonths) {
    var ch = H().chartA ? H().chartA() : { err: 'birth' };
    if (ch.err) return { error: ch.err === 'gender' ? 'Person A needs the gender (M/F) for the He Luo chart.' : ch.err === 'birth' ? 'Person A needs birth date and birth hour.' : 'No birth longitude for Person A.' };
    var R = ch.R, ctx = context(R, ch.Pn, ch.male), lon = xkLon(ch.c), nowY = H().heluoYearOf();
    yFrom = parseInt(yFrom, 10) || nowY; yTo = parseInt(yTo, 10) || yFrom; if (yTo < yFrom) yTo = yFrom; if (yTo > yFrom + 11) yTo = yFrom + 11;
    var TXT = window.XKDG_HELUO_TEXTS || {}, VV = ctx.natVoids || [];
    function stmt(n, l) { try { return ((TXT[n] || {}).lines || {})[l].statement || ''; } catch (e) { return ''; } }
    var _tagXT = true;
    function tags(hx, isAnn, isCyc) { var t = [];
      if (SIX_CLASH[hx.n] && !isCyc) t.push('Six Clashes hexagram (六冲卦): always to be pointed out — things and relationships can come apart, sudden moves' + (isAnn ? '. On the ANNUAL it marks a year of separations: say plainly to watch the couple and close ties (Edu 15/11/2026: half of the separations of famous people fall in a Six Clashes annual)' : ''));
      // Edu 18/11/2026: only against the chart the person is living in (_tagXT set per year below)
      if (_tagXT) { if (R.oppositeXT && hx.n === R.oppositeXT.n) t.push('Opposite of the Xian Tian'); if (R.inverseXT && hx.n === R.inverseXT.n && hx.n !== R.xianTian.n) t.push('Inverse of the Xian Tian'); }
      else { if (R.oppositeHT && hx.n === R.oppositeHT.n) t.push('Opposite of the Hou Tian'); if (R.inverseHT && R.houTian && hx.n === R.inverseHT.n && hx.n !== R.houTian.hex.n) t.push('Inverse of the Hou Tian (Edu: sudden breaks)'); }
      return t.length ? t : undefined; }
    function ln(hx, l, me, yb, mb, isCyc) { // isCyc: no Six Clashes note on the cycle — the natal hexagram is always there (as in notesOfDay)
      var L = NJ()[hx.n].lines[l - 1], r = rel(me, L.el), t = TXT[hx.n] || {}, tm = [];
      if (yb) { if (L.branch === yb) tm.push('same branch as the year: active, favourable side of the text'); if (L.branch === clash(yb)) tm.push('clashed by the year ' + yb + ': unfavourable side of the text'); if (LIUHE[L.branch] === yb) tm.push('combined with the year ' + yb); }
      if (mb) tm.push(timely(L.el, mb) ? 'timely in this month (strong)' : 'not timely in this month (weak)');
      if (VV.indexOf(L.branch) >= 0) tm.push(yb === L.branch || mb === L.branch ? 'natal void that comes out now' : 'natal void: delayed, empty until it comes out');
      var o = { hexagram: hx.n, name: t.title || '', judgment: mb ? undefined : (t.judgment || ''), line: l, branch: L.branch, element: L.el, relation: REL[r], who: REL_WHO[r],
        text: stmt(hx.n, l), text_score: SC() && SC()[hx.n] ? SC()[hx.n].l[l] : null, time: tm.length ? tm : undefined, notes: tags(hx, false, isCyc) };
      if (L.fushen) o.hidden_line = REL[rel(me, L.fushen.el)] + ' ' + L.fushen.branch;
      return o; }
    var years = [];
    for (var Y = yFrom; Y <= yTo; Y++) {
      var a = H().annual(R, Y); if (a.none) { years.push({ year: Y, age: a.age, note: 'outside the cycles of the chart' }); continue; }
      _tagXT = a.periodHex === R.xianTian;
      var me = persona(a.periodHex, a.period.line), yb = BR[((Y - 4) % 12 + 12) % 12], y0 = R.input.o.year;
      var o = { year: Y, age: a.age, year_branch: yb, person_element: me,
        cycle: ln(a.periodHex, a.period.line, me, yb, null, true), annual: ln(a.hex, a.moved, me, yb) };
      if (SIX_CLASH[a.hex.n]) o.annual.notes = tags(a.hex, true);
      o.cycle.chart = a.periodHex === R.xianTian ? 'Xian Tian (first chart)' : 'Hou Tian (second chart)';
      o.cycle.ages = a.period.from + '–' + a.period.to; o.cycle.years = (y0 + a.period.from - 1) + '–' + (y0 + a.period.to - 1);
      var La = NJ()[a.periodHex.n].lines[a.period.line - 1], Lb = NJ()[a.hex.n].lines[a.moved - 1], fl = [];
      if (GEN[La.el] === Lb.el) fl.push('the cycle line generates the annual line: the year is supported by the period'); if (GEN[Lb.el] === La.el) fl.push('the annual line generates the cycle line: the year feeds the period');
      if (CTRL[La.el] === Lb.el) fl.push('the cycle line controls the annual line: the period commands, the year is weaker'); if (CTRL[Lb.el] === La.el) fl.push('the annual line controls the cycle line: the year presses on the period');
      if (La.branch === clash(Lb.branch)) fl.push('cycle and annual lines clash (' + La.branch + ' / ' + Lb.branch + ')'); if (LIUHE[La.branch] === Lb.branch) fl.push('cycle and annual lines combine (' + La.branch + ' + ' + Lb.branch + '): interference — see who controls or generates whom');
      if (fl.length) o.flow_cycle_annual = fl;
      try { var yc = yearClash(R, Y, me, a, 'x'); if (yc.length) o.year_clash_on_quiet_lines = yc.map(function (c) { return 'the year ' + yb + ' clashes the quiet line ' + c.lv + ' l' + c.l + ' ' + c.b + ' ' + REL[c.r] + ': activated in the months of its season, eliminated in the others'; }); } catch (e) {}
      if (withMonths) { var ms = null; try { ms = H().periods.months(Y, lon); } catch (e) {}
        o.months = a.months.map(function (mo, i) { var mb = BR[(mo.index - 1) % 12], m = ln(mo.hex, mo.line, me, yb, mb), per = '';
          try { var s0 = ms[i].start, e0 = new Date((ms[i + 1].start || ms[i + 1].end).getTime() - 86400000); per = s0.getUTCDate() + ' ' + MON3[s0.getUTCMonth()] + (i === 0 ? ' ' + (Y - 1) : '') + ' – ' + e0.getUTCDate() + ' ' + MON3[e0.getUTCMonth()]; } catch (e2) {}
          m.period = per; m.month_branch = mb; m.annual_line_that_rules_it = mo.line; delete m.who; return m; }); }
      years.push(o);
    }
    return { person: ch.c.name, sex: ch.male ? 'man' : 'woman', sphere_of_life: sphAI(ch.male), heluo_year_now: nowY, natal_voids: VV, years: years,
      reading_rules: 'HOW TO ANSWER (Edu, 14/11/2026): this is NOT a date selection. Never propose days, hours or lists of dates, and do not call get_heluo_day, unless the user explicitly asks for a day. For a question about a year or a period («will I buy a house in 2027?», «how is 2028 for work?») read from the BIGGEST to the smaller: 1) the CYCLE line (the period of years the person is living: its relation says the theme, its text the climate); 2) the ANNUAL hexagram and its moved line (what the year brings: name, judgment, relation, text), and how cycle and annual stand together (flow_cycle_annual) and with the year branch (time). From these two give a clear answer to the question: likely / possible with effort / unlikely, and why, in two or three short paragraphs. 3) The MONTHS only if the user asks when, or to say in one sentence which month (or two) is the most favourable for the thing asked — never a calendar. Read every text in the concrete context of the question (a purchase, a job, a move, a relationship), not as a literal translation; the side of the text follows the time (same branch, combined, timely = favourable side; clashed, void = unfavourable side or delay). Relations: Wealth = money, goods, what one acquires, clients (the partner for a man); Parent = documents, contracts, deeds, houses and what protects, mentors; Ghost = authority, pressure, duties (the partner for a woman); Children = what one creates, students, projects, ease; Brothers = peers, partners, rivals, expenses. Always point out a Six Clashes hexagram and an Opposite or Inverse of the natal hexagrams (notes). Plain colloquial language in the language of the user, NO numbers, NO scores, NO tables (text_score is only for you). Draw each hexagram you cite (six lines, top first, ━━━━━ yang, ━━ ━━ yin, ◀ on the line read, branch on the left, initial of the relation on the right) and write the Heluo age next to every year. Edu is the authority on He Luo Li Shu: read only what is given here, do not invent rules, never mix with XKDG.' };
  }
  function aiDay(iso, keys, withHours) {
    var ch = H().chartA ? H().chartA() : { err: 'birth' };
    if (ch.err) return { error: ch.err === 'gender' ? 'Person A needs the gender (M/F) for the He Luo chart.' : ch.err === 'birth' ? 'Person A needs birth date and birth hour.' : 'No birth longitude for Person A.' };
    var lon = xkLon(ch.c); if (!isFinite(lon)) return { error: 'No longitude available.' };
    var t = new Date(), m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    var Y = m ? +m[1] : t.getFullYear(), Mo = m ? +m[2] : t.getMonth() + 1, D = m ? +m[3] : t.getDate();
    var ctx = context(ch.R, ch.Pn, ch.male), Pe = pillarsTstNoon(Y, Mo, D, lon);
    keys = (keys && keys.length ? keys : (ch.male ? ['wealth', 'relationship', 'speak'] : ['wealth', 'relationship', 'speak'])).filter(function (k) { return XK_PL[k] && k !== 'cure'; });
    var LV0 = null; try { LV0 = levelsOfDay(thread(ctx, Pe, lon, 'wealth')); } catch (e) {}
    if (LV0) LV0.prevalence.forEach(function (r) { (PREV_PURP[r] || []).forEach(function (k) { if (keys.indexOf(k) < 0) keys.unshift(k); }); });
    var TXT = window.XKDG_HELUO_TEXTS || {};
    function stmt(n, l) { try { return ((TXT[n] || {}).lines || {})[l].statement || ''; } catch (e) { return ''; } }
    function lineOut(L) { return { level: XK_LBL[L.k], hexagram: L.n, line: L.l, branch: L.b, element: L.el, relation: REL[L.r], text_score: SC() && SC()[L.n] ? SC()[L.n].l[L.l] : null,
      text: stmt(L.n, L.l), void: L.voidL ? (L.filled ? 'void, comes out today' : 'void (later)') : undefined, backward_flow: L.fb > 1 ? 'strengthened by ' + L.bk.b : undefined }; }
    function triL(a) { return (a || []).map(function (x) { return x.lbl; }); }
    // the «film» of the day (Edu 13/11/2026): scenario, backdrop, actor, action, clashes on active lines, hours
    function hexT(n) { var t = TXT[n] || {}; return { hexagram: n, name: t.title || '', judgment: t.judgment || '' }; }
    function filmL(o, extra) { var r = { hexagram: o.n, line: o.l, branch: o.b, element: o.el, relation: REL[o.r], who: REL_WHO[o.r], text: stmt(o.n, o.l), text_score: o.s,
      season: o.on ? 'strong in this month (timely)' : 'weak in this month (not timely)' }; if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); return r; }
    function hitT(h) { return h.by + ' clashes the ' + h.lv + ' ' + h.n + ' l' + h.l + ' ' + h.b + ' ' + REL[h.r] + (h.alive ? ' — timely in the month: it COMES ALIVE, its text acts strongly now' : ' — not timely in the month: it GIVES WAY, its text breaks (a brake fails, a protection collapses)') + ' «' + stmt(h.n, h.l) + '»'; }
    function quietT(c, who) { return who + ' clashes the quiet line ' + c.lv + ' ' + c.n + ' l' + c.l + ' ' + c.b + ' ' + REL[c.r] + (c.on ? ' — ACTIVATED (timely): «' + stmt(c.n, c.l) + '» → turns into ' + c.to.n + ' l' + c.l + ' ' + c.to.b + ' ' + REL[c.to.r] + ' «' + stmt(c.to.n, c.l) + '»' : ' — ELIMINATED (not timely): ' + REL_GONE[c.r]); }
    function filmOut(F) {
      if (!F) return undefined; var L = F.lines, p = { };
      p.scenario = { cycle: filmL(F.cycle, hexT(F.cycle.n)), annual: filmL(F.annual, hexT(F.annual.n)), year_branch: F.yb,
        year_clash: F.yearHits.map(hitT).concat(F.yearQuiet.map(function (c) { return quietT(c, 'the year ' + F.yb); })) };
      p.backdrop = { annual_line_of_the_month: L.am ? filmL(L.am) : undefined, month_line: L.m ? filmL(L.m, hexT(L.m.n)) : undefined, month_branch: F.mb };
      p.actor = L.lord ? filmL(L.lord, hexT(L.lord.n)) : undefined;
      p.action = { day_line: L.d ? filmL(L.d) : undefined, outcome: L.s2 ? filmL(L.s2, hexT(L.s2.n)) : undefined, day_branch: F.db,
        day_clash: F.dayHits.map(hitT).concat(F.dayQuiet.map(function (c) { return quietT(c, 'the day ' + F.db); })) };
      return p;
    }
    var out = { person: ch.c.name, sphere_of_life: sphAI(ch.male), date: Y + '-' + String(Mo).padStart(2, '0') + '-' + String(D).padStart(2, '0'),
      bazi_of_the_day_column_order: [['Day', Pe.day], ['Month', Pe.month], ['Year', Pe.year]].map(function (x) { return x[0] + ' ' + x[1]; }),
      natal_bazi: ['Hour ' + ch.Pn.hour, 'Day ' + ch.Pn.day, 'Month ' + ch.Pn.month, 'Year ' + ch.Pn.year],
      natal_voids: natalVoids(ch.Pn).list, purposes: {} }, first = null;
    if (LV0) { out.active_lines = LV0.lines.map(function (x) { return x.lbl + ' ' + x.b + ' ' + x.el + ' ' + REL[x.r]; });
      out.prevalence = LV0.prevalence.length ? LV0.prevalence.map(function (r) { return REL[r] + ' x' + LV0.count[r] + (REL_WHO[r] ? ': ' + REL_WHO[r] : ''); }) : ['none'];
      out.prevalence_purposes_added = LV0.prevalence.reduce(function (a, r) { return a.concat((PREV_PURP[r] || []).map(function (k) { return XK_PL[k]; })); }, []);
      out.relations_between_levels = levelsText(LV0); }
    keys.forEach(function (key) {
      var th = null; try { th = thread(ctx, Pe, lon, key); } catch (e) { th = null; }
      if (!th) { out.purposes[XK_PL[key]] = { note: 'no reading for this day' }; return; }
      if (!first) first = th;
      if (!out.age_heluo) { var p = th.p; out.age_heluo = p.age;
        out.cycle = { phase: p.phase, hexagram: p.hx.n, line: p.per.line, branch: NJ()[p.hx.n].lines[p.per.line - 1].branch, person_element: th.pers };
        out.annual = { hexagram: p.id.year[0], moved_line: p.id.year[1], text: stmt(p.id.year[0], p.id.year[1]) };
        out.month = { hexagram: p.month.hex.n, line: p.month.line }; out.block = { hexagram: p.id.lord[0], lord_line: p.id.lord[1] };
        out.day = { hexagram: p.id.day[0], line: p.id.day[1], outcome_hexagram: p.id.dayHex[0] };
        try { var F0 = filmOfDay(th); out.film = filmOut(F0); var lg0 = legacyOfDay(F0, th); if (lg0) out.legacy_or_document = lg0.text; var n0 = notesOfDay(F0, th).map(function (n) { return n.text; }); if (n0.length) out.notes_of_the_day = n0; } catch (e) {} }
      var o = { score: th.adj, score_note: 'He Luo score of the day from −3 to +3 (raises or lowers XKDG days)', raw: Math.round(th.t * 100) / 100,
        lines_read: th.lines.map(lineOut) };
      if (th.alarm) o.alarm = { level: th.alarm.level, signals: th.alarm.sig, sixth: th.alarm.six };
      if (th.X) { o.purpose_relation = REL[th.X]; o.price_relation = th.A ? REL[th.A] : null;
        o.purpose_on = th.on.map(function (L) { return L.b + (L.hidden ? ' hidden' : ''); }); o.price_on = th.price.map(function (L) { return L.b; });
        o.purpose_in_trigrams = triL(th.tri.plus); o.price_in_trigrams = triL(th.tri.minus); }
      if (th.X2) { o.second_purpose_relation = REL[th.X2] + ' (weight ' + th.w2 + ')'; o.second_on = th.on2.map(function (L) { return L.b; }); if (th.A2) { o.second_price_relation = REL[th.A2]; o.second_price_on = th.price2.map(function (L) { return L.b; }); } }
      if (th.variant) o.purpose_variant = th.variant;
      if (th.steal && th.steal.length) o.brothers_steal_wealth = th.steal.map(function (L) { return L.b; });
      if (th.loss && th.loss.length) o.in_play_but_at_a_loss = th.loss.map(function (L) { return L.b; });
      if (th.tri && th.tri.gOn) o.wealth_feeds_ghost = triL(th.tri.ghost);
      if (th.tri && th.tri.ctl && th.tri.ctl.length) o.fire_controls_brothers = triL(th.tri.ctl);
      if (th.chain && th.chain.length) o.brothers_feed_children = th.chain.map(function (L) { return L.b; });
      if (th.crit && th.crit.length) o.criticism = th.crit.map(function (L) { return L.b || L.lbl; });
      if (th.critE && th.critE.length) o.criticism_without_substance = th.critE.map(function (L) { return L.b; });
      if (th.surprise && th.surprise.length) o.hidden_surfaces = th.surprise.map(function (L) { return L.b; });
      if (th.turn) o.turn_of_the_month = th.turn;
      if (th.later && th.later.length) o.fruits_later_void = th.later.map(function (L) { return L.b; });
      try { var dcx = dayClash(th); if (dcx.length && !out.day_branch_hits_quiet_lines) out.day_branch_hits_quiet_lines = dcx.map(function (c) {
        return c.lv + ' ' + c.n + ' l' + c.l + ' ' + c.b + ' ' + REL[c.r] + (c.on ? ' ACTIVATED (timely in the month): text ' + c.s + ' «' + stmt(c.n, c.l) + '» → turns into ' + c.to.n + ' l' + c.l + ' ' + c.to.b + ' ' + REL[c.to.r] + ' (' + c.to.back + ') «' + stmt(c.to.n, c.l) + '»' : ' ELIMINATED (not timely in the month): ' + REL_GONE[c.r]); }); } catch (e) {}
      out.purposes[XK_PL[key]] = o;
    });
    // hours of the film: the actor enters in the hour with the Lord's branch, the answer comes in the hour where a natal void comes out
    var lordB = null; try { lordB = NJ()[first.p.id.lord[0]].lines[first.p.id.lord[1] - 1].branch; } catch (e) {}
    function role(h) { var r = []; if (lordB && h.b === lordB) r.push('the ACTOR ENTERS THE SCENE (same branch as the Lord ' + lordB + ')'); else if (lordB && h.b === clash(lordB)) r.push('someone confronts the actor (clashes the Lord ' + lordB + ')');
      if (h.voidOut.length) r.push('the natal void ' + h.voidOut.join(' ') + ' comes out: the ANSWER, what was missing arrives'); return r.length ? r.join('; ') : undefined; }
    if (first) try { var HS = hoursOfDay(ctx, first);
      out.film_hours = HS.filter(function (h) { return role(h); }).map(function (h) { return { pillar: h.pillar, tst: h.tst, role: role(h), hexagram: h.n, name: (TXT[h.n] || {}).title || '', line: h.l, branch: h.lb, relation: REL[h.r], text: stmt(h.n, h.l), six_clashes_hexagram: SIX6[h.n] ? 'yes: sudden moves, what is tied can come apart in this hour' : undefined }; });
    } catch (e) {}
    if (withHours && first) out.hours = hoursOfDay(ctx, first).map(function (h) { return { pillar: h.pillar, tst: h.tst, hexagram: h.n, line: h.l, branch: h.lb, relation: REL[h.r], text_score: h.s, text: stmt(h.n, h.l), role: role(h), six_clashes_hexagram: SIX6[h.n] ? 'yes: sudden moves, what is tied can come apart in this hour' : undefined, xkdg_with_mother_hexagram: h.xk && h.xk.mom ? 'yes: the four pillars of this hour close into an XKDG bond (' + h.xk.mode + ') and the person\'s mother hexagram (active natal, as Qi and Yun) joins it: good hour to act (lucky events about twice as often as chance; it does not protect from accidents)' : undefined,
      void_comes_out: h.voidOut.length ? h.voidOut : undefined, spouse_palace: h.spouse || undefined,
      relieves_prevalence: h.relief ? REL[h.relief.of] + ' relieved by ' + h.relief.how + (h.relief.best ? ' (best)' : h.relief.practical ? ' (best practical, 07-23)' : '') : undefined }; });
    if (withHours && first) { var _M = xkMother(first.p.hx && first.p.hx.n); if (_M) out.mother_hexagram = { hexagram: _M.n, qi: _M.qi, yun: _M.yun, note: 'The person in the XKDG = the active natal He Luo hexagram (Xian Tian before the change, Hou Tian after) as Qi and Yun (Edu). Hours marked xkdg_with_mother_hexagram are the best XKDG hours for this person.' }; }
    if (first) try { var rh = hoursOfDay(ctx, first).filter(function (h) { return h.relief; }).sort(function (a, b) { return b.relief.grade - a.relief.grade || b.s - a.s; });
      if (rh.length) out.hours_that_relieve_the_prevalence = rh.map(function (h) { return h.pillar + ' ' + h.tst + ' · ' + h.n + ' l' + h.l + ' · ' + h.relief.how + ' · text ' + h.s + (h.relief.best ? ' · BEST' : h.relief.practical ? ' · BEST PRACTICAL (07-23)' : ''); });
    } catch (e) {}
    // Date Selection «Correct» (Edu 13/11/2026): is this a day to correct the problem of the moment, and what to do
    try { var cd = correctDay(ctx, Pe, lon); if (cd) out.correct = cd.problem ? { problem: REL[cd.problem] + ' with unfavourable texts: ' + CF_PROB[cd.problem], how: cd.how,
      good_day_to_correct: cd.ok, what_to_do: cd.ok ? cd.todo : undefined, why: cd.ok ? cd.why : cd.no,
      hour: cd.ok ? (cd.hours.length ? cd.hours.map(function (h) { return h.pillar + ' ' + h.tst; }) : 'no particular hour') : undefined } : { problem: 'none (no prevailing relation with unfavourable texts)' }; } catch (e) {}
    try { out.alarms_next_30_days = alarmsAhead(ch, 30).map(function (g) { return { date: new Date(g.ms).toISOString().slice(0, 10), in_days: g.inDays, level: g.level, purposes: g.keys, day_pillar: g.pillar }; }); } catch (e) {}
    out.reading_rules = 'HOW TO ANSWER (Edu, 13/11/2026): go to the ESSENCE of what kind of day it is for the person, then a short analysis and concrete advice. Plain, colloquial language, in the language of the user (Italian for Edu), a few short paragraphs. NO numbers, NO scores (never write +3, -2, percentages or raw values), NO tables, NO long technical lists: the scores here are only for you, to judge; mention them only if the user explicitly asks about scores. Never use a technical term without explaining it in a few words. Order: 1) the essence in one or two sentences (the prevalence of the active lines tells what kind of day it is and what it favours); 2) TELL THE DAY AS A FILM (Edu 13/11/2026), one short paragraph each, using the field film: SCENARIO = the cycle (the period of life) and the annual (its name, judgment and moved line) with their strength in the month, and the year branch that clashes them (comes alive or gives way); BACKDROP = the annual line of the month and the month line (the climate of these weeks); ACTOR = the Lord of the block: its relation says WHO acts (Brothers = colleagues, rivals, a partner who takes; Wealth = money, clients, the partner of a man; Ghost = authority, pressure; Parent = documents, mentors, study; Children = students, projects, creations), its text says HOW; ACTION = the day line and the outcome, and the day branch that clashes them (timely = it explodes, it happens now; not timely = it breaks) or a quiet line (activated = comes into play, eliminated = removed); HOURS = film_hours: when the actor enters the scene (hour with the branch of the Lord) and when the answer comes (hour where a natal void comes out), with their texts; give the hours also in civil time if you know the place. Keep the story COHERENT with the flow of the Qi between neighbouring levels (relations_between_levels: who feeds whom, who controls whom, what relieves it) down to the outcome, and close with the flow in a few words (e.g. documents → rival → work → money that leaves). Read every text in the concrete context of the day and of the person, not as a literal translation, and never contradict what is timely or not; 3) the alarms and warnings, briefly, and ALWAYS the notes_of_the_day when present, each in one plain sentence inside the story (a trine closed by the day = favourable, the lines work together; a combination between two levels = interference, say which text commands as the note says; a Six Clashes hexagram = always point it out: what is tied can come apart; Inverse / Opposite of the natal hexagram = sudden breaks / turning point); 4) advice: what to do, what to avoid, for whom (use the field correct: if good_day_to_correct, say plainly that today is a day to correct the problem and what to do; if not, say it is better to wait); if hours_that_relieve_the_prevalence is given, suggest the BEST PRACTICAL hour when the BEST is before 07:00 (the user does not like very early hours), and mention the BEST. Edu (the user) is the authority on He Luo Li Shu. Read only what is given here; do not invent other systems (no Hetu/qi/yun sums: that is XKDG, not He Luo). If you write a bazi, write it in a column: Hour, Day, Month, Year. If you cite a hexagram, draw it with its six lines (top line first, ━━━━━ yang, ━━ ━━ yin, ◀ on the line read). Write the Heluo age next to every year (age = year − birth year + 1).';
    return out;
  }
  // Person A's active mother hexagram on a date (for the Assistant's date scan; Edu 15/11/2026). Cached by day.
  var _momCache = {};
  function motherOf(iso, who) {
    var out = null, ck = null;
    try {
      var ch = H().chartOf ? H().chartOf(who === 'B' ? 'B' : 'A') : H().chartA ? H().chartA() : { err: 1 }, m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      ck = (ch.key || (ch.c ? [ch.c.date, ch.c.time, ch.male].join('|') : '')) + '@' + iso;   // session 52: per person (A or B) and birth data
      if (!ch.err && _momCache[ck] !== undefined) return _momCache[ck];
      if (!ch.err && m) { var lon = xkLon(ch.c); if (isFinite(lon)) { var th = thread(context(ch.R, ch.Pn, ch.male), pillarsTstNoon(+m[1], +m[2], +m[3], lon), lon, 'wealth');
        var M = th && th.p && th.p.hx ? xkMother(th.p.hx.n) : null; if (M) { M.phase = th.p.phase === 'HT' ? 'Hou Tian' : 'Xian Tian'; M.lines = NJ()[M.n].lines.map(function (L) { return { pos: L.pos, branch: L.branch, el: L.el, rel: rel(th.pers, L.el) }; }); out = M; } } }
    } catch (e) { out = null; }
    if (out && ck) _momCache[ck] = out; return out;
  }
  // Lines of the mother hexagram taken by a date (Edu 15/11/2026; HLLS project: claude/hlls-madre-linee.md): a line is ACTIVATED
  // when the DAY carries its Na Jia branch (lucky events about twice as often as chance for Wealth); the HOUR that clashes the
  // line is to avoid (unlucky events more than twice as often for Wealth). Small samples: tendencies. Relations are to the person.
  var REL_NAME = { P: 'Parent', W: 'Wealth', G: 'Ghost', C: 'Children', B: 'Brothers' };
  function motherLines(M, gz) {
    if (!M || !M.lines || !gz) return [];
    var db = gz[2] && gz[2][1], hb = gz[3] && gz[3][1];
    return M.lines.map(function (L) { return { pos: L.pos, branch: L.branch, rel: L.rel, name: REL_NAME[L.rel] || L.rel,
      day: db === L.branch, hour: hb === L.branch, dayClash: !!db && clash(L.branch) === db, hourClash: !!hb && clash(L.branch) === hb }; });
  }
  // ── Session 54 (Edu 16/11/2026) — ACTIVATING a line of the mother through the Date Selection. On top of the rules of
  // the mother (she must enter the date; the date must be positive), the date must activate the element of a line with
  // the wanted relation (relations are to the person = element of the trigram of the mother where the cycle line sits).
  // Written for WOOD lines only so far (Edu's case: mother 43, Wealth = line 2 寅 wood). Second version, same evening —
  // a 寅 branch alone is too little; what matters is the wood/water Hetu and the Zhen trigrams:
  //  WHAT QUALIFIES the date (at least one):
  //   B. Hetu on the four pillars, on Qi or on Yun: all four 3-8 (3,3,8,8), or half and half — one pair 3-8 and one
  //      pair 1-6 — and then the number of the DAY must be the wood one (3 or 8).            +3 per level
  //   C. a hexagram of the date whose upper and lower trigram are 3 and 8 (Li with Zhen: 21, 55).   +2
  //   D. at least three Zhen trigrams (not Xun) among the eight trigrams of the date.        +2 per Zhen
  //  ONLY EXTRA POINTS, never enough alone:
  //   E. wood branches 寅 卯 辰 in the date (the branch of the line included), counted once.   +1 in all
  //  Lines of another element: no rule dictated yet — the old one stays (A: a pillar, not only the hour, carries the
  //  branch of the line; +2).
  // P = { hour, day, month, year } each { stem, branch, qi, yun, hex }. Returns the facts, e.g. ['D Zhen×3 (…)', 'E 寅 Day'],
  // with the points in .pts; an empty list when the date does not activate the line.
  var XK_TRI_QI = { Kun: 1, Xun: 2, Li: 3, Dui: 4, Gen: 6, Kan: 7, Zhen: 8, Qian: 9 };
  function motherLineDate(M, P, want) {
    var out = []; out.pts = 0;
    try {
      var K = ['hour', 'day', 'month', 'year'], N = { hour: 'Hour', day: 'Day', month: 'Month', year: 'Year' };
      if (!M || !M.lines || !want || !P || !K.every(function (k) { return P[k]; })) return out;
      var LL = M.lines.filter(function (L) { return L.rel === want; });
      if (!LL.length) return out;
      if (!LL.some(function (L) { return L.el === 'Wood'; })) {
        var hit = [];
        LL.forEach(function (L) { K.forEach(function (k) { var t = 'A ' + L.branch + ' ' + N[k]; if (P[k].branch === L.branch && hit.indexOf(t) < 0) hit.push(t); }); });
        if (hit.some(function (t) { return !/ Hour$/.test(t); })) { hit.forEach(function (t) { out.push(t); }); out.pts = 2; }
        return out;
      }
      var ok = false;
      ['qi', 'yun'].forEach(function (lv) {
        var v = K.map(function (k) { return P[k][lv]; }).sort(function (x, y) { return x - y; }).join(''), d = P.day[lv], nm = lv === 'qi' ? 'Qi' : 'Yun';
        if (v === '3388') { out.push('B Hetu wood 3-8 twice, ' + nm); out.pts += 3; ok = true; }
        else if (v === '1368' && (d === 3 || d === 8)) { out.push('B Hetu wood 3-8 + water 1-6, ' + nm + ' (Day ' + d + ')'); out.pts += 3; ok = true; }
      });
      var nj = NJ(), zhen = 0, zw = [];
      K.forEach(function (k) {
        var h = nj[P[k].hex]; if (!h) return;
        if (h.upper === 'Zhen') { zhen++; zw.push(N[k] + ' upper'); } if (h.lower === 'Zhen') { zhen++; zw.push(N[k] + ' lower'); }
        var a = XK_TRI_QI[h.upper], b = XK_TRI_QI[h.lower];
        if ((a === 3 && b === 8) || (a === 8 && b === 3)) { out.push('C hex ' + P[k].hex + ' ' + h.upper + '/' + h.lower + ' ' + N[k]); out.pts += 2; ok = true; }
      });
      if (zhen >= 3) { out.push('D Zhen×' + zhen + ' (' + zw.join(', ') + ')'); out.pts += 2 * zhen; ok = true; }
      if (!ok) { out.length = 0; out.pts = 0; return out; }
      var wb = K.filter(function (k) { return P[k].branch && '寅卯辰'.indexOf(P[k].branch) >= 0; });
      if (wb.length) { out.push('E ' + wb.map(function (k) { return P[k].branch + ' ' + N[k]; }).join(' ')); out.pts += 1; }
    } catch (e) {}
    return out;
  }
  root.XKDGHeluoDS = { comment: comment, cmtSphere: cmtSphere, cmtBox: cmtBox, cmtFixed: cmtFixed, xkVar: xkVar, xkRels: xkRels, motherLines: motherLines, motherLineDate: motherLineDate, REL_NAME: REL_NAME, motherOf: motherOf, xkMother: xkMother, xkMotherBond: xkMotherBond, xkPts: xkPts, xkCorrectHead: xkCorrectHead, aiDay: aiDay, aiYears: aiYears, notesOfDay: notesOfDay, alarmAheadHtml: alarmAheadHtml, alarmsAhead: alarmsAhead, plannerHtml: plannerHtml, xkScan: xkScan, xkSummary: xkSummary, render: render, readingHtml: readingHtml, context: context, scoreDay: scoreDay, scan: scan, PURPOSES: PURPOSES };
})(typeof window !== 'undefined' ? window : globalThis);
