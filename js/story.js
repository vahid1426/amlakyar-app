/* Instagram / WhatsApp story maker: draws a 1080x1920 poster from a property record */
(function (global) {
  'use strict';
  var C = global.Core, S = global.Store, UI = global.UI;

  var W = 1080, H = 1920;
  var FONT = '"Vazirmatn", "SF Arabic", Tahoma, sans-serif';

  var TEMPLATES = [
    { id: 'lux', label: 'مشکی و طلایی' },
    { id: 'teal', label: 'سبز تیره' },
    { id: 'light', label: 'روشن' },
    { id: 'photo', label: 'عکس ملک' }
  ];

  var THEME = {
    lux: { bg: ['#111111', '#000000'], ink: '#ffffff', sub: '#d5d5d5', accent: '#d8a53a', card: '#1b1b1b', line: '#3a3a3a', markInk: '#ffffff', markLine: '#d8a53a' },
    teal: { bg: ['#0a3f3b', '#0e7a6f'], ink: '#ffffff', sub: '#cfe9e5', accent: '#f1c76b', card: '#0c4642', line: '#1f6d66', markInk: '#ffffff', markLine: '#f1c76b' },
    light: { bg: ['#ffffff', '#f1f5f6'], ink: '#12232e', sub: '#5c7285', accent: '#0e7a6f', card: '#eef5f4', line: '#dfe8ec', markInk: '#12232e', markLine: '#b8862f' },
    photo: { bg: ['#111111', '#000000'], ink: '#ffffff', sub: '#e2e2e2', accent: '#f1c76b', card: 'rgba(0,0,0,.55)', line: 'rgba(255,255,255,.35)', markInk: '#ffffff', markLine: '#f1c76b' }
  };

  function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('400 40px Vazirmatn', 'نمونه'),
      document.fonts.load('500 40px Vazirmatn', 'نمونه'),
      document.fonts.load('700 40px Vazirmatn', 'نمونه')
    ]).catch(function () { });
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function setFont(ctx, size, weight) {
    ctx.font = (weight || 400) + ' ' + Math.round(size) + 'px ' + FONT;
  }

  function fitSize(ctx, text, maxWidth, size, weight, min) {
    var s = size;
    var floor = min || 22;
    while (s > floor) {
      setFont(ctx, s, weight);
      if (ctx.measureText(text).width <= maxWidth) break;
      s -= 3;
    }
    setFont(ctx, s, weight);
    return s;
  }

  function drawMark(ctx, x, y, size, ink, line) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.48);
    ctx.lineTo(x + size * 0.5, y + size * 0.05);
    ctx.lineTo(x + size, y + size * 0.48);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.lineWidth = Math.max(4, size * 0.04);
    ctx.strokeStyle = line;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + size * 0.16, y + size * 0.55);
    ctx.lineTo(x + size * 0.16, y + size * 0.93);
    ctx.lineTo(x + size * 0.84, y + size * 0.93);
    ctx.lineTo(x + size * 0.84, y + size * 0.55);
    ctx.lineWidth = Math.max(6, size * 0.075);
    ctx.strokeStyle = ink;
    ctx.stroke();

    setFont(ctx, size * 0.46, 700);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = line;
    ctx.fillText('V', x + size * 0.5, y + size * 0.74);
    ctx.restore();
  }

  function wrapLines(ctx, text, maxWidth) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [], line = '';
    words.forEach(function (w) {
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width <= maxWidth) line = test;
      else { if (line) lines.push(line); line = w; }
    });
    if (line) lines.push(line);
    return lines;
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) return resolve(null);
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function priceRows(p) {
    var rows = [];
    if (C.num(p.price)) rows.push({ k: 'قیمت کل', v: C.shortMoney(p.price) + ' تومان' });
    if (C.num(p.deposit)) rows.push({ k: 'ودیعه', v: C.shortMoney(p.deposit) + ' تومان' });
    if (C.num(p.rent)) rows.push({ k: 'اجاره ماهانه', v: C.shortMoney(p.rent) + ' تومان' });
    if (!rows.length) rows.push({ k: 'قیمت', v: 'تماس بگیرید' });
    return rows;
  }

  function specRows(p) {
    var out = [];
    if (C.num(p.rooms)) out.push(['اتاق', C.toFa(p.rooms)]);
    if (p.floor !== '' && p.floor !== undefined && p.floor !== null) out.push(['طبقه', C.toFa(p.floor)]);
    if (p.year) out.push(['سال ساخت', C.toFa(p.year)]);
    if (p.document) out.push(['سند', p.document]);
    else if (p.direction) out.push(['جهت', p.direction]);
    return out.slice(0, 4);
  }

  function drawPoster(canvas, p, opts, photo) {
    var t = THEME[opts.template] || THEME.lux;
    var ctx = canvas.getContext('2d');
    var PAD = 76;
    var Wd = W - PAD * 2;

    ctx.clearRect(0, 0, W, H);
    ctx.direction = 'rtl';
    ctx.textBaseline = 'alphabetic';

    /* background */
    if (opts.template === 'photo' && photo) {
      var scale = Math.max(W / photo.width, H / photo.height);
      var dw = photo.width * scale, dh = photo.height * scale;
      ctx.drawImage(photo, (W - dw) / 2, (H - dh) / 2, dw, dh);
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,.62)');
      g.addColorStop(0.35, 'rgba(0,0,0,.18)');
      g.addColorStop(0.55, 'rgba(0,0,0,.72)');
      g.addColorStop(1, 'rgba(0,0,0,.94)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } else {
      var grd = ctx.createLinearGradient(0, 0, W, H);
      grd.addColorStop(0, t.bg[0]);
      grd.addColorStop(1, t.bg[1]);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);
    }

    /* header: brand */
    var o = S.db.office || {};
    drawMark(ctx, W - PAD - 104, 84, 104, t.markInk, t.markLine);
    ctx.textAlign = 'right';
    ctx.fillStyle = t.ink;
    fitSize(ctx, o.name || 'املاک', 560, 50, 700);
    ctx.fillText(o.name || 'املاک', W - PAD - 132, 138);
    setFont(ctx, 30, 400);
    ctx.fillStyle = t.sub;
    ctx.fillText(o.phone || '', W - PAD - 132, 182);

    /* deal tag */
    var deal = p.deal === 'فروش' ? 'فروش' : (p.deal === 'رهن و اجاره' ? 'رهن و اجاره' : p.deal);
    setFont(ctx, 34, 700);
    var tagW = ctx.measureText(deal).width + 66;
    roundRect(ctx, W - PAD - tagW, 268, tagW, 74, 37);
    ctx.fillStyle = t.accent;
    ctx.fill();
    ctx.fillStyle = opts.template === 'light' ? '#ffffff' : '#141414';
    ctx.textAlign = 'center';
    ctx.fillText(deal, W - PAD - tagW / 2, 318);

    /* title */
    var title = p.type + ' ' + C.toFa(p.area) + ' متری';
    ctx.textAlign = 'right';
    ctx.fillStyle = t.ink;
    fitSize(ctx, title, Wd, 92, 700);
    ctx.fillText(title, W - PAD, 460);

    ctx.fillStyle = t.accent;
    fitSize(ctx, (p.district || '') + (p.city ? ' — ' + p.city : ''), Wd, 60, 500);
    ctx.fillText((p.district || '') + (p.city ? ' — ' + p.city : ''), W - PAD, 546);

    /* address line */
    if (p.address) {
      ctx.fillStyle = t.sub;
      setFont(ctx, 32, 400);
      var addr = wrapLines(ctx, p.address, Wd)[0] || '';
      if (addr) ctx.fillText(addr, W - PAD, 604);
    }

    /* price card */
    var y = 680;
    var rows = opts.showPrice ? priceRows(p) : [];
    if (rows.length) {
      var cardH = 150 + (rows.length - 1) * 118;
      roundRect(ctx, PAD, y, Wd, cardH, 40);
      ctx.fillStyle = t.card;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = t.line;
      ctx.stroke();

      rows.forEach(function (r, i) {
        var ry = y + 40 + i * 118;
        ctx.textAlign = 'right';
        setFont(ctx, 32, 400);
        ctx.fillStyle = t.sub;
        ctx.fillText(r.k, W - PAD - 40, ry + 34);
        ctx.textAlign = 'left';
        fitSize(ctx, r.v, Wd - 300, 62, 700);
        ctx.fillStyle = i === 0 ? t.accent : t.ink;
        ctx.fillText(r.v, PAD + 40, ry + 96);
      });
      y += cardH + 56;
    }

    /* specs grid */
    var specs = specRows(p);
    if (specs.length) {
      var gap = 20;
      var cellW = (Wd - gap * (specs.length - 1)) / specs.length;
      specs.forEach(function (sp, i) {
        var x = W - PAD - (cellW + gap) * (i + 1) + gap;
        roundRect(ctx, x, y, cellW, 168, 30);
        ctx.fillStyle = t.card;
        ctx.fill();
        ctx.strokeStyle = t.line;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = t.sub;
        setFont(ctx, 28, 400);
        ctx.fillText(sp[0], x + cellW / 2, y + 58);
        ctx.fillStyle = t.ink;
        fitSize(ctx, String(sp[1]), cellW - 30, 42, 700);
        ctx.fillText(String(sp[1]), x + cellW / 2, y + 122);
      });
      y += 168 + 56;
    }

    /* features */
    if (opts.showFeatures && (p.features || []).length) {
      ctx.textAlign = 'right';
      ctx.fillStyle = t.sub;
      setFont(ctx, 32, 500);
      ctx.fillText('امکانات', W - PAD, y + 8);
      y += 40;
      var cx = W - PAD;
      var chipH = 68;
      ctx.textAlign = 'right';
      (p.features || []).slice(0, 8).forEach(function (f) {
        setFont(ctx, 30, 500);
        var w = ctx.measureText(f).width + 54;
        if (cx - w < PAD) { cx = W - PAD; y += chipH + 16; }
        roundRect(ctx, cx - w, y, w, chipH, 34);
        ctx.fillStyle = t.card;
        ctx.fill();
        ctx.strokeStyle = t.line;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = t.ink;
        ctx.fillText(f, cx - 27, y + 46);
        cx -= w + 16;
      });
      y += chipH + 48;
    }

    /* note */
    if (p.note && y < 1460) {
      ctx.textAlign = 'right';
      ctx.fillStyle = t.sub;
      setFont(ctx, 32, 400);
      wrapLines(ctx, p.note, Wd).slice(0, 2).forEach(function (ln, i) {
        ctx.fillText(ln, W - PAD, y + 34 + i * 46);
      });
      y += 92;
    }

    /* footer */
    var footerY = 1556;
    roundRect(ctx, PAD, footerY, Wd, 296, 44);
    ctx.fillStyle = t.card;
    ctx.fill();
    ctx.strokeStyle = t.accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = t.ink;
    setFont(ctx, 44, 700);
    ctx.fillText('برای بازدید تماس بگیرید', W - PAD - 44, footerY + 78);

    var agent = S.rawFind('agents', p.agentId);
    var phone = opts.showPhone ? (agent && agent.phone) || (o.phone || '') : '';
    if (phone) {
      ctx.fillStyle = t.accent;
      setFont(ctx, 58, 700);
      ctx.direction = 'ltr';
      ctx.textAlign = 'right';
      ctx.fillText(C.toFa(phone), W - PAD - 44, footerY + 158);
      ctx.direction = 'rtl';
    } else {
      ctx.fillStyle = t.sub;
      setFont(ctx, 34, 400);
      ctx.fillText('شماره تماس در پیام', W - PAD - 44, footerY + 152);
    }

    ctx.fillStyle = t.sub;
    setFont(ctx, 32, 500);
    ctx.fillText((agent ? agent.name : (o.name || '')) + ' • کد فایل ' + p.code, W - PAD - 44, footerY + 226);

    /* corner brand strip */
    ctx.textAlign = 'right';
    ctx.fillStyle = t.sub;
    setFont(ctx, 26, 400);
    ctx.fillText(o.agent || 'مشاور املاک', PAD, 78);
  }

  function caption(p) {
    var o = S.db.office || {};
    var lines = [];
    lines.push((p.deal === 'فروش' ? '🏠 فایل فروش ' : '🔑 فایل رهن و اجاره ') + p.type + ' ' + C.toFa(p.area) + ' متری');
    lines.push('📍 ' + [p.district, p.address].filter(Boolean).join('، '));
    if (C.num(p.price)) lines.push('💰 قیمت: ' + C.money(p.price));
    if (C.num(p.deposit)) lines.push('💰 ودیعه: ' + C.money(p.deposit));
    if (C.num(p.rent)) lines.push('📅 اجاره ماهانه: ' + C.money(p.rent));
    var spec = [];
    if (C.num(p.rooms)) spec.push(C.toFa(p.rooms) + ' خواب');
    if (p.floor !== '' && p.floor !== undefined) spec.push('طبقه ' + C.toFa(p.floor));
    if (p.year) spec.push('سال ' + C.toFa(p.year));
    if (p.document) spec.push('سند ' + p.document);
    if (spec.length) lines.push('📋 ' + spec.join(' • '));
    if ((p.features || []).length) lines.push('✅ ' + p.features.slice(0, 8).join('، '));
    if (p.note) lines.push('📝 ' + p.note);
    lines.push('کد فایل: ' + p.code);
    lines.push('☎️ ' + (o.name || 'دفتر املاک') + ' — ' + C.toFa(o.phone || ''));
    var tags = ['#املاک', '#مشاور_املاک', p.deal === 'فروش' ? '#فروش_ملک' : '#رهن_و_اجاره'];
    if (p.district) tags.push('#' + String(p.district).replace(/\s+/g, '_'));
    if (p.type) tags.push('#' + String(p.type).replace(/\s+/g, '_'));
    lines.push(tags.join(' '));
    return lines.join('\n');
  }

  /* ---------- sheet ---------- */
  function open(propertyId) {
    var p = S.find('properties', propertyId);
    if (!p) return;
    var state = { template: 'lux', showPrice: true, showFeatures: true, showPhone: true };

    var body = '<div class="sheet-head"><h3>ساخت استوری</h3>' +
      '<button type="button" class="icon-btn" data-act="close-sheet">✕</button></div>' +
      '<div class="story-preview"><canvas id="storyCanvas" width="' + W + '" height="' + H + '"></canvas></div>' +
      '<div class="muted center" style="margin:8px 0 2px">پیش‌نمایش ۹:۱۶ — آمادهٔ استوری اینستاگرام و وضعیت واتساپ</div>' +
      '<div class="chips story-templates" id="storyTemplates">' +
      TEMPLATES.map(function (t) {
        return '<button type="button" class="chip' + (t.id === state.template ? ' solid' : '') + '" data-template="' + t.id + '">' + C.esc(t.label) + '</button>';
      }).join('') + '</div>' +
      '<div class="checks" style="margin-top:12px">' +
      '<label class="on"><input type="checkbox" id="storyPrice" checked> نمایش قیمت</label>' +
      '<label class="on"><input type="checkbox" id="storyFeatures" checked> نمایش امکانات</label>' +
      '<label class="on"><input type="checkbox" id="storyPhone" checked> نمایش شماره تماس</label>' +
      '</div>' +
      '<div class="btn-row" style="margin-top:14px">' +
      '<button type="button" class="btn btn-primary" id="storyDownload">ذخیره تصویر</button>' +
      '<button type="button" class="btn btn-soft" id="storyShare">اشتراک‌گذاری</button>' +
      '<button type="button" class="btn btn-ghost" id="storyCopy">کپی متن آگهی</button>' +
      '</div>';

    UI.openSheet(body, {
      onMount: function (sheet) {
        var canvas = sheet.querySelector('#storyCanvas');
        var photo = null;
        var fileName = 'story-' + (p.code || p.id) + '.png';

        ensureFonts().then(function () {
          return loadImage((p.images || [])[0]);
        }).then(function (img) {
          photo = img;
          drawPoster(canvas, p, state, photo);
        });

        function redraw() { drawPoster(canvas, p, state, photo); }

        sheet.querySelectorAll('[data-template]').forEach(function (b) {
          b.addEventListener('click', function () {
            state.template = b.getAttribute('data-template');
            sheet.querySelectorAll('[data-template]').forEach(function (x) {
              x.classList.toggle('solid', x === b);
            });
            redraw();
          });
        });

        [['storyPrice', 'showPrice'], ['storyFeatures', 'showFeatures'], ['storyPhone', 'showPhone']].forEach(function (pair) {
          var el = sheet.querySelector('#' + pair[0]);
          el.addEventListener('change', function () {
            state[pair[1]] = el.checked;
            var lab = el.closest('label');
            if (lab) lab.classList.toggle('on', el.checked);
            redraw();
          });
        });

        sheet.querySelector('#storyDownload').addEventListener('click', function () {
          canvas.toBlob(function (blob) {
            if (!blob) { UI.toast('ساخت تصویر ناموفق بود', 'err'); return; }
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            setTimeout(function () {
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
            }, 1200);
            UI.toast('تصویر ذخیره شد', 'ok');
          }, 'image/png');
        });

        sheet.querySelector('#storyShare').addEventListener('click', function () {
          canvas.toBlob(function (blob) {
            if (!blob) { UI.toast('ساخت تصویر ناموفق بود', 'err'); return; }
            var text = caption(p);
            var file = null;
            try { file = new File([blob], fileName, { type: 'image/png' }); } catch (e) { file = null; }
            if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
              navigator.share({ files: [file], text: text }).catch(function () { });
            } else if (navigator.share) {
              navigator.share({ title: 'فایل ملکی ' + p.code, text: text }).catch(function () { });
            } else {
              UI.toast('اشتراک‌گذاری در این مرورگر نیست؛ تصویر را ذخیره کنید', 'err');
            }
          }, 'image/png');
        });

        sheet.querySelector('#storyCopy').addEventListener('click', function () {
          UI.copyText(caption(p));
        });
      }
    });
  }

  global.Story = { open: open, drawPoster: drawPoster, caption: caption, TEMPLATES: TEMPLATES };
})(window);
