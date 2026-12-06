/**
 * xkdg-audio.js — XKDG AUDIO FREQUENCIES OF A DATE (experimental, Edu 06/12/2026)
 * ---------------------------------------------------------------------------
 * Source: Edu's guide "Guida alle Frequenze Audio dello Xuan Kong Da Gua (XKDG)" (Google Drive).
 *
 * Rules of the guide (§2, §5):
 *  - the ELEMENT number of each hexagram gives the note, on the pentatonic Wuyin, A4 = 440 Hz:
 *      1-6 Water = Yu (A), 2-7 Fire = Zhi (G), 3-8 Wood = Jue (E), 4-9 Metal = Shang (D);
 *  - octave by pillar: Year 2 (bass), Month 3 (centre), Day 3 (harmonic heart), Hour 4 (upper harmonic);
 *  - centre (binaural carrier): the Parent pillar of a Blood Link date, otherwise the Day (or the Month);
 *  - the PERIOD numbers give the beat. Automatic (Edu): every pillar pulses by its Period, see rhythm().
 *    By hand: 10 Hz, 7.83 Hz for grounding, or a He Tu pair divided by 10 (4-9 -> 4.9 Hz), on the centre only.
 *  - Mode A: 2-channel binaural on the centre. Mode B: four-voice "concert", Year 25% left,
 *    Hour 25% right, centre slightly louder and carrying the beat alone.
 *
 * NOTE_FROM / BEAT_FROM: which field of XKDG_TABLE (app-bazi.js) is read as "Gua Qi" (note) and
 * "Gua Yun" (beat). The app's `qi` is the Element number (Da Guo 4, Yi 2), `yun` the Period
 * (Da Guo 3, Yi 9). The worked example of the guide prints them the other way round; Edu chose
 * the app's Element number for the note (06/12/2026).
 *
 * Hexagrams, dual Jia Zi, families and the Blood Link verdict come from app-bazi.js; the sound
 * engine (live Web Audio + on-device WAV) is nayin-audio.js. Edu only: xkdgNayinAllowed().
 * Birth charts get a 🌿 Cures box: the cure hexagrams of the app's Person view, to add to the chord (Edu 06/12/2026).
 * A saved person can be chosen instead of a date: the XKDG chord of the birth chart (Edu 06/12/2026).
 * Charts -> "♫ XKDG Frequencies" · Date Selection results -> ♫.  openXkdgAudio() / openXkdgAudioFor({date,time})
 */
