/* Core utilities: Persian digits, money formatting, Jalali (Shamsi) dates, ids, escaping */
(function (global) {
  'use strict';

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  var J_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  var W_DAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];

  /* ---------- Jalali <-> Gregorian (jalaali algorithm) ---------- */
  function div(a, b) { return ~~(a / b); }
  function mod(a, b) { return a - ~~(a / b) * b; }

  function g2d(gy, gm, gd) {
    var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
      div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }
  function d2g(jdn) {
    var j, i, gd, gm, gy;
    j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    i = div(mod(j, 1461), 4) * 5 + 308;
    gd = div(mod(i, 153), 5) + 1;
    gm = mod(div(i, 153), 12) + 1;
    gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }
  var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  function jalCal(jy, withoutLeap) {
    var bl = BREAKS.length, gy = jy + 621, leapJ = -14, jp = BREAKS[0],
      jm, jump, leap, leapG, march, n, i;
    for (i = 1; i < bl; i += 1) {
      jm = BREAKS[i];
      jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    march = 20 + leapJ - leapG;
    if (withoutLeap) return { gy: gy, march: march };
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap: leap, gy: gy, march: march };
  }
  function j2d(jy, jm, jd) {
    var r = jalCal(jy, true);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }
  function d2j(jdn) {
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy, false),
      jdn1f = g2d(gy, 3, r.march), jd, jm, k;
    k = jdn - jdn1f;
    if (k >= 0) {
      if (k <= 185) {
        jm = 1 + div(k, 31);
        jd = mod(k, 31) + 1;
        return { jy: jy, jm: jm, jd: jd };
      }
      k -= 186;
    } else {
      jy -= 1;
      k += 179;
      if (r.leap === 1) k += 1;
    }
    jm = 7 + div(k, 30);
    jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }
  function toJalaali(gy, gm, gd) { return d2j(g2d(gy, gm, gd)); }
  function toGregorian(jy, jm, jd) { return d2g(j2d(jy, jm, jd)); }

  /* Jalali calendar helpers used by the date picker */
  function jToISO(jy, jm, jd) {
    var g = toGregorian(jy, jm, jd);
    return g.gy + '-' + pad2(g.gm) + '-' + pad2(g.gd);
  }
  function isoToJ(iso) {
    var d = parseISO(iso);
    return toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  function jalaliMonthLength(jy, jm) {
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    var g = toGregorian(jy, 12, 30);
    var back = toJalaali(g.gy, g.gm, g.gd);
    return (back.jy === jy && back.jm === 12 && back.jd === 30) ? 30 : 29;
  }
  function parseJalaliText(text) {
    var parts = toEn(text).replace(/[^\d]+/g, '/').split('/').filter(Boolean).map(Number);
    if (parts.length !== 3) return '';
    var jy = parts[0], jm = parts[1], jd = parts[2];
    if (jy < 1200 || jy > 1700 || jm < 1 || jm > 12 || jd < 1 || jd > jalaliMonthLength(jy, jm)) return '';
    return jToISO(jy, jm, jd);
  }

  /* ---------- formatting ---------- */
  function toFa(v) {
    return String(v === null || v === undefined ? '' : v).replace(/[0-9]/g, function (d) { return FA_DIGITS[+d]; });
  }
  function toEn(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/[۰-۹]/g, function (d) { return String(FA_DIGITS.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
  }
  function digits(v) { return toEn(v).replace(/[^\d.-]/g, ''); }
  function num(v) {
    var n = parseFloat(digits(v));
    return isNaN(n) ? 0 : n;
  }
  function sep(n) {
    var s = Math.round(n).toString();
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  }
  function fmt(n) {
    if (n === null || n === undefined || n === '') return '—';
    return toFa(sep(num(n)));
  }
  function money(n) {
    var v = num(n);
    if (!v) return '—';
    return fmt(v) + ' تومان';
  }
  function shortMoney(n) {
    var v = num(n);
    if (!v) return '—';
    var abs = Math.abs(v);
    if (abs >= 1e9) {
      var b = (v / 1e9).toFixed(abs >= 1e10 ? 0 : 1).replace(/\.0$/, '');
      return toFa(b) + ' میلیارد';
    }
    if (abs >= 1e6) {
      var m = (v / 1e6).toFixed(abs >= 1e8 ? 0 : 1).replace(/\.0$/, '');
      return toFa(m) + ' میلیون';
    }
    return toFa(sep(v));
  }
  function priceLabel(p) {
    var out = [];
    if (num(p.price)) out.push(shortMoney(p.price) + ' تومان');
    if (num(p.deposit)) out.push('ودیعه ' + shortMoney(p.deposit));
    if (num(p.rent)) out.push('اجاره ' + shortMoney(p.rent));
    return out.join(' • ') || 'قیمت نامشخص';
  }

  /* ---------- dates ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function toISO(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseISO(s) {
    if (!s) return new Date();
    var parts = String(s).split('-').map(Number);
    if (parts.length < 3 || !parts[0]) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  function todayISO() { return toISO(new Date()); }
  function addDaysISO(iso, days) {
    var d = parseISO(iso);
    d.setDate(d.getDate() + days);
    return toISO(d);
  }
  function jalaliOf(iso) {
    var d = parseISO(iso);
    return toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  function faDate(iso) {
    if (!iso) return '—';
    var j = jalaliOf(iso);
    return toFa(j.jy + '/' + pad2(j.jm) + '/' + pad2(j.jd));
  }
  function faDateLong(iso) {
    if (!iso) return '—';
    var j = jalaliOf(iso);
    return toFa(j.jd) + ' ' + J_MONTHS[j.jm - 1] + ' ' + toFa(j.jy);
  }
  function faWeekday(iso) {
    var d = parseISO(iso);
    return W_DAYS[d.getDay()];
  }
  function daysDiff(iso) {
    var a = parseISO(iso);
    var b = parseISO(todayISO());
    return Math.round((a - b) / 86400000);
  }
  function relDay(iso) {
    var diff = daysDiff(iso);
    if (diff === 0) return 'امروز';
    if (diff === 1) return 'فردا';
    if (diff === 2) return 'پس‌فردا';
    if (diff === -1) return 'دیروز';
    if (diff < 0) return toFa(Math.abs(diff)) + ' روز پیش';
    if (diff < 7) return toFa(diff) + ' روز بعد';
    return faDate(iso);
  }
  function monthKey(iso) {
    var j = jalaliOf(iso || todayISO());
    return j.jy + '-' + pad2(j.jm);
  }
  function monthLabel(key) {
    var p = String(key).split('-');
    return J_MONTHS[parseInt(p[1], 10) - 1] + ' ' + toFa(p[0]);
  }

  /* ---------- number to Persian words (for contracts) ---------- */
  function faWords(n) {
    n = Math.round(num(n));
    if (!n) return 'صفر';
    var yekan = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
    var dahgan = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
    var dahyek = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
    var sadgan = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
    var scales = ['', ' هزار', ' میلیون', ' میلیارد', ' هزار میلیارد'];

    function three(x) {
      var parts = [];
      var s = Math.floor(x / 100);
      var rem = x % 100;
      if (s) parts.push(sadgan[s]);
      if (rem >= 10 && rem < 20) parts.push(dahyek[rem - 10]);
      else {
        var d = Math.floor(rem / 10), u = rem % 10;
        if (d) parts.push(dahgan[d]);
        if (u) parts.push(yekan[u]);
      }
      return parts.join(' و ');
    }

    var out = [];
    var i = 0;
    var neg = n < 0;
    n = Math.abs(n);
    while (n > 0 && i < scales.length) {
      var chunk = n % 1000;
      if (chunk) out.unshift(three(chunk) + scales[i]);
      n = Math.floor(n / 1000);
      i++;
    }
    return (neg ? 'منفی ' : '') + out.join(' و ');
  }

  /* ---------- password hashing (local, salted) ---------- */
  function makeSalt() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }
  function hashPass(pass, salt) {
    var s = String(salt) + '::' + String(pass) + '::amlakyar';
    var h1 = 0x811c9dc5, h2 = 0x9e3779b1;
    for (var round = 0; round < 1500; round++) {
      for (var i = 0; i < s.length; i++) {
        var ch = s.charCodeAt(i);
        h1 = (h1 ^ ch) >>> 0;
        h1 = (h1 + (h1 << 1) + (h1 << 4) + (h1 << 7) + (h1 << 8) + (h1 << 24)) >>> 0;
        h2 = ((h2 + ch) * 0x85ebca6b) >>> 0;
        h2 = (h2 ^ (h2 >>> 13)) >>> 0;
      }
      s = (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + ':' + s.length;
    }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
  }

  /* ---------- misc ---------- */
  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function telLink(phone) { return 'tel:' + toEn(phone).replace(/[^\d+]/g, ''); }
  function initials(name) {
    var s = String(name || '').trim();
    return s ? s.slice(0, 2) : '؟';
  }

  global.Core = {
    J_MONTHS: J_MONTHS,
    toFa: toFa, toEn: toEn, digits: digits, num: num,
    fmt: fmt, money: money, shortMoney: shortMoney, priceLabel: priceLabel,
    toISO: toISO, parseISO: parseISO, todayISO: todayISO, addDaysISO: addDaysISO,
    faDate: faDate, faDateLong: faDateLong, faWeekday: faWeekday, relDay: relDay,
    daysDiff: daysDiff, monthKey: monthKey, monthLabel: monthLabel,
    toJalaali: toJalaali, toGregorian: toGregorian, faWords: faWords,
    jToISO: jToISO, isoToJ: isoToJ, jalaliMonthLength: jalaliMonthLength, parseJalaliText: parseJalaliText,
    makeSalt: makeSalt, hashPass: hashPass,
    uid: uid, esc: esc, clone: clone, telLink: telLink, initials: initials, sep: sep
  };
})(window);
