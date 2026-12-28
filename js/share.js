/* Public read-only property page built from the link payload (no login needed) */
(function () {
  'use strict';
  var C = window.Core;
  var root = document.getElementById('shareRoot');

  function readPayload() {
    var m = (location.hash || '').match(/d=([^&]+)/);
    if (!m) return null;
    try {
      var bin = atob(m[1]);
      var json = decodeURIComponent(escape(bin));
      return JSON.parse(json);
    } catch (e) {
      return null;
    }
  }

  function kv(label, value) {
    if (!value && value !== 0) return '';
    return '<div class="item"><div class="k">' + C.esc(label) + '</div><div class="v">' + value + '</div></div>';
  }

  var p = readPayload();

  if (!p) {
    root.innerHTML = '<div class="share-card"><h2>لینک معتبر نیست</h2>' +
      '<p class="muted">این لینک ناقص یا قدیمی است. لینک تازه را از مشاور بگیرید.</p></div>';
    return;
  }

  document.title = p.type + ' ' + (p.area || '') + ' متری ' + (p.district || '') + ' | ' + (p.office || 'املاک');

  var price = [];
  if (C.num(p.price)) price.push(['قیمت کل', C.money(p.price)]);
  if (C.num(p.deposit)) price.push(['ودیعه', C.money(p.deposit)]);
  if (C.num(p.rent)) price.push(['اجاره ماهانه', C.money(p.rent)]);

  var mapHref = 'https://maps.google.com/?q=' + encodeURIComponent((p.district || '') + ' ' + (p.address || ''));
  var tel = C.telLink(p.agentPhone || p.officePhone || '');
  var wa = 'https://wa.me/98' + C.toEn(p.agentPhone || p.officePhone || '').replace(/[^\d]/g, '').replace(/^0/, '');
  var waText = encodeURIComponent('سلام، درباره فایل ' + (p.code || '') + ' سوال داشتم.');

  var html = '<div class="share-card">' +
    '<div class="share-head">' +
    '<div class="chips">' +
    '<span class="badge ' + (p.deal === 'فروش' ? 'hot' : 'reserve') + '">' + C.esc(p.deal || '') + '</span>' +
    '<span class="chip ltr">' + C.esc(p.code || '') + '</span>' +
    '<span class="badge ' + (p.status === 'فعال' ? 'active' : 'reserve') + '">' + C.esc(p.status || '') + '</span>' +
    '</div>' +
    '<h1>' + C.esc(p.type) + ' ' + C.toFa(p.area) + ' متری</h1>' +
    '<p class="muted">📍 ' + C.esc((p.district || '') + (p.address ? '، ' + p.address : '')) + '</p>' +
    '</div>';

  html += '<div class="price-box">' + price.map(function (r) {
    return '<div class="p"><div class="k">' + C.esc(r[0]) + '</div><div class="v">' + C.esc(r[1]) + '</div></div>';
  }).join('') + '</div>';

  html += '<div class="card"><div class="card-head"><h3>مشخصات ملک</h3></div><div class="kv">' +
    kv('نوع ملک', C.esc(p.type || '')) +
    kv('متراژ', p.area ? C.toFa(p.area) + ' متر مربع' : '') +
    kv('اتاق', p.rooms ? C.toFa(p.rooms) : '') +
    kv('طبقه', p.floor !== '' && p.floor !== undefined ? C.toFa(p.floor) : '') +
    kv('سال ساخت', p.year ? C.toFa(p.year) : '') +
    kv('نوع سند', C.esc(p.document || '')) +
    '</div>' +
    '<div class="mt"><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + C.esc(mapHref) + '">📍 نمایش روی نقشه</a></div>' +
    '</div>';

  if ((p.features || []).length) {
    html += '<div class="card"><div class="card-head"><h3>امکانات</h3></div><div class="chips">' +
      p.features.map(function (f) { return '<span class="chip solid">' + C.esc(f) + '</span>'; }).join('') +
      '</div></div>';
  }

  if (p.note) {
    html += '<div class="card"><div class="card-head"><h3>توضیحات</h3></div><p style="margin:0;font-size:14px">' + C.esc(p.note) + '</p></div>';
  }

  html += '<div class="card share-cta">' +
    '<div><div class="muted">مشاور این فایل</div><div style="font-weight:700;font-size:15px">' + C.esc(p.agent || p.office || '') + '</div>' +
    (p.office ? '<div class="muted">' + C.esc(p.office) + '</div>' : '') + '</div>' +
    '<div class="btn-row">' +
    (p.agentPhone || p.officePhone ? '<a class="btn btn-primary btn-sm" href="' + C.esc(tel) + '">تماس</a>' : '') +
    (p.agentPhone || p.officePhone ? '<a class="btn btn-soft btn-sm" target="_blank" rel="noopener" href="' + C.esc(wa + '?text=' + waText) + '">واتساپ</a>' : '') +
    '</div></div>';

  html += '<p class="muted center" style="margin:14px 0 4px">قیمت‌ها و اطلاعات این صفحه توسط مشاور ثبت شده است و ممکن است تغییر کند.</p>';
  html += '</div>';

  root.innerHTML = html;
})();
