/* Public showcase page: reads published files from the server API and renders a gallery site */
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
  var money = function (n) { return Number(n) ? toFa(sep(n)) + ' تومان' : '—'; };

  function parseAmount(text) {
    var s = toEn(String(text || '')).replace(/[,٬\s\u200c]/g, '');
    if (!s) return 0;
    var re = /(\d+(?:\.\d+)?)(میلیارد|میلیون|هزار)?/g;
    var m, total = 0, found = false;
    while ((m = re.exec(s))) {
      found = true;
      var v = parseFloat(m[1]);
      if (m[2] === 'میلیارد') v *= 1e9;
      else if (m[2] === 'میلیون') v *= 1e6;
      else if (m[2] === 'هزار') v *= 1e3;
      total += v;
    }
    return found ? Math.round(total) : 0;
  }

  /* fallback cover when a photo fails or is missing */
  function fallbackCover(seed) {
    var hues = ['#0e7a6f', '#1b5e63', '#8a6b2f', '#284b63', '#0f4c45', '#5b4636'];
    var c = hues[Math.abs(seed) % hues.length];
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + c + '"/><stop offset="1" stop-color="#0b2027"/></linearGradient></defs>' +
      '<rect width="800" height="600" fill="url(#g)"/>' +
      '<circle cx="640" cy="120" r="70" fill="#ffffff" fill-opacity=".14"/>' +
      '<path d="M60 470h680L620 300H300z" fill="#ffffff" fill-opacity=".1"/>' +
      '<path d="M300 470V300l130-90 170 90v170z" fill="#ffffff" fill-opacity=".18"/>' +
      '<rect x="420" y="360" width="70" height="110" fill="#ffffff" fill-opacity=".22"/>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  var DEMO = [
    { id: 'd1', code: 'D-1', deal: 'فروش', type: 'ویلا', district: 'لواسان', area: 350, rooms: 5, price: 45000000000, note: 'ویو عالی، استرخرسان‌پذیر، سند شش دانگ', photos: ['https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1200&q=70'], demo: true },
    { id: 'd2', code: 'D-2', deal: 'فروش', type: 'آپارتمان', district: 'نیاوران', area: 180, rooms: 4, price: 32000000000, note: 'برند جدید، لابی‌شخص، دو پارکینگ', photos: ['https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&q=70'], demo: true },
    { id: 'd3', code: 'D-3', deal: 'فروش', type: 'آپارتمان', district: 'سعادت‌آباد', area: 120, rooms: 3, price: 12500000000, note: 'فول امکانات، نور عالی، سند تک‌برگ', photos: ['https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=70'], demo: true },
    { id: 'd4', code: 'D-4', deal: 'رهن و اجاره', type: 'آپارتمان', district: 'ولنجک', area: 95, rooms: 2, deposit: 900000000, rent: 28000000, note: 'مبله، بالکن رو به کوه', photos: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1200&q=70'], demo: true },
    { id: 'd5', code: 'D-5', deal: 'فروش', type: 'اداری', district: 'شهرک غرب', area: 110, rooms: 3, price: 21000000000, note: 'روی بر اصلی، مناسب شرکت‌های فنی', photos: ['https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&q=70'], demo: true },
    { id: 'd6', code: 'D-6', deal: 'رهن و اجاره', type: 'ویلا', district: 'فشم', area: 240, rooms: 4, deposit: 1500000000, rent: 55000000, note: 'ویلای دوبلکس با حیاط اختصاصی', photos: ['https://images.unsplash.com/photo-1613977257363-707ba9348227?w=1200&q=70'], demo: true }
  ];

  var ALL = [];
  var office = { name: 'املاک‌یار', phone: '' };
  var state = { deal: '', type: '', district: '', max: 0 };

  var el = function (id) { return document.getElementById(id); };

  function dealLabel(p) { return p.deal === 'رهن و اجاره' ? 'رهن و اجاره' : (p.deal || 'فروش'); }
  function priceLine(p) {
    if (Number(p.price)) return { main: shortMoney(p.price) + ' تومان', sub: 'قیمت کل' };
    if (Number(p.deposit)) return { main: shortMoney(p.deposit), sub: Number(p.rent) ? 'ودیعه • اجاره ' + shortMoney(p.rent) : 'ودیعه' };
    if (Number(p.rent)) return { main: shortMoney(p.rent), sub: 'اجاره ماهانه' };
    return { main: 'تماس بگیرید', sub: 'قیمت توافقی' };
  }
  function coverOf(p, idx) {
    var src = (p.photos && p.photos.length) ? p.photos[0] : (p.demo ? fallbackCover(idx + 1) : fallbackCover(idx + 1));
    return src;
  }

  function cardHTML(p, i) {
    var pr = priceLine(p);
    var cover = coverOf(p, i);
    var isRent = p.deal === 'رهن و اجاره';
    return '<article class="sc-card" data-open="' + esc(p.id) + '">' +
      '<div class="sc-cover">' +
      '<img src="' + esc(cover) + '" alt="' + esc(p.type + ' ' + p.district) + '" loading="lazy" onerror="this.onerror=null;this.src=\'' + fallbackCover(i + 3) + '\'">' +
      '<div class="sc-badges">' +
      '<span class="sc-badge ' + (isRent ? 'rent' : 'sale') + '">' + esc(dealLabel(p)) + '</span>' +
      (p.demo ? '<span class="sc-badge code">نمونه</span>' : '') +
      '</div>' +
      ((p.photos || []).length > 1 ? '<span class="sc-photos">🖼 ' + toFa(p.photos.length) + ' عکس</span>' : '') +
      '</div>' +
      '<div class="sc-body">' +
      '<h3>' + esc(p.type + ' ' + toFa(p.area) + ' متری') + '</h3>' +
      '<div class="sc-loc">📍 ' + esc(p.district || '—') + '</div>' +
      '<div class="sc-specs">' +
      (p.rooms ? '<span>🛏 ' + toFa(p.rooms) + ' اتاق</span>' : '') +
      '<span>📐 ' + toFa(p.area) + ' متر</span>' +
      '</div>' +
      '<div class="sc-price"><b>' + esc(pr.main) + '</b><small>' + esc(pr.sub) + '</small></div>' +
      '</div></article>';
  }

  function filtered() {
    return ALL.filter(function (p) {
      if (state.deal && p.deal !== state.deal) return false;
      if (state.type && p.type !== state.type) return false;
      if (state.district && p.district !== state.district) return false;
      if (state.max) {
        var v = Number(p.price) || Number(p.deposit) || 0;
        if (!v || v > state.max) return false;
      }
      return true;
    });
  }

  function render() {
    var list = filtered();
    el('count').textContent = toFa(list.length) + ' فایل';

    var grid = el('grid');
    if (!list.length) {
      grid.innerHTML = '<div class="sc-state" style="grid-column:1/-1">فایلی با این فیلترها پیدا نشد. فیلترها را عوض کن یا در تلگرام فایل خودت را ثبت کن.</div>';
    } else {
      grid.innerHTML = list.map(cardHTML).join('');
    }

    var featured = list.slice().sort(function (a, b) {
      return (Number(b.price) || Number(b.deposit) || 0) - (Number(a.price) || Number(a.deposit) || 0);
    }).slice(0, 6);
    var rail = el('rail');
    rail.innerHTML = featured.length ? featured.map(cardHTML).join('') : '<div class="sc-state" style="min-width:100%">هنوز فایلی منتشر نشده است.</div>';
  }

  function fillFilters() {
    var deals = [], types = [], districts = [];
    ALL.forEach(function (p) {
      if (p.deal && deals.indexOf(p.deal) === -1) deals.push(p.deal);
      if (p.type && types.indexOf(p.type) === -1) types.push(p.type);
      if (p.district && districts.indexOf(p.district) === -1) districts.push(p.district);
    });
    var put = function (id, arr, allLabel) {
      var s = el(id);
      s.innerHTML = '<option value="">' + allLabel + '</option>' + arr.map(function (v) {
        return '<option value="' + esc(v) + '">' + esc(v) + '</option>';
      }).join('');
    };
    put('fDeal', deals, 'همه');
    put('fType', types, 'همه');
    put('fDistrict', districts, 'همه');
  }

  function fillStats() {
    el('stTotal').textContent = toFa(ALL.length);
    el('stSale').textContent = toFa(ALL.filter(function (p) { return p.deal === 'فروش'; }).length);
    el('stRent').textContent = toFa(ALL.filter(function (p) { return p.deal === 'رهن و اجاره'; }).length);
    var d = {};
    ALL.forEach(function (p) { if (p.district) d[p.district] = 1; });
    el('stDistricts').textContent = toFa(Object.keys(d).length);
  }

  function setOffice(name, phone) {
    if (name) {
      office.name = name;
      el('scOffice').textContent = name;
      el('ftOffice').textContent = name;
      document.title = 'نمایشگاه ' + name + ' | فایل‌های ویژه';
    }
    if (phone) {
      office.phone = phone;
      var phoneFa = toFa(phone);
      el('ftPhone').textContent = 'تلفن: ' + phoneFa;
      var top = el('scTopPhone');
      top.textContent = '☎ ' + phoneFa;
      top.href = 'tel:' + toEn(phone).replace(/[^\d+]/g, '');
    } else {
      el('scTopPhone').style.display = 'none';
    }
  }

  /* ---------- detail modal ---------- */
  var lastFocus = null;
  function closeModal() {
    el('modalRoot').innerHTML = '';
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { } }
  }

  function openModal(id) {
    var p = ALL.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    lastFocus = document.activeElement;
    var pr = priceLine(p);
    var photos = (p.photos || []).length ? p.photos : [fallbackCover(1)];
    var contact = office.phone || p.ownerPhone || '';
    var waNumber = toEn(contact).replace(/[^\d]/g, '').replace(/^0/, '');
    var wa = waNumber ? 'https://wa.me/98' + waNumber + '?text=' + encodeURIComponent('سلام، درباره فایل ' + (p.code || '') + ' سوال داشتم.') : '';

    var html = '<div class="sc-modal"><div class="sc-sheet" role="dialog" aria-modal="true">' +
      '<button class="sc-close" id="scClose" aria-label="بستن">✕</button>' +
      '<div class="sc-gallery"><img id="scMain" src="' + esc(photos[0]) + '" alt="' + esc(p.type) + '"></div>' +
      (photos.length > 1 ? '<div class="sc-thumbs" id="scThumbs">' + photos.map(function (src, i) {
        return '<img src="' + esc(src) + '" class="' + (i === 0 ? 'on' : '') + '" data-i="' + i + '" alt="عکس ' + (i + 1) + '">';
      }).join('') + '</div>' : '') +
      '<div class="sc-info">' +
      '<div class="sc-chips">' +
      '<span class="sc-chip">' + esc(dealLabel(p)) + '</span>' +
      '<span class="sc-chip">' + esc(p.type || '') + '</span>' +
      (p.code ? '<span class="sc-chip">کد ' + esc(p.code) + '</span>' : '') +
      '</div>' +
      '<h2>' + esc(p.type + ' ' + toFa(p.area) + ' متری در ' + (p.district || '')) + '</h2>' +
      '<div class="sc-loc">📍 ' + esc(p.district || '') + '</div>' +
      '<div class="sc-kv">' +
      '<div><div class="k">' + esc(pr.sub) + '</div><div class="v">' + esc(pr.main) + '</div></div>' +
      (Number(p.price) ? '<div><div class="k">قیمت هر متر</div><div class="v">' + esc(shortMoney(Number(p.price) / Number(p.area))) + ' تومان</div></div>' : '') +
      (Number(p.deposit) ? '<div><div class="k">ودیعه</div><div class="v">' + esc(money(p.deposit)) + '</div></div>' : '') +
      (Number(p.rent) ? '<div><div class="k">اجاره ماهانه</div><div class="v">' + esc(money(p.rent)) + '</div></div>' : '') +
      '<div><div class="k">متراژ</div><div class="v">' + toFa(p.area) + ' متر مربع</div></div>' +
      (p.rooms ? '<div><div class="k">اتاق</div><div class="v">' + toFa(p.rooms) + '</div></div>' : '') +
      '</div>' +
      (p.note ? '<div class="sc-quote">' + esc(p.note) + '</div>' : '') +
      '<div class="sc-cta">' +
      (contact ? '<a class="sc-btn primary" href="tel:' + toEn(contact).replace(/[^\d+]/g, '') + '">☎ تماس با کارشناس</a>' : '') +
      (wa ? '<a class="sc-btn gold" target="_blank" rel="noopener" href="' + esc(wa) + '">واتساپ</a>' : '') +
      '<button class="sc-btn" id="scShare">کپی متن آگهی</button>' +
      '</div>' +
      '</div></div></div>';

    el('modalRoot').innerHTML = html;
    document.body.style.overflow = 'hidden';

    el('scClose').addEventListener('click', closeModal);
    el('modalRoot').firstElementChild.addEventListener('click', function (e) {
      if (e.target === this) closeModal();
    });
    var thumbs = el('scThumbs');
    if (thumbs) {
      thumbs.addEventListener('click', function (e) {
        var t = e.target.closest('img');
        if (!t) return;
        el('scMain').src = photos[+t.getAttribute('data-i')];
        thumbs.querySelectorAll('img').forEach(function (x) { x.classList.toggle('on', x === t); });
      });
    }
    el('scShare').addEventListener('click', function () {
      var text = (p.deal === 'فروش' ? '🏠 فایل فروش ' : '🔑 فایل رهن و اجاره ') + p.type + ' ' + toFa(p.area) + ' متری\n' +
        '📍 ' + (p.district || '') + '\n' + (pr.sub + ': ' + pr.main) +
        (p.note ? '\n📝 ' + p.note : '') + '\n' + office.name + (office.phone ? ' — ' + toFa(office.phone) : '');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text);
      el('scShare').textContent = 'کپی شد ✓';
    });
  }

  /* ---------- boot ---------- */
  function renderSkeletons() {
    el('grid').innerHTML = new Array(6).join('<div class="sc-skeleton"></div>') + '<div class="sc-skeleton"></div>';
    el('rail').innerHTML = new Array(3).join('<div class="sc-skeleton" style="min-width:300px"></div>') + '<div class="sc-skeleton" style="min-width:300px"></div>';
  }

  function bindEvents() {
    ['fDeal', 'fType', 'fDistrict'].forEach(function (id) {
      el(id).addEventListener('change', function () {
        state.deal = el('fDeal').value;
        state.type = el('fType').value;
        state.district = el('fDistrict').value;
        render();
      });
    });
    el('fMax').addEventListener('input', function () {
      state.max = parseAmount(el('fMax').value);
      render();
    });
    document.addEventListener('click', function (e) {
      var card = e.target.closest('[data-open]');
      if (card) openModal(card.getAttribute('data-open'));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });
  }

  function boot() {
    renderSkeletons();
    bindEvents();
    setOffice('', '');

    var base = '';
    var p1 = fetch('api/health').then(function (r) { return r.json(); }).then(function (h) {
      if (h && h.ok) {
        if (h.office) setOffice(h.office.name || '', h.office.phone || '');
      }
    }).catch(function () { });

    var p2 = fetch('api/properties').then(function (r) { return r.json(); }).then(function (data) {
      var items = (data && data.items) || [];
      if (data && data.office) setOffice(data.office.name || '', data.office.phone || '');
      return items;
    }).catch(function () { return []; });

    Promise.all([p1, p2]).then(function (res) {
      ALL = res[1] || [];
      if (!ALL.length) {
        ALL = DEMO.slice();
        var banner = document.createElement('div');
        banner.className = 'sc-state';
        banner.style.margin = '0 22px';
        banner.innerHTML = 'هنوز فایلی در سرور منتشر نشده؛ این‌ها کارت‌های <b>نمونه</b> هستند تا شکل صفحه را ببینی. با ثبت فایل در ربات تلگرام و تأیید آن، فایل‌های واقعی همین‌جا می‌آیند.';
        el('featured').parentNode.insertBefore(banner, el('featured'));
      }
      fillFilters();
      fillStats();
      render();
    });
  }

  boot();
})();
