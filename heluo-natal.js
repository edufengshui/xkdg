// He Luo Li Shu — natal reading with analysis (part A, Edu 11/11/2026).
// Order: Profile → Structure (XT/HT) → Six relations on the person → Luck and voids → Life cycles (drawing, text,
// time judgement, score) → Synthesis → Now (annual, monthly, today with primary and secondary text).
// Rules: claude/hlls-regole-lettura-wealth.md (person = element of the trigram of the line; relations on the person;
// Wealth searched in cycle line, other trigram, Hu, hidden, year branches, Output 食傷生財), claude/hlls-luck-cascata.md,
// time rules of 11/11 (三會, void filled by the same branch), Luck and Qi flow of 12/11 (hlls-luck-flusso.md). Needs XKDGHeluo, HeluoNaJia, XKDGHeluoDSCore, XKDG_HELUO_SCORES.
// Interface in English (Edu 10/11). Cycle-line time is judged on the birth pillars (year, month, day) — the "natal
// time" — and the years of the cycle that activate or clash the line are listed.
(function (root) {
  'use strict';
  function H() { return root.XKDGHeluo; }
  function NJ() { return root.HeluoNaJia; }
  function DS() { return root.XKDGHeluoDSCore; }
  function SC() { return root.XKDG_HELUO_SCORES; }
  function TX() { return root.XKDG_HELUO_TEXTS || null; }

  var BR = '子丑寅卯辰巳午未申酉戌亥';
  var TRI_EL = { Qian: 'Metal', Dui: 'Metal', Li: 'Fire', Zhen: 'Wood', Xun: 'Wood', Kan: 'Water', Gen: 'Earth', Kun: 'Earth' };
  var BR_EL = { 子: 'Water', 丑: 'Earth', 寅: 'Wood', 卯: 'Wood', 辰: 'Earth', 巳: 'Fire', 午: 'Fire', 未: 'Earth', 申: 'Metal', 酉: 'Metal', 戌: 'Earth', 亥: 'Water' };
  var BR_TRI = ['Kan', 'Gen', 'Gen', 'Zhen', 'Xun', 'Xun', 'Li', 'Kun', 'Kun', 'Dui', 'Qian', 'Qian'];
  var GEN = { Wood: 'Fire', Fire: 'Earth', Earth: 'Metal', Metal: 'Water', Water: 'Wood' };
  var CTRL = { Wood: 'Earth', Earth: 'Water', Water: 'Fire', Fire: 'Metal', Metal: 'Wood' };
  var LIUHE = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  var REL = { P: 'Parent', W: 'Wealth', G: 'Ghost', C: 'Children', B: 'Brothers' };
  var REL_ORDER = ['W', 'C', 'P', 'G', 'B'];
  var MEANING = {
    W: 'harvest, accumulated wealth, for a man also the partner',
    C: 'output: creating, products, teaching, giving; it generates Wealth (食傷生財)',
    P: 'support, documents, contracts, study, property',
    G: 'pressure, attacks, illness; also office, authority and public role',
    B: 'partners, peers, associates; also competitors who take the Wealth (比劫奪財)'
  };
  function clash(b) { return BR[(BR.indexOf(b) + 6) % 12]; }
  function brTri(b) { return BR_TRI[BR.indexOf(b)]; }
  function yearBranch(y) { return BR[((y - 4) % 12 + 12) % 12]; }
  function cap(k) { return k.charAt(0).toUpperCase() + k.slice(1); }
  function rel(me, el) { return DS().rel(me, el); }

  // places of each relation inside a native hexagram, for the person `me`
  function relPlaces(hx, hu, me) {
    var out = { W: [], C: [], P: [], G: [], B: [] }, d = NJ()[hx.n];
    out[rel(me, TRI_EL[hx.upper])].push('upper trigram ' + hx.upper);
    out[rel(me, TRI_EL[hx.lower])].push('lower trigram ' + hx.lower);
    out[rel(me, TRI_EL[hu.upper])].push('upper Hu ' + hu.upper + ' (lines 3–5)');
    out[rel(me, TRI_EL[hu.lower])].push('lower Hu ' + hu.lower + ' (lines 2–4)');
    d.lines.forEach(function (L, i) {
      out[rel(me, L.el)].push('line ' + (i + 1) + ' ' + L.branch);
      if (L.fushen) out[rel(me, L.fushen.el)].push('hidden ' + L.fushen.branch + ' under line ' + (i + 1));
    });
    return out;
  }

  // ── Analysis ──────────────────────────────────────────────────────────────
  // R = XKDGHeluo.fromPillars(Pn, male); Pn = birth pillars (XKDGSolarTime)
  function analyze(R, Pn, male) {
    var ds = DS(), xt = R.xianTian, ht = R.houTian && R.houTian.hex, y0 = R.input.o.year;
    var mb = Pn.month[1], T = { y: R.input.heluoYearPillar ? R.input.heluoYearPillar[1] : Pn.year[1], m: mb, d: Pn.day[1] };
    var NV = ds.natalVoids(Pn), dayV = NV.all, yearV = [], natVoids = NV.list;   // Edu, 11/11/2026: from the DAY pillar only; an adjacent clash in the bazi releases the void
    var A = { R: R, Pn: Pn, male: !!male, y0: y0, T: T, natives: [], voids: null, luck: [], cycles: [], synth: [], warn: [] };

    // 1 · Profile and 3 · relations per native (one person per element of the native)
    [['XT', 'Xian Tian', xt, R.huXT, R.cyclesXT], ['HT', 'Hou Tian', ht, R.huHT, R.cyclesHT]].forEach(function (g) {
      var hx = g[2]; if (!hx) return;
      var one = TRI_EL[hx.upper] === TRI_EL[hx.lower], persons = one ? [TRI_EL[hx.upper]] : [TRI_EL[hx.lower], TRI_EL[hx.upper]];
      var cy = g[4], N = {
        key: g[0], name: g[1], hx: hx, hu: g[3], cycles: cy, one: one, from: cy[0].from, to: cy[cy.length - 1].to,
        movingLine: g[0] === 'XT' ? R.moving.line : R.houTian.line,
        position: g[0] === 'XT' ? R.positionXT : R.positionHT, support: g[0] === 'XT' ? R.supportXT : R.supportHT,
        prevailing: g[0] === 'XT' ? R.prevailingXT : R.prevailingHT,
        persons: persons.map(function (me, i) {
          var tri = one ? null : (i === 0 ? hx.lower : hx.upper);
          var ages = cy.filter(function (c) { return one || (i === 0 ? c.line <= 3 : c.line >= 4); }).map(function (c) { return [c.from, c.to]; });
          return { me: me, tri: tri, ages: ages, timely: ds.timely(me, mb), wang: ds.wang(me, mb), places: relPlaces(hx, g[3], me) };
        })
      };
      A.natives.push(N);
    });

    // 4 · voids (Edu, 12/11): every void not released by the adjacent clash is void; easy = timely in the birth month (easy to leave)
    function vInfo(b) { var out = NV.out.indexOf(b) >= 0; return { b: b, el: BR_EL[b], out: out, true_: !out, easy: !out && ds.timely(BR_EL[b], mb) }; }
    A.voids = { day: dayV.map(vInfo), year: yearV.map(vInfo), all: natVoids };
    A.voidLines = [];
    A.natives.forEach(function (N) { NJ()[N.hx.n].lines.forEach(function (L, i) {
      if (natVoids.indexOf(L.branch) >= 0) A.voidLines.push(N.key + ' ' + N.hx.n + ' line ' + (i + 1) + ' ' + L.branch);
      if (L.fushen && natVoids.indexOf(L.fushen.branch) >= 0) A.voidLines.push(N.key + ' ' + N.hx.n + ' hidden ' + L.fushen.branch + ' under line ' + (i + 1));
    }); });

    // 4 · the three Luck
    var prof = ds.profile(R, Pn, male), natT = [xt.upper, xt.lower, R.huXT.upper, R.huXT.lower].concat(ht ? [ht.upper, ht.lower, R.huHT.upper, R.huHT.lower] : []);
    ['heaven', 'earth', 'fame'].forEach(function (k) {
      var K = prof.K[k], t = R.luck[k];
      // Edu 10/11: no opposites carried by branches (a branch acts with its own element on the person)
      var lines = []; A.natives.forEach(function (N) { NJ()[N.hx.n].lines.forEach(function (L, i) {
        if (brTri(L.branch) === t) lines.push(N.key + ' l' + (i + 1) + ' ' + L.branch);
      }); });
      A.luck.push({ k: k, t: t, el: TRI_EL[t], op: R.luck.opposite[k], inNat: K.inNat, opNat: K.opNat, tkCn: K.tkCn, tk: K.tk, yt: K.yt, vuoto: K.vuoto, m: K.m, lines: lines,
        branches: BR.split('').filter(function (b) { return brTri(b) === t; }) });
    });

    // 5 · life cycles
    var _rows = ds.cycleRows(R);
    _rows.forEach(function (x, xi) {
      var hx = x.hx, line = x.c.line, L = x.L, me = x.me, N = A.natives.filter(function (n) { return n.key === x.phase; })[0];
      var tm = ds.tempo(L.branch, T, { list: natVoids, mb: mb, birth: true }, null);
      var isVoid = tm.note.indexOf('空 void') >= 0, voidEasy = isVoid && ds.timely(L.el, mb);
      var s = SC() && SC()[hx.n] ? SC()[hx.n].l[line] : 0, V = Math.sign(tm.t), txt = Math.max(-2, Math.min(2, s + V));
      // years of the cycle that activate (same branch, 六合) or clash the line
      var act = [], com = [], hit = [];
      for (var y = x.y1; y <= x.y2; y++) { var yb = yearBranch(y), age = y - y0 + 1;
        if (yb === L.branch) act.push(y + ' (' + age + ')'); else if (LIUHE[L.branch] === yb) com.push(y + ' (' + age + ')'); else if (clash(L.branch) === yb) hit.push(y + ' (' + age + ')'); }
      // relations present in the cycle (line, other trigram, Hu that holds the line, hidden)
      // Qi flow (Edu 12/11): the Hu is a side branch of the cycle hexagram; a Hu trigram is strengthened (×1.5) if the
      // trigram in the same place of the hexagram generates it or is the same element, weakened (×0.5) if it controls it
      var huN = N.hu, huF = { lower: ds.flowEl(TRI_EL[hx.lower], TRI_EL[huN.lower]), upper: ds.flowEl(TRI_EL[hx.upper], TRI_EL[huN.upper]) };
      function wt(t) { return /^hidden/.test(t) ? 0.5 : /Hu/.test(t) ? huF[/^lower/.test(t) ? 'lower' : 'upper'] : 2; }
      var has = { W: 0, C: 0, P: 0, G: 0, B: 0 }, srcRel = x.src.map(function (o) { return o.k; });
      has[x.r] += 2; srcRel.forEach(function (k, i) { has[k] += wt(x.src[i].t); });
      // Wealth score of the cycle (weights of this prototype, to be tested)
      var w = 0, why = [];
      x.src.forEach(function (o) { if (o.k !== 'W') return; var v = wt(o.t); w += v; why.push(o.t.split(' = ')[0].replace(' is Wealth (rule 3.0)', '') + ' W +' + v + (/Hu/.test(o.t) && v !== 1 ? (v > 1 ? ' (strengthened by the hexagram)' : ' (weakened by the hexagram)') : '')); });
      if (!has.W && has.C && x.r !== 'G') { w += 0.5; why.push('Output that generates Wealth +0.5'); }
      if (x.r === 'G') { w -= 1.5; why.push('line Ghost −1.5'); }
      else if (has.G) { w -= 0.5; why.push('Ghost in the cycle −0.5'); }
      if (x.r === 'B' && has.W) { w -= 0.5; why.push('Brothers on the line take the Wealth −0.5'); }
      var tv = tm.t > 0 ? 0.5 : tm.t < 0 ? -0.5 : 0; if (tv) { w += tv; why.push('natal time ' + (tv > 0 ? '+' : '−') + Math.abs(tv)); }
      // Luck (Edu 10/11 and 12/11): the line branch can carry a Luck (+), never its opposite; a void Luck adds nothing
      // (at birth nothing brings it out), but its opposite still takes away; the trigrams of the period hexagram and of its
      // Hu (lines 2–5 only, with the Qi flow of the Luck from the hexagram) count 0.25 each: Luck +, opposite −
      var lkT = [];
      A.luck.forEach(function (Lk) {
        if (brTri(L.branch) === Lk.t) { if (Lk.vuoto) why.push(cap(Lk.k) + ' Luck on the line, but void: 0'); else { w += 0.5; why.push(cap(Lk.k) + ' Luck on the line +0.5'); } }
        var rowT = [[hx, [1, 1], 'period ' + hx.n]];
        if (line >= 2 && line <= 5) rowT.push([huN, ds.flowMul([hx.upper, hx.lower], [huN.upper, huN.lower]), 'Hu ' + huN.n]);
        rowT.forEach(function (r) { [r[0].upper, r[0].lower].forEach(function (t, i) {
          var f = r[1][i], v = 0.25 * f, fa = f > 1 ? ' ↑' : f < 1 ? ' ↓' : '';
          if (t === Lk.t) { if (Lk.vuoto) why.push(cap(Lk.k) + ' Luck ' + t + ' in ' + r[2] + ', void: 0'); else { w += v; lkT.push('+' + cap(Lk.k) + ' (' + r[2] + ')'); why.push(cap(Lk.k) + ' Luck ' + t + ' in ' + r[2] + fa + ' +' + v); } }
          // Edu 12/11 evening (his Dui = 酉): an opposite whose branches are natal voids takes nothing away (at birth it stays void)
          if (t === Lk.op) { if (ds.triVoid && ds.triVoid(t, { list: natVoids, birth: true })) why.push('opposite of the ' + cap(Lk.k) + ' Luck ' + t + ' in ' + r[2] + ', void: 0');
            else { w -= v; lkT.push('−' + cap(Lk.k) + ' (' + r[2] + ')'); why.push('opposite of the ' + cap(Lk.k) + ' Luck ' + t + ' in ' + r[2] + fa + ' −' + v); } }
        }); });
      });
      // Edu 18/11/2026: the lines next to the line of the cycle count (a Parent next to a Ghost drains it), and so does the
      // line the person comes from, above all if adjacent; the real jump is the passage XT → HT, more so into a different trigram
      var adj = [], prev = null, soft = '', triJump = '', infl = [], corr = null;
      // Edu 23/11/2026: the corresponding line (1–4, 2–5, 3–6) of the same hexagram, lived or not. Yin with yang = it answers
      // and supports; the KIND of support is the relation that line has for the person of this period (texts in corrText).
      try { var cn = line <= 3 ? line + 3 : line - 3, Lc = NJ()[hx.n].lines[cn - 1], ccy = N.cycles.filter(function (q) { return q.line === cn; })[0];
        corr = { line: cn, branch: Lc.branch, el: Lc.el, r: rel(me, Lc.el), yy: !!hx.lines[cn - 1] !== !!hx.lines[line - 1], flow: rel(L.el, Lc.el),
          from: ccy && ccy.from, to: ccy && ccy.to, isVoid: (natVoids || []).indexOf(Lc.branch) >= 0,
          txt: SC() && SC()[hx.n] ? SC()[hx.n].l[cn] : 0,   // the text of the corresponding line says how good the support is (Edu 23/11)
          okHere: (line % 2 === 1) === !!hx.lines[line - 1], okThere: (cn % 2 === 1) === !!hx.lines[cn - 1] }; } catch (e) {}   // proper place: yang on 1, 3, 5, yin on 2, 4, 6
      try {
        [line - 1, line + 1].forEach(function (n) { if (n < 1 || n > 6) return;
          var La = NJ()[hx.n].lines[n - 1], cc = N.cycles.filter(function (q) { return q.line === n; })[0];
          adj.push({ line: n, branch: La.branch, r: rel(me, La.el), from: cc && cc.from, to: cc && cc.to, lived: !!cc && cc.to < x.c.from }); });
        var pv = xi > 0 ? _rows[xi - 1] : null;
        if (pv) { var triOf = function (q) { return q.c.line <= 3 ? q.hx.lower : q.hx.upper; };
          prev = { phase: pv.phase, hexN: pv.hx.n, line: pv.c.line, branch: pv.L.branch, el: pv.L.el, r: pv.r, from: pv.c.from, to: pv.c.to,
            adjacent: pv.phase === x.phase && Math.abs(pv.c.line - line) === 1, flow: rel(L.el, pv.L.el),
            jump: pv.phase !== x.phase, triFrom: triOf(pv), triTo: triOf(x), meFrom: pv.me }; }
        // Edu 18/11/2026 (2): jumps between trigrams inside the hexagram (3→4 gradual, 6→1 very marked); other lines already
        // lived that still influence: adjacent ones (the strongest), the corresponding line 1–4 / 2–5 / 3–6 (yin with yang the
        // most effective, then not yin–yang), and a non-adjacent line that generates this one or is generated by it
        if (pv && pv.phase === x.phase) triJump = pv.c.line === 3 && line === 4 ? 'soft' : pv.c.line === 6 && line === 1 ? 'strong' : '';
        for (var qi = 0; qi < xi - 1; qi++) { var q = _rows[qi]; if (q.phase !== x.phase) continue;
          var dl = Math.abs(q.c.line - line), fl = rel(L.el, q.L.el), kind = dl === 1 ? 'adj' : dl === 3 ? (!!q.c.yang !== !!x.c.yang ? 'yy' : 'pair') : (fl === 'P' || fl === 'C') ? 'gen' : '';
          if (kind) infl.push({ line: q.c.line, branch: q.L.branch, r: q.r, from: q.c.from, to: q.c.to, kind: kind, flow: fl }); }
        var ORD = { adj: 0, yy: 1, pair: 2, gen: 3 }; infl.sort(function (a, b) { return ORD[a.kind] - ORD[b.kind]; });
        if (x.r === 'G') { var sf = adj.filter(function (a) { return a.lived && (a.r === 'P' || a.r === 'C'); }); // only lines already lived: Edu has given no rule yet for lines of the future
          if (sf.length) soft = sf.map(function (a) { return 'the ' + REL[a.r] + ' line next to it (line ' + a.line + ' ' + a.branch + (a.from ? ', age ' + a.from + '–' + a.to + (a.lived ? ', already lived' : '') : '') + ') '
            + (a.r === 'P' ? 'drains the Ghost' : 'keeps the Ghost in check'); }).join('; ') + ': the pressure is softened'; }
      } catch (e) {}
      var flags = [];
      if (has.W && has.G >= 2) flags.push('Wealth and Ghost together: Wealth feeds the Ghost (財生殺), watch health and pressure');
      if (x.r === 'G' && !has.C && !soft) flags.push('Ghost on the line with no Output to control it (食神制殺 missing)');
      if (isVoid) flags.push(voidEasy ? 'line void at birth, but in season: easy to leave — with the same branch, a timely clash or when it moves' + (act.concat(hit).length ? ' (' + act.concat(hit).sort().join(', ') + ')' : '')
        : 'line void at birth and out of season: hard to leave — it needs a year and a month that put ' + L.el + ' in season, then the same branch, a clash or a moving line');
      var rs = { W: has.W, C: has.C, P: has.P, G: has.G, B: has.B }; rs[x.r] += tv;
      A.cycles.push({ phase: x.phase, N: N, hx: hx, c: x.c, line: line, L: L, me: me, r: x.r, src: x.src, luck: x.luck, y1: x.y1, y2: x.y2,
        tm: tm, isVoid: isVoid, voidEasy: voidEasy, s: s, V: V, txt: txt, lkT: lkT, huF: huF, act: act, com: com, hit: hit, has: has, score: Math.round(w * 100) / 100, rs: rs, why: why, flags: flags, adj: adj, prev: prev, soft: soft, triJump: triJump, infl: infl, corr: corr,
        crossTri: !N.one && (line === 3 || line === 4), isStart: line === N.movingLine && x.c.from === N.from });
    });

    // Legacy from a peer (Edu 13/11/2026, case of Thao: XT 32 l2 亥 Parent with 寅 Brothers hidden, HT 61 l3 丑 Parent with 申
    // Brothers hidden; a will in her favour signed on 22/9/2026 by an elderly client): a Parent line with Brothers hidden under it
    // (or Brothers with Parent hidden), in a native that also has a Ghost line (the Ghost feeds the Parent = the document).
    // Rare: only 26, 28, 32, 41, 44, 46, 48 and 61 have it. Reading only.
    A.legacy = [];
    A.natives.forEach(function (N) {
      var x = NJ()[N.hx.n]; if (!x) return;
      var pr = function (i) { return TRI_EL[i < 3 ? N.hx.lower : N.hx.upper]; };
      var hasG = x.lines.some(function (M, j) { return rel(pr(j), M.el) === 'G'; });
      x.lines.forEach(function (L, i) {
        if (!L.fushen || !hasG) return; var a = rel(pr(i), L.el), b = rel(pr(i), L.fushen.el);
        if ((a === 'P' && b === 'B') || (a === 'B' && b === 'P')) {
          var c = (N.cycles || []).filter(function (cc) { return cc.line === i + 1; })[0];
          A.legacy.push({ key: N.key, n: N.hx.n, line: i + 1, b: L.branch, r: a, hb: L.fushen.branch, hr: b, ages: c ? [c.from, c.to] : null, y: c ? [A.y0 + c.from - 1, A.y0 + c.to - 1] : null });
        }
      });
    });
    synthesis(A);
    return A;
  }

  // ── Synthesis in plain words (Edu 11/11: colloquial, not technical) ──────────
  function ageStr(a) { return a[0] + '–' + a[1]; }
  var RELW = { W: 'money (Wealth)', C: 'creating and teaching (Children)', P: 'support and documents (Parent)', G: 'pressure (Ghost)', B: 'partners and rivals (Brothers)' };
  function per(c) { return 'age ' + c.c.from + '–' + c.c.to + ' (' + c.y1 + '–' + c.y2 + ')'; }
  function synthesis(A) {
    var S = A.synth, he = A.male ? 'he' : 'she', He = A.male ? 'He' : 'She', his = A.male ? 'his' : 'her';
    var who = A.natives.map(function (N, i) {
      var when = i === 0 ? 'Up to age ' + N.to : 'From age ' + N.from;
      return N.one ? when + ' ' + he + ' is ' + N.persons[0].me
        : when + ' ' + he + ' changes with the line: ' + N.persons.map(function (p) { return p.me + ' at age ' + p.ages.map(ageStr).join(', '); }).join('; ');
    });
    // no repetition (Edu, 11/11/2026): same single element in both charts → one sentence
    var same = A.natives.length > 1 && A.natives.every(function (N) { return N.one && N.persons[0].me === A.natives[0].persons[0].me; });
    S.push(['Who', same ? He + ' is ' + A.natives[0].persons[0].me + ' for the whole life, in both charts.' : who.join('. ') + '.']);
    var p0 = A.natives[0].persons;
    S.push(['Strength', p0.map(function (p) { return p.me + (p.wang ? ' is at its strongest in ' + his + ' birth month' : p.timely ? ' is in good shape in ' + his + ' birth month' : ' is weak in ' + his + ' birth month'); }).join('; ') + '. '
      + (p0.some(function (p) { return !p.timely; }) ? He + ' needs support and allies first, then money: too much money too early wears ' + (A.male ? 'him' : 'her') + ' out.' : He + ' is solid and can carry money and responsibility.')]);
    var wl = [];
    A.natives.forEach(function (N) { N.persons.forEach(function (p) {
      var pl = p.places.W; wl.push((N.key === 'XT' ? 'first chart' : 'second chart') + (N.one ? '' : ' (as ' + p.me + ')') + ': ' + (pl.length ? pl.join(', ') : 'nowhere') + ' — money is ' + CTRL[p.me] + ' for ' + (A.male ? 'him' : 'her'));
    }); });
    S.push(['Where the money is', wl.join('; ') + '.']);
    if (A.legacy && A.legacy.length) S.push(['Legacy from a peer', A.legacy.map(function (g) {
      return (g.key === 'XT' ? 'first chart' : 'second chart') + ' ' + g.n + ' line ' + g.line + ': ' + g.b + ' ' + REL[g.r] + ' with ' + g.hb + ' ' + REL[g.hr] + ' hidden'
        + (g.ages ? ' (its cycle: age ' + g.ages[0] + '–' + g.ages[1] + ', ' + g.y[0] + '–' + g.y[1] + ')' : ''); }).join('; ')
      + '. An elder and a peer in the same place, with a Ghost that feeds the Parent: ' + he + ' can receive a legacy, a donation or a document in ' + his + ' favour from a person close to ' + (A.male ? 'him' : 'her') + ' but not a relative (a client, a friend, a teacher). It shows in the days when a Ghost of the month feeds a Parent of the day.']);
    var srt = A.cycles.slice().sort(function (a, b) { return b.score - a.score; });
    var top = srt.filter(function (c) { return c.has.W >= 1 && c.score > 0; }).slice(0, 3);
    S.push(['Best years for money', top.length ? top.map(function (c) { return per(c) + ', line ' + c.L.branch + ' ' + REL[c.r]; }).join('; ') + '.'
      : 'no period brings money by itself: it comes year by year, in the years ' + BR.split('').filter(function (b) { return BR_EL[b] === CTRL[p0[0].me]; }).join('') + ', or from what ' + he + ' creates.']);
    var low = srt.slice().reverse().filter(function (c) { return c.score < 0; }).slice(0, 3);
    if (low.length) S.push(['Hardest years', low.map(function (c) { return per(c) + ', line ' + c.L.branch + ' ' + REL[c.r]; }).join('; ') + '.']);
    var risk = A.cycles.filter(function (c) { return c.flags.length; }).map(function (c) { return per(c) + ': ' + c.flags.join('; '); });
    if (risk.length) S.push(['Be careful', risk.join('. ') + '.']);
    S.push(['Luck', A.luck.map(function (L) {
      if (L.vuoto) return cap(L.k) + ' Luck is ' + L.t + ' (' + L.el + '), but it is empty at birth: it adds nothing until a year, a month or a day with ' + BR.split('').filter(function (b) { return brTri(b) === ({ Kan: 'Li', Li: 'Kan', Gen: 'Kun', Kun: 'Gen', Zhen: 'Dui', Dui: 'Zhen', Xun: 'Qian', Qian: 'Xun' })[L.t]; }).join('') + ' wakes it up'
        + ', while its opposite ' + L.op + ' still takes away' + (L.opNat ? ' — and ' + L.op + ' is in ' + his + ' charts' : '');
      return cap(L.k) + ' Luck is ' + L.t + ' (' + L.el + '): ' + (L.inNat ? 'it is in ' + his + ' charts, so the periods that touch it are blessed' : 'not in ' + his + ' charts, it comes from outside, in the years, months and days ' + L.branches.join(''))
        + (L.opNat ? '; its opposite ' + L.op + ' is in ' + his + ' charts and can spoil it' : '');
    }).join('. ') + '.']);
    var vv = A.voids.day.concat(A.voids.year).filter(function (v) { return v.true_; }).map(function (v) { return v.b; });
    S.push(['Empty branches', 'At birth ' + A.voids.day.map(function (v) { return v.b; }).join('') + ' (from the day pillar) are empty. '
      + (A.voids.day.some(function (v) { return v.out; }) ? A.voids.day.filter(function (v) { return v.out; }).map(function (v) { return v.b; }).join('') + ' comes out of the void: in the bazi it stands next to the branch that clashes it. ' : '')
      + (vv.length ? 'Still empty: ' + A.voids.day.filter(function (v) { return v.true_; }).map(function (v) { return v.b + (v.easy ? ' (in season at birth: easy to leave, with the same branch, a timely clash or a moving line)' : ' (out of season at birth: hard to leave, it needs a year and a month in its season)'); }).join('; ') + '.' : 'None is still empty.')
      + (A.voidLines.length ? ' Lines touched: ' + A.voidLines.join(', ') + '.' : '')]);
  }

  // ── HTML ─────────────────────────────────────────────────────────────────
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  var RC = { W: '#2e7d32', C: '#1565c0', P: '#6a1b9a', G: '#c62828', B: '#795548' };
  var S_ = 'font-size:12px;color:#333;line-height:1.55;';
  function hd(t) { return '<div style="font-size:13px;font-weight:700;color:#4527a0;margin:14px 0 4px;border-bottom:1px solid #d1c4e9;">' + t + '</div>'; }
  function p(t) { return '<div style="' + S_ + 'margin:3px 0;">' + t + '</div>'; }
  function relTag(r) { return '<b style="color:' + RC[r] + ';">' + r + '</b>'; }
  function relFull(r) { return '<b style="color:' + RC[r] + ';">' + REL[r] + '</b>'; }
  function hexName(n) { var u = H().ui; return (u && u.hexName && u.hexName(n)) || ''; }
  function draw(hx, ln, cy, me) { var u = H().ui; return u && u.cycleHexSvg ? u.cycleHexSvg(hx, ln, cy, me) : ''; }
  function card(title, svg) { return '<div style="border:1px solid #d1c4e9;border-radius:8px;padding:6px;flex:1 1 220px;min-width:0;max-width:340px;"><div style="font-size:12px;font-weight:600;color:#4527a0;text-align:center;">' + title + '</div>' + svg + '</div>'; }
  function lineTxt(n, l, withReading) {
    var t = TX() && TX()[n], L = t && t.lines && t.lines[l]; if (!L) return '';
    return '<div style="' + S_ + 'margin:3px 0;"><i>“' + esc(L.statement) + '”</i></div>' + (withReading && L.reading ? '<div style="' + S_ + 'color:#555;">' + esc(typeof withReading === 'string' && H().ui && H().ui.timeReading ? H().ui.timeReading(L.reading, withReading) : L.reading) + '</div>' : '');
  }
  var TIMEW = { '-2': 'read the text on its dark side', '-1': 'read the text more on its difficult side', '0': 'the text can go either way', '1': 'read the text more on its bright side', '2': 'read the text on its bright side' };
  var WHO_ = { Y: 'year', M: 'month', D: 'day' };
  // time notes in plain words
  function plain(notes, ref, T) {
    ref = ref || 'birth'; var TB = T ? { Y: T.y, M: T.m, D: T.d } : {};
    return notes.map(function (n) {
      var m;
      if (n === 'timely') return 'in season';
      if ((m = n.match(/^same (\w)/))) return 'same branch as the ' + ref + ' ' + WHO_[m[1]] + ' (reinforced)';
      if ((m = n.match(/^六合 (\w)/))) return 'bonds with the ' + ref + ' ' + WHO_[m[1]];
      if ((m = n.match(/^三合 (\w)/))) return 'gets on well with the ' + ref + ' ' + WHO_[m[1]];
      if ((m = n.match(/^冲 (\w) \(excites\)/))) return 'clashed by the ' + ref + ' ' + WHO_[m[1]] + ', but too strong to break: it gets fired up';
      if ((m = n.match(/^冲 (\w)/))) return 'clashed by the ' + ref + ' ' + WHO_[m[1]];
      if ((m = n.match(/^剋 (\w) by the purpose/))) return 'kept in check by the ' + ref + ' ' + WHO_[m[1]] + ' (no harm for this purpose)';
      if ((m = n.match(/^剋 (\w)/))) return 'kept in check by the ' + (TB[m[1]] ? BR_EL[TB[m[1]]] + ' of the ' : '') + ref + ' ' + WHO_[m[1]] + (TB[m[1]] ? ' (' + TB[m[1]] + ')' : '');
      if (n === '空 void') return 'empty (void)';
      if ((m = n.match(/^void out \((.*)\)$/))) return 'empty, but out of the void now (' + m[1] + ')';
      if (n === 'void easy to leave (timely at birth)') return 'easy to leave (in season at birth)';
      if (n === 'void hard to leave (untimely at birth)') return 'hard to leave (out of season at birth)';
      if ((m = n.match(/^三會 (\w+)/))) return 'joins a full ' + m[1] + ' season group: very strong';
      return n;
    }).join(', ');
  }
  function flagPlain(f) {
    if (/財生殺/.test(f)) return 'money and pressure come together: money can bring stress and health problems';
    if (/食神制殺/.test(f)) return 'nothing around this line softens the pressure (no Children/Output to tame the Ghost): it is felt in full';
    if (/void/.test(f)) return 'this ' + f.replace(/^line void at birth/, 'line is empty at birth');
    return f;
  }
  // what surrounds the line of a cycle, in plain words
  function around(c) {
    var t = [], hx = c.hx, me = c.me, hu = c.N.hu;
    if (!c.N.one) { var o = c.line <= 3 ? hx.upper : hx.lower, r = rel(me, TRI_EL[o]); t.push((c.line <= 3 ? 'above it ' : 'below it ') + o + ' = ' + REL[r]); }
    if (c.line >= 2 && c.line <= 4) t.push('inner trigram ' + hu.lower + ' = ' + REL[rel(me, TRI_EL[hu.lower])]);
    if (c.line >= 3 && c.line <= 5) t.push('inner trigram ' + hu.upper + ' = ' + REL[rel(me, TRI_EL[hu.upper])]);
    if (c.L.fushen) t.push('hidden ' + c.L.fushen.branch + ' = ' + REL[rel(me, c.L.fushen.el)]);
    return t;
  }

  // Life theme of a relation, for the starting line (Edu 11/11: Gates XT l6 戌 Parent = a life of study)
  var THEME = { P: 'learning, books, support and documents', C: 'creating, teaching and giving', W: 'earning and owning', G: 'pressure, duty and authority', B: 'partners, friends and competition' };
  // Which side of the line text to read (Edu 11/11): the time decides. A warning text on a line that is strong at
  // birth (e.g. same branch as the birth month) shows its good side; a positive text on a weak line shows its shadow.
  function side(s, t) {
    var tone = s < 0 ? 'The text is a warning' : s > 0 ? 'The text is positive' : 'The text is neutral';
    if (t > 0) return tone + (s < 0 ? ', but the line is strong, so its good side comes out.' : ' and the line is strong: read it at its best.');
    if (t < 0) return tone + (s > 0 ? ', but the line is weak, so its promise is only half kept.' : ' and the line is weak: its difficult side comes out.');
    return tone + ' and the time neither helps nor hurts: read it as it is.';
  }
  // Life stage of a period (Edu 11/11: adapt the reading to the age) and how each relation plays out in it
  // Edu 11/11 (age 10–18: "talking of authority at 10 is too much"): a separate stage for the teens
  function stage(c) { var m = (c.c.from + c.c.to) / 2; return m <= 12 ? 'child' : m <= 18 ? 'teen' : m <= 30 ? 'young' : m <= 60 ? 'adult' : 'old'; }
  var STAGE_NAME = { child: 'childhood', teen: 'school years', young: 'youth', adult: 'adult life', old: 'later life' };
  var STAGE_REL = {
    P: { child: 'family, school and books: it shapes how {he} learns', teen: 'school, teachers and the books that shape {him}', young: 'studies, teachers, diplomas and the first important papers', adult: 'contracts, documents, property and the people who back {him}', old: 'home, care and passing on what {he} knows' },
    C: { child: 'play, curiosity and creativity', teen: 'hobbies, talents and the first things {he} makes', young: 'first creations, projects and the wish to express {himself}', adult: 'products, ideas, teaching and what {he} gives to others', old: 'children, students and what {he} leaves behind' },
    W: { child: 'what the family has and how {he} learns the value of things', teen: 'the family\'s situation, pocket money and first small jobs', young: 'first earnings and first partner', adult: 'money, business and the partner', old: 'savings, inheritance and comfort' },
    G: { child: 'difficulties at home, strict rules and health', teen: 'big changes at home and at school, being moved from one place to another, and growing up fast', young: 'exams, bosses, pressure and duties', adult: 'authority, rivals, legal matters and stress, but also rank and power', old: 'health and the weight of responsibilities' },
    B: { child: 'brothers, sisters and friends', teen: 'friends, classmates, brothers and sisters', young: 'friends, classmates and first partners in projects', adult: 'partners, associates and competitors', old: 'old friends and sharing what {he} has' }
  };
  function pron(t, male) {
    var m = male ? { he: 'he', He: 'He', his: 'his', His: 'His', him: 'him', himself: 'himself' } : { he: 'she', He: 'She', his: 'her', His: 'Her', him: 'her', himself: 'herself' };
    return t.replace(/\{(\w+)\}/g, function (x, k) { return m[k] || x; });
  }
  function meaning(A, c) {
    var RD = root.XKDG_HELUO_READINGS, r = RD && RD[c.hx.n] && RD[c.hx.n][c.line], st = stage(c), out = '';
    if (r) {
      var good = c.tm.t > 0 || DS().timely(c.L.el, A.T.m), t = pron(good ? r.strong : r.weak, A.male);
      out += esc(t) + ' ';
    }
    out += 'At this age it shows in ' + esc(pron(STAGE_REL[c.r][st], A.male)) + '.';
    return p(out);
  }

  // Plain verdict (Edu 11/11: "his creativity, though vital, is taking its first steps"): the subject is the relation,
  // the state comes from season (vitality) and from what the birth branches do to the line.
  var SUBJ = { P: '{his} studies and the support around {him} (Parent)', C: '{his} creativity (Children)', W: '{his} money (Wealth)', G: 'pressure and authority in {his} life (Ghost)', B: '{his} friends and partners (Brothers)' };
  function state(A, c) {
    var alive = DS().timely(c.L.el, A.T.m), t = c.tm.t, early = stage(c) === 'child' || stage(c) === 'teen' || stage(c) === 'young';
    if (c.isVoid) return c.voidEasy ? 'is there, but empty for now: it wakes up easily' : 'is there, but empty: it wakes up only in some years';
    if (alive && t > 0) return 'is strong and shows clearly';
    if (alive) return early ? 'is full of life but is only taking its first steps' : 'is full of life but grows slowly, held in by others';
    if (t > 0) return 'is not strong alone, but gets help from around ' + (A.male ? 'him' : 'her');
    return 'struggles and needs care';
  }
  // Edu 11/11: the birth gives the verdict of the period; the years of the cycle that touch the line are its peaks and dips.
  // Edu 11/11: every year is a link that opens its annual hexagram and moved line (xkdgHLYearPop in heluo-lishu.js)
  function yl(a) { return a.map(function (x) { var m = x.match(/^(\d+) \((\d+)\)/); return m ? '<a onclick="xkdgHLYearPop(' + m[1] + ')" style="color:#4527a0;text-decoration:underline;cursor:pointer;">' + m[1] + '</a> (age ' + m[2] + ')' : esc(x); }).join(', '); }
  // Edu 18/11/2026: just «Years» and the list of ALL the years of the period, each one a link to its annual hexagram;
  // no comments ("shows most", "sudden turns, for better or worse"). The years that touch the line stay in bold.
  function years(c) {
    if (!(c.y1 > 0) || !(c.y2 >= c.y1) || c.y2 - c.y1 > 20) return '';
    var mark = {}; c.act.concat(c.com, c.hit).forEach(function (x) { var m = String(x).match(/^(\d+)/); if (m) mark[m[1]] = 1; });
    var out = [];
    for (var y = c.y1; y <= c.y2; y++) out.push('<a onclick="xkdgHLYearPop(' + y + ')" style="color:#4527a0;text-decoration:underline;cursor:pointer;' + (mark[y] ? 'font-weight:bold;' : '') + '">' + y + '</a>');
    return p('<span style="color:#555;">Years: ' + out.join(' · ') + '</span>');
  }

  // Ghost in childhood and school years (Edu 11/11): difficulties and big changes, but also personal growth — no authority talk
  function headline(A, c, sub) {
    var st = stage(c), sv = state(A, c);
    if (c.r === 'G' && (st === 'child' || st === 'teen')) {
      if (c.isVoid) return 'Difficulties (Ghost) are there but quiet: they wake up only in some years.';
      if (/^is strong/.test(sv)) return pron('A time of big challenges and changes (Ghost) that make {him} grow up fast.', A.male);
      return 'A time of difficulties and big changes (Ghost), but also of personal growth.';
    }
    return sub.charAt(0).toUpperCase() + sub.slice(1) + ' ' + (c.r === 'C' || c.r === 'W' ? sv : sv.replace(/^is /, 'are ').replace(/ shows /, ' show ').replace(/ gets /, ' get ').replace(/ grows /, ' grow ').replace(/^struggles/, 'struggle').replace(/ needs /, ' need ')) + '.';
  }
  // the line the person comes from (Edu 18/11/2026), in plain words
  function flowText(A, flow, a) {
    var he = A.male ? 'he' : 'she', him = A.male ? 'him' : 'her', self = A.male ? 'himself' : 'herself';
    var FL = { P: 'It generates this line: ' + he + ' feels entitled to move forward and is free in facing the new',
      C: 'This line generates it: ' + he + ' will always go back to that earlier experience to face what awaits ' + him + ' — a limit or an advantage, depending on the quality of the two lines',
      W: 'This line controls it: ' + he + ' is inclined to a clean cut with the past and with what that line stood for (' + a + ')',
      G: 'It controls this line: ' + he + ' can be too tied to the past and struggles to reinvent ' + self + ' for the challenges of today',
      B: 'Same element: that experience simply goes on' };
    return FL[flow];
  }
  function fromLine(A, c) {
    var v = c.prev, out = '';
    // Edu 18/11/2026 (2): line 1 = new beginnings; line 6 = the culmination of a kind of experience, after which that phase ends (Edu, session 56)
    if (c.line === 1) out += p('<span style="color:#555;">◦ Line 1: a time of new beginnings.</span>');
    if (c.line === 6) out += p('<span style="color:#555;">◦ Line 6: a certain kind of experience reaches its culmination — and after it that phase ends.</span>');
    if (!v) return out;
    if (c.triJump) out += p('<b style="color:#4527a0;">⇪ ' + esc(c.triJump === 'soft' ? 'From line 3 to line 4, from the lower trigram ' + c.hx.lower + ' to the upper ' + c.hx.upper + ': a gradual jump.'
      : 'From line 6 back to line 1, from the upper trigram ' + c.hx.upper + ' to the lower ' + c.hx.lower + ': a very marked jump.') + '</b>');
    var a = REL[v.r], b = REL[c.r], when = 'line ' + v.line + ' ' + v.branch + ' ' + a + ' (age ' + v.from + '–' + v.to + ')';
    // Edu 18/11/2026: the line the person comes from is the experience gathered in those years, carried into the new period
    var he = A.male ? 'he' : 'she', him = A.male ? 'him' : 'her', self = A.male ? 'himself' : 'herself';
    if (v.jump) { var same = v.triFrom === v.triTo, elc = v.meFrom !== c.me;
      out += p('<b style="color:#4527a0;">⇪ From the Xian Tian to the Hou Tian: the real jump of life.</b> ' + esc((A.male ? 'He' : 'She') + ' leaves ' + v.triFrom + ' (' + TRI_EL[v.triFrom] + ') and '
        + (same ? 'is again in ' + v.triTo + ': the same trigram, a softer passage.' : 'enters ' + v.triTo + ' (' + TRI_EL[v.triTo] + '), a different trigram: a strong change of life'
          + (elc ? ', and the person changes element, ' + v.meFrom + ' → ' + c.me + '.' : '.')))); }
    out += p('<span style="color:#555;">↩ ' + esc('Coming from ' + (v.jump ? 'Xian Tian ' + v.hexN + ' ' : '') + when + (v.adjacent ? ', the line next to it' : '') + ' — the experience ' + he + ' brings along. ' + flowText(A, v.flow, a) + '.') + '</span>');
    var KIND = { adj: 'next to this line', yy: 'its corresponding line, yin with yang: the most effective link', pair: 'its corresponding line (not yin–yang)', gen: 'not adjacent, but tied by generation' };
    (c.infl || []).forEach(function (q) { out += p('<span style="color:#777;">↩ ' + esc('Also from line ' + q.line + ' ' + q.branch + ' ' + REL[q.r] + ' (age ' + q.from + '–' + q.to + '), ' + KIND[q.kind] + '. ' + flowText(A, q.flow, REL[q.r]) + '.') + '</span>'); });
    return out;
  }
  // The corresponding line (Edu 23/11/2026: «riceve supporto. Ma che tipo di supporto? Bisogna scriverlo»). The kind of support =
  // the relation of the corresponding line for the person of this period; where it comes from = the place of that line; how it
  // arrives = the flow between the two lines. Wording by Claude, to be reviewed by Edu.
  function corrText(A, c) {
    var q = c.corr; if (!q) return '';
    var he = A.male ? 'he' : 'she', him = A.male ? 'him' : 'her', his = A.male ? 'his' : 'her';
    var head = 'Corresponding line ' + q.line + ' ' + q.branch + ' ' + REL[q.r] + (q.from ? ' (age ' + q.from + '–' + q.to + ')' : '') + ': ';
    if (!q.yy) return p('<span style="color:#777;">⇄ ' + esc(head + 'both lines are ' + (c.hx.lines[c.line - 1] ? 'yang' : 'yin') + ', they do not answer each other — little support from there. What that line stands for (' + REL[q.r] + ') stays in the background.') + '</span>');
    var KINDS = { B: 'the support of peers — friends, colleagues, partners, people of ' + his + ' own standing who side with ' + him,
      P: 'protection and backing — an elder, a teacher, an institution; documents and agreements that cover ' + him,
      W: 'material support — money, means, resources' + (A.male ? '; also the wife or partner' : ''),
      G: 'the support of authority — a superior, a mandate, a position' + (A.male ? '' : '; also the husband or partner') + '. It comes with duties',
      C: 'the support of what ' + he + ' creates — ' + his + ' projects, ideas, students, children; it lightens the pressure' };
    var POS = { 1: 'from the base: the people and the ground ' + he + ' started from', 2: 'from inside: the home, the close circle, a loyal collaborator',
      3: 'from someone on the threshold, between inside and outside', 4: 'from someone close to the top: an adviser, a go-between',
      5: 'from above: the one who leads or decides', 6: 'from outside: an elder, someone no longer in the game' };
    var FL = { P: 'That line generates this one: the help reaches ' + him + ' by itself', C: 'This line generates that one: ' + he + ' has to give first, the support answers what ' + he + ' puts in',
      B: 'Same element: they understand each other at once', W: 'This line controls that one: ' + he + ' leads and the support follows', G: 'That line controls this one: the support comes with conditions' };
    // Edu 23/11/2026 (14:00): opposite polarity = always a special, favourable relation, more so when the lines stand in their
    // proper place; it is the support of the relation of that line TO the relation of this line (Brothers → her Parent); the
    // text of the corresponding line says how good it is.
    var WHAT = { P: his + ' studies, documents, agreements and the people who back ' + him, W: his + ' money and resources', G: his + ' position and duties',
      C: his + ' projects and what ' + he + ' creates', B: he + ' ' + (A.male ? 'himself' : 'herself') + ' and ' + his + ' own circle' };
    var place = q.okHere && q.okThere ? ' Both lines stand in their proper place (yin on an even line, yang on an odd one): the bond at its strongest.'
      : q.okHere || q.okThere ? ' Only ' + (q.okHere ? 'this line' : 'that line') + ' stands in its proper place: a good bond, not the fullest.' : '';
    var TQ = { '2': 'a very good text: the support is full and reliable', '1': 'a good text: the support is real', '0': 'a text that can go either way: the support depends on how ' + he + ' moves',
      '-1': 'a difficult text: the support is there, but it costs or comes late', '-2': 'a hard text: the bond exists, but what arrives through it is heavy' };
    var t = TX() && TX()[c.hx.n], Lt = t && t.lines && t.lines[q.line], tq = TQ[String(Math.max(-2, Math.min(2, Math.round(q.txt || 0))))];
    return p('<span style="color:#2e7d32;">⇄ ' + esc(head + (c.hx.lines[c.line - 1] ? 'yang' : 'yin') + ' answered by ' + (c.hx.lines[q.line - 1] ? 'yang' : 'yin') + ' — a special, favourable bond.' + place
      + ' It is the support of the ' + REL[q.r] + ' to ' + his + ' ' + REL[c.r] + ' (this line): ' + KINDS[q.r] + ', for ' + WHAT[c.r] + '; ' + POS[q.line] + '. ' + FL[q.flow] + '.'
      + (q.isVoid ? ' That line is void at birth: the support is promised but empty until the line leaves the void.' : '')) + '</span>'
      + (Lt ? '<br><span style="color:#555;">Text of line ' + q.line + ': <i>“' + esc(Lt.statement) + '”</i> — ' + esc(tq) + '.</span>' : ''));
  }
  function period(A, c) {
    var N = c.N, sub = pron(SUBJ[c.r], A.male);
    var tech = 'Line ' + c.L.branch + ' ' + c.L.el + ', person ' + c.me + '. At birth: ' + (plain(c.tm.note, 'birth', A.T) || 'no link with the birth branches') + '.'
      + (around(c).length ? ' Around it: ' + around(c).join(', ') + '.' : '') + (c.luck.length ? ' Carries the ' + c.luck.map(function (x) { return x.slice(1); }).join(' and ') + ' Luck.' : '')
      + (c.lkT.length ? ' Luck in the trigrams: ' + c.lkT.join(', ') + '.' : '')
      + (['lower', 'upper'].some(function (k) { return c.huF[k] !== 1 && (k === 'lower' ? c.line >= 2 && c.line <= 4 : c.line >= 3 && c.line <= 5); }) ? ' Inner trigrams: ' + ['lower', 'upper'].filter(function (k) { return c.huF[k] !== 1 && (k === 'lower' ? c.line >= 2 && c.line <= 4 : c.line >= 3 && c.line <= 5); }).map(function (k) { return k + ' ' + c.N.hu[k] + (c.huF[k] > 1 ? ' strengthened' : ' weakened') + ' by ' + c.hx[k]; }).join(', ') + '.' : '')
      + (c.act.length ? ' Same branch in ' + c.act.join(', ') + '.' : '') + (c.com.length ? ' Combined (六合) in ' + c.com.join(', ') + '.' : '') + (c.hit.length ? ' Clashed in ' + c.hit.join(', ') + '.' : '');
    return '<div style="border-left:4px solid ' + RC[c.r] + ';padding:4px 8px;background:#fcfbff;border-radius:4px;">'
      + '<div style="font-size:13px;font-weight:600;">Age ' + c.c.from + '–' + c.c.to + ' <span style="color:#888;font-weight:400;">(' + c.y1 + '–' + c.y2 + ', ' + (c.c.to - c.c.from + 1) + ' years)</span> · line ' + c.line + ' ' + c.L.branch + ' ' + relFull(c.r) + '</div>'
      + draw(c.hx, c.line, N.cycles, c.me)
      + (N.one ? '' : '<div style="font-size:10px;color:#999;text-align:center;margin-top:-2px;">Relations as seen from this period (person ' + esc(c.me) + '). On the lines of the other trigram the person changes element, so the same line can show another relation there.</div>')
      + (c.isStart ? p('<span style="color:#e65100;">★</span> This line colors the whole chart (age ' + N.from + '–' + N.to + '), and these first years shape ' + (A.male ? 'him' : 'her') + ' deeply.') : '')
      + p('<b>' + esc(headline(A, c, sub)) + '</b>')
      + lineTxt(c.hx.n, c.line, false)
      + meaning(A, c)
      + years(c)
      + fromLine(A, c)
      + corrText(A, c)
      + (c.soft ? p('<span style="color:#2e7d32;">' + esc(c.soft.charAt(0).toUpperCase() + c.soft.slice(1)) + '.</span>') : '')
      + (c.flags.length ? p('<span style="color:#c62828;">⚠ ' + esc(c.flags.map(flagPlain).join('; ')) + '</span>') : '')
      + '<details style="margin-top:3px;"><summary style="font-size:11px;color:#999;cursor:pointer;">details</summary><div style="font-size:11px;color:#777;line-height:1.5;">' + esc(tech) + '</div></details>'
      + '</div>';
  }

  function html(A, nowBox) {
    var R = A.R, P = A.Pn, h = '', his = A.male ? 'his' : 'her';
    h += hd('1 · Who this person is');
    // pillars and Heaven/Earth numbers are already at the top of the chart: not repeated here (Edu, 11/11/2026)
    A.synth.slice(0, 2).forEach(function (s) { h += p(esc(s[1])); });

    // 2 and 3 · one chart at a time (Edu 11/11): first chart complete, then the second
    A.natives.forEach(function (N, ni) {
      var lo = TRI_EL[N.hx.lower], up = TRI_EL[N.hx.upper], cs = A.cycles.filter(function (c) { return c.phase === N.key; });
      var f = lo === up ? 'a single element (' + lo + '): one clear direction' : GEN[lo] === up ? 'the bottom feeds the top: energy flows well' : GEN[up] === lo ? 'the top feeds the bottom: energy goes inward' : 'the two halves fight each other';
      var trig = N.one ? 'The whole chart is ' + up + ', like ' + his + ' element: ' + REL[rel(N.persons[0].me, up)] + '. Inner trigrams ' + N.hu.upper + ' and ' + N.hu.lower + ' = ' + REL[rel(N.persons[0].me, TRI_EL[N.hu.upper])] + (N.hu.upper !== N.hu.lower ? ' and ' + REL[rel(N.persons[0].me, TRI_EL[N.hu.lower])] : '') + '.'
        : 'Two elements: ' + (A.male ? 'he' : 'she') + ' is the half where the line stands, and the other half is what ' + (A.male ? 'he' : 'she') + ' has above or below.';
      h += hd((ni + 2) + ' · ' + (N.key === 'XT' ? 'First chart (Xian Tian) ' : 'Second chart (Hou Tian) ') + N.hx.n + ' ' + esc(hexName(N.hx.n)) + ' · age ' + N.from + '–' + N.to);
      h += '<div style="display:flex;justify-content:center;">' + card(N.hx.n + ' ' + esc(hexName(N.hx.n)) + ' · ' + (A.y0 + N.from - 1) + '–' + (A.y0 + N.to - 1), draw(N.hx, N.movingLine, N.cycles, null)) + '</div>';
      h += p(N.hx.upper + ' over ' + N.hx.lower + ', ' + f + '. It starts from line ' + N.movingLine + ', ' + (N.position ? 'in its right place' : 'not in its right place') + (N.support ? ' and backed by its partner line.' : ', with no backing from its partner line.') + ' ' + trig);
      h += '<div style="font-size:11px;color:#666;margin:6px 0 2px;">The lines of ' + his + ' life, youngest age on top. Tap a line to read that period.</div><table style="border-collapse:collapse;font-size:12px;width:100%;">';
      cs.forEach(function (c) {
        var ar = around(c);
        h += '<tr onclick="var r=this.nextElementSibling;r.style.display=r.style.display===\'none\'?\'\':\'none\'" style="cursor:pointer;border-top:1px solid #eee;' + (c.isStart ? 'background:#fff8e1;' : '') + '">'
          + '<td style="padding:4px 5px;white-space:nowrap;vertical-align:top;font-size:13px;">Line ' + c.line + ' <b>' + c.L.branch + '</b><br>' + relFull(c.r) + '</td>'
          + '<td style="padding:4px 5px;vertical-align:top;"><b>' + (c.c.to - c.c.from + 1) + ' years</b> · age ' + c.c.from + '–' + c.c.to + ' · ' + c.y1 + '–' + c.y2 + ' <span style="color:#4527a0;">▾</span>'
          + (c.isStart ? '<br><span style="color:#e65100;">★ starting line: it colors the whole chart</span>' : '')
          + (N.one ? '' : '<br><span style="color:#555;">' + his + ' element here: ' + c.me + '</span>')
          + (ar.length ? '<div style="font-size:11px;color:#666;">' + esc(ar.join(' · ')) + '</div>' : '') + '</td></tr>'
          + '<tr style="display:none;"><td colspan="2" style="padding:2px 4px 10px;">' + period(A, c) + '</td></tr>';
      });
      h += '</table>';
    });
    h += '<div style="font-size:11px;color:#777;margin-top:4px;">Wealth = money · Children = creating, teaching, giving · Parent = support, study, documents, home · Ghost = pressure, illness, but also authority · Brothers = partners and rivals.</div>';

    var sec = A.natives.length + 2;
    h += hd(sec++ + ' · Luck and empty branches');
    A.synth.filter(function (s) { return s[0] === 'Luck' || s[0] === 'Empty branches'; }).forEach(function (s) { h += p('<b>' + s[0] + ':</b> ' + esc(s[1])); });

    h += hd(sec++ + ' · In short');
    A.synth.filter(function (s) { return ['Where the money is', 'Best years for money', 'Hardest years', 'Be careful'].indexOf(s[0]) >= 0; }).forEach(function (s) {
      h += p('<b>' + s[0] + ':</b> ' + esc(s[0] === 'Be careful' ? s[1].replace(/: ([^.]*)/g, function (m, x) { return ': ' + x.split('; ').map(flagPlain).join('; '); }) : s[1])); });
    // one chart per relation (Edu 11/11)
    h += hd(sec++ + ' · The five relations, period by period');
    h += '<div style="font-size:11px;color:#666;margin-bottom:4px;">How strong each relation is in each period: on the line +2, in the other half of the chart +2, in an inner trigram +1, hidden +0.5, birth time on the line ±0.5. Test weights.</div>';
    REL_ORDER.forEach(function (k) { h += curve(A, k); });
    if (nowBox) h += nowBox.replace(/>\d+ · (Now|On )/, '>' + sec + ' · $1');
    return h;
  }
  // bar chart of one relation across the periods (SVG); the line between the two charts is marked
  function curve(A, k) {
    var C = A.cycles, n = C.length; if (!n) return '';
    var v = C.map(function (c) { return c.rs[k]; }), W = 340, bw = (W - 30) / n, H0 = 46, NEG = 10, mx = Math.max(3, Math.max.apply(null, v));
    var s = '<div style="font-size:12px;font-weight:600;color:' + RC[k] + ';margin:8px 0 0;">' + REL[k] + ' <span style="font-weight:400;color:#888;">· ' + MEANING[k] + '</span></div>'
      + '<svg width="100%" viewBox="0 0 ' + W + ' ' + (H0 + NEG + 26) + '" style="max-width:520px;display:block;"><line x1="25" x2="' + W + '" y1="' + H0 + '" y2="' + H0 + '" stroke="#bbb"/>';
    C.forEach(function (c, i) {
      var x = 28 + i * bw, val = v[i], hgt = Math.abs(val) / mx * (H0 - 6), y = val >= 0 ? H0 - hgt : H0;
      if (i && C[i - 1].phase !== c.phase) s += '<line x1="' + (x - 1.5) + '" x2="' + (x - 1.5) + '" y1="2" y2="' + (H0 + NEG) + '" stroke="#b39ddb" stroke-dasharray="3,2"/>';
      s += '<rect x="' + x + '" y="' + y + '" width="' + (bw - 3) + '" height="' + Math.max(val ? 1 : 0, hgt) + '" fill="' + (val >= 0 ? RC[k] : '#bdbdbd') + '" rx="2" opacity="0.85"/>'
        + '<text x="' + (x + bw / 2 - 1.5) + '" y="' + (H0 + NEG + 10) + '" font-size="8.5" text-anchor="middle" fill="#555" font-family="system-ui">' + c.c.from + '</text>'
        + '<text x="' + (x + bw / 2 - 1.5) + '" y="' + (H0 + NEG + 21) + '" font-size="8.5" text-anchor="middle" fill="' + RC[c.r] + '" font-family="system-ui" font-weight="700">' + c.L.branch + c.r + '</text>';
    });
    return s + '<text x="0" y="' + (H0 + NEG + 10) + '" font-size="8.5" fill="#888" font-family="system-ui">age</text></svg>';
  }

  // ── Now: annual, monthly, today (block + day, primary and secondary text) ─────────
  // Pe = pillars of today at true-solar noon of the place (lon); same cascade as the Date Selection.
  // opt (Edu 18/12/2026, arrows to move in time): { nav: html of the arrows, date: 'YYYY-MM-DD' when it is not today }
  function nowHtml(A, Pe, lon, opt) {
    opt = opt || {};
    var lbl = opt.date ? 'On ' + opt.date : 'Now', oth = !!opt.date;
    var ds = DS(), pr = ds.predict(A.R, Pe, lon);
    if (pr.none) return opt.nav ? hd('6 · ' + lbl + ' · age ' + pr.age) + opt.nav + p('<span style="color:#888;">No life cycle at this age: the lines of the two charts do not reach it. Use the arrows of «Period» or choose a date.</span>') : '';
    var me = ds.persona(pr.hx, pr.per.line), T = { y: Pe.year[1], m: Pe.month[1], d: Pe.day[1] }, V = { list: A.voids.all, mb: A.Pn.month[1], moved: ds.movedBranches(pr) };
    function lv(n, l) { var L = NJ()[n].lines[l - 1], sh = ds.sanhui(L.branch, T), tm = ds.tempo(L.branch, T, V, null), s = SC()[n].l[l], txt = 0;
      return { L: L, r: rel(me, sh || L.el), tm: tm, txt: txt }; }
    // Qi flow (Edu 12/11): the line in the same place of the hexagram on the left strengthens or weakens it
    function flw(prevN, n, l) { if (!prevN) return ''; var f = ds.lineFlow(prevN, n, l), P0 = NJ()[prevN].lines[l - 1];
      return f > 1 ? ' Strengthened by ' + P0.branch + ' ' + P0.el + ', the same line of hexagram ' + prevN + '.' : f < 1 ? ' Weakened by ' + P0.branch + ' ' + P0.el + ', the same line of hexagram ' + prevN + ', which controls it.' : ''; }
    function row(title, n, l, withR, prevN) { var x = lv(n, l);
      return '<div style="margin:6px 0;">' + p('<b>' + title + '</b>: ' + n + ' ' + esc(hexName(n)) + ' line ' + l + ' ' + x.L.branch + ' = ' + relFull(x.r) + ' · ' + esc(plain(x.tm.note, 'current', T) || 'not touched by the time') + '.' + esc(flw(prevN, n, l)) + ' ' + side(SC()[n].l[l], x.tm.t)) + lineTxt(n, l, withR) + '</div>'; }
    var a = pr.annual, mo = pr.month, d = pr.daily, age = pr.age;
    var h = hd('6 · ' + lbl + ' · age ' + age) + (opt.nav || '')
      + p('Year ' + Pe.year + ', month ' + Pe.month + ', day ' + Pe.day + '. ' + (A.male ? 'He' : 'She') + ' is ' + me + ', in the period of line ' + pr.per.line + ' (age ' + pr.per.from + '–' + pr.per.to + ').')
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
      + card('Annual ' + a.hex.n + ' · moved line ' + a.moved, draw(a.hex, a.moved, null, me))
      + card('Monthly ' + mo.hex.n + ' · month ' + mo.index + ' · line ' + mo.line + ' of the annual', draw(mo.hex, mo.line, null, me))
      + card('Block ' + d.block.n + ' · Lord l' + d.lord + ' · day line ' + d.line, draw(d.block, d.line, null, me))
      + card('Day ' + d.hex.n + ' · line ' + d.line, draw(d.hex, d.line, null, me)) + '</div>'
      + row(oth ? 'That year' : 'This year', a.hex.n, a.moved, false, pr.id.cycle[0])
      + row(oth ? 'That month' : 'This month', mo.hex.n, mo.line, false, a.hex.n)
      + row((oth ? 'That day' : 'Today') + ', what happens (primary)', d.block.n, d.line, false, mo.hex.n)
      + row((oth ? 'That day' : 'Today') + ', how it ends (secondary)', d.hex.n, d.line, false, d.block.n)
      + '<div style="font-size:10px;color:#999;">Months: 12 whole months from the 中氣, month 1 from the Winter Solstice; line k of the annual rules months 2k−1 and 2k (odd = line k changed, even = also its correlate). Day: 5-day blocks from the day of the 中氣 (Lord of the Block). True solar time.</div>';
    return h;
  }

  var API = { analyze: analyze, html: html, nowHtml: nowHtml };
  root.XKDGHeluoNatal = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
