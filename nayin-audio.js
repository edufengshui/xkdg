/**
 * nayin-audio.js — NA YIN AUDIO FREQUENCIES (experimental, Edu 06/12/2026)
 * ---------------------------------------------------------------------------
 * Source: Edu's guide "Guida alle Frequenze Audio del Sistema Na Yin e dei 60 Jia Zi" (Google Drive).
 *
 * Conventions of the guide:
 *  - equal temperament, A4 = 440 Hz;
 *  - pentatonic (Wuyin) note by element, for the Na Yin and the stems:
 *      Earth = Gong (C), Metal = Shang (D), Wood = Jue (E), Fire = Zhi (G), Water = Yu (A);
 *  - Na Yin carrier = octave 3; Yang stem = octave 3 (Tai), Yin stem = octave 2 (Shao);
 *  - branches = the 12 Lülü, chromatic from Zi = C3 up to Hai = B3;
 *  - binaural pair = Na Yin carrier on the LEFT ear, carrier + beat on the RIGHT ear.
 * Every value of the guide's 60-pillar table is reproduced by these rules (checked row by row).
 *
 * Input: a person (birth date, hour optional) or any calendar date (hour optional), pillars
 * in true solar time (XKDGSolarTime). Output (English): frequencies of each pillar, the
 * listening methods of the guide, the rebalancing suggestions, and a live player (Web Audio:
 * no audio file is stored anywhere) with an optional WAV download made on the device.
 *
 * Experimental: visible only to the licences in XKDG_NAYIN_OWNERS (app-bazi.js xkdgNayinAllowed).
 * Charts -> "♫ Na Yin Frequencies".  window.openNayinAudio()
 * Date Selection results -> ♫ chip on each date/hour (Edu 06/12/2026).  window.openNayinAudioFor({date, time})
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var STEMS = '甲乙丙丁戊己庚辛壬癸', BR = '子丑寅卯辰巳午未申酉戌亥';
  var STEM_PY = ['Jia', 'Yi', 'Bing', 'Ding', 'Wu', 'Ji', 'Geng', 'Xin', 'Ren', 'Gui'];
  var BR_PY = ['Zi', 'Chou', 'Yin', 'Mao', 'Chen', 'Si', 'Wu', 'Wei', 'Shen', 'You', 'Xu', 'Hai'];
  var LULU = ['Huangzhong', 'Dalü', 'Taicu', 'Jiazhong', 'Guxian', 'Zhonglü', 'Ruibin', 'Linzhong', 'Yize', 'Nanlü', 'Wuyi', 'Yingzhong'];
  var NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  var STEM_EL = ['Wood', 'Wood', 'Fire', 'Fire', 'Earth', 'Earth', 'Metal', 'Metal', 'Water', 'Water'];
  var BR_EL = ['Water', 'Earth', 'Wood', 'Wood', 'Earth', 'Fire', 'Fire', 'Earth', 'Metal', 'Metal', 'Earth', 'Water'];
  // Wuyin: element -> [semitone from C, note name]
  var WUYIN = { Earth: [0, 'Gong 宮'], Metal: [2, 'Shang 商'], Wood: [4, 'Jue 角'], Fire: [7, 'Zhi 徵'], Water: [9, 'Yu 羽'] };
  var GEN = { Wood: 'Fire', Fire: 'Earth', Earth: 'Metal', Metal: 'Water', Water: 'Wood' };   // A generates GEN[A]
  var CTRL = { Wood: 'Earth', Earth: 'Water', Water: 'Fire', Fire: 'Metal', Metal: 'Wood' };  // A controls CTRL[A]
  function resourceOf(e) { for (var k in GEN) if (GEN[k] === e) return k; return null; }
  // Na Yin of the 30 pairs of the 60 Jia Zi (same English names as app-bazi.js NAYIN).
  var NY = [['Metal', 'Metal in the Sea'], ['Fire', 'Fire in Furnace'], ['Wood', 'Wood in Forest'], ['Earth', 'Road Side Earth'],
    ['Metal', 'Metal in Sword'], ['Fire', 'Fire on Mountain'], ['Water', 'Water in Stream'], ['Earth', 'Earth on Fortress'],
    ['Metal', 'White Molten Metal'], ['Wood', 'Wood of Willow'], ['Water', 'Water in Spring'], ['Earth', 'Earth on House'],
    ['Fire', 'Lightning Fire'], ['Wood', 'Wood of Pine Tree'], ['Water', 'Forever Running Water'], ['Metal', 'Metal in Sand'],
    ['Fire', 'Fire on Slope'], ['Wood', 'Wood on Plain'], ['Earth', 'Earth on Wall'], ['Metal', 'Gold Foil Metal'],
    ['Fire', 'Fire of Lamp'], ['Water', 'Water in Milky Way'], ['Earth', 'Earth on Highway'], ['Metal', 'Gold in Jewelry'],
    ['Wood', 'Mulberry Wood'], ['Water', 'Water in River'], ['Earth', 'Earth in Sand'], ['Fire', 'Fire in Heaven'],
    ['Wood', 'Guava Wood'], ['Water', 'Ocean Water']];
  var BEATS = [['delta', 'Delta δ · 2 Hz · deep sleep, physical recovery', 2], ['theta', 'Theta θ · 7.83 Hz · deep relaxation, meditation, grounding', 7.83],
    ['alpha', 'Alpha α · 10 Hz · calm alertness, rebalancing', 10], ['beta', 'Beta β · 16 Hz · focus, study, analytical work', 16],
    ['gamma', 'Gamma γ · 38.16 Hz · short sessions of maximum focus', 38.16]];

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function r2(x) { return Math.round(x * 100) / 100; }
  function hz(x) { return r2(x).toFixed(2); }
  // semitone offset from C, octave -> Hz (A4 = 440)
  function freq(semi, oct) { return 440 * Math.pow(2, ((oct + 1) * 12 + semi - 69) / 12); }
  function noteName(semi, oct) { return NOTE_NAMES[semi] + oct; }
  function elementNote(el, oct) { var w = WUYIN[el]; return { el: el, wuyin: w[1], name: noteName(w[0], oct), hz: r2(freq(w[0], oct)) }; }

  // ---- one pillar -------------------------------------------------------------------------
  function pillar(gz) {
    var s = STEMS.indexOf(gz.charAt(0)), b = BR.indexOf(gz.charAt(1));
    if (s < 0 || b < 0 || (s % 2) !== (b % 2)) return null;
    var idx = 0; while ((idx % 10) !== s || (idx % 12) !== b) idx++;
    var ny = NY[Math.floor(idx / 2)], yang = s % 2 === 0;
    return {
      gz: gz, num: idx + 1, py: STEM_PY[s] + ' ' + BR_PY[b], yang: yang,
      nayin: { name: ny[1], note: elementNote(ny[0], 3) },
      stem: { cn: gz.charAt(0), py: STEM_PY[s], note: elementNote(STEM_EL[s], yang ? 3 : 2), pole: yang ? 'Yang · Tai' : 'Yin · Shao' },
      branch: { cn: gz.charAt(1), py: BR_PY[b], lulu: LULU[b], name: noteName(b, 3), hz: r2(freq(b, 3)), el: BR_EL[b] }
    };
  }

  // ---- input: people and dates ------------------------------------------------------------
  function people() {
    var out = [], seen = {};
    var lon0 = parseFloat(($('longitude') || {}).value), utc0 = parseFloat(($('utc-offset') || {}).value);
    [['A', 'person-name', 'person-date', 'person-time'], ['B', 'person-name-b', 'person-date-b', 'person-time-b']].forEach(function (s) {
      var nm = (($(s[1]) || {}).value || '').trim(), date = ($(s[2]) || {}).value, time = ($(s[3]) || {}).value;
      if (!nm || !date) return;
      var g = null; try { g = window._personBirthGeo(s[0]); } catch (e) {}
      out.push({ name: nm, date: date, time: time || '', lon: g ? g.lon : lon0, utc: g ? g.utc : utc0, dst: !!(g && g.dst) });
      seen[nm] = 1;
    });
    var all = {}; try { all = window.xkdgPersonsAll() || {}; } catch (e) {}
    Object.keys(all).sort().forEach(function (k) {
      var r = all[k];
      if (seen[k] || !r || !r.date) return;
      var time = ((r.depth || 4) >= 4 && r.time) ? r.time : '';
      out.push({ name: k, date: r.date, time: time, lon: isFinite(r.birthLon) ? r.birthLon : lon0,
                 utc: isFinite(r.birthUtc) ? r.birthUtc : utc0, dst: !!r.birthDst });
    });
    return out;
  }

  // {year, month, day, hour|null} as Jia Zi strings, in true solar time.
  function pillarsOf(date, time, lon, utc, dst) {
    var d = String(date || '').split('-').map(Number);
    if (d.length !== 3 || !d[0]) return null;
    var hasTime = !!time, t = (time || '12:00').split(':').map(Number);
    if (!isFinite(lon)) lon = 0;
    if (!isFinite(utc)) utc = 0;
    var P = null;
    try { P = window.XKDGSolarTime.pillarsFromCivil(d[0], d[1], d[2], t[0] || 0, t[1] || 0, 0, lon, -(utc * 60 + (dst ? 60 : 0))); } catch (e) {}
    if (!P) return null;
    return { year: P.year, month: P.month, day: P.day, hour: hasTime ? P.hour : null };
  }

  // ---- rebalancing estimate (guide §5) ------------------------------------------------------
  // A rough count, labelled as such: stems and branch main qi weigh 1, the month branch 2.
  function balance(P) {
    var cnt = { Wood: 0, Fire: 0, Earth: 0, Metal: 0, Water: 0 }, total = 0;
    var keys = ['year', 'month', 'day', 'hour'];
    keys.forEach(function (k) {
      if (!P[k]) return;
      var s = STEMS.indexOf(P[k].charAt(0)), b = BR.indexOf(P[k].charAt(1)), wb = k === 'month' ? 2 : 1;
      cnt[STEM_EL[s]] += 1; cnt[BR_EL[b]] += wb; total += 1 + wb;
    });
    var dm = STEM_EL[STEMS.indexOf(P.day.charAt(0))], res = resourceOf(dm);
    var support = cnt[dm] + cnt[res], ratio = support / total;
    var mb = BR.indexOf(P.month.charAt(1));
    var cold = cnt.Water + cnt.Metal + ([11, 0, 1].indexOf(mb) >= 0 ? 1 : 0);
    var hot = cnt.Fire + ([5, 6, 7].indexOf(mb) >= 0 ? 1 : 0);
    ['year', 'month', 'day', 'hour'].forEach(function (k) { if (P[k] && (P[k].charAt(1) === '未' || P[k].charAt(1) === '戌')) hot += 0.5; });   // dry earth
    return {
      dm: dm, res: res, out: GEN[dm], ctrl: (function () { for (var k in CTRL) if (CTRL[k] === dm) return k; return null; })(),
      counts: cnt, total: total, support: support,
      strength: ratio >= 0.55 ? 'strong' : (ratio <= 0.4 ? 'weak' : 'balanced'),
      temp: cold - hot >= 2 ? 'cold' : (hot - cold >= 2 ? 'hot' : 'balanced')
    };
  }
  function corrections(B, dmYang) {
    var dmOct = dmYang ? 3 : 2;
    return [
      { key: 'weak', on: B.strength === 'weak', title: 'Day Master too weak',
        accent: 'the Day Master (' + B.dm + ') or its Resource (' + B.res + ')',
        reg: 'comfortable octave 2 or 3; slow Theta / Alpha beat (6–10 Hz) to recharge and stabilise',
        play: { carrier: elementNote(B.dm, dmOct).hz, beat: 8, label: B.dm + ' ' + elementNote(B.dm, dmOct).name } },
      { key: 'strong', on: B.strength === 'strong', title: 'Day Master too strong',
        accent: 'the Output element (' + B.out + ', drains the excess) or the Controlling element (' + B.ctrl + ')',
        reg: 'clear octave 3; fluid high Alpha / low Beta beat (10–16 Hz) to help release',
        play: { carrier: elementNote(B.out, 3).hz, beat: 12, label: B.out + ' ' + elementNote(B.out, 3).name } },
      { key: 'cold', on: B.temp === 'cold', title: 'Chart too cold (excess Water / Metal)',
        accent: 'Fire (G3 – 196.00 Hz) and Wood (E3 – 164.81 Hz)',
        reg: 'octave 3, bright and warm; active high Alpha / Beta beats (12–18 Hz)',
        play: { carrier: 196, beat: 14, label: 'Fire G3', drone: [164.81] } },
      { key: 'hot', on: B.temp === 'hot', title: 'Chart too hot or dry (excess Fire / dry Earth)',
        accent: 'Water (A2 – 110.00 Hz) and Metal (D2 – 73.42 / D3 – 146.83 Hz)',
        reg: 'octave 2, deep and cooling; slow Theta / low Alpha beats (6–9 Hz)',
        play: { carrier: 110, beat: 7.83, label: 'Water A2', drone: [73.42] } }
    ];
  }

  // ---- audio --------------------------------------------------------------------------------
  // A session is a list of tones {f, ch:'L'|'R'|'LR', t0, t1, fade, g}, seconds. The same list feeds
  // the live player (Web Audio) and the WAV download, so what is heard is what is saved.
  var XFADE = 12, EDGE = 8;
  function binaural(carrier, beat, t0, t1, fade, g) {
    return [{ f: carrier, ch: 'L', t0: t0, t1: t1, fade: fade, g: g }, { f: carrier + beat, ch: 'R', t0: t0, t1: t1, fade: fade, g: g }];
  }
  function sessionFor(kind, S, opt) {
    var beat = opt.beat, tones = [], lst = S.list, i, t;
    if (kind === 'journey') {
      var seg = opt.segMin * 60;
      for (i = 0; i < lst.length; i++) {
        t = i * seg;
        tones = tones.concat(binaural(lst[i].p.nayin.note.hz, beat, Math.max(0, t - (i ? XFADE / 2 : 0)), t + seg + (i < lst.length - 1 ? XFADE / 2 : 0), i ? XFADE : EDGE, 1));
      }
      return { tones: tones, dur: lst.length * seg, title: 'Four Pillars Journey' };
    }
    var dur = opt.totMin * 60;
    if (kind === 'drone') {
      var seen = {};
      lst.forEach(function (x) { var f = x.p.nayin.note.hz; if (!seen[f]) { seen[f] = 1; tones.push({ f: f, ch: 'LR', t0: 0, t1: dur, fade: EDGE, g: 0.22 }); } });
      var core = S.byKey[opt.droneCore] || S.byKey.day;
      return { tones: tones.concat(binaural(core.p.nayin.note.hz, beat, 0, dur, EDGE, 1)), dur: dur, title: 'Harmonic drone + ' + opt.droneCore + ' beat' };
    }
    if (kind === 'synth') return { tones: binaural(S.byKey.month.p.nayin.note.hz, beat, 0, dur, EDGE, 1), dur: dur, title: 'Month + Day synthesis' };
    if (kind === 'single') return { tones: binaural(opt.carrier, opt.beatOverride || beat, 0, dur, EDGE, 1).concat((opt.drone || []).map(function (f) { return { f: f, ch: 'LR', t0: 0, t1: dur, fade: EDGE, g: 0.22 }; })), dur: dur, title: opt.title };
    return null;
  }

  var _ac = null, _timer = null, _end = 0, _stId = 'ny-status';
  // Per-channel gains of a tone: gl / gr when given (panned voices, xkdg-audio.js), else from ch and g.
  function gL(x) { return x.gl != null ? x.gl : (x.ch !== 'R' ? x.g : 0); }
  function gR(x) { return x.gr != null ? x.gr : (x.ch !== 'L' ? x.g : 0); }
  function stop() {
    if (_timer) { clearInterval(_timer); _timer = null; }
    if (_ac) { try { _ac.close(); } catch (e) {} _ac = null; }
    ['ny-status', _stId].forEach(function (id) { var st = $(id); if (st) st.textContent = ''; });
  }
  function play(sess, vol, statusId) {
    stop(); _stId = statusId || 'ny-status';
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { alert('This browser cannot generate audio.'); return; }
    // 'playback' asks the browser for a large output buffer: steady tones need no low latency, and on phones the small
    // default ('interactive') buffer underruns now and then, which is heard as crackles.
    var ac; try { ac = new AC({ latencyHint: 'playback' }); } catch (e) { ac = new AC(); }
    _ac = ac; try { if (ac.state === 'suspended' && ac.resume) ac.resume(); } catch (e) {}
    var master = ac.createGain(); master.gain.value = vol;
    var merger = ac.createChannelMerger(2); merger.connect(master); master.connect(ac.destination);
    var now = ac.currentTime + 0.1;
    sess.tones.forEach(function (x) {
      var o = ac.createOscillator(), a = now + x.t0, b = now + x.t1, f = Math.min(x.fade, (x.t1 - x.t0) / 2);
      o.type = 'sine'; o.frequency.value = x.f;
      [gL(x), gR(x)].forEach(function (lev, chn) {
        if (!lev) return;
        var g = ac.createGain();
        g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(lev, a + f);
        g.gain.setValueAtTime(lev, b - f); g.gain.linearRampToValueAtTime(0, b);
        o.connect(g); g.connect(merger, 0, chn);
      });
      o.start(a); o.stop(b + 0.05);
    });
    _end = now + sess.dur;
    var st = $(_stId);
    _timer = setInterval(function () {
      if (!_ac) return;
      var left = Math.max(0, _end - _ac.currentTime), m = Math.floor(left / 60), s = Math.floor(left % 60);
      if (st) st.textContent = '▶ ' + sess.title + ' · ' + m + ':' + (s < 10 ? '0' : '') + s + ' left';
      if (left <= 0) stop();
    }, 500);
  }

  // WAV, 16-bit stereo, 22 050 Hz (all tones are below 300 Hz), written in chunks.
  function wav(sess, vol) {
    var SR = 22050, n = Math.ceil(sess.dur * SR), CH = SR * 10, parts = [];
    var hdr = new DataView(new ArrayBuffer(44)), ws = function (o, s) { for (var i = 0; i < s.length; i++) hdr.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); hdr.setUint32(4, 36 + n * 4, true); ws(8, 'WAVE'); ws(12, 'fmt '); hdr.setUint32(16, 16, true);
    hdr.setUint16(20, 1, true); hdr.setUint16(22, 2, true); hdr.setUint32(24, SR, true); hdr.setUint32(28, SR * 4, true);
    hdr.setUint16(32, 4, true); hdr.setUint16(34, 16, true); ws(36, 'data'); hdr.setUint32(40, n * 4, true);
    parts.push(hdr.buffer);
    var tw = sess.tones.map(function (x) { return { w: 2 * Math.PI * x.f / SR, a: Math.round(x.t0 * SR), b: Math.round(x.t1 * SR), f: Math.max(1, Math.round(Math.min(x.fade, (x.t1 - x.t0) / 2) * SR)), L: gL(x), R: gR(x) }; });
    for (var s0 = 0; s0 < n; s0 += CH) {
      var len = Math.min(CH, n - s0), buf = new Int16Array(len * 2);
      for (var i = 0; i < len; i++) {
        var k = s0 + i, l = 0, r = 0;
        for (var j = 0; j < tw.length; j++) {
          var x = tw[j]; if (k < x.a || k >= x.b) continue;
          var env = 1; if (k - x.a < x.f) env = (k - x.a) / x.f; else if (x.b - k < x.f) env = (x.b - k) / x.f;
          var v = Math.sin(x.w * (k - x.a)) * env;
          l += v * x.L; r += v * x.R;
        }
        buf[i * 2] = Math.max(-32767, Math.min(32767, Math.round(l * vol * 32767)));
        buf[i * 2 + 1] = Math.max(-32767, Math.min(32767, Math.round(r * vol * 32767)));
      }
      parts.push(buf.buffer);
    }
    return new Blob(parts, { type: 'audio/wav' });
  }

  // ---- UI -------------------------------------------------------------------------------------
  var _S = null;   // current result {list:[{key,label,p}], byKey, B, title}
  function opts() {
    var b = ($('ny-beat') || {}).value || 'alpha', beat = 10;
    BEATS.forEach(function (x) { if (x[0] === b) beat = x[2]; });
    return { beat: beat, segMin: parseInt(($('ny-seg') || {}).value, 10) || 6, totMin: parseInt(($('ny-tot') || {}).value, 10) || 20,
             droneCore: ($('ny-core') || {}).value || 'day', vol: (parseInt(($('ny-vol') || {}).value, 10) || 25) / 100 };
  }
  function makeSess(kind, idx) {
    if (!_S) return null;
    var o = opts();
    if (kind === 'pillar') { var x = _S.list[idx]; o.carrier = x.p.nayin.note.hz; o.title = x.label + ' ' + x.p.py; return sessionFor('single', _S, o); }
    if (kind === 'fix') { var c = _S.fix[idx].play; o.carrier = c.carrier; o.beatOverride = c.beat; o.drone = c.drone; o.title = 'Rebalancing · ' + c.label; return sessionFor('single', _S, o); }
    return sessionFor(kind, _S, o);
  }
  function doPlay(kind, idx) { var s = makeSess(kind, idx); if (s) play(s, opts().vol); }
  function doSave(kind, idx) {
    var s = makeSess(kind, idx); if (!s) return;
    var mb = Math.round(s.dur * 22050 * 4 / 1048576);
    if (mb > 60 && !confirm('The file will be about ' + mb + ' MB (' + Math.round(s.dur / 60) + ' min). Continue?')) return;
    var st = $('ny-status'); if (st) st.textContent = 'Preparing the file…';
    setTimeout(function () {
      var blob = wav(s, opts().vol), a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = ('NaYin ' + _S.title + ' ' + s.title).replace(/[^\w\-]+/g, '_') + '.wav';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      if (st && !_ac) st.textContent = '';
    }, 30);
  }

  function compute() {
    var out = $('ny-out'); if (!out) return;
    var mode = ($('ny-mode') || {}).value || 'person', P = null, title = '', birth = mode === 'person';
    if (birth) {
      var sel = $('ny-who'), p = people().filter(function (x) { return sel && x.name === sel.value; })[0];
      if (!p) { out.innerHTML = '<div style="color:#888;font-size:12px;">Choose a person with a birth date.</div>'; _S = null; return; }
      P = pillarsOf(p.date, p.time, p.lon, p.utc, p.dst); title = p.name;
    } else {
      var d = ($('ny-date') || {}).value, t = ($('ny-time') || {}).value;
      var lon = parseFloat(($('longitude') || {}).value), utc = parseFloat(($('utc-offset') || {}).value), dst = false;
      try { dst = (typeof _dstOn !== 'undefined') ? !!_dstOn : !!window._dstOn; } catch (e) {}
      P = pillarsOf(d, t, lon, utc, dst); title = d + (t ? ' ' + t : '');
    }
    if (!P) { out.innerHTML = '<div style="color:#c0392b;font-size:12px;">Cannot compute the pillars for this date.</div>'; _S = null; return; }
    var keys = [['hour', 'Hour'], ['day', 'Day'], ['month', 'Month'], ['year', 'Year']], list = [], byKey = {};
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      if (!P[k]) return;
      var lbl = k.charAt(0).toUpperCase() + k.slice(1), x = { key: k, label: lbl, p: pillar(P[k]) };
      list.push(x); byKey[k] = x;
    });
    var B = birth ? balance(P) : null;
    _S = { list: list, byKey: byKey, B: B, title: title, fix: B ? corrections(B, STEMS.indexOf(P.day.charAt(0)) % 2 === 0) : [] };
    var o = opts();

    var btn = 'border:1px solid #80cbc4;background:#fff;border-radius:6px;font-size:12px;padding:3px 8px;cursor:pointer;margin:2px;';
    var pb = function (kind, i) { return '<button style="' + btn + '" onclick="nayinPlay(\'' + kind + '\',' + (i == null ? 'null' : i) + ')">▶ Play</button>'
      + '<button style="' + btn + '" onclick="nayinSave(\'' + kind + '\',' + (i == null ? 'null' : i) + ')">⬇ WAV</button>'; };
    var th = 'style="padding:4px 6px;border-bottom:2px solid #00897b;font-size:11px;color:#00695c;text-align:left;"';
    var td = 'style="padding:5px 6px;border-bottom:1px solid #e0f2f1;font-size:12.5px;vertical-align:top;"';

    // pillars table (Hour, Day, Month, Year: the app's column order)
    var h = '<div style="text-align:center;font-size:13px;color:#555;margin:4px 0 8px;">' + esc(title) + ' · '
      + keys.filter(function (k) { return P[k[0]]; }).map(function (k) { return k[1] + ' <b style="font-size:15px;">' + P[k[0]] + '</b>'; }).join(' · ')
      + (P.hour ? '' : ' <span style="color:#999;">(no hour given)</span>') + '</div>';
    h += '<div style="overflow-x:auto;"><table style="border-collapse:collapse;width:100%;"><tr><th ' + th + '>Pillar</th><th ' + th + '>Na Yin · carrier</th><th ' + th + '>Stem</th><th ' + th + '>Branch</th><th ' + th + '>Binaural L / R</th><th ' + th + '></th></tr>';
    keys.forEach(function (k) {
      var x = byKey[k[0]]; if (!x) return; var p = x.p, i = list.indexOf(x);
      h += '<tr><td ' + td + '><b>' + k[1] + '</b><br>' + p.gz + ' ' + p.py + '<br><span style="color:#999;font-size:11px;">#' + p.num + ' of 60</span></td>'
        + '<td ' + td + '><b>' + esc(p.nayin.name) + '</b><br>' + p.nayin.note.wuyin + ' · ' + p.nayin.note.name + ' <b>' + hz(p.nayin.note.hz) + ' Hz</b></td>'
        + '<td ' + td + '>' + p.stem.cn + ' ' + p.stem.py + ' (' + p.stem.note.el + ', ' + p.stem.pole + ')<br>' + p.stem.note.name + ' ' + hz(p.stem.note.hz) + ' Hz</td>'
        + '<td ' + td + '>' + p.branch.cn + ' ' + p.branch.py + ' (' + p.branch.lulu + ')<br>' + p.branch.name + ' ' + hz(p.branch.hz) + ' Hz</td>'
        + '<td ' + td + '><b>' + hz(p.nayin.note.hz) + ' / ' + hz(p.nayin.note.hz + o.beat) + '</b> Hz</td>'
        + '<td ' + td + ' nowrap>' + pb('pillar', i) + '</td></tr>';
    });
    h += '</table></div>';

    // listening methods (guide §4)
    var box = function (t, body, open) {
      return '<details' + (open ? ' open' : '') + ' style="margin-top:8px;border:1px solid #b2dfdb;border-radius:8px;padding:6px 10px;background:#f6fbfa;">'
        + '<summary style="cursor:pointer;font-weight:bold;color:#00695c;font-size:13px;">' + t + '</summary>' + body + '</details>';
    };
    var para = function (t) { return '<div style="font-size:12.5px;line-height:1.45;margin:5px 0;">' + t + '</div>'; };
    var n = list.length, segMin = o.segMin;
    var journeyOrder = list.map(function (x) { return x.label + ' ' + hz(x.p.nayin.note.hz) + ' Hz'; }).join(' → ');
    var m = '';
    m += para('<b>1. Four Pillars Journey</b> (the cleanest method). One pillar after the other, from the outside to the core: '
      + journeyOrder + '. ' + segMin + ' min per pillar (' + (n * segMin) + ' min in all), joined by a soft ' + XFADE + '-second cross-fade.') + pb('journey');
    m += para('<b>2. Harmonic drone + one central beat.</b> The Na Yin notes of the pillars play together as a very quiet background chord; the real binaural beat runs only on the '
      + '<select id="ny-core" onchange="nayinCompute()" style="font-size:12px;">'
      + '<option value="day"' + (o.droneCore === 'day' ? ' selected' : '') + '>Day pillar (the personal core)</option>'
      + '<option value="month"' + (o.droneCore === 'month' ? ' selected' : '') + '>Month pillar (the seasonal engine)</option></select>.') + pb('drone');
    m += para('<b>3. Month + Day synthesis</b> (short daily sessions). The Month Na Yin (' + hz(byKey.month.p.nayin.note.hz) + ' Hz) is the base frequency; '
      + 'choose the beat by the goal of the day (selector above).') + pb('synth');
    h += box('🎧 Listening methods', m, true);

    // rebalancing (guide §5), birth charts only
    if (B) {
      var c = B.counts, f = '';
      f += para('Two ways to listen: <b>mirror</b> (listen to your own pillars, above, to ground yourself and know yourself) or <b>corrective</b> '
        + '(stress the missing or compensating element, below).');
      f += para('<span style="color:#8d6e63;">Rough estimate from the chart (stems and main qi of the branches, month branch counted twice): '
        + 'Wood ' + c.Wood + ' · Fire ' + c.Fire + ' · Earth ' + c.Earth + ' · Metal ' + c.Metal + ' · Water ' + c.Water
        + '. Day Master <b>' + B.dm + '</b> looks <b>' + B.strength + '</b>; the chart looks <b>' + (B.temp === 'balanced' ? 'balanced in temperature' : 'too ' + B.temp)
        + '</b>. Your own reading of the chart (Yong Shen, Tiao Hou) comes first: use the row that fits it.</span>');
      _S.fix.forEach(function (x, i) {
        f += '<div style="margin:6px 0;padding:6px 8px;border-radius:6px;font-size:12.5px;line-height:1.4;' + (x.on ? 'background:#fff3b0;border:1px solid #e0c040;' : 'border:1px solid #e0e0e0;') + '">'
          + '<b>' + x.title + '</b>' + (x.on ? ' <span style="color:#b26a00;">← estimated for this chart</span>' : '')
          + '<br>Stress: ' + x.accent + '<br>Register and beat: ' + x.reg
          + '<br><span style="color:#555;">Session: ' + esc(x.play.label) + ' ' + hz(x.play.carrier) + ' / ' + hz(x.play.carrier + x.play.beat) + ' Hz'
          + (x.play.drone ? ' + soft ' + x.play.drone.map(hz).join(', ') + ' Hz' : '') + '</span><br>' + pb('fix', i) + '</div>';
      });
      h += box('⚖️ Rebalancing the chart with sound', f, true);
    }

    // practical rules + safety (guide §3, §5)
    var r = '';
    r += para('<b>Stereo headphones are required:</b> without separate left and right channels the binaural effect does not form.');
    r += para('<b>Low volume, enough time:</b> keep the sound just audible, as a soft background, for at least 15–20 minutes.');
    r += para('<b>How the pair is built:</b> the Na Yin note is the carrier on the left ear; the right ear gets the carrier plus the chosen beat. '
      + 'Two notes of the same pillar (e.g. Na Yin and Branch) can also be paired when their difference falls naturally within 40 Hz.');
    r += para('<b>Beats:</b> ' + BEATS.map(function (x) { return x[1]; }).join('; ') + '.');
    r += para('<b>On iPhone</b> the live player stops when the screen locks: for listening in bed, use ⬇ WAV and play the file.');
    r += para('<span style="color:#b71c1c;">Binaural beats act on the autonomic nervous system and can help relaxation, focus and stress. The link with the BaZi elements is a traditional '
      + 'practice of awareness and sound well-being, not a medical therapy. Do not listen while driving; ask a doctor first in case of epilepsy or neurological disorders.</span>');
    h += box('ℹ️ Practical rules', r, false);
    h += '<div style="font-size:10px;color:#999;margin-top:6px;line-height:1.5;">Experimental (Edu, 06/12/2026). Equal temperament, A4 = 440 Hz. '
      + 'Na Yin and stems on the pentatonic Wuyin (Earth C, Metal D, Wood E, Fire G, Water A; Yang stems octave 3, Yin stems octave 2), branches on the 12 Lülü from Zi = C3. '
      + 'The sound is generated on the device: no audio file is stored.</div>';
    out.innerHTML = h;
  }

  function modeUI() {
    var mode = ($('ny-mode') || {}).value || 'person';
    var a = $('ny-person-row'), b = $('ny-date-row');
    if (a) a.style.display = mode === 'person' ? '' : 'none';
    if (b) b.style.display = mode === 'person' ? 'none' : '';
    compute();
  }

  function allowed() { try { return typeof window.xkdgNayinAllowed === 'function' && window.xkdgNayinAllowed(); } catch (e) { return false; } }

  function open() {
    if (!allowed()) return;
    var ov = $('nayin-overlay');
    if (!ov) {
      var sel = 'padding:5px;border:1px solid #80cbc4;border-radius:5px;font-size:13px;max-width:100%;';
      var beats = BEATS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === 'alpha' ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('');
      var today = new Date(), iso = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
      ov = document.createElement('div');
      ov.id = 'nayin-overlay';
      ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,30,28,.55);display:flex;'
        + 'align-items:flex-start;justify-content:center;padding:20px;overflow:auto;';
      ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
      ov.innerHTML =
          '<div style="background:#fff;border-radius:12px;max-width:820px;width:100%;padding:16px;box-shadow:0 12px 44px rgba(0,0,0,.32);">'
        +   '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">'
        +     '<div style="font-size:16px;font-weight:bold;color:#00695c;">♫ Na Yin Frequencies 納音 <span style="font-size:11px;color:#b26a00;font-weight:normal;">experimental</span></div>'
        +     '<button onclick="nayinClose()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#888;line-height:1;">✕</button>'
        +   '</div>'
        +   '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px;">'
        +     '<select id="ny-mode" onchange="nayinMode()" style="' + sel + '"><option value="person">Birth date of a person</option><option value="date">A calendar date</option></select>'
        +     '<span id="ny-person-row"><select id="ny-who" onchange="nayinCompute()" style="' + sel + '"></select></span>'
        +     '<span id="ny-date-row" style="display:none;"><input id="ny-date" type="date" value="' + iso + '" onchange="nayinCompute()" style="' + sel + '"> '
        +       '<input id="ny-time" type="time" onchange="nayinCompute()" style="' + sel + '" title="Optional: gives the Hour pillar"></span>'
        +   '</div>'
        +   '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px;color:#555;margin-bottom:6px;">'
        +     'Beat <select id="ny-beat" onchange="nayinCompute()" style="' + sel + 'font-size:12px;">' + beats + '</select>'
        +     'Journey <select id="ny-seg" onchange="nayinCompute()" style="' + sel + 'font-size:12px;"><option value="5">5 min / pillar</option><option value="6" selected>6 min / pillar</option><option value="7">7 min / pillar</option></select>'
        +     'Other sessions <select id="ny-tot" style="' + sel + 'font-size:12px;"><option value="15">15 min</option><option value="20" selected>20 min</option><option value="30">30 min</option></select>'
        +     'Volume <input id="ny-vol" type="range" min="5" max="60" value="25" style="width:90px;">'
        +     '<button onclick="nayinStop()" style="border:1px solid #c62828;color:#c62828;background:#fff;border-radius:6px;font-size:12px;padding:3px 10px;cursor:pointer;">■ Stop</button>'
        +   '</div>'
        +   '<div id="ny-status" style="font-size:12px;color:#00695c;min-height:16px;margin-bottom:4px;"></div>'
        +   '<div id="ny-out"></div>'
        + '</div>';
      document.body.appendChild(ov);
    }
    var list = people(), who = $('ny-who'), keep = who.value;
    who.innerHTML = (list.length ? '' : '<option value="">— no person with a birth date —</option>')
      + list.map(function (x) { return '<option value="' + esc(x.name) + '">' + esc(x.name) + (x.time ? '' : ' (no hour)') + '</option>'; }).join('');
    if (keep && list.some(function (x) { return x.name === keep; })) who.value = keep;
    // A calendar date follows the main calendar (the date and time loaded in the main form), unless one is given.
    var at = arguments[0];
    if (at && at.date) {
      $('ny-mode').value = 'date'; $('ny-date').value = at.date; $('ny-time').value = at.time || '';
    } else if (!_opened) {
      var md = ($('date') || {}).value, mt = ($('time') || {}).value;
      if (md) { $('ny-date').value = md; $('ny-time').value = mt || ''; }
    }
    _opened = true;
    ov.style.display = 'flex';
    modeUI();
  }
  var _opened = false;
  // From a Date Selection result (app-bazi.js xkdgNayinFromScan): {date:'YYYY-MM-DD', time:'HH:MM'} civil wall clock.
  function openFor(at) { open(at || null); }
  function close() { stop(); var ov = $('nayin-overlay'); if (ov) ov.style.display = 'none'; }

  window.openNayinAudio = function () { open(); };
  window.openNayinAudioFor = openFor;
  window.nayinClose = close;
  window.nayinMode = modeUI;
  window.nayinCompute = compute;
  window.nayinPlay = doPlay;
  window.nayinSave = doSave;
  window.nayinStop = stop;
  window.XKDGNayinAudio = { people: people, pillar: pillar, pillarsOf: pillarsOf, balance: balance, sessionFor: sessionFor, wav: wav, play: play, stop: stop, isPlaying: function () { return !!_ac; } };
})();
