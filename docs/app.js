/* ATEEZ Tracker – front-end (doc du lieu tu data/*.json do GitHub Actions cap nhat) */
(function () {
  'use strict';

  var CATS = {
    schedule: { label: 'Schedule', fg: '#8FB4FF' },
    release: { label: 'Release', fg: '#C3A6FF' },
    tour: { label: 'Concert/Tour', fg: '#FFB27A' },
    merch: { label: 'Album/Merch', fg: '#7FE0B0' },
    charts: { label: 'Charts & Records', fg: '#E4F01C' },
    sns: { label: 'SNS', fg: '#FF9CCB' },
    video: { label: 'Video', fg: '#7FD8E8' },
    press: { label: 'Press', fg: '#C9CEE0' },
    official: { label: 'Official Announcement', fg: '#F3FA8A' },
    event: { label: 'Events & Collabs', fg: '#FF9C9C' }
  };
  var CAT_ORDER = ['schedule', 'release', 'tour', 'event', 'merch', 'charts', 'sns', 'video', 'press', 'official'];
  var MEMBERS = ['Hongjoong', 'Seonghwa', 'Yunho', 'Yeosang', 'San', 'Mingi', 'Wooyoung', 'Jongho'];
  var TIER = { official: 'Official', partner: 'Event partner', fan: 'Fan update', news: 'Press' };
  var WD = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var KST = 9 * 3600e3, VN = 7 * 3600e3, DAY = 86400e3;

  var ICONS = {
    today: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    news: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    photos: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 7"/>',
    funfacts: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/>',
    saved: '<path d="M6 3h12v18l-6-4-6 4z"/>'
  };
  var VIEWS = [['today', 'Today'], ['calendar', 'Calendar'], ['news', 'News'], ['photos', 'Photos'], ['saved', 'Saved']];

  var S = {
    items: [], events: [], facts: [], meta: {}, topics: {},
    cat: 'all', member: null, q: '', limit: 40,
    calMonth: null, calDay: null,
    saved: loadSaved()
  };

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : '#'; }
  function icon(name, size) {
    return '<svg width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
  }
  function t(s) { return s ? new Date(s).getTime() : NaN; }
  function shift(ms, off) { return new Date(ms + off); } // dung getUTC* tren ket qua
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hm(ms, off) { var d = shift(ms, off); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); }
  function dm(ms, off) { var d = shift(ms, off); return d.getUTCDate() + '/' + (d.getUTCMonth() + 1); }
  function dayKey(ms, off) { var d = shift(ms, off); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function dayLabel(key) {
    var p = key.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    var today = dayKey(Date.now(), VN), yest = dayKey(Date.now() - DAY, VN);
    var base = DOW[d.getUTCDay()] + ' ' + (+p[2]) + '/' + (+p[1]);
    if (key === today) return 'Today · ' + base;
    if (key === yest) return 'Yesterday · ' + base;
    return base + (+p[0] !== new Date().getFullYear() ? '/' + p[0] : '');
  }
  function ago(ms) {
    var m = Math.round((Date.now() - ms) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60);
    if (h < 48) return h + 'h ago';
    return Math.round(h / 24) + ' days ago';
  }
  function dday(ms) {
    var a = Date.parse(dayKey(ms, KST)), b = Date.parse(dayKey(Date.now(), KST));
    var n = Math.round((a - b) / DAY);
    return n <= 0 ? 'D-DAY' : 'D-' + n;
  }
  function loadSaved() { try { return JSON.parse(localStorage.getItem('ateez-saved') || '{}'); } catch (e) { return {}; } }
  function persistSaved() { try { localStorage.setItem('ateez-saved', JSON.stringify(S.saved)); } catch (e) { /* bo qua */ } }
  function title(it) { return it.title_en || it.title; }
  function summary(it) {
    if (it.summary_en) return it.summary_en;
    var txt = (it.text || '').replace(/^(안녕하세요\.?|Hello[.,]?)\s*/i, '').replace(/^(KQ\s*엔터테인먼트입니다\.?|This is KQ Entertainment\.?)\s*/i, '');
    if (txt.indexOf(it.title) === 0) txt = txt.slice(it.title.length);
    txt = txt.trim();
    return txt.length > 260 ? txt.slice(0, 259) + '…' : txt;
  }
  function matches(it) {
    if (S.member && (it.members || []).indexOf(S.member) < 0) return false;
    if (S.q) {
      var hay = (title(it) + ' ' + it.title + ' ' + (it.summary_en || '') + ' ' + (it.text || '') + ' ' + (it.members || []).join(' ')).toLowerCase();
      if (hay.indexOf(S.q) < 0) return false;
    }
    return true;
  }
  function eventMatches(e) {
    if (S.member && e.members && e.members.length && e.members.indexOf(S.member) < 0) return false;
    if (S.q && (e.label + ' ' + e.title).toLowerCase().indexOf(S.q) < 0) return false;
    return true;
  }
  function deadlineOf(e) { return t(e.end) || t(e.start); }

  // ---------- pieces ----------
  function catChip(c) {
    var x = CATS[c] || CATS.official;
    return '<span class="cat" style="background:' + x.fg + '1F;color:' + x.fg + ';border:1px solid ' + x.fg + '55">' + esc(x.label) + '</span>';
  }
  var TIER_RANK = { official: 0, partner: 1, news: 2, fan: 3 };
  // gom tin cung chu de (topic) thanh mot "cau chuyen"; tin dai dien: nguon chinh thuc, roi tom tat dai nhat
  function stories(list) {
    var out = [], idx = {};
    list.forEach(function (it) {
      var k = it.topic || it.id;
      if (!idx[k]) { idx[k] = { key: k, items: [] }; out.push(idx[k]); }
      idx[k].items.push(it);
    });
    out.forEach(function (g) {
      var rep = g.items.slice().sort(function (a, b) {
        return (TIER_RANK[a.tier] - TIER_RANK[b.tier]) || ((b.summary_en || '').length - (a.summary_en || '').length);
      })[0];
      g.rep = rep; g.category = rep.category; g.published = g.items[0].published;
      var mem = {}; g.items.forEach(function (i) { (i.members || []).forEach(function (m) { mem[m] = 1; }); });
      g.members = Object.keys(mem);
      var tp = S.topics[g.key];
      g.title = g.items.length > 1 && tp && tp.title ? tp.title : title(rep);
    });
    return out;
  }
  function sourceName(it) {
    if (it.source === 'kq') return 'KQ Entertainment';
    if (it.source === 'news') return it.account || 'News';
    return (it.account || '') + ' · ' + (it.platform || '');
  }
  function card(it, g) {
    g = g || { items: [it], members: it.members || [], published: it.published, title: title(it) };
    var ms = t(g.published), saved = !!S.saved[it.id];
    var others = g.items.filter(function (o) { return o !== it; });
    var more = others.length ? '<details class="more-src"><summary>+' + others.length + ' more source' + (others.length > 1 ? 's' : '') + '</summary><ul>' +
      others.map(function (o) {
        return '<li><a href="' + esc(safeUrl(o.url)) + '" target="_blank" rel="noopener">' + esc(title(o)) + '</a><span>' + esc(sourceName(o)) + '</span></li>';
      }).join('') + '</ul></details>' : '';
    var mems = (g.members || []).map(function (m) { return '<span class="mem">' + esc(m) + '</span>'; }).join('');
    var imgs = (it.images || []).slice(0, 4).map(function (u) {
      return '<a href="' + esc(safeUrl(it.url)) + '" target="_blank" rel="noopener"><img loading="lazy" src="' + esc(safeUrl(u)) + '" alt=""></a>';
    }).join('');
    var sum = summary(it);
    return '<article class="card">' +
      '<div class="time"><b>' + (isNaN(ms) ? '—' : hm(ms, KST)) + '</b><span>KST · ' + (isNaN(ms) ? '' : hm(ms, VN) + ' VN') + '</span></div>' +
      '<div class="body">' +
      '<div class="tags">' + catChip(it.category) + mems + '<span class="tier ' + esc(it.tier) + '">' + esc(TIER[it.tier] || it.tier) + '</span></div>' +
      '<h3>' + esc(g.title) + '</h3>' +
      (it.title_en && it.title_en !== it.title ? '<p style="font-size:12px;color:var(--muted)">' + esc(it.title) + '</p>' : '') +
      (sum ? '<p>' + esc(sum) + '</p>' : '') +
      (imgs ? '<div class="thumbs">' + imgs + '</div>' : '') +
      '<div class="actions"><a href="' + esc(safeUrl(it.url)) + '" target="_blank" rel="noopener">Open original ↗</a>' +
      '<button type="button" class="save" data-save="' + esc(it.id) + '" aria-pressed="' + saved + '">' + icon('saved', 15) + (saved ? 'Saved' : 'Save') + '</button></div>' +
      more + '</div></article>';
  }
  function feed(items, withFilters, heading) {
    var list = stories(items), counts = {};
    list.forEach(function (g) { counts[g.category] = (counts[g.category] || 0) + 1; });
    var shown = S.cat === 'all' ? list : list.filter(function (g) { return g.category === S.cat; });
    var html = '<section class="sec" aria-labelledby="feedT"><div class="sec-head"><h2 id="feedT">' + heading + '</h2>';
    if (withFilters) {
      html += '<div class="chips" role="group" aria-label="Filter by category">' +
        '<button type="button" class="chip-btn" data-cat="all" aria-pressed="' + (S.cat === 'all') + '">All<span class="c">' + list.length + '</span></button>' +
        CAT_ORDER.filter(function (c) { return counts[c] || S.cat === c; }).map(function (c) {
          return '<button type="button" class="chip-btn" data-cat="' + c + '" aria-pressed="' + (S.cat === c) + '">' + esc(CATS[c].label) + '<span class="c">' + (counts[c] || 0) + '</span></button>';
        }).join('') + '</div>';
    }
    html += '</div>';
    if (!shown.length) return html + '<div class="empty">No updates in this category yet.</div></section>';
    var groups = [], idx = {};
    shown.slice(0, S.limit).forEach(function (st) {
      var k = dayKey(t(st.published), VN);
      if (!idx[k]) { idx[k] = { key: k, items: [] }; groups.push(idx[k]); }
      idx[k].items.push(st);
    });
    groups.forEach(function (g) {
      html += '<div class="day"><span class="eyebrow">' + esc(dayLabel(g.key)) + '</span>' + g.items.map(function (st) { return card(st.rep, st); }).join('') + '</div>';
    });
    if (shown.length > S.limit) html += '<button type="button" class="more" data-more="1">Load more (' + (shown.length - S.limit) + ')</button>';
    return html + '</section>';
  }
  var HL_DAYS = 3; // chi hien moc con <= D-3
  function ddayNum(ms) {
    return Math.round((Date.parse(dayKey(ms, KST)) - Date.parse(dayKey(Date.now(), KST))) / DAY);
  }
  function highlightList() {
    var now = Date.now();
    return S.events.filter(function (e) {
      var d = deadlineOf(e);
      return d >= now && ddayNum(d) <= HL_DAYS && eventMatches(e);
    }).sort(function (a, b) { return deadlineOf(a) - deadlineOf(b); });
  }
  function highlight() {
    var list = highlightList().slice(0, 6);
    if (!list.length) return ''; // khong co moc gap -> an han, News len tren
    var html = '<section class="sec strip" aria-labelledby="hlT"><div class="sec-head"><h2 id="hlT">Highlight</h2><span class="note"><i>d-3 or sooner</i> · <a href="#calendar">Calendar ›</a></span></div>';
    html += '<div class="hl-grid">' + list.map(function (e) {
      var d = deadlineOf(e), urgent = d - Date.now() < 2 * DAY;
      var startMs = t(e.start), endMs = t(e.end);
      var when = e.end ? (startMs > Date.now() ? dm(startMs, KST) + ' ' + hm(startMs, KST) + ' → ' : 'Due ') + dm(endMs, KST) + ' · ' + hm(endMs, KST) + ' KST'
        : dm(startMs, KST) + (e.has_time === false ? '' : ' · ' + hm(startMs, KST) + ' KST (' + hm(startMs, VN) + ' VN)');
      return '<a class="hl' + (urgent ? ' urgent' : '') + '" href="' + esc(safeUrl(e.url)) + '" target="_blank" rel="noopener">' +
        '<span class="dday">' + dday(d) + '</span><span class="t">' + esc(e.label) + '</span>' +
        '<span class="w">' + esc(when) + '</span><span class="n">' + esc(e.title) + '</span></a>';
    }).join('') + '</div></section>';
    return html;
  }
  function hamming(a, b) {
    var x = BigInt('0x' + a) ^ BigInt('0x' + b), n = 0;
    while (x) { n += Number(x & 1n); x >>= 1n; }
    return n;
  }
  // Moi su kien/bai dang chi 1 o anh (vd. Seonghwa dang IG -> 10 fan account re-up = 1 o), kem so anh con lai
  function photoItems() {
    var out = [], seen = [], byTopic = {};
    S.items.forEach(function (it) {
      if (it.source === 'youtube' || it.category === 'charts' || !matches(it) || !(it.images || []).length) return;
      var k = it.topic || it.id;
      if (!byTopic[k]) { byTopic[k] = { items: [], urls: 0 }; }
      byTopic[k].items.push(it);
    });
    Object.keys(byTopic).forEach(function (k) {
      var g = byTopic[k];
      var rep = g.items.slice().sort(function (a, b) { return (TIER_RANK[a.tier] - TIER_RANK[b.tier]) || (b.images.length - a.images.length); })[0];
      var h = (rep.img_hash || [])[0];
      if (h && seen.some(function (x) { return hamming(x, h) <= 12; })) return; // cung anh voi o da co
      g.items.forEach(function (it) { (it.img_hash || []).forEach(function (x) { if (x) seen.push(x); }); });
      out.push({ u: rep.images[0], it: rep, n: rep.images.length });
    });
    out.sort(function (a, b) { return (b.it.published || '').localeCompare(a.it.published || ''); });
    return out;
  }
  function photoGrid(list) {
    return '<div class="ph-grid">' + list.map(function (p) {
      var ms = t(p.it.published);
      return '<a class="ph" href="' + esc(safeUrl(p.it.url)) + '" target="_blank" rel="noopener"><span class="ph-img"><img loading="lazy" src="' + esc(safeUrl(p.u)) + '" alt="">' +
        (p.n > 1 ? '<span class="ph-n">+' + (p.n - 1) + '</span>' : '') + '</span>' +
        '<span class="m">' + esc((p.it.members || []).join(', ') || 'ATEEZ') + '</span><span class="s">' + esc(TIER[p.it.tier] || '') + ' · ' + (isNaN(ms) ? '' : dm(ms, VN) + ' ' + hm(ms, VN)) + '</span></a>';
    }).join('') + '</div>';
  }
  function photosSection(n) {
    var list = photoItems();
    if (!list.length) return '';
    return '<section class="sec strip" aria-labelledby="phT"><div class="sec-head"><h2 id="phT">Photos</h2><a href="#photos">See all ›</a></div>' + photoGrid(list.slice(0, n)) + '</section>';
  }

  // ---------- hero (Today) ----------
  var STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1.2 3.6 1.2 3.6 4.4 1.6-1 3.6-1 3.6 2.8 4-3 2.3-3 2.3 0 4.4-3.8.4-3.8.4-2.8 4C13.2 14 13.2 14 12 17.6 10.8 14 10.8 14 7.6 16c1-3.6 1-3.6-2.8-4 3-2.1 3-2.1 0-4.4 3.8-.4 3.8-.4 2.8-4C10.8 5.6 10.8 5.6 12 2z" fill="currentColor"/></svg>';
  var SPOTS = [[5, 6], [34, 12], [64, 5], [80, 30], [7, 46], [42, 43], [73, 58], [22, 66]];
  function hero() {
    var now = Date.now();
    var rel = S.events.filter(function (e) {
      return t(e.start) >= now - 6 * 3600e3 && (e.category === 'release' || /release/i.test(e.label));
    }).sort(function (a, b) { return t(a.start) - t(b.start); })[0];
    var next = '';
    if (rel) {
      var ms = t(rel.start);
      next = '<div class="next"><span class="next-k">Next<br>Release</span>' + STAR +
        '<span class="next-v"><b>' + esc(rel.label) + '</b><span>' + dday(ms) + ' · ' + dm(ms, KST) +
        (rel.has_time === false ? '' : ' · ' + hm(ms, KST) + ' KST (' + hm(ms, VN) + ' VN)') + '</span></span>' +
        '<a class="btn-o" href="' + esc(safeUrl(rel.url)) + '" target="_blank" rel="noopener">Details →</a></div>';
    }
    var counts = {};
    stories(S.items.filter(function (it) { return now - t(it.published) < 3 * DAY; })).forEach(function (g) { counts[g.category] = (counts[g.category] || 0) + 1; });
    var cats = CAT_ORDER.filter(function (c) { return counts[c]; }).slice(0, 8);
    var folders = cats.map(function (c, i) {
      var x = CATS[c];
      return '<button type="button" class="folder" data-catgo="' + c + '" style="left:' + SPOTS[i][0] + '%;top:' + SPOTS[i][1] + '%">' +
        '<svg width="62" height="50" viewBox="0 0 62 50" aria-hidden="true"><path d="M3 9a4 4 0 0 1 4-4h15l5 5h28a4 4 0 0 1 4 4v29a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="' + x.fg + '"/><path d="M3 17h56v26a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="' + x.fg + '" style="filter:brightness(1.15)"/></svg>' +
        '<span class="f-n">' + esc(x.label) + '</span><span class="f-c">' + counts[c] + ' new</span></button>';
    }).join('');
    return '<section class="hero" aria-label="ATEEZ Tracker"><div class="hero-l">' +
      '<div class="kick"><span>OFFICIAL</span>' + STAR + '<span>SCHEDULE</span>' + STAR + '<span>PHOTOS</span></div>' +
      '<h1><span class="h-a">ATEEZ</span><span class="h-b">tracker</span></h1>' +
      '<p class="lede">Every ATEEZ update from KQ, X, YouTube and the press — sorted, summarized and in one place.</p>' + next + '</div>' +
      '<div class="hero-r" role="group" aria-label="Last 3 days by category">' + (folders || '<span class="f-empty">No new updates in the last 3 days.</span>') + '</div></section>';
  }

  // ---------- aside ----------
  function monthEvents(y, m) {
    var map = {};
    S.events.forEach(function (e) {
      if (!eventMatches(e)) return;
      [e.start, e.end].forEach(function (s) {
        if (!s) return;
        var k = dayKey(t(s), KST), p = k.split('-');
        if (+p[0] === y && +p[1] === m + 1) { (map[+p[2]] = map[+p[2]] || []).push(e); }
      });
    });
    return map;
  }
  function curMonth() {
    if (!S.calMonth) { var d = shift(Date.now(), KST); S.calMonth = [d.getUTCFullYear(), d.getUTCMonth()]; }
    return S.calMonth;
  }
  function miniCal() {
    var ym = curMonth(), y = ym[0], m = ym[1], map = monthEvents(y, m);
    var first = new Date(Date.UTC(y, m, 1)).getUTCDay(), off = (first + 6) % 7, days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    var todayK = dayKey(Date.now(), KST);
    var cells = WD.map(function (w) { return '<span class="wd">' + w + '</span>'; }).join('');
    for (var i = 0; i < off; i++) cells += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var k = y + '-' + pad(m + 1) + '-' + pad(d), has = !!map[d];
      cells += '<button type="button" data-day="' + k + '" class="' + (has ? 'has ' : '') + (k === todayK ? 'today' : '') + '" aria-label="' + d + ' ' + MONTHS[m] + (has ? ', ' + map[d].length + ' events' : '') + '">' + d + '<i></i></button>';
    }
    return '<section class="box" aria-labelledby="calT"><div class="box-head"><h2 id="calT">' + MONTHS[m] + ' ' + y + '</h2><div>' +
      '<button type="button" class="navbtn" data-mon="-1" aria-label="Previous month">‹</button> <button type="button" class="navbtn" data-mon="1" aria-label="Next month">›</button></div></div>' +
      '<div class="cal">' + cells + '</div></section>';
  }
  function upcoming() {
    var now = Date.now();
    var list = S.events.filter(function (e) { return t(e.start) >= now && eventMatches(e); }).slice(0, 8);
    var html = '<section class="box" aria-labelledby="upT"><h2 id="upT">Upcoming</h2>';
    if (!list.length) return html + '<span class="status">Nothing upcoming yet.</span></section>';
    return html + list.map(function (e) {
      var ms = t(e.start);
      return '<a class="up" href="' + esc(safeUrl(e.url)) + '" target="_blank" rel="noopener"><b>' + dm(ms, KST) + '</b><span><span class="a">' + esc(e.label) + '</span><span class="b">' + esc(e.title) + (e.has_time === false ? '' : ' · ' + hm(ms, KST) + ' KST') + '</span></span></a>';
    }).join('') + '</section>';
  }
  function statusBox() {
    var src = S.meta.sources || {}, names = { kq: 'KQ Web', youtube: 'YouTube', news: 'News', x: 'X' };
    var rows = Object.keys(names).filter(function (k) { return src[k]; }).map(function (k) {
      var s = src[k];
      return '<span class="' + (s.ok ? '' : 'bad') + '">' + names[k] + ': ' + (s.ok ? 'OK · ' + ago(t(s.at)) : 'error · ' + esc(s.error || '')) + '</span>';
    }).join('');
    return rows ? '<section class="box"><h2>Sources</h2><div class="status">' + rows + '</div></section>' : '';
  }
  function renderAside(view) {
    var a = document.getElementById('aside');
    a.innerHTML = view === 'today' ? miniCal() + upcoming() + statusBox() : '';
  }

  // ---------- views ----------
  function viewToday() {
    var list = S.items.filter(matches);
    return highlight() + photosSection(6) + feed(list, true, 'News');
  }
  function viewNews() { return feed(S.items.filter(matches), true, 'All News'); }
  function viewPhotos() {
    var list = photoItems();
    return '<section class="sec"><div class="sec-head"><h2>Photos</h2><span class="note">' + list.length + ' posts</span></div>' +
      (list.length ? photoGrid(list.slice(0, 120)) : '<div class="empty">No photos yet.</div>') + '</section>';
  }
  function viewSaved() {
    var list = S.items.filter(function (it) { return S.saved[it.id]; });
    return list.length ? feed(list, false, 'Saved') : '<section class="sec"><div class="sec-head"><h2>Saved</h2></div><div class="empty">Tap “Save” on an update to keep it here (saved in this browser).</div></section>';
  }
  function viewCalendar() {
    var ym = curMonth(), y = ym[0], m = ym[1], map = monthEvents(y, m);
    var first = new Date(Date.UTC(y, m, 1)).getUTCDay(), off = (first + 6) % 7, days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    var todayK = dayKey(Date.now(), KST);
    if (!S.calDay || S.calDay.slice(0, 7) !== y + '-' + pad(m + 1)) {
      S.calDay = todayK.slice(0, 7) === y + '-' + pad(m + 1) ? todayK : y + '-' + pad(m + 1) + '-01';
    }
    var cells = WD.map(function (w) { return '<span class="wd">' + w + '</span>'; }).join('');
    for (var i = 0; i < off; i++) cells += '<span class="d off"></span>';
    for (var d = 1; d <= days; d++) {
      var k = y + '-' + pad(m + 1) + '-' + pad(d), evs = map[d] || [];
      cells += '<button type="button" class="d' + (k === todayK ? ' today' : '') + (k === S.calDay ? ' sel' : '') + '" data-day="' + k + '" aria-label="' + d + ' ' + MONTHS[m] + ', ' + evs.length + ' events"><span class="n">' + d + '</span>' +
        evs.slice(0, 3).map(function (e) { return '<span class="ev">' + esc(e.label) + '</span>'; }).join('') +
        (evs.length > 3 ? '<span class="ev">+' + (evs.length - 3) + '</span>' : '') + '</button>';
    }
    var sel = S.calDay.split('-'), selEvents = (map[+sel[2]] || []).slice().sort(function (a, b) { return t(a.start) - t(b.start); });
    var list = selEvents.length ? selEvents.map(function (e) {
      var isEnd = e.end && dayKey(t(e.end), KST) === S.calDay && dayKey(t(e.start), KST) !== S.calDay;
      var ms = isEnd ? t(e.end) : t(e.start);
      return '<a class="evcard" href="' + esc(safeUrl(e.url)) + '" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><div class="tm"><b>' + (e.has_time === false && !isEnd ? 'All day' : hm(ms, KST)) + '</b><span>' + (e.has_time === false && !isEnd ? '' : 'KST · ' + hm(ms, VN) + ' VN') + '</span></div>' +
        '<div class="info">' + catChip(e.category) + '<span class="l">' + (isEnd ? 'Ends: ' : '') + esc(e.label) + '</span><span class="s">' + esc(e.title) + '</span></div></a>';
    }).join('') : '<div class="empty">Nothing on this day.</div>';
    return '<section class="sec"><div class="sec-head"><h2>' + MONTHS[m] + ' ' + y + '</h2><div>' +
      '<button type="button" class="navbtn" data-mon="-1" aria-label="Previous month">‹</button> <button type="button" class="navbtn" data-mon="1" aria-label="Next month">›</button></div></div>' +
      '<div class="bigcal">' + cells + '</div></section>' +
      '<section class="sec"><div class="sec-head"><h2 style="font-size:18px">' + esc(dayLabel(S.calDay)) + '</h2></div><div class="daylist">' + list + '</div></section>';
  }

  function currentView() {
    var h = (location.hash || '#today').slice(1);
    return VIEWS.some(function (v) { return v[0] === h; }) ? h : 'today';
  }
  function render() {
    var view = currentView();
    var main = document.getElementById('main');
    main.className = 'main' + (view === 'today' ? '' : ' wide');
    main.innerHTML = { today: viewToday, calendar: viewCalendar, news: viewNews, photos: viewPhotos, saved: viewSaved }[view]();
    renderAside(view);
    document.getElementById('hero').innerHTML = view === 'today' ? hero() : '';
    var navHtml = function (short) {
      return VIEWS.map(function (v) {
        return '<a href="#' + v[0] + '"' + (v[0] === view ? ' aria-current="page"' : '') + '>' + icon(v[0], short ? 22 : 18) + v[1] + '</a>';
      }).join('');
    };
    document.getElementById('menu').innerHTML = navHtml(false);
    document.getElementById('bottomNav').innerHTML = navHtml(true);
    document.getElementById('memberPills').innerHTML = MEMBERS.map(function (m) {
      return '<button type="button" class="pill" data-member="' + m + '" aria-pressed="' + (S.member === m) + '">' + m + '</button>';
    }).join('');
  }

  // ---------- events ----------
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-catgo],[data-cat],[data-member],[data-more],[data-save],[data-mon],[data-day]');
    if (!b) return;
    if (b.dataset.catgo) { S.cat = b.dataset.catgo; S.limit = 40; if (currentView() === 'news') { render(); window.scrollTo(0, 0); } else location.hash = '#news'; return; }
    if (b.dataset.cat) { S.cat = b.dataset.cat; S.limit = 40; }
    else if (b.dataset.member) { S.member = S.member === b.dataset.member ? null : b.dataset.member; }
    else if (b.dataset.more) { S.limit += 40; }
    else if (b.dataset.save) {
      if (S.saved[b.dataset.save]) delete S.saved[b.dataset.save]; else S.saved[b.dataset.save] = Date.now();
      persistSaved();
    } else if (b.dataset.mon) {
      var ym = curMonth(), m = ym[1] + (+b.dataset.mon);
      S.calMonth = [ym[0] + Math.floor(m / 12), (m + 12) % 12];
    } else if (b.dataset.day) {
      S.calDay = b.dataset.day;
      var p = b.dataset.day.split('-'); S.calMonth = [+p[0], +p[1] - 1];
      if (currentView() !== 'calendar') { location.hash = '#calendar'; return; }
    }
    render();
  });
  var timer;
  document.getElementById('search').addEventListener('input', function (e) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      S.q = e.target.value.trim().toLowerCase(); S.limit = 40;
      if (S.q && ['today', 'news'].indexOf(currentView()) < 0) location.hash = '#news'; else render();
    }, 200);
  });
  window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); });

  // ---------- load ----------
  function getJSON(path, fallback) {
    return fetch(path + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : fallback; }).catch(function () { return fallback; });
  }
  function load() {
    return Promise.all([
      getJSON('data/items.json', { items: [] }), getJSON('data/events.json', { events: [] }),
      getJSON('data/meta.json', {}), Promise.resolve({ facts: [] }), getJSON('data/topics.json', { topics: {} })
    ]).then(function (r) {
      S.items = r[0].items || []; S.events = r[1].events || []; S.meta = r[2] || {}; S.facts = r[3].facts || []; S.topics = (r[4] && r[4].topics) || {};
      var up = t(S.meta.updated || r[0].updated);
      document.getElementById('updatedText').textContent = isNaN(up) ? 'No data yet' : 'Updated ' + ago(up);
      document.getElementById('updated').classList.toggle('stale', isNaN(up) || Date.now() - up > 3 * 3600e3);
      render();
    });
  }
  var d = shift(Date.now(), VN);
  document.getElementById('todayDate').textContent = DOW[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCFullYear();
  load();
  setInterval(load, 10 * 60e3);
})();
