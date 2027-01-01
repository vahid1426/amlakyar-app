/* Public "proposed collection" page: renders the properties packed inside the link (no login) */
(function () {
  'use strict';

  var FA = '۰۱۲۳۴۵۶۷۸۹';
  var toFa = function (v) { return String(v === null || v === undefined ? '' : v).replace(/[0-9]/g, function (d) { return FA[+d]; }); };
  var toEn = function (v) { return String(v || '').replace(/[۰-۹]/g, function (d) { return String(FA.indexOf(d)); }); };
  var sep = function (n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '٬'); };
  var esc = function (s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
  var shortMoney = function (n) {
    n = Number(n) || 0;
    if (!n) return '—';
    var a = Math.abs(n);
    if (a >= 1e9) return toFa((n / 1e9).toFixed(a >= 1e10 ? 0 : 1).replace(/\.0$/, '')) + ' میلیارد';
    if (a >= 1e6) return toFa((n / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace(/\.0$/, '')) + ' میلیون';
    return toFa(sep(n));
  };

  function placeholder(seed) {
    var colors = ['#0e7a6f', '#1b5e63', '#8a6b2f', '#284b63', '#0f4c45', '#5b4636'];
    var c = colors[Math.abs(seed) % colors.length];
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + c + '"/><stop offset="1" stop-color="#0b2027"/></linearGradient></defs>' +
      '<rect width="800" height="600" fill="url(#g)"/>' +
      '<circle cx="640" cy="120" r="70" fill="#ffffff" fill-opacity=".14"/>' +
      '<path d="M300 470V300l130-90 170 90v170z" fill="#ffffff" fill-opacity=".2"/>' +
      '<rect x="420" y="360" width="70" height="110" fill="#ffffff" fill-opacity=".25"/></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function readPayload() {
    var m = (location.hash || '').match(/d=([^&]+)/);
    if (!m) return null;
    try {
      var bin = atob(decodeURIComponent(m[1]));
      var json = decodeURIComponent(escape(bin));
      return JSON.parse(json);
    } catch (e) {
      return null;
    }
  }

  function priceOf(p) {
    if (Number(p.price)) return { main: shortMoney(p.price) + ' تومان', sub: 'قیمت کل' };
    if (Number(p.deposit)) return { main: shortMoney(p.deposit), sub: Number(p.rent) ? 'ودیعه • اجاره ' + shortMoney(p.rent) : 'ودیعه' };
    if (Number(p.rent)) return { main: shortMoney(p.rent), sub: 'اجاره ماهانه' };
    return { main: 'تماس بگیرید', sub: 'قیمت توافقی' };
  }

  function cardHTML(p, i) {
    var pr = priceOf(p);
    var isRent = p.deal === 'رهن و اجاره';
    var cover = p.photo || placeholder(i + 2);
    return '<article class="sc-card" style="cursor:default">' +
      '<div class="sc-cover">' +
      '<img src="' + esc(cover) + '" alt="' + esc(p.type + ' ' + p.district) + '" onerror="this.onerror=null;this.src=\'' + placeholder(i + 2) + '\'">' +
      '<div class="sc-badges"><span class="sc-badge ' + (isRent ? 'rent' : 'sale') + '">' + esc(p.deal === 'رهن و اجاره' ? 'رهن و اجاره' : (p.deal || 'فروش')) + '</span></div>' +
      '</div>' +
      '<div class="sc-body">' +
      '<h3>' + esc((p.type || 'ملک') + ' ' + toFa(p.area) + ' متری') + '</h3>' +
      '<div class="sc-loc">📍 ' + esc(p.district || '—') + '</div>' +
      '<div class="sc-specs">' +
      (p.rooms ? '<span>🛏 ' + toFa(p.rooms) + ' اتاق</span>' : '') +
      '<span>📐 ' + toFa(p.area) + ' متر</span>' +
      (p.code ? '<span>کد ' + esc(p.code) + '</span>' : '') +
      '</div>' +
      (p.note ? '<div class="col-card-note">' + esc(p.note) + '</div>' : '') +
      '<div class="sc-price"><b>' + esc(pr.main) + '</b><small>' + esc(pr.sub) + '</small></div>' +
      '</div></article>';
  }

  var data = readPayload();
  var grid = document.getElementById('cGrid');
  var sub = document.getElementById('cSub');
  var cta = document.getElementById('cCta');
  var title = document.getElementById('cTitle');

  if (!data || !data.items || !data.items.length) {
    title.textContent = 'مجموعه پیدا نشد';
    sub.textContent = 'این لینک ناقص یا قدیمی است. لینک تازه را از مشاور بگیرید.';
    grid.innerHTML = '<div class="col-empty" style="grid-column:1/-1">فایلی در این لینک نیست.</div>';
    return;
  }

  var office = data.office || 'املاک';
  var phone = data.agentPhone || data.officePhone || '';
  if (data.office) document.getElementById('cOffice').textContent = data.office;
  document.title = data.title ? data.title + ' | ' + office : 'مجموعهٔ پیشنهادی | ' + office;

  if (data.title) title.textContent = data.title;
  sub.textContent = toFa(data.items.length) + ' فایل انتخاب‌شده — قیمت‌ها و مشخصات را ببین و برای بازدید تماس بگیر.';

  var top = document.getElementById('cTopPhone');
  if (phone) {
    var tel = 'tel:' + toEn(phone).replace(/[^\d+]/g, '');
    top.style.display = '';
    top.href = tel;
    top.textContent = '☎ ' + toFa(phone);
  }

  grid.innerHTML = data.items.map(cardHTML).join('');

  var waNumber = toEn(phone).replace(/[^\d]/g, '').replace(/^0/, '');
  var wa = waNumber ? 'https://wa.me/98' + waNumber + '?text=' + encodeURIComponent('سلام، دربارهٔ فایل‌های پیشنهادی سوال داشتم.') : '';
  cta.innerHTML =
    '<div class="who">' +
    '<b>' + esc(data.agent || office) + '</b>' +
    '<span>' + (phone ? 'مشاور شما — ' + toFa(phone) : 'برای هماهنگی بازدید تماس بگیرید') + '</span>' +
    '</div>' +
    '<div class="btns">' +
    (phone ? '<a class="sc-btn primary" href="' + esc('tel:' + toEn(phone).replace(/[^\d+]/g, '')) + '">☎ تماس با مشاور</a>' : '') +
    (wa ? '<a class="sc-btn gold" target="_blank" rel="noopener" href="' + esc(wa) + '">واتساپ</a>' : '') +
    '</div>';
})();