(function () {
  'use strict';
  var NOTE_FROM = 'qi', BEAT_FROM = 'yun';

  var $ = function (id) { return document.getElementById(id); };
  var KEYS = ['year', 'month', 'day', 'hour'], LBL = { year: 'Year', month: 'Month', day: 'Day', hour: 'Hour' };
  var OCT = { year: 2, month: 3, day: 3, hour: 4 };
  // Register: 0 = the octaves of the guide, -1 = everything one octave lower ("deep"); set from the window before building.
  var _oct = 0;
  var STEM_PY = { '甲': 'Jia', '乙': 'Yi', '丙': 'Bing', '丁': 'Ding', '戊': 'Wu', '己': 'Ji', '庚': 'Geng', '辛': 'Xin', '壬': 'Ren', '癸': 'Gui' };
  var BR_PY = { '子': 'Zi', '丑': 'Chou', '寅': 'Yin', '卯': 'Mao', '辰': 'Chen', '巳': 'Si', '午': 'Wu', '未': 'Wei', '申': 'Shen', '酉': 'You', '戌': 'Xu', '亥': 'Hai' };
  // number -> [element, Wuyin, note letter, semitone from C]
  var EL = { 1: ['Water', 'Yu 羽', 'A', 9], 6: ['Water', 'Yu 羽', 'A', 9], 2: ['Fire', 'Zhi 徵', 'G', 7], 7: ['Fire', 'Zhi 徵', 'G', 7],
             3: ['Wood', 'Jue 角', 'E', 4], 8: ['Wood', 'Jue 角', 'E', 4], 4: ['Metal', 'Shang 商', 'D', 2], 9: ['Metal', 'Shang 商', 'D', 2] };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function r2(x) { return Math.round(x * 100) / 100; }
  function hz(x) { return r2(x).toFixed(2); }
  function freq(semi, oct) { return r2(440 * Math.pow(2, ((oct + 1) * 12 + semi - 69) / 12)); }
  function hetu(a, b) { return a !== b && Math.abs(a - b) === 5; }
  function sumRel(a, b) { var s = a + b; return (s === 5 || s === 10 || s === 15) ? s : 0; }

  // ---- the date: pillars -> hexagrams -> voices ---------------------------------------------
  // {ok, voices:[{key,gz,hex,name,el,note,f,num,per,role}], blood, family, centre, error}
  function build(date, time, lon, utc, dst) {
    var d = String(date || '').split('-').map(Number);
    if (d.length !== 3 || !d[0]) return { ok: false, error: 'Choose a date.' };
    var hasTime = !!time, t = (time || '12:00').split(':').map(Number);
    if (!isFinite(lon)) lon = 0;
    if (!isFinite(utc)) utc = 0;
    var P = null;
    try { P = window.XKDGSolarTime.pillarsFromCivil(d[0], d[1], d[2], t[0] || 0, t[1] || 0, 0, lon, -(utc * 60 + (dst ? 60 : 0))); } catch (e) {}
    if (!P) return { ok: false, error: 'Cannot compute the pillars for this date.' };
    return fromPillars({ year: P.year, month: P.month, day: P.day, hour: hasTime ? P.hour : null });
  }

  function fromPillars(P) {
    var keys = KEYS.filter(function (k) { return P[k]; }), raw = {};
    try {
      keys.forEach(function (k) { var st = P[k].charAt(0), br = P[k].charAt(1); raw[k] = Object.assign({}, getXkdgData(st, br) || {}, { stem: st, branch: br }); });
    } catch (e) { return { ok: false, error: 'XKDG tables not loaded.' }; }
    if (keys.some(function (k) { return raw[k].hex == null; })) return { ok: false, error: 'No hexagram for one of the pillars.' };
    var res = {};
    keys.forEach(function (k) { res[k] = resolveDualXkdg(raw[k], keys.filter(function (j) { return j !== k; }).map(function (j) { return raw[j]; })); });

    // Blood Link: the app's own verdict (needs the four pillars), then the shared family and its Parent pillar(s).
    var blood = false, family = null, items = [];
    if (keys.length === 4) {
      try { var an = analyzeXkdg(res); blood = !!(an && an.sameFamily); items = (an && an.items || []).map(function (it) { return it && it.text; }).filter(Boolean); } catch (e) {}
    }
    // Edu 06/12/2026: a date is positive only if ALL the pillars take part in the setting, on the Elements or on the
    // Periods (or as one family). The whole-network verdicts of analyzeXkdg, as in xkdgHourFourPillarBond.
    var modes = items.filter(function (t) { return /^(Pure Qi|Pure Hetu|Hetu|Pure Adding|Adding)( Elements| Periods)?$/.test(t) || t === 'Two-Family Bond'; });
    if (blood) modes.unshift('Blood Link');
    var setting = { known: keys.length === 4, complete: modes.length > 0, modes: modes };
    var fams = keys.map(function (k) { return getJiaZiFamiliesByHex(res[k].stem, res[k].branch, res[k].hex) || []; });
    if (blood) family = (fams[0] || []).filter(function (f) { return fams.every(function (a) { return a.indexOf(f) >= 0; }); })[0] || null;

    var voices = keys.map(function (k) {
      var x = res[k], e = EL[x[NOTE_FROM]], role = '';
      try {
        var ent = (JIAZI_FAMILY_DATA[x.stem + x.branch] || []), tbl = XKDG_TABLE[x.stem + x.branch] || {};
        var onAlt = !!(tbl.alt && tbl.hex !== x.hex);
        var mine = family ? ent.filter(function (q) { return q.family === family; }) : ent;
        var par = !onAlt && mine.some(function (q) { return q.role === 'father' || q.role === 'mother'; });
        role = mine.length ? (par ? 'P' : 'C') : '';
      } catch (er) {}
      return { key: k, gz: x.stem + x.branch, py: (STEM_PY[x.stem] || '') + ' ' + (BR_PY[x.branch] || ''), hex: x.hex, name: (typeof HEX_NAMES !== 'undefined' && HEX_NAMES[x.hex]) || '',
               num: x[NOTE_FROM], per: x[BEAT_FROM], el: e[0], wuyin: e[1], note: e[2] + (OCT[k] + _oct), semi: e[3], f: freq(e[3], OCT[k] + _oct), role: role };
    });
    var by = {}; voices.forEach(function (v) { by[v.key] = v; });
    // centre: Parent of the Blood Link (Month first, as the guide's example, then Day, Year, Hour), else the Day
    var centre = 'day';
    if (blood) { var pp = ['month', 'day', 'year', 'hour'].filter(function (k) { return by[k] && by[k].role === 'P'; }); if (pp.length) centre = pp[0]; }
    return { ok: true, P: P, voices: voices, by: by, blood: blood, family: family, items: items, centre: centre, setting: setting, res: res };
  }

  // ---- the chord: every pair of voices ------------------------------------------------------
  function interval(a, b) {
    var d = Math.abs(a.semi - b.semi) % 12; if (d > 6) d = 12 - d;
    if (d === 0) return { name: a.note === b.note ? 'unison' : 'octave', ok: true };
    if (d === 5) return { name: 'perfect fifth / fourth', ok: true };
    if (d === 3) return { name: 'minor third', ok: true };
    if (d === 2) return { name: 'major second', ok: false };
    return { name: d + ' semitones', ok: true };
  }
  function pairs(R) {
    var out = [], v = R.voices;
    for (var i = 0; i < v.length; i++) for (var j = i + 1; j < v.length; j++) {
      var a = v[i], b = v[j], rel = [], s;
      if (a.num === b.num) rel.push('same Element number ' + a.num);
      else if (hetu(a.num, b.num)) rel.push('He Tu ' + Math.min(a.num, b.num) + '–' + Math.max(a.num, b.num));
      else if ((s = sumRel(a.num, b.num))) rel.push('Sum to ' + s + ' (' + a.num + '+' + b.num + ')');
      out.push({ a: a, b: b, rel: rel.join(', '), iv: interval(a, b) });
    }
    return out;
  }

  // ---- the beat: from the Period numbers ------------------------------------------------------
  function beats(R) {
    var v = R.voices, out = [], seen = {}, i, j;
    var add = function (val, label) { var k = String(val); if (seen[k] || val <= 0 || val > 45) return; seen[k] = 1; out.push({ hz: val, label: label }); };
    var per = v.map(function (x) { return x.per; });
    var sum10 = false, pure = per.every(function (p) { return p === per[0]; });
    for (i = 0; i < v.length; i++) for (j = i + 1; j < v.length; j++) if (per[i] + per[j] === 10) sum10 = true;
    add(10, 'Alpha 10 Hz · default');
    add(7.83, 'Theta 7.83 Hz · meditation, grounding');
    var ht = function (arr, what) {
      for (i = 0; i < arr.length; i++) for (j = i + 1; j < arr.length; j++) if (hetu(arr[i], arr[j])) {
        var lo = Math.min(arr[i], arr[j]), hi = Math.max(arr[i], arr[j]);
        add(r2(lo + hi / 10), 'He Tu ' + lo + '–' + hi + ' of the ' + what + ' · ' + lo + '.' + hi + ' Hz, deep');
        add(lo * 10 + hi, 'He Tu ' + lo + '–' + hi + ' of the ' + what + ' · ' + (lo * 10 + hi) + ' Hz, bright');
      }
    };
    ht(per, 'Periods'); ht(v.map(function (x) { return x.num; }), 'Elements');
    add(16, 'Beta 16 Hz · focus');
    return { list: out, pure: pure, sum10: sum10 };
  }

  // ---- the rhythm: every pillar pulses by its Period (Edu 06/12/2026) ---------------------------
  // Pillars whose Periods are in relation (same number, He Tu, Sum to 5 / 10 / 15) form a group and pulse IN PHASE on
  // one beat that reflects the relation: Sum to 15 -> 15 Hz, Sum to 10 -> 10 Hz, Sum to 5 -> 5 Hz, He Tu a-b -> a.b Hz,
  // same Period only -> 10 Hz. A pillar that does not integrate keeps its own pulse, its Period number in Hz: a slight
  // rhythmic dissonance against the group, on purpose. With no relation at all only the centre pulses, at 10 Hz.
  // Edu's example: Year 9, Month 9, Day 6 -> Sum to 15 -> 15 Hz in phase; Hour 8 outside -> 8 Hz.
  function rhythm(R, centre) {
    var v = R.voices, n = v.length, par = v.map(function (_, i) { return i; }), edges = [], i, j;
    var find = function (x) { while (par[x] !== x) x = par[x]; return x; };
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var a = v[i].per, b = v[j].per, t = a === b ? 'same' : hetu(a, b) ? 'hetu' : sumRel(a, b) ? 'sum' + sumRel(a, b) : '';
      if (!t) continue;
      edges.push({ i: i, j: j, t: t, lo: Math.min(a, b), hi: Math.max(a, b) }); par[find(i)] = find(j);
    }
    var comp = {}; v.forEach(function (x, k) { var r = find(k); (comp[r] = comp[r] || []).push(k); });
    var groups = Object.keys(comp).map(function (r) { return comp[r]; }).filter(function (g) { return g.length > 1; }).map(function (g) {
      var cnt = {}, he = null;
      edges.forEach(function (e) { if (g.indexOf(e.i) < 0) return; cnt[e.t] = (cnt[e.t] || 0) + 1; if (e.t === 'hetu' && !he) he = e; });
      var best = '', order = ['sum15', 'sum10', 'sum5', 'hetu'];
      order.forEach(function (t) { if (cnt[t] && (!best || cnt[t] > cnt[best])) best = t; });
      var beat = 10, why = 'same Period';
      if (best === 'hetu') { beat = r2(he.lo + he.hi / 10); why = 'He Tu ' + he.lo + '–' + he.hi; }
      else if (best) { beat = parseInt(best.slice(3), 10); why = 'Sum to ' + beat; }
      return { keys: g.map(function (k) { return v[k].key; }), beat: beat, why: why };
    });
    groups.sort(function (x, y) { return y.keys.length - x.keys.length || (y.keys.indexOf(centre) >= 0) - (x.keys.indexOf(centre) >= 0); });
    var beatOf = {}, out = [];
    groups.forEach(function (g) { g.keys.forEach(function (k) { beatOf[k] = g.beat; }); });
    v.forEach(function (x) { if (beatOf[x.key] == null) { if (groups.length) { beatOf[x.key] = x.per; out.push(x.key); } else beatOf[x.key] = x.key === centre ? 10 : 0; } });
    return { groups: groups, out: out, beatOf: beatOf };
  }

  // ---- cures (Edu 06/12/2026): the cure hexagrams of the app's own Person view -----------------------
  // xkdgPersonGaps + xkdgGapRemedies (app-bazi.js) list the hexagrams that restore the communication of a
  // birth chart. A chosen cure is one more voice of the chord (its Element number -> note, octave 3) and it
  // bridges the rhythm: a pillar isolated on the Periods that the cure reaches joins the pulse of the others.
  var _cureCache = {}, _cureSel = {}, _cureKey = '';
  function lab(v) { return v.cure ? '5th pillar cure ' + v.hex : LBL[v.key]; }
  function cures(R) {
    if (R.voices.length < 4) return null;
    var key = R.voices.map(function (v) { return v.gz; }).join('');
    if (_cureCache[key]) return _cureCache[key];
    var out = { gaps: null, list: [], none: '' };
    try {
      var g = xkdgPersonGaps(R.res); out.gaps = g;
      if (!g || !g.any) out.none = g && g.bloodLink ? 'All the pillars communicate through ' + g.bloodLink.join(', ') + ': no cure is needed.' : 'All the pillars communicate on the Elements and on the Periods: no cure is needed.';
      else {
        var n = new Date(), iso = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2), seen = {};
        ((xkdgGapRemedies(g, 1, R.res, iso) || {}).hexagrams || []).forEach(function (x) {
          if (seen[x.hex]) return; seen[x.hex] = 1;
          var jz = _xkdgJzOfHex(x.hex) || {}, c = { hex: x.hex, qi: x.qi, yun: x.yun, kind: x.kind, family: x.family, harm: x.harmonises, voidW: x.void_warning, stem: jz.stem, branch: jz.branch };
          try { c.cov = _xkdgCureCovers(g, R.res, c); } catch (e) { c.cov = { covered: [], left: [] }; }
          out.list.push(c);
        });
        out.iso = []; ['qi', 'yun'].forEach(function (f) { g.dims[f].isolated.forEach(function (x) { out.iso.push({ f: f, pillar: x.pillar, value: x.value }); }); });
      }
    } catch (e) { out.none = 'The cure tables of the app are not loaded.'; }
    return (_cureCache[key] = out);
  }
  function cureVoice(c) {
    var num = NOTE_FROM === 'qi' ? c.qi : c.yun, per = BEAT_FROM === 'yun' ? c.yun : c.qi, e = EL[num];
    return { key: 'cure' + c.hex, cure: true, c: c, hex: c.hex, name: (typeof HEX_NAMES !== 'undefined' && HEX_NAMES[c.hex]) || '', num: num, per: per,
             el: e[0], wuyin: e[1], note: e[2] + (3 + _oct), semi: e[3], f: freq(e[3], 3 + _oct) };
  }
  // R plus the chosen cure voices
  function withCures(R, sel) {
    if (!sel.length) return R;
    var X = Object.assign({}, R, { voices: R.voices.concat(sel.map(cureVoice)) });
    X.by = {}; X.voices.forEach(function (v) { X.by[v.key] = v; });
    return X;
  }
  // The rhythm of the natal pillars, then the cures: a pillar outside the main group joins its beat when a chosen cure
  // reaches it on the Periods (the app's verdict, or a direct Period relation); the cure voices pulse with the group.
  function rhythmCured(R, centre, sel, CU) {
    var RH = rhythm(R, centre); RH.joined = []; RH.left = RH.out.slice();
    if (!sel.length) return RH;
    var main = RH.groups[0], beat = main ? main.beat : 10, inMain = main ? main.keys : [];
    R.voices.forEach(function (v) {
      if (inMain.indexOf(v.key) >= 0) return;
      var by = sel.filter(function (c) {
        var cov = c.cov && c.cov.covered.some(function (x) { return x.f === BEAT_FROM && x.pillar === v.key; });
        return cov || !!sumRel(c[BEAT_FROM], v.per) || hetu(c[BEAT_FROM], v.per) || c[BEAT_FROM] === v.per;
      })[0];
      if (!by) return;
      RH.beatOf[v.key] = beat; RH.joined.push({ key: v.key, by: by });
      RH.left = RH.left.filter(function (k) { return k !== v.key; });
    });
    sel.forEach(function (c) { RH.beatOf['cure' + c.hex] = beat; });
    RH.mainBeat = beat;
    RH.whole = R.voices.every(function (v) { return RH.beatOf[v.key] === beat; });
    return RH;
  }

  // ---- sessions (tones for nayin-audio.js) ------------------------------------------------------
  var EDGE = 8;
  function sessA(R, centre, beat, min) {
    var c = R.by[centre], dur = min * 60;
    return { title: 'Binaural · ' + LBL[centre] + ' ' + c.note, dur: dur,
             tones: [{ f: c.f, ch: 'L', g: 1, t0: 0, t1: dur, fade: EDGE }, { f: c.f + beat, ch: 'R', g: 1, t0: 0, t1: dur, fade: EDGE }] };
  }
  function sessDirect(R, a, b, min) {
    var dur = min * 60, lo = R.by[a].f <= R.by[b].f ? R.by[a] : R.by[b], hi = lo === R.by[a] ? R.by[b] : R.by[a];
    return { title: 'Direct resonance · ' + LBL[lo.key] + ' + ' + LBL[hi.key], dur: dur,
             tones: [{ f: lo.f, ch: 'L', g: 1, t0: 0, t1: dur, fade: EDGE }, { f: hi.f, ch: 'R', g: 1, t0: 0, t1: dur, fade: EDGE }] };
  }
  // Four-voice concert: 0.18 per voice, centre 0.24, Year 25% left, Hour 25% right; the beat only on the centre.
  // beatOf: {pillar: Hz}; a voice with a beat is split on the two ears (left f, right f + beat), the others are plain.
  function sessB(R, centre, beatOf, min) {
    var dur = min * 60, tones = [], nc = R.voices.filter(function (v) { return v.cure; }).length, n = 1 / (0.18 * (R.voices.length - nc - 1) + 0.24 + 0.15 * nc);
    R.voices.forEach(function (v) {
      var a = (v.key === centre ? 0.24 : (v.cure ? 0.15 : 0.18)) * n, pan = v.key === centre ? 0 : (v.key === 'year' ? -0.25 : (v.key === 'hour' ? 0.25 : 0));
      var gl = a * (pan > 0 ? 1 - 2 * pan : 1), gr = a * (pan < 0 ? 1 + 2 * pan : 1), bt = beatOf[v.key] || 0;
      if (bt) tones.push({ f: v.f, gl: gl, gr: 0, t0: 0, t1: dur, fade: EDGE }, { f: v.f + bt, gl: 0, gr: gr, t0: 0, t1: dur, fade: EDGE });
      else tones.push({ f: v.f, gl: gl, gr: gr, t0: 0, t1: dur, fade: EDGE });
    });
    return { title: nc ? 'Concert with ' + (nc > 1 ? nc + ' cures' : 'cure') : 'Four-voice concert', dur: dur, tones: tones };
  }

  // ---- UI -------------------------------------------------------------------------------------
  var _R = null;
  function eng() { return window.XKDGNayinAudio; }
  function people() { try { return eng().people() || []; } catch (e) { return []; } }
  function opt() {
    var c = ($('xa-centre') || {}).value || 'auto';
    var bv = ($('xa-beat') || {}).value, auto = !bv || bv === 'auto';
    return { auto: auto, beat: auto ? 10 : (parseFloat(bv) || 10), min: parseInt(($('xa-min') || {}).value, 10) || 20,
             vol: (parseInt(($('xa-vol') || {}).value, 10) || 25) / 100, centre: (c === 'auto' || !_R || !_R.by[c]) ? (_R ? _R.centre : 'day') : c };
  }
  // automatic: every pillar by its Period (rhythm); a chosen beat: that beat on the centre only
  var _CU = null;
  function selCures() { return _CU ? _CU.list.filter(function (c) { return _cureSel[c.hex]; }) : []; }
  function beatMap(o) { if (o.auto) return rhythmCured(_R, o.centre, selCures(), _CU).beatOf; var m = {}; m[o.centre] = o.beat; return m; }
  function sess(kind, arg) {
    if (!_R) return null; var o = opt();
    var bo = beatMap(o);
    if (kind === 'A') return sessA(_R, o.centre, bo[o.centre] || 10, o.min);
    if (kind === 'B') return sessB(withCures(_R, selCures()), o.centre, bo, o.min);
    if (kind === 'P') return _R.by[arg] ? sessA(_R, arg, o.auto ? (bo[arg] || 10) : o.beat, o.min) : null;   // one pillar alone
    if (kind === 'D') { var p = String(arg).split('+'); return sessDirect(_R, p[0], p[1], o.min); }
    return null;
  }
  function doPlay(kind, arg) { var s = sess(kind, arg); if (s && eng()) eng().play(s, opt().vol, 'xa-status'); }
  function doSave(kind, arg) {
    var s = sess(kind, arg); if (!s || !eng()) return;
    var st = $('xa-status'); if (st) st.textContent = 'Preparing the file…';
    setTimeout(function () {
      var blob = eng().wav(s, opt().vol), a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = ('XKDG ' + _R.title + ' ' + s.title).replace(/[^\w\-]+/g, '_') + '.wav';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      if (st && !eng().isPlaying()) st.textContent = '';
    }, 30);
  }

  function compute(keepBeat) {
    var out = $('xa-out'); if (!out) return;
    var d = ($('xa-date') || {}).value, t = ($('xa-time') || {}).value, who = ($('xa-who') || {}).value || '';
    var lon = parseFloat(($('longitude') || {}).value), utc = parseFloat(($('utc-offset') || {}).value), dst = false;
    try { dst = (typeof _dstOn !== 'undefined') ? !!_dstOn : !!window._dstOn; } catch (e) {}
    // A saved person: the birth date, hour and birth place of the person (same list as the Na Yin window).
    var per = who ? people().filter(function (x) { return x.name === who; })[0] : null;
    if (per) { d = per.date; t = per.time; lon = per.lon; utc = per.utc; dst = per.dst; }
    var dr = $('xa-date-row'); if (dr) dr.style.display = per ? 'none' : '';
    _oct = (($('xa-reg') || {}).value === 'deep') ? -1 : 0;
    var R = build(d, t, lon, utc, dst);
    if (!R.ok) { _R = null; out.innerHTML = '<div style="color:#c0392b;font-size:12px;">' + esc(R.error) + '</div>'; return; }
    R.title = per ? per.name : d + (t ? ' ' + t : ''); _R = R;
    // cures: birth charts only; the choice is dropped when the chart changes
    var ck = (per ? per.name : '') + '|' + R.voices.map(function (v) { return v.gz; }).join('');
    if (ck !== _cureKey) { _cureKey = ck; _cureSel = {}; }
    _CU = per ? cures(R) : null;
    var SEL = selCures(), RX = withCures(R, SEL);

    // beat selector follows the date
    var B = beats(R), bs = $('xa-beat'), prev = keepBeat && bs ? bs.value : '';
    if (bs) {
      bs.innerHTML = '<option value="auto">Automatic · from the Periods of the pillars</option>' + B.list.map(function (b) { return '<option value="' + b.hz + '">' + esc(b.label) + '</option>'; }).join('');
      bs.value = (prev && B.list.some(function (b) { return String(b.hz) === prev; })) ? prev : 'auto';
    }
    var o = opt(), c = R.by[o.centre], RH = rhythmCured(R, o.centre, SEL, _CU), BO = beatMap(o), cb = BO[o.centre] || 10;

    var btn = 'border:1px solid #9fa8da;background:#fff;border-radius:6px;font-size:12px;padding:3px 8px;cursor:pointer;margin:2px;';
    var pb = function (kind, arg) { var q = arg ? ",'" + arg + "'" : ''; return '<button style="' + btn + '" onclick="xkdgAudioPlay(\'' + kind + '\'' + q + ')">▶ Play</button>'
      + '<button style="' + btn + '" onclick="xkdgAudioSave(\'' + kind + '\'' + q + ')">⬇ WAV</button>'; };
    var th = 'style="padding:4px 6px;border-bottom:2px solid #3949ab;font-size:11px;color:#283593;text-align:left;"';
    var td = 'style="padding:5px 6px;border-bottom:1px solid #e8eaf6;font-size:12.5px;vertical-align:top;"';
    var para = function (x) { return '<div style="font-size:12.5px;line-height:1.45;margin:5px 0;">' + x + '</div>'; };
    var box = function (ttl, body, open) {
      return '<details' + (open ? ' open' : '') + ' style="margin-top:8px;border:1px solid #c5cae9;border-radius:8px;padding:6px 10px;background:#f7f8fd;">'
        + '<summary style="cursor:pointer;font-weight:bold;color:#283593;font-size:13px;">' + ttl + '</summary>' + body + '</details>';
    };

    var h = '<div style="text-align:center;font-size:13px;color:#555;margin:2px 0 8px;">' + esc(R.title) + (per ? ' · birth chart' : '') + '</div>';
    if (R.blood) h += '<div style="background:#fffb00;border-radius:6px;padding:5px 8px;font-size:13px;font-weight:bold;margin-bottom:6px;">Blood Link' + (R.family ? ' · ' + esc(R.family) + ' family' : '')
      + ' — the Parent (' + LBL[R.centre] + ') is the centre of the chord.</div>';
    if (R.setting.known && R.setting.complete && !R.blood) h += '<div style="background:#e8f5e9;border:1px solid #2e7d32;color:#1b5e20;border-radius:6px;padding:5px 8px;font-size:13px;font-weight:bold;margin-bottom:6px;">'
      + '✓ Complete setting: ' + R.setting.modes.map(esc).join(' · ') + ' — all four pillars take part.</div>';
    if (R.setting.known && !R.setting.complete) h += '<div style="background:#fff3e0;border:1px solid #e65100;color:#bf360c;border-radius:6px;padding:6px 8px;font-size:12.5px;line-height:1.4;margin-bottom:6px;">'
      + (per ? '<b>⚠ No complete assonance.</b> The four pillars of this chart do not form one complete setting, neither on the Elements nor on the Periods.</div>'
             : '<b>⚠ No complete assonance.</b> Not all four pillars take part in one setting, neither on the Elements nor on the Periods.</div>');
    if (!R.blood && R.voices.length < 4) h += para('<span style="color:#999;">No hour given: three voices (Year, Month, Day). Add the time for the Hour pillar and the Blood Link check.</span>');
    h += '<div style="overflow-x:auto;"><table style="border-collapse:collapse;width:100%;"><tr><th ' + th + '>Pillar</th><th ' + th + '>Hexagram</th><th ' + th + '>Element</th><th ' + th + '>Period</th><th ' + th + '>Note · frequency</th><th ' + th + '>In the chord</th><th ' + th + '>Alone</th></tr>';
    ['hour', 'day', 'month', 'year'].forEach(function (k) {
      var v = R.by[k]; if (!v) return;
      var fn = k === o.centre ? '<b style="color:#b71c1c;">Centre · binaural carrier</b>' : (k === 'year' ? 'Deep bass (foundation)' : k === 'hour' ? 'Upper harmonic' : k === 'day' ? 'Harmonic heart' : 'Middle voice');
      h += '<tr' + (k === o.centre ? ' style="background:#fff8e1;"' : '') + '><td ' + td + '><b>' + LBL[k] + '</b><br>' + v.gz + ' ' + v.py + '</td>'
        + '<td ' + td + '>' + v.hex + ' ' + esc(v.name) + (v.role ? ' <b style="color:' + (v.role === 'P' ? '#d40000' : '#0044cc') + ';">' + v.role + '</b>' : '') + '</td>'
        + '<td ' + td + '><b>' + v.num + '</b> ' + v.el + '</td><td ' + td + '>' + v.per + '</td>'
        + '<td ' + td + '>' + v.wuyin + ' · ' + v.note + ' <b>' + hz(v.f) + ' Hz</b></td><td ' + td + '>' + fn + '</td><td ' + td + ' nowrap>' + pb('P', k) + '</td></tr>';
    });
    h += '</table></div>';

    // the chord
    var pr = pairs(RX), rough = pr.filter(function (p) { return !p.iv.ok; });
    var ch = para('Notes together: <b>' + RX.voices.map(function (v) { return v.note; }).join(' · ') + '</b>. '
      + (rough.length ? '<span style="color:#b71c1c;">' + rough.length + ' of ' + pr.length + ' pairs are a major second (two neighbouring notes: rough beating, acoustic tension).</span>'
                      : '<span style="color:#2e7d32;">No rough interval: only unisons, octaves, fifths / fourths and minor thirds.</span>')
      + (R.setting.known && !R.setting.complete ? ' <span style="color:#bf360c;">The notes may agree, but the setting is not complete.</span>' : ''));
    ch += pr.map(function (p) {
      return '<div style="font-size:12.5px;line-height:1.4;margin:3px 0;' + (p.iv.ok ? '' : 'color:#b71c1c;') + '">' + lab(p.a) + ' ' + p.a.note + ' + ' + lab(p.b) + ' ' + p.b.note
        + ' → <b>' + p.iv.name + '</b>' + (p.rel ? ' · ' + p.rel : (p.iv.ok ? '' : ' · ' + p.a.el + ' against ' + p.b.el + (R.blood ? ', same family but no relation between the two Element numbers' : ', no XKDG relation'))) + '</div>';
    }).join('');
    if (R.items.length) ch += para('<span style="color:#555;">XKDG reading of the date: ' + R.items.map(esc).join(' · ') + '</span>');
    h += box(per ? '🎼 The chord of the birth chart' : '🎼 The chord of the date', ch, true);

    // the beat
    var bt = para('Periods: <b>' + ['hour', 'day', 'month', 'year'].filter(function (k) { return R.by[k]; }).map(function (k) { return LBL[k] + ' ' + R.by[k].per; }).join(' · ') + '</b>.'
      + (B.pure ? ' Pure Period: all the voices pulse in phase on the same beat.' : ''));
    if (o.auto) {
      RH.groups.forEach(function (g) {
        bt += para('<span style="color:#2e7d32;"><b>' + g.keys.map(function (k) { return LBL[k] + ' ' + R.by[k].per; }).join(' · ') + '</b> → ' + g.why + ': they pulse together, in phase, at <b>' + g.beat + ' Hz</b>.</span>');
      });
      RH.left.forEach(function (k) {
        bt += para('<span style="color:#bf360c;"><b>' + LBL[k] + ' ' + R.by[k].per + '</b> does not integrate: it keeps its own pulse of <b>' + R.by[k].per + ' Hz</b> — a slight rhythmic dissonance against the others.</span>');
      });
      if (!RH.groups.length && !SEL.length) bt += para('No relation between the Periods: only the centre (' + LBL[o.centre] + ') pulses, at 10 Hz.');
      RH.joined.forEach(function (j) {
        bt += para('<span style="color:#1b5e20;">🌿 With the cure <b>' + j.by.hex + ' ' + esc((typeof HEX_NAMES !== 'undefined' && HEX_NAMES[j.by.hex]) || '') + '</b> (Period ' + j.by[BEAT_FROM] + '), <b>' + LBL[j.key] + ' ' + R.by[j.key].per
          + '</b> joins the others and pulses in phase at <b>' + RH.mainBeat + ' Hz</b>.</span>');
      });
      if (SEL.length && RH.whole) bt += para('<b style="color:#1b5e20;">✓ With the chosen cure' + (SEL.length > 1 ? 's' : '') + ' the whole chart pulses in phase at ' + RH.mainBeat + ' Hz.</b>');
    } else bt += para('Chosen beat: <b>' + o.beat + ' Hz</b> on the centre only (selector above). "Automatic" lets every pillar pulse by its Period.');
    h += box('🥁 The beat (from the Periods)', bt, true);

    // cures (birth charts)
    if (_CU) {
      var cu = '';
      if (_CU.none) cu = para(esc(_CU.none));
      else if (!_CU.list.length) cu = para('No cure hexagram found for this chart.');
      else {
        cu += para('Isolated in this chart: <b>' + _CU.iso.map(function (x) { return LBL[x.pillar] + ' ' + (x.f === 'qi' ? 'Element ' : 'Period ') + x.value; }).join(' · ')
          + '</b>. The hexagrams below are the cures the app finds for it (Person view). Tap one or more: a cure is a fifth pillar. It replaces none of the others; it is one more voice of the chord, and the pillar it reaches on the Periods pulses in phase with the rest.');
        cu += '<div style="margin:4px 0;">' + _CU.list.map(function (c) {
          var on = !!_cureSel[c.hex], nm = (typeof HEX_NAMES !== 'undefined' && HEX_NAMES[c.hex]) || '';
          return '<button onclick="xkdgAudioCure(' + c.hex + ')" title="' + (c.kind === 'family' ? 'Family cure' + (c.family ? ': ' + esc(c.family.join(', ')) : '') : 'Main cure') + (c.voidW ? ' — void warning' : '') + '" style="margin:2px 4px 2px 0;padding:4px 9px;border-radius:14px;font-size:12px;cursor:pointer;border:1.5px solid #2e7d32;'
            + (on ? 'background:#2e7d32;color:#fff;font-weight:bold;' : 'background:#fff;color:#1b5e20;') + '">' + (on ? '✓ ' : '') + c.hex + ' ' + esc(nm) + ' · El ' + c.qi + ' · Per ' + c.yun + (c.kind === 'family' ? ' ★' : '') + (c.harm ? ' ✦' : '') + (c.voidW ? ' ⚠' : '') + '</button>';
        }).join('') + '</div>';
        cu += '<div style="font-size:11px;color:#777;">★ family cure · ✦ brings two settings to one · ⚠ void on the cure (see the Person view).</div>';
        if (SEL.length) cu += para('Chosen: ' + SEL.map(function (c) { var v = cureVoice(c); return '<b>' + c.hex + ' ' + esc(v.name) + '</b> → ' + v.el + ' ' + v.note + ' ' + hz(v.f) + ' Hz'; }).join(' · ')
          + '. Listen with <b>Mode B</b> below.') + '<button style="' + btn + '" onclick="xkdgAudioCure(0)">Clear the cures</button>';
      }
      h += box('🌿 5th pillar cure', cu, true);
    }

    // Mode A
    var a = para('<b>Mode A — quick 2-channel binaural.</b> The centre (' + LBL[o.centre] + ', ' + c.hex + ' ' + esc(c.name) + ') is the carrier on the left ear; the right ear adds the beat: '
      + '<b>Left ' + hz(c.f) + ' Hz / Right ' + hz(c.f + cb) + ' Hz</b> (' + cb + ' Hz beat).') + pb('A');
    R.voices.forEach(function (v) {
      if (v.key === o.centre) return; var df = Math.abs(v.f - c.f);
      if (df < 1 || df > 50) return;
      var lo = Math.min(v.f, c.f), hi = Math.max(v.f, c.f);
      a += para('<b>Direct resonance ' + LBL[o.centre] + ' + ' + LBL[v.key] + ':</b> Left ' + hz(lo) + ' Hz / Right ' + hz(hi) + ' Hz — the natural gap between the two notes is a ' + hz(df) + ' Hz beat.') + pb('D', o.centre + '+' + v.key);
    });
    // Mode B
    var b = para('<b>Mode B — ' + (SEL.length ? 'the "concert" with the cure' + (SEL.length > 1 ? 's' : '') : 'four-voice "concert"') + '.</b> ' + RX.voices.map(function (v) { return lab(v) + ' ' + hz(v.f) + ' Hz'; }).join(' · ')
      + '. Pure sine voices at low level; the ' + LBL[o.centre] + ' in the centre and slightly louder, Year 25% left, Hour 25% right. '
      + (o.auto ? 'Each voice pulses as described in "The beat": ' + RX.voices.map(function (v) { return lab(v) + ' ' + (BO[v.key] ? BO[v.key] + ' Hz' : 'steady'); }).join(' · ') + '.'
                : 'The ' + o.beat + ' Hz beat runs only on the ' + LBL[o.centre] + ' voice.')) + pb('B');
    h += box('🎧 Listen', a + b, true);

    var r = para('<b>Stereo headphones</b>, comfortable volume, 15–20 minutes' + (per ? '.' : ', preferably before the chosen date is activated.'));
    r += para('<b>On iPhone</b> the live player stops when the screen locks: use ⬇ WAV and play the file.');
    r += para('<span style="color:#b71c1c;">Listening is a traditional tool of attunement and awareness; it does not replace medical advice. Do not use while driving.</span>');
    h += box('ℹ️ Practical rules', r, false);
    h += '<div style="font-size:10px;color:#999;margin-top:6px;line-height:1.5;">Experimental (Edu, 06/12/2026). A4 = 440 Hz. Element number → note (1-6 Water A, 2-7 Fire G, 3-8 Wood E, 4-9 Metal D); '
      + 'Year octave 2, Month and Day octave 3, Hour octave 4' + (_oct ? ' (here all one octave lower: deep pitch)' : '') + '. Period numbers → beat. The sound is generated on the device: no audio file is stored.</div>';
    out.innerHTML = h;
  }

  function allowed() { try { return typeof window.xkdgNayinAllowed === 'function' && window.xkdgNayinAllowed(); } catch (e) { return false; } }
  function open(at) {
    if (!allowed()) return;
    var ov = $('xkdgaudio-overlay');
    if (!ov) {
      var sel = 'padding:5px;border:1px solid #9fa8da;border-radius:5px;font-size:13px;max-width:100%;';
      ov = document.createElement('div');
      ov.id = 'xkdgaudio-overlay';
      ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(10,12,40,.55);display:flex;align-items:flex-start;justify-content:center;padding:20px;overflow:auto;';
      ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
      ov.innerHTML =
          '<div style="background:#fff;border-radius:12px;max-width:820px;width:100%;padding:16px;box-shadow:0 12px 44px rgba(0,0,0,.32);">'
        +   '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">'
        +     '<div style="font-size:16px;font-weight:bold;color:#283593;">♫ XKDG Frequencies 玄空大卦 <span style="font-size:11px;color:#b26a00;font-weight:normal;">experimental</span></div>'
        +     '<button onclick="xkdgAudioClose()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#888;line-height:1;">✕</button>'
        +   '</div>'
        +   '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px;">'
        +     '<select id="xa-who" onchange="xkdgAudioCompute()" style="' + sel + '"></select>'
        +     '<span id="xa-date-row"><input id="xa-date" type="date" onchange="xkdgAudioCompute()" style="' + sel + '"> '
        +     '<input id="xa-time" type="time" onchange="xkdgAudioCompute()" style="' + sel + '" title="Gives the Hour pillar"></span>'
        +     '<select id="xa-centre" onchange="xkdgAudioCompute(1)" style="' + sel + 'font-size:12px;"><option value="auto">Centre: automatic (Parent of a Blood Link, else Day)</option>'
        +       '<option value="day">Centre: Day</option><option value="month">Centre: Month</option></select>'
        +   '</div>'
        +   '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px;color:#555;margin-bottom:6px;">'
        +     'Beat <select id="xa-beat" onchange="xkdgAudioCompute(1)" style="' + sel + 'font-size:12px;"></select>'
        +     '<select id="xa-reg" onchange="xkdgAudioCompute(1)" style="' + sel + 'font-size:12px;"><option value="std">Pitch: standard</option><option value="deep">Pitch: deep · one octave lower</option></select>'
        +     '<select id="xa-min" style="' + sel + 'font-size:12px;"><option value="15">15 min</option><option value="20" selected>20 min</option><option value="30">30 min</option></select>'
        +     'Volume <input id="xa-vol" type="range" min="5" max="60" value="25" style="width:90px;">'
        +     '<button onclick="xkdgAudioStop()" style="border:1px solid #c62828;color:#c62828;background:#fff;border-radius:6px;font-size:12px;padding:3px 10px;cursor:pointer;">■ Stop</button>'
        +   '</div>'
        +   '<div id="xa-status" style="font-size:12px;color:#283593;min-height:16px;margin-bottom:4px;"></div>'
        +   '<div id="xa-out"></div>'
        + '</div>';
      document.body.appendChild(ov);
    }
    // A given date and hour (Date Selection result), else the date and time of the main calendar.
    var d = at && at.date, t = at && at.date ? (at.time || '') : '';
    if (!d) { d = ($('date') || {}).value; t = ($('time') || {}).value || ''; }
    if (!d) { var n = new Date(); d = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2); }
    $('xa-date').value = d; $('xa-time').value = t; $('xa-centre').value = 'auto';
    // person selector: "A calendar date" first, then Person A / B and the saved people; a Date Selection result is always a date
    var list = people(), ws = $('xa-who'), keep = (at && at.date) ? '' : ws.value;
    ws.innerHTML = '<option value="">A calendar date</option>' + list.map(function (x) { return '<option value="' + esc(x.name) + '">Birth of ' + esc(x.name) + (x.time ? '' : ' (no hour)') + '</option>'; }).join('');
    ws.value = (keep && list.some(function (x) { return x.name === keep; })) ? keep : '';
    ov.style.display = 'flex';
    compute();
  }
  function stop() { try { eng().stop(); } catch (e) {} }
  function close() { stop(); var ov = $('xkdgaudio-overlay'); if (ov) ov.style.display = 'none'; }

  window.openXkdgAudio = function () { open(null); };
  window.openXkdgAudioFor = function (at) { open(at || null); };
  window.xkdgAudioClose = close;
  window.xkdgAudioCompute = function (keep) { compute(!!keep); };
  window.xkdgAudioCure = function (hex) { if (!hex) _cureSel = {}; else _cureSel[hex] = !_cureSel[hex]; compute(true); };
  window.xkdgAudioPlay = doPlay;
  window.xkdgAudioSave = doSave;
  window.xkdgAudioStop = stop;
  window.XKDGAudio = { build: build, fromPillars: fromPillars, pairs: pairs, beats: beats, sessA: sessA, sessB: sessB, rhythm: rhythm, cures: cures, rhythmCured: rhythmCured };
})();
