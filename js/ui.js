/* UI layer: toasts, sheets, declarative form builder, confirm dialogs, image picker */
(function (global) {
  'use strict';
  var C = global.Core;

  function toast(msg, kind) {
    var root = document.getElementById('toastRoot');
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all .25s ease';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 280);
    }, 2300);
  }

  var lastFocus = null;

  function closeSheet() {
    var root = document.getElementById('modalRoot');
    root.innerHTML = '';
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { } }
  }

  function openSheet(innerHTML, opts) {
    opts = opts || {};
    var root = document.getElementById('modalRoot');
    lastFocus = document.activeElement;
    root.innerHTML = '<div class="sheet" data-sheet-backdrop><div class="sheet-panel" role="dialog" aria-modal="true">' + innerHTML + '</div></div>';
    document.body.style.overflow = 'hidden';
    var backdrop = root.querySelector('[data-sheet-backdrop]');
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeSheet();
    });
    if (opts.onMount) opts.onMount(root.firstElementChild);
    return root;
  }

  /* ---------- form builder ---------- */
  function optionList(f) {
    var list = typeof f.options === 'function' ? f.options() : (f.options || []);
    return list.map(function (o) {
      return (o && typeof o === 'object') ? o : { value: o, label: o };
    });
  }

  function fieldHTML(f, values) {
    var val = values[f.name];
    var id = 'fld_' + f.name;
    var cls = 'field' + (f.wide ? ' wide' : '');
    var html = '<div class="' + cls + '">';
    if (f.type !== 'checks') {
      html += '<label for="' + id + '">' + C.esc(f.label) + (f.required ? ' *' : '') + '</label>';
    } else {
      html += '<label>' + C.esc(f.label) + '</label>';
    }

    if (f.type === 'select') {
      html += '<select id="' + id + '" name="' + f.name + '" ' + (f.required ? 'required' : '') + '>';
      if (!f.required) html += '<option value="">— انتخاب کنید —</option>';
      optionList(f).forEach(function (o) {
        var sel = String(val === undefined || val === null ? '' : val) === String(o.value) ? ' selected' : '';
        html += '<option value="' + C.esc(o.value) + '"' + sel + '>' + C.esc(o.label) + '</option>';
      });
      html += '</select>';
    } else if (f.type === 'textarea') {
      html += '<textarea id="' + id + '" name="' + f.name + '" placeholder="' + C.esc(f.placeholder || '') + '">' + C.esc(val || '') + '</textarea>';
    } else if (f.type === 'checks') {
      var arr = Array.isArray(val) ? val : [];
      html += '<div class="checks" data-checks="' + f.name + '">';
      (f.options || []).forEach(function (raw) {
        var o = (raw && typeof raw === 'object') ? raw : { value: raw, label: raw };
        var on = arr.indexOf(o.value) !== -1;
        html += '<label class="' + (on ? 'on' : '') + '"><input type="checkbox" name="' + f.name + '" value="' + C.esc(o.value) + '"' + (on ? ' checked' : '') + '>' + C.esc(o.label) + '</label>';
      });
      html += '</div>';
    } else if (f.type === 'check') {
      html += '<div class="checks"><label class="' + (val ? 'on' : '') + '"><input type="checkbox" id="' + id + '" name="' + f.name + '"' + (val ? ' checked' : '') + '>' + C.esc(f.checkLabel || 'بله') + '</label></div>';
    } else if (f.type === 'date') {
      html += '<input type="date" id="' + id + '" name="' + f.name + '" value="' + C.esc(val || '') + '">';
    } else if (f.type === 'number' || f.type === 'money') {
      html += '<input type="text" inputmode="numeric" id="' + id + '" name="' + f.name + '" value="' + (val || val === 0 ? C.esc(val) : '') + '" placeholder="' + C.esc(f.placeholder || 'فقط عدد') + '">';
    } else {
      html += '<input type="' + (f.type === 'tel' ? 'tel' : (f.type === 'password' ? 'password' : 'text')) + '" id="' + id + '" name="' + f.name + '" value="' + C.esc(val || '') + '" placeholder="' + C.esc(f.placeholder || '') + '">';
    }
    if (f.help) html += '<div class="help">' + C.esc(f.help) + '</div>';
    html += '</div>';
    return html;
  }

  function collect(form, fields) {
    var out = {};
    fields.forEach(function (f) {
      if (f.type === 'checks') {
        out[f.name] = Array.prototype.slice.call(form.querySelectorAll('input[name="' + f.name + '"]:checked')).map(function (i) { return i.value; });
      } else if (f.type === 'check') {
        var el = form.querySelector('[name="' + f.name + '"]');
        out[f.name] = !!(el && el.checked);
      } else if (f.type === 'number' || f.type === 'money') {
        var inp = form.querySelector('[name="' + f.name + '"]');
        out[f.name] = C.num(inp ? inp.value : 0);
      } else {
        var input = form.querySelector('[name="' + f.name + '"]');
        out[f.name] = input ? String(input.value || '').trim() : '';
      }
    });
    return out;
  }

  function openForm(opts) {
    var fields = opts.fields || [];
    var values = opts.values || {};
    var body = '<div class="sheet-head"><h3>' + C.esc(opts.title || '') + '</h3>' +
      '<button type="button" class="icon-btn" data-sheet-close>✕</button></div>';
    if (opts.subtitle) body += '<p class="muted" style="margin:-6px 0 12px">' + C.esc(opts.subtitle) + '</p>';
    body += '<form id="sheetForm" novalidate><div class="form-grid">';
    fields.forEach(function (f) { body += fieldHTML(f, values); });
    body += '</div><div class="sheet-foot">' +
      '<button type="button" class="btn btn-ghost" data-sheet-close>انصراف</button>' +
      '<button type="submit" class="btn btn-primary">' + C.esc(opts.submitLabel || 'ذخیره') + '</button>' +
      '</div></form>';

    openSheet(body, {
      onMount: function (sheet) {
        sheet.querySelectorAll('[data-sheet-close]').forEach(function (b) {
          b.addEventListener('click', closeSheet);
        });
        var form = sheet.querySelector('#sheetForm');
        form.addEventListener('change', function (e) {
          if (e.target.type === 'checkbox' && e.target.closest('.checks')) {
            var lab = e.target.closest('label');
            if (lab) lab.classList.toggle('on', e.target.checked);
          }
        });
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var data = collect(form, fields);
          var missing = fields.filter(function (f) { return f.required && (data[f.name] === '' || data[f.name] === 0 || data[f.name] === null || data[f.name] === undefined); });
          if (missing.length) {
            toast('لطفاً «' + missing[0].label + '» را کامل کنید', 'err');
            return;
          }
          var res = opts.onSubmit ? opts.onSubmit(data) : undefined;
          if (res !== false) closeSheet();
        });
        var first = form.querySelector('input,select,textarea');
        if (first && !opts.noAutoFocus && window.innerWidth > 700) first.focus();
      }
    });
  }

  function sheetMessage(opts) {
    var body = '<div class="sheet-head"><h3>' + C.esc(opts.title || '') + '</h3>' +
      '<button type="button" class="icon-btn" data-sheet-close>✕</button></div>' +
      '<div class="muted" style="margin-bottom:6px">' + (opts.html || '') + '</div>' +
      '<div class="sheet-foot">' +
      (opts.cancelLabel ? '<button type="button" class="btn btn-ghost" data-sheet-close>' + C.esc(opts.cancelLabel) + '</button>' : '') +
      '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-sheet-ok>' + C.esc(opts.okLabel || 'باشه') + '</button>' +
      '</div>';
    openSheet(body, {
      onMount: function (sheet) {
        sheet.querySelectorAll('[data-sheet-close]').forEach(function (b) { b.addEventListener('click', closeSheet); });
        sheet.querySelector('[data-sheet-ok]').addEventListener('click', function () {
          closeSheet();
          if (opts.onOk) opts.onOk();
        });
      }
    });
  }

  function confirm(text, onYes, opts) {
    opts = opts || {};
    sheetMessage({
      title: opts.title || 'تأیید',
      html: C.esc(text),
      okLabel: opts.okLabel || 'بله، انجام بده',
      cancelLabel: 'انصراف',
      danger: true,
      onOk: onYes
    });
  }

  /* ---------- image picker (resized data URL) ---------- */
  function pickImage(cb) {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      document.body.removeChild(input);
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1000;
          var w = img.width, h = img.height;
          if (w > max || h > max) {
            var r = Math.min(max / w, max / h);
            w = Math.round(w * r);
            h = Math.round(h * r);
          }
          var canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          try {
            cb(canvas.toDataURL('image/jpeg', 0.7));
          } catch (err) {
            cb(reader.result);
          }
        };
        img.onerror = function () { cb(reader.result); };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
    input.click();
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('متن کپی شد', 'ok'); }, function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast('متن کپی شد', 'ok');
    } catch (e) {
      toast('کپی انجام نشد', 'err');
    }
  }

  global.UI = {
    toast: toast, openSheet: openSheet, closeSheet: closeSheet, openForm: openForm,
    sheetMessage: sheetMessage, confirm: confirm, pickImage: pickImage, copyText: copyText
  };
})(window);
