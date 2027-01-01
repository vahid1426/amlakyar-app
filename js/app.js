/* App shell: hash router, navigation, delegated actions, forms wiring */
(function (global) {
  'use strict';
  var C = global.Core, S = global.Store, UI = global.UI, P = global.Pages, F = global.Filters;

  var NAV = [
    { page: 'dashboard', label: 'داشبورد', icon: '📊' },
    { page: 'properties', label: 'فایل‌ها', icon: '🏠' },
    { page: 'clients', label: 'متقاضیان', icon: '👥' },
    { page: 'pipeline', label: 'مسیر فروش', icon: '🧭' },
    { page: 'contracts', label: 'قراردادها', icon: '📄' },
    { page: 'finance', label: 'مالی', icon: '💼', perm: 'viewFinance' },
    { page: 'cheques', label: 'چک‌ها', icon: '🧾', perm: 'viewFinance' },
    { page: 'tasks', label: 'پیگیری‌ها', icon: '✅' },
    { page: 'calendar', label: 'تقویم', icon: '🗓' },
    { page: 'tickets', label: 'تیکت‌ها', icon: '🎫' },
    { page: 'reports', label: 'گزارش‌ها', icon: '📈', perm: 'viewFinance' },
    { page: 'team', label: 'کاربران', icon: '🧑‍💼', perm: 'manageUsers' },
    { page: 'tools', label: 'ابزارها', icon: '🧮' },
    { page: 'settings', label: 'تنظیمات', icon: '⚙️' }
  ];

  var view = document.getElementById('view');
  var navEl = document.getElementById('nav');
  var authRoot = document.getElementById('authRoot');
  var appEl = document.querySelector('.app');

  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }

  function currentRoute() {
    var h = (location.hash || '#/dashboard').replace(/^#/, '');
    if (h.charAt(0) !== '/') h = '/' + h;
    var parts = h.slice(1).split('/');
    return { page: parts[0] || 'dashboard', id: parts[1] || '' };
  }

  function go(hash) {
    if (location.hash === '#' + hash) render();
    else location.hash = '#' + hash;
  }

  /* ---------- header & nav ---------- */
  function updateHeader() {
    var o = S.db.office;
    document.getElementById('officeName').textContent = o.name || 'املاک‌یار';
    document.getElementById('officeSub').textContent = o.agent || 'سامانه مدیریت دفتر املاک';
    document.title = (o.name || 'املاک‌یار') + ' | مدیریت املاک';
  }

  function renderNav(route) {
    var s = S.stats();
    var counts = {
      properties: s.activeProps,
      clients: s.activeClients,
      tasks: s.dueToday.length
    };
    var activePage = route.page;
    if (activePage === 'property') activePage = 'properties';
    if (activePage === 'client') activePage = 'clients';
    if (activePage === 'contract') activePage = 'contracts';

    navEl.innerHTML = NAV.filter(function (n) {
      return !n.perm || S.can(n.perm);
    }).map(function (n) {
      var c = counts[n.page];
      return '<a class="nav-item' + (n.page === activePage ? ' active' : '') + '" href="#/' + n.page + '">' +
        '<span class="ico">' + n.icon + '</span><span>' + n.label + '</span>' +
        (c ? '<span class="count">' + C.toFa(c) + '</span>' : '') +
        '</a>';
    }).join('');
  }

  /* ---------- render ---------- */
  function render() {
    var r = currentRoute();
    var html;
    switch (r.page) {
      case 'dashboard': html = P.dashboard(); break;
      case 'properties': html = P.properties(); break;
      case 'property': html = P.propertyDetail(r.id); break;
      case 'clients': html = P.clients(); break;
      case 'client': html = P.clientDetail(r.id); break;
      case 'contracts': html = P.contracts(); break;
      case 'contract': html = P.contractDetail(r.id); break;
      case 'finance': html = P.finance(); break;
      case 'cheques': html = P.cheques(); break;
      case 'tasks': html = P.tasks(); break;
      case 'calendar': html = P.calendar(); break;
      case 'pipeline': html = P.pipeline(); break;
      case 'tickets': html = P.tickets(); break;
      case 'reports': html = P.reports(); break;
      case 'team': html = P.team(); break;
      case 'tools': html = P.tools(); break;
      case 'settings': html = P.settings(); break;
      default: html = P.notFound();
    }
    if (!allowed(r.page)) html = P.notFound();
    updateHeader();
    renderNav(r);
    view.innerHTML = html;
    bindPage(r);
    try { window.scrollTo(0, 0); } catch (e) { }
  }

  /* ---------- access guard ---------- */
  function allowed(page) {
    if (page === 'team') return S.can('manageUsers');
    if (page === 'finance' || page === 'reports' || page === 'cheques') return S.can('viewFinance');
    return true;
  }

  function bindPage(r) {
    if (r.page === 'properties') {
      P.renderPropertyList();
      var s = document.getElementById('propSearch');
      if (s) s.addEventListener('input', debounce(function () { F.properties.q = s.value; P.renderPropertyList(); }, 120));
      bind('propDeal', function (v) { F.properties.deal = v; P.renderPropertyList(); });
      bind('propType', function (v) { F.properties.type = v; P.renderPropertyList(); });
      bind('propStatus', function (v) { F.properties.status = v; P.renderPropertyList(); });
      bind('propSort', function (v) { F.properties.sort = v; P.renderPropertyList(); });
      bind('propVis', function (v) { F.properties.visibility = v; P.renderPropertyList(); });
      bind('propPriceMax', function (v) { F.properties.priceMax = v; P.renderPropertyList(); });
      bind('propAreaMin', function (v) { F.properties.areaMin = v; P.renderPropertyList(); });
      bind('propRoomsMin', function (v) { F.properties.roomsMin = v; P.renderPropertyList(); });
    }
    if (r.page === 'clients') {
      P.renderClientList();
      var cs = document.getElementById('clientSearch');
      if (cs) cs.addEventListener('input', debounce(function () { F.clients.q = cs.value; P.renderClientList(); }, 120));
      bind('clientKind', function (v) { F.clients.kind = v; P.renderClientList(); });
      bind('clientStatus', function (v) { F.clients.status = v; P.renderClientList(); });
      bind('clientSource', function (v) { F.clients.source = v; P.renderClientList(); });
      bind('clientVis', function (v) { F.clients.visibility = v; P.renderClientList(); });
    }
    if (r.page === 'contracts') {
      P.renderContractList();
      var ks = document.getElementById('contractSearch');
      if (ks) ks.addEventListener('input', debounce(function () { F.contracts.q = ks.value; P.renderContractList(); }, 120));
      bind('contractStatus', function (v) { F.contracts.status = v; P.renderContractList(); });
    }
    if (r.page === 'finance') {
      P.renderTxnList();
      bind('finKind', function (v) { F.finance.kind = v; P.renderTxnList(); });
      bind('finStatus', function (v) { F.finance.status = v; P.renderTxnList(); });
    }
    if (r.page === 'tools') bindTools();
    if (r.page === 'settings') {
      bind('lockMin', function (v) {
        S.db.office.autoLockMin = C.num(v);
        S.save();
        lastActivity = Date.now();
        UI.toast('تنظیم قفل خودکار ذخیره شد', 'ok');
      });
      bind('rentReminderDay', function (v) {
        S.db.office.rentReminderDay = C.num(v);
        S.save();
        var n = runRentReminders();
        UI.toast(n ? C.toFa(n) + ' یادآور ساخته شد' : 'تنظیم ذخیره شد', 'ok');
        render();
      });
      var rentChk = document.getElementById('rentReminderOn');
      if (rentChk) {
        rentChk.addEventListener('change', function () {
          S.db.office.rentReminderOn = rentChk.checked;
          S.save();
          if (rentChk.checked) runRentReminders();
          UI.toast('تنظیم ذخیره شد', 'ok');
          render();
        });
      }
    }
  }

  function bind(id, cb) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('change', function () { cb(el.value); });
  }

  /* ---------- forms ---------- */
  function openPropertyForm(id, preset) {
    var p = id ? S.find('properties', id) : null;
    var values = p ? C.clone(p) : Object.assign({
      deal: 'فروش', type: 'آپارتمان', status: 'فعال', city: S.db.office.city || 'تهران',
      agentId: (S.all('agents')[0] || {}).id, features: [], rooms: 2, year: 1400
    }, preset || {});
    UI.openForm({
      title: p ? 'ویرایش فایل ملکی' : 'ثبت فایل ملکی جدید',
      fields: P.propertyFields(),
      values: values,
      submitLabel: p ? 'ذخیره تغییرات' : 'ثبت فایل',
      onSubmit: function (data) {
        if (p) data.id = p.id;
        if (!C.num(data.area)) { UI.toast('متراژ را درست وارد کنید', 'err'); return false; }
        S.upsert('properties', data);
        UI.toast(p ? 'فایل به‌روزرسانی شد' : 'فایل جدید با کد ' + data.code + ' ثبت شد', 'ok');
        go(p ? '/property/' + p.id : '/properties');
        render();
      }
    });
  }

  function openClientForm(id, preset) {
    var c = id ? S.find('clients', id) : null;
    var values = c ? Object.assign(C.clone(c), { districts: (c.districts || []).join('، ') }) : Object.assign({
      kind: 'خریدار', deal: 'خرید', status: 'جدید', source: 'دیوار',
      agentId: (S.all('agents')[0] || {}).id
    }, preset || {});
    UI.openForm({
      title: c ? 'ویرایش متقاضی' : 'ثبت متقاضی جدید',
      fields: P.clientFields(),
      values: values,
      submitLabel: c ? 'ذخیره تغییرات' : 'ثبت متقاضی',
      onSubmit: function (data) {
        data.districts = String(data.districts || '').split(/[،,\n]/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (c) data.id = c.id;
        S.upsert('clients', data);
        UI.toast(c ? 'اطلاعات متقاضی به‌روزرسانی شد' : 'متقاضی جدید ثبت شد', 'ok');
        go(c ? '/client/' + c.id : '/clients');
        render();
      }
    });
  }

  function openTaskForm(id, preset) {
    var a = id ? S.find('activities', id) : null;
    var meId = (S.me() || {}).id || '';
    var values = a ? C.clone(a) : Object.assign({
      type: 'تماس', dueDate: C.todayISO(), agentId: meId
    }, preset || {});
    UI.openForm({
      title: a ? 'ویرایش پیگیری' : 'ثبت پیگیری جدید',
      subtitle: S.can('assign') ? 'می‌توانی این پیگیری را به یکی از همکاران هم بسپاری.' : '',
      fields: P.activityFields(),
      values: values,
      submitLabel: a ? 'ذخیره' : 'ثبت پیگیری',
      onSubmit: function (data) {
        if (a) data.id = a.id; else data.done = false;
        if (!data.agentId) data.agentId = meId;
        data.assignedBy = data.agentId === meId ? '' : meId;
        S.upsert('activities', data);
        UI.toast(a ? 'پیگیری به‌روزرسانی شد' : 'پیگیری ثبت شد', 'ok');
        render();
      }
    });
  }

  function autoCommission(data) {
    if (C.num(data.commission1) || C.num(data.commission2)) return;
    var o = S.db.office, base = 0, pct = 0;
    if (C.num(data.price)) { base = C.num(data.price); pct = C.num(o.salePct); }
    else if (C.num(data.rent)) { base = C.num(data.rent); pct = C.num(o.rentPct); }
    else if (C.num(data.deposit)) { base = C.num(data.deposit); pct = C.num(o.salePct); }
    var c = Math.round(base * pct / 100);
    data.commission1 = c;
    data.commission2 = c;
  }

  function openContractForm(id, preset) {
    var ct = id ? S.find('contracts', id) : null;
    var values = ct ? C.clone(ct) : Object.assign({
      kind: 'مبایعه‌نامه', status: 'پیش‌نویس', date: C.todayISO(),
      agentId: (S.all('agents')[0] || {}).id
    }, preset || {});
    UI.openForm({
      title: ct ? 'ویرایش قرارداد' : 'ثبت قرارداد جدید',
      subtitle: 'کمیسیون را خالی بگذارید تا بر اساس نرخ دفتر خودکار محاسبه شود.',
      fields: P.contractFields(),
      values: values,
      submitLabel: ct ? 'ذخیره' : 'ثبت قرارداد',
      onSubmit: function (data) {
        if (ct) data.id = ct.id;
        autoCommission(data);
        S.upsert('contracts', data);
        try { runRentReminders(); } catch (e) { }
        if (!ct && data.propertyId) {
          var p = S.find('properties', data.propertyId);
          if (p && p.status === 'فعال' && (data.kind === 'مبایعه‌نامه' || data.kind === 'اجاره‌نامه')) {
            // فایل فروخته/اجاره نشده تا زمان امضا، فقط اطلاع‌رسانی می‌کنیم
          }
        }
        UI.toast(ct ? 'قرارداد به‌روزرسانی شد' : 'قرارداد ثبت شد', 'ok');
        go('/contract/' + (ct ? ct.id : S.db.contracts[0].id));
        render();
      }
    });
  }

  function openTxnForm(id, preset) {
    var t = id ? S.find('transactions', id) : null;
    var values = t ? C.clone(t) : Object.assign({
      kind: 'درآمد', category: 'کمیسیون', status: 'تسویه', date: C.todayISO()
    }, preset || {});
    UI.openForm({
      title: t ? 'ویرایش تراکنش' : 'ثبت تراکنش مالی',
      fields: P.txnFields(),
      values: values,
      submitLabel: t ? 'ذخیره' : 'ثبت',
      onSubmit: function (data) {
        if (t) data.id = t.id;
        S.upsert('transactions', data);
        UI.toast(t ? 'تراکنش به‌روزرسانی شد' : 'تراکنش ثبت شد', 'ok');
        render();
      }
    });
  }

  function openAgentForm(id) {
    var a = id ? S.rawFind('agents', id) : null;
    var base = a ? C.clone(a) : { role: 'مشاور', active: true, username: '' };
    delete base.pass;
    delete base.salt;
    base.password = '';
    base.username = base.username || '';
    UI.openForm({
      title: a ? 'ویرایش کاربر' : 'افزودن کاربر',
      subtitle: 'هر کاربر با نام کاربری و رمز خودش وارد می‌شود.',
      fields: P.agentFields(),
      values: base,
      submitLabel: a ? 'ذخیره' : 'افزودن',
      onSubmit: function (data) {
        var un = String(data.username || '').trim();
        var pw = String(data.password || '');
        if (un.length < 3) { UI.toast('نام کاربری حداقل ۳ کاراکتر باشد', 'err'); return false; }
        var other = S.findByUsername(un);
        if (other && (!a || other.id !== a.id)) { UI.toast('این نام کاربری قبلاً ثبت شده است', 'err'); return false; }
        if (!a && pw.length < 4) { UI.toast('برای کاربر جدید رمز عبور (حداقل ۴ کاراکتر) بگذارید', 'err'); return false; }
        if (pw && pw.length < 4) { UI.toast('رمز عبور حداقل ۴ کاراکتر باشد', 'err'); return false; }
        delete data.password;
        data.username = un;
        if (a) data.id = a.id;
        var saved = S.upsert('agents', data);
        if (pw) S.setPassword(saved.id, pw);
        UI.toast(a ? 'اطلاعات کاربر به‌روزرسانی شد' : 'کاربر اضافه شد', 'ok');
        render();
      }
    });
  }

  function openSetPassword(id) {
    var a = S.rawFind('agents', id);
    if (!a) return;
    UI.openForm({
      title: (a.pass ? 'تغییر رمز ' : 'تعیین رمز ') + a.name,
      subtitle: 'این کاربر با این نام کاربری و رمز وارد برنامه می‌شود.',
      fields: [
        { name: 'username', label: 'نام کاربری', type: 'text', required: true, placeholder: 'حروف انگلیسی' },
        { name: 'pass', label: 'رمز عبور جدید', type: 'password', required: true, placeholder: 'حداقل ۴ کاراکتر' }
      ],
      values: { username: a.username || '' },
      submitLabel: 'ذخیره',
      onSubmit: function (data) {
        var un = String(data.username || '').trim();
        if (un.length < 3) { UI.toast('نام کاربری حداقل ۳ کاراکتر باشد', 'err'); return false; }
        var other = S.findByUsername(un);
        if (other && other.id !== a.id) { UI.toast('این نام کاربری برای کاربر دیگری است', 'err'); return false; }
        if (String(data.pass || '').length < 4) { UI.toast('رمز عبور حداقل ۴ کاراکتر باشد', 'err'); return false; }
        a.username = un;
        S.setPassword(a.id, data.pass);
        UI.toast('نام کاربری و رمز ذخیره شد', 'ok');
        render();
      }
    });
  }

  function openChangePass() {
    UI.openForm({
      title: 'تغییر رمز عبور',
      fields: [
        { name: 'current', label: 'رمز فعلی', type: 'password', required: true },
        { name: 'next', label: 'رمز جدید', type: 'password', required: true },
        { name: 'next2', label: 'تکرار رمز جدید', type: 'password', required: true }
      ],
      submitLabel: 'تغییر رمز',
      onSubmit: function (data) {
        var u = S.me();
        if (!u) return false;
        if (!S.checkPass(u.id, data.current)) { UI.toast('رمز فعلی درست نیست', 'err'); return false; }
        if (String(data.next).length < 4) { UI.toast('رمز جدید حداقل ۴ کاراکتر باشد', 'err'); return false; }
        if (data.next !== data.next2) { UI.toast('رمزهای جدید یکی نیستند', 'err'); return false; }
        S.setPassword(u.id, data.next);
        UI.toast('رمز عبور تغییر کرد', 'ok');
      }
    });
  }

  /* ---------- monthly rent reminders ---------- */
  function runRentReminders() {
    var o = S.db.office || {};
    if (o.rentReminderOn === false) return 0;
    var day = Math.min(Math.max(C.num(o.rentReminderDay) || 1, 1), 28);
    var today = C.todayISO();
    var j = C.isoToJ(today);
    var month = C.monthKey(today);
    var due = C.jToISO(j.jy, j.jm, Math.min(day, C.jalaliMonthLength(j.jy, j.jm)));
    var created = 0;
    S.rawAll('contracts').forEach(function (ct) {
      if (ct.kind !== 'اجاره‌نامه') return;
      if (ct.status === 'فسخ') return;
      var key = ct.id + '@' + month;
      var exists = S.rawAll('activities').some(function (a) { return a.autoKey === key; });
      if (exists) return;
      if (ct.endDate && ct.endDate < due) return;
      if (ct.startDate && ct.startDate > due) return;
      var p = S.rawFind('properties', ct.propertyId);
      var c = S.rawFind('clients', ct.clientId);
      S.upsert('activities', {
        title: 'دریافت اجاره ماهانه — ' + (p ? (p.type + ' ' + p.district + ' (' + p.code + ')') : (ct.code || '')),
        type: 'پیگیری',
        dueDate: due,
        done: false,
        clientId: ct.clientId || '',
        propertyId: ct.propertyId || '',
        agentId: ct.agentId || (S.me() || {}).id,
        note: 'اجاره ماهانه: ' + (C.num(ct.rent) ? C.money(ct.rent) : '—') + (c ? ' • مستأجر: ' + c.name : ''),
        auto: 'rent',
        autoKey: key
      });
      created++;
    });
    return created;
  }

  /* ---------- telegram bot ---------- */
  function openBotForm() {
    UI.openForm({
      title: 'تنظیم ربات تلگرام',
      subtitle: 'نام کاربری ربات و آدرس سروری که ربات را اجرا می‌کند (مثل آدرس پیش‌نمایش یا دامنهٔ منتشرشده).',
      fields: [
        { name: 'botUsername', label: 'نام کاربری ربات در تلگرام', type: 'text', placeholder: 'مثلاً amlak_bot' },
        { name: 'botApiBase', label: 'آدرس سرور ربات', type: 'text', wide: true, placeholder: 'https://example.com' }
      ],
      values: { botUsername: S.db.office.botUsername || '', botApiBase: S.db.office.botApiBase || '' },
      submitLabel: 'ذخیره',
      onSubmit: function (data) {
        S.db.office.botUsername = String(data.botUsername || '').replace(/^@/, '').trim();
        S.db.office.botApiBase = String(data.botApiBase || '').replace(/\/+$/, '').trim();
        S.save();
        UI.toast('تنظیم ربات ذخیره شد', 'ok');
        render();
      }
    });
  }

  function importFromBot() {
    var base = String(S.db.office.botApiBase || '').replace(/\/+$/, '');
    if (!base) { UI.toast('اول آدرس سرور ربات را تنظیم کن', 'err'); return; }
    UI.toast('در حال دریافت از ربات…');
    fetch(base + '/api/properties')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var items = (data && data.items) || [];
        var seen = {};
        S.rawAll('properties').forEach(function (p) { if (p.tgId) seen[p.tgId] = true; });
        var added = 0;
        items.forEach(function (it) {
          if (seen[it.id]) return;
          S.upsert('properties', {
            tgId: it.id,
            code: it.code || '',
            deal: it.deal || 'فروش',
            type: it.type || 'آپارتمان',
            status: 'فعال',
            visibility: 'شخصی',
            city: S.db.office.city || 'تهران',
            district: it.district || '',
            address: '',
            area: C.num(it.area),
            rooms: C.num(it.rooms),
            price: C.num(it.price),
            deposit: C.num(it.deposit),
            rent: C.num(it.rent),
            ownerName: it.ownerName || '',
            ownerPhone: it.ownerPhone || '',
            features: [],
            note: (it.note || '') + (it.tgUser ? '\n— ثبت‌شده در ربات تلگرام توسط ' + it.tgUser : ''),
            images: (it.photos || []).map(function (u) { return /^https?:/.test(u) ? u : base + u; }),
            agentId: (S.me() || {}).id
          });
          added++;
        });
        if (added) {
          UI.toast(C.toFa(added) + ' فایل از ربات اضافه شد', 'ok');
          go('/properties');
        } else {
          UI.toast('فایل جدیدی در ربات نبود', 'ok');
        }
        render();
      })
      .catch(function () {
        UI.toast('اتصال به سرور ربات برقرار نشد', 'err');
      });
  }

  function openOfficeForm() {
    UI.openForm({
      title: 'مشخصات دفتر املاک',
      fields: P.officeFields(),
      values: C.clone(S.db.office),
      submitLabel: 'ذخیره',
      onSubmit: function (data) {
        S.db.office = Object.assign(S.db.office, data);
        S.save();
        UI.toast('تنظیمات ذخیره شد', 'ok');
        render();
      }
    });
  }

  function quickAdd() {
    var body = '<div class="sheet-head"><h3>ثبت سریع</h3><button type="button" class="icon-btn" data-act="close-sheet">✕</button></div>' +
      '<div class="list">' +
      '<div class="row" data-act="new-property"><div class="thumb">🏠</div><div class="row-main"><div class="row-title">فایل ملکی جدید</div><div class="row-sub">فروش، رهن و اجاره یا مشارکت</div></div></div>' +
      '<div class="row" data-act="new-client"><div class="thumb">👤</div><div class="row-main"><div class="row-title">متقاضی جدید</div><div class="row-sub">ثبت نیاز خریدار، مستأجر، مالک</div></div></div>' +
      '<div class="row" data-act="new-task"><div class="thumb">📞</div><div class="row-main"><div class="row-title">پیگیری جدید</div><div class="row-sub">تماس، بازدید یا یادآور</div></div></div>' +
      '<div class="row" data-act="new-contract"><div class="thumb">📄</div><div class="row-main"><div class="row-title">قرارداد جدید</div><div class="row-sub">مبایعه‌نامه یا اجاره‌نامه</div></div></div>' +
      '<div class="row" data-act="new-txn"><div class="thumb">💼</div><div class="row-main"><div class="row-title">تراکنش مالی</div><div class="row-sub">درآمد، هزینه یا چک</div></div></div>' +
      '</div>';
    UI.openSheet(body);
  }

  /* ---------- calculators ---------- */
  function bindTools() {
    var btn = document.getElementById('calcBtn');
    if (btn) btn.addEventListener('click', function () {
      var kind = document.getElementById('calcKind').value;
      var amount = C.num(document.getElementById('calcAmount').value);
      var pct = C.num(document.getElementById('calcPct').value);
      var out = document.getElementById('calcOut');
      if (!amount) { out.innerHTML = 'مبلغ را وارد کنید.'; return; }
      var each = Math.round(amount * pct / 100);
      out.innerHTML =
        '<div class="row-out"><span>کمیسیون هر طرف (' + C.toFa(pct) + '٪)</span><b>' + C.money(each) + '</b></div>' +
        '<div class="row-out"><span>جمع کمیسیون دفتر</span><b>' + C.money(each * 2) + '</b></div>' +
        '<div class="row-out"><span>مبنای محاسبه</span><span>' + (kind === 'sale' ? 'مبلغ فروش' : 'یک ماه اجاره') + ' — ' + C.money(amount) + '</span></div>';
    });

    var lbtn = document.getElementById('loanBtn');
    if (lbtn) lbtn.addEventListener('click', function () {
      var amount = C.num(document.getElementById('loanAmount').value);
      var months = C.num(document.getElementById('loanMonths').value);
      var rate = C.num(document.getElementById('loanRate').value);
      var out = document.getElementById('loanOut');
      if (!amount || !months) { out.innerHTML = 'مبلغ و مبلغ و مدت را وارد کنید.'; return; }
      var r = rate / 100 / 12;
      var installment = r === 0 ? amount / months : amount * r / (1 - Math.pow(1 + r, -months));
      var total = installment * months;
      out.innerHTML =
        '<div class="row-out"><span>قسط ماهانه</span><b>' + C.money(installment) + '</b></div>' +
        '<div class="row-out"><span>جمع بازپرداخت</span><b>' + C.money(total) + '</b></div>' +
        '<div class="row-out"><span>سود پرداختی</span><span>' + C.money(total - amount) + '</span></div>';
    });
  }

  /* ---------- viewings ---------- */
  function openViewingForm(id, preset) {
    var v = id ? S.rawFind('viewings', id) : null;
    UI.openForm({
      title: v ? 'ویرایش بازدید' : 'درخواست بازدید',
      fields: [
        { name: 'clientId', label: 'متقاضی', type: 'select', options: P.clientOptions(), required: true },
        { name: 'propertyId', label: 'فایل ملکی', type: 'select', options: P.propertyOptions(), required: true },
        { name: 'date', label: 'تاریخ بازدید', type: 'jalali', required: true },
        { name: 'time', label: 'ساعت', type: 'text', placeholder: 'مثلاً 17:30' },
        { name: 'agentId', label: 'مشاور', type: 'select', options: P.agentOptions() },
        { name: 'status', label: 'وضعیت', type: 'select', options: ['در انتظار', 'تایید شده', 'انجام شده', 'لغو شده'] },
        { name: 'note', label: 'توضیحات', type: 'textarea', wide: true }
      ],
      values: v ? C.clone(v) : Object.assign({ date: C.todayISO(), status: 'در انتظار', agentId: (S.me() || {}).id }, preset || {}),
      submitLabel: v ? 'ذخیره' : 'ثبت درخواست',
      onSubmit: function (data) {
        if (v) data.id = v.id;
        S.upsert('viewings', data);
        UI.toast(v ? 'بازدید به‌روزرسانی شد' : 'درخواست بازدید ثبت شد', 'ok');
        render();
      }
    });
  }

  /* ---------- tickets ---------- */
  function openTicketForm() {
    UI.openForm({
      title: 'تیکت جدید',
      fields: [
        { name: 'title', label: 'عنوان', type: 'text', required: true, wide: true },
        { name: 'priority', label: 'فوریت', type: 'select', options: ['کم', 'متوسط', 'فوری'] },
        { name: 'assignedTo', label: 'ارجاع به', type: 'select', options: P.userOptions() },
        { name: 'body', label: 'توضیحات', type: 'textarea', wide: true }
      ],
      values: { priority: 'متوسط', assignedTo: (S.me() || {}).id },
      submitLabel: 'ثبت تیکت',
      onSubmit: function (data) {
        data.status = 'باز';
        data.replies = [];
        S.upsert('tickets', data);
        UI.toast('تیکت ثبت شد', 'ok');
        render();
      }
    });
  }

  function openTicketReply(id) {
    var t = S.rawFind('tickets', id);
    if (!t) return;
    UI.openForm({
      title: 'پاسخ به تیکت',
      fields: [{ name: 'text', label: 'متن پاسخ', type: 'textarea', required: true, wide: true }],
      submitLabel: 'ارسال پاسخ',
      onSubmit: function (data) {
        t.replies = (t.replies || []).concat([{ text: data.text, by: (S.me() || {}).id, at: C.todayISO() }]);
        S.upsert('tickets', { id: t.id, replies: t.replies });
        UI.toast('پاسخ ثبت شد', 'ok');
        render();
      }
    });
  }

  function openTicketAssign(id) {
    var t = S.rawFind('tickets', id);
    if (!t) return;
    UI.openForm({
      title: 'ارجاع تیکت',
      fields: [{ name: 'assignedTo', label: 'ارجاع به', type: 'select', options: P.userOptions(), required: true }],
      values: { assignedTo: t.assignedTo },
      submitLabel: 'ارجاع',
      onSubmit: function (data) {
        S.upsert('tickets', { id: t.id, assignedTo: data.assignedTo });
        S.upsert('activities', {
          title: 'تیکت ارجاعی: ' + t.title, type: 'پیگیری', dueDate: C.todayISO(),
          agentId: data.assignedTo, assignedBy: (S.me() || {}).id, note: t.body || ''
        });
        UI.toast('تیکت ارجاع شد و برای مسئول پیگیری ثبت شد', 'ok');
        render();
      }
    });
  }

  /* ---------- districts ---------- */
  function openDistricts() {
    UI.openForm({
      title: 'تعیین محله‌ها',
      subtitle: 'نام محله‌ها را با ویرگول جدا کنید؛ در فایل‌ها و متقاضیان استفاده می‌شود.',
      fields: [{ name: 'districts', label: 'محله‌ها', type: 'textarea', wide: true }],
      values: { districts: (S.db.office.districts || []).join('، ') },
      submitLabel: 'ذخیره',
      onSubmit: function (data) {
        S.db.office.districts = String(data.districts || '').split(/[،,\n]/)
          .map(function (s) { return s.trim(); }).filter(Boolean);
        S.save();
        UI.toast('محله‌ها ذخیره شد', 'ok');
        render();
      }
    });
  }

  /* ---------- commission shares ---------- */
  function openShares(contractId) {
    var ct = S.rawFind('contracts', contractId);
    if (!ct) return;
    var users = S.rawAll('agents').filter(function (a) { return a.active !== false; });
    var fields = [];
    users.forEach(function (u) {
      fields.push({ name: 'u_' + u.id, label: u.name + ' — ' + u.role, type: 'number', placeholder: 'درصد' });
    });
    var values = {};
    users.forEach(function (u) {
      var cur = (ct.shares || []).filter(function (s) { return s.userId === u.id; })[0];
      values['u_' + u.id] = cur ? cur.pct : '';
    });
    UI.openForm({
      title: 'تقسیم پورسانت',
      subtitle: 'سهم هر مشاور را به درصد از کمیسیون این معامله وارد کن (جمع نباید بیشتر از ۱۰۰ شود).',
      fields: fields,
      values: values,
      submitLabel: 'ذخیره',
      onSubmit: function (data) {
        var shares = [];
        var sum = 0;
        users.forEach(function (u) {
          var pct = C.num(data['u_' + u.id]);
          if (pct > 0) { shares.push({ userId: u.id, pct: pct }); sum += pct; }
        });
        if (sum > 100) { UI.toast('جمع درصدها بیشتر از ۱۰۰ است', 'err'); return false; }
        S.upsert('contracts', { id: ct.id, shares: shares });
        UI.toast('سهم پورسانت ذخیره شد', 'ok');
        render();
      }
    });
  }

  /* ---------- SMS ---------- */
  function openSms(phone, text) {
    UI.openForm({
      title: 'ارسال پیامک',
      subtitle: 'پیامک با برنامهٔ پیام‌رسان گوشی ارسال می‌شود و در سابقه ثبت می‌گردد.',
      fields: [
        { name: 'phone', label: 'شماره', type: 'tel', required: true, placeholder: '۰۹۱۲۰۰۰۰۰۰۰' },
        { name: 'text', label: 'متن پیام', type: 'textarea', required: true, wide: true }
      ],
      values: { phone: phone || '', text: text || '' },
      submitLabel: 'باز کردن پیام‌رسان',
      onSubmit: function (data) {
        S.upsert('smsLog', { phone: C.toEn(data.phone), text: data.text, at: C.todayISO() });
        var num = C.telLink(data.phone).replace('tel:', '');
        window.location.href = 'sms:' + num + '&body=' + encodeURIComponent(data.text);
      }
    });
  }

  function clientSmsText(c) {
    var m = S.matchesForClient(c).slice(0, 2);
    var o = S.db.office || {};
    var lines = ['سلام ' + c.name + ' عزیز'];
    if (m.length) {
      lines.push('فایل‌های جدید مناسب شما:');
      m.forEach(function (x) {
        var pr = x.property;
        lines.push('• ' + pr.type + ' ' + C.toFa(pr.area) + ' متری ' + pr.district + ' — ' + C.priceLabel(pr));
      });
    } else {
      lines.push('درخواست شما در سیستم ثبت شد و به‌زودی فایل مناسب معرفی می‌شود.');
    }
    lines.push((o.name || '') + (o.phone ? ' — ' + C.toFa(o.phone) : ''));
    return lines.join('\n');
  }

  /* ---------- share link ---------- */
  function b64(str) {
    try { return btoa(unescape(encodeURIComponent(str))); } catch (e) { return ''; }
  }

  function sharePropertyLink(id) {
    var p = S.find('properties', id);
    if (!p) return;
    var ag = S.rawFind('agents', p.agentId) || {};
    var o = S.db.office || {};
    var payload = {
      code: p.code, deal: p.deal, type: p.type, status: p.status, district: p.district,
      address: p.address, area: p.area, rooms: p.rooms, floor: p.floor, year: p.year,
      document: p.document, features: p.features || [], note: p.note || '',
      price: p.price, deposit: p.deposit, rent: p.rent,
      agent: ag.name || '', agentPhone: ag.phone || '',
      office: o.name || '', officePhone: o.phone || '',
      stamp: C.todayISO()
    };
    var base = location.href.split('#')[0].replace(/index\.html$/, '');
    var link = base + 'share.html#d=' + b64(JSON.stringify(payload));
    UI.sheetMessage({
      title: 'لینک فایل برای مشتری',
      html: '<div class="muted">این لینک صفحهٔ ملک را بدون نیاز به ورود باز می‌کند؛ می‌توانی برای مشتری در واتساپ یا پیامک بفرستی.</div>' +
        '<textarea readonly style="width:100%;min-height:86px;margin-top:8px;direction:ltr;font-size:11px">' + C.esc(link) + '</textarea>',
      okLabel: 'کپی لینک',
      cancelLabel: 'بستن',
      onOk: function () { UI.copyText(link); }
    });
  }

  /* ---------- collection link (چند فایل در یک لینک) ---------- */
  function thumbOf(src, maxW) {
    return new Promise(function (resolve) {
      if (!src) return resolve('');
      var img = new Image();
      if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var scale = Math.min(1, maxW / img.width);
          var w = Math.max(1, Math.round(img.width * scale));
          var h = Math.max(1, Math.round(img.height * scale));
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(cv.toDataURL('image/jpeg', 0.55));
        } catch (e) { resolve(''); }
      };
      img.onerror = function () { resolve(''); };
      img.src = src;
    });
  }

  function openCollectionBuilder(clientId) {
    var props = S.all('properties').slice(0, 60);
    if (!props.length) { UI.toast('فایلی برای انتخاب نیست', 'err'); return; }
    var client = clientId ? S.find('clients', clientId) : null;
    var presetIds = [];
    if (client) {
      presetIds = S.matchesForClient(client).slice(0, 6).map(function (m) { return m.property.id; });
    }
    var opts = props.map(function (p) {
      return { value: p.id, label: p.code + ' — ' + p.type + ' ' + C.toFa(p.area) + 'م ' + p.district + ' — ' + C.priceLabel(p) };
    });
    UI.openForm({
      title: 'ساخت لینک مجموعه',
      subtitle: client
        ? 'فایل‌های منطبق با «' + client.name + '» از قبل تیک خورده‌اند؛ هر کدام را خواستی کم یا اضافه کن.'
        : 'چند فایل را انتخاب کن تا یک لینک عمومی «مجموعهٔ پیشنهادی» ساخته شود.',
      fields: [{ name: 'ids', label: 'فایل‌ها', type: 'checks', options: opts, wide: true, help: 'لینک بدون نیاز به ورود باز می‌شود و همهٔ اطلاعات داخل خود لینک است.' }],
      values: { ids: presetIds },
      submitLabel: 'ساخت لینک',
      onSubmit: function (data) {
        if (!data.ids || !data.ids.length) { UI.toast('حداقل یک فایل انتخاب کن', 'err'); return false; }
        buildCollectionLink(data.ids, client);
      }
    });
  }

  function buildCollectionLink(ids, client) {
    var props = ids.map(function (id) { return S.find('properties', id); }).filter(Boolean).slice(0, 12);
    if (!props.length) { UI.toast('فایلی انتخاب نشده است', 'err'); return; }
    UI.toast('در حال ساخت لینک…');
    Promise.all(props.map(function (p) {
      return thumbOf((p.images || [])[0] || '', 420).then(function (thumb) {
        return {
          code: p.code, deal: p.deal, type: p.type, district: p.district,
          area: p.area, rooms: p.rooms,
          price: C.num(p.price), deposit: C.num(p.deposit), rent: C.num(p.rent),
          note: String(p.note || '').slice(0, 120), photo: thumb
        };
      });
    })).then(function (items) {
      var o = S.db.office || {};
      var me = S.me() || {};
      var payload = function (withPhotos) {
        return {
          title: client ? ('فایل‌های پیشنهادی برای ' + client.name) : 'فایل‌های پیشنهادی',
          office: o.name || '', officePhone: o.phone || '',
          agent: me.name || '', agentPhone: me.phone || '',
          items: items.map(function (it) { return withPhotos ? it : Object.assign({}, it, { photo: '' }); }),
          stamp: C.todayISO()
        };
      };
      var base = location.href.split('#')[0].replace(/index\.html$/, '');
      var link = base + 'collection.html#d=' + b64(JSON.stringify(payload(true)));
      if (link.length > 60000) link = base + 'collection.html#d=' + b64(JSON.stringify(payload(false)));
      UI.sheetMessage({
        title: 'لینک مجموعه آماده شد',
        html: '<div class="muted">' + C.toFa(items.length) + ' فایل در این مجموعه است. لینک را برای مشتری بفرست؛ بدون ورود باز می‌شود.</div>' +
          '<textarea readonly style="width:100%;min-height:96px;margin-top:8px;direction:ltr;font-size:11px">' + C.esc(link) + '</textarea>' +
          '<div class="mt"><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + C.esc(link) + '">پیش‌نمایش صفحه</a></div>',
        okLabel: 'کپی لینک',
        cancelLabel: 'بستن',
        onOk: function () { UI.copyText(link); }
      });
    });
  }

  /* ---------- payroll as expense ---------- */
  function payrollExpense() {
    var month = C.monthKey(C.todayISO());
    var rows = P.payrollRows(month).filter(function (r) { return r.total > 0; });
    if (!rows.length) { UI.toast('موردی برای ثبت نیست', 'err'); return; }
    rows.forEach(function (r) {
      S.upsert('transactions', {
        title: 'حقوق و پورسانت ' + r.user.name + ' — ' + C.monthLabel(month),
        kind: 'هزینه', category: 'حقوق و پورسانت', amount: r.total,
        date: C.todayISO(), status: 'تسویه'
      });
    });
    UI.toast('برای ' + C.toFa(rows.length) + ' نفر ثبت شد', 'ok');
    render();
  }

  /* ---------- backup ---------- */
  function exportDB() {
    var blob = new Blob([JSON.stringify(S.db, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'amlak-backup-' + C.todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(a.href); }, 500);
    UI.toast('فایل پشتیبان ساخته شد', 'ok');
  }

  function importDB() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      document.body.removeChild(input);
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          S.importDB(JSON.parse(reader.result));
          UI.toast('پشتیبان بازیابی شد', 'ok');
          if (!S.hasAccounts()) showAuth('setup');
          else if (!S.me()) showAuth('login');
          else render();
        } catch (e) {
          UI.toast('فایل پشتیبان معتبر نیست', 'err');
        }
      };
      reader.readAsText(file);
    });
    input.click();
  }

  /* ---------- delegated actions ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    var id = el.getAttribute('data-id');

    if (act.indexOf('delete-') === 0 && !S.can('deleteData')) {
      UI.toast('حذف فقط توسط مدیر دفتر امکان‌پذیر است', 'err');
      return;
    }

    switch (act) {
      case 'open':
        go(el.getAttribute('data-href').replace(/^#/, ''));
        break;
      case 'close-sheet':
        UI.closeSheet();
        break;
      case 'quick-add':
        quickAdd();
        break;

      /* properties */
      case 'new-property': UI.closeSheet(); openPropertyForm(null); break;
      case 'edit-property': openPropertyForm(id); break;
      case 'delete-property':
        UI.confirm('این فایل و اطلاعات آن حذف شود؟', function () {
          S.remove('properties', id);
          UI.toast('فایل حذف شد', 'ok');
          go('/properties');
        });
        break;
      case 'share-property':
        var sp = S.find('properties', id);
        if (sp) UI.copyText(P.shareText(sp));
        break;
      case 'make-story':
        if (global.Story) global.Story.open(id);
        break;
      case 'add-image':
        UI.pickImage(function (dataUrl) {
          var p = S.find('properties', id);
          if (!p) return;
          p.images = (p.images || []).concat([dataUrl]);
          S.upsert('properties', { id: p.id, images: p.images });
          render();
          UI.toast('تصویر اضافه شد', 'ok');
        });
        break;
      case 'remove-image':
        var pi = S.find('properties', id);
        if (pi) {
          var idx = parseInt(el.getAttribute('data-i'), 10);
          pi.images.splice(idx, 1);
          S.upsert('properties', { id: pi.id, images: pi.images });
          render();
        }
        break;
      case 'view-image':
        UI.openSheet('<div class="sheet-head"><h3>تصویر ملک</h3><button type="button" class="icon-btn" data-act="close-sheet">✕</button></div>' +
          '<img src="' + C.esc(el.getAttribute('data-src')) + '" style="width:100%;border-radius:14px" alt="">');
        break;

      /* clients */
      case 'new-client': UI.closeSheet(); openClientForm(null); break;
      case 'edit-client': openClientForm(id); break;
      case 'delete-client':
        UI.confirm('این متقاضی حذف شود؟', function () {
          S.remove('clients', id);
          UI.toast('متقاضی حذف شد', 'ok');
          go('/clients');
        });
        break;

      /* tasks */
      case 'new-task':
        UI.closeSheet();
        (function () {
          var preset = {};
          var cid = el.getAttribute('data-client');
          var pid = el.getAttribute('data-property');
          var dt = el.getAttribute('data-date');
          var tp = el.getAttribute('data-type');
          if (cid) preset.clientId = cid;
          if (pid) preset.propertyId = pid;
          if (dt) preset.dueDate = dt;
          if (tp) preset.type = tp;
          openTaskForm(null, preset);
        })();
        break;
      case 'edit-task': openTaskForm(id); break;
      case 'toggle-task':
        e.stopPropagation();
        var ta = S.find('activities', id);
        if (ta) { S.upsert('activities', { id: id, done: !ta.done }); render(); }
        break;
      case 'delete-task':
        e.stopPropagation();
        S.remove('activities', id);
        render();
        break;

      /* contracts */
      case 'new-contract':
        UI.closeSheet();
        openContractForm(null, {
          propertyId: el.getAttribute('data-property') || '',
          clientId: el.getAttribute('data-client') || ''
        });
        break;
      case 'edit-contract': openContractForm(id); break;
      case 'delete-contract':
        UI.confirm('این قرارداد حذف شود؟', function () {
          S.remove('contracts', id);
          UI.toast('قرارداد حذف شد', 'ok');
          go('/contracts');
        });
        break;
      case 'sign-contract':
        S.upsert('contracts', { id: id, status: 'امضا شده' });
        UI.toast('قرارداد امضا شده ثبت شد', 'ok');
        render();
        break;
      case 'contract-commission':
        var ct = S.find('contracts', id);
        if (ct) {
          if (!C.num(ct.commission1) && !C.num(ct.commission2)) {
            UI.toast('ابتدا مبلغ قرارداد را ویرایش کنید تا کمیسیون محاسبه شود', 'err');
            break;
          }
          S.upsert('transactions', {
            title: 'کمیسیون ' + ct.kind + ' ' + ct.code + ' (سهم مالک)',
            kind: 'درآمد', category: 'کمیسیون', amount: C.num(ct.commission1),
            date: C.todayISO(), status: 'تسویه', contractId: ct.id
          });
          S.upsert('transactions', {
            title: 'کمیسیون ' + ct.kind + ' ' + ct.code + ' (سهم خریدار/مستأجر)',
            kind: 'چک دریافتی', category: 'کمیسیون', amount: C.num(ct.commission2),
            date: C.todayISO(), status: 'در انتظار', contractId: ct.id
          });
          UI.toast('کمیسیون در بخش مالی ثبت شد', 'ok');
        }
        break;
      case 'print-page':
        window.print();
        break;

      /* finance */
      case 'new-txn': UI.closeSheet(); openTxnForm(null); break;
      case 'new-cheque':
        openTxnForm(null, {
          kind: el.getAttribute('data-kind') || 'چک دریافتی',
          status: 'در انتظار',
          date: C.todayISO()
        });
        break;
      case 'cheque-tab':
        F.cheques.tab = el.getAttribute('data-tab') || 'in';
        render();
        break;
      case 'cheque-settle':
        S.upsert('transactions', { id: id, status: 'تسویه' });
        UI.toast('چک تسویه شد', 'ok');
        render();
        break;
      case 'edit-txn': openTxnForm(id); break;
      case 'toggle-txn':
        var tx = S.find('transactions', id);
        if (tx) {
          S.upsert('transactions', { id: id, status: tx.status === 'در انتظار' ? 'تسویه' : 'در انتظار' });
          render();
        }
        break;
      case 'delete-txn':
        S.remove('transactions', id);
        render();
        break;

      /* team */
      case 'new-agent': openAgentForm(null); break;
      case 'edit-agent': openAgentForm(id); break;
      case 'agent-password': openSetPassword(id); break;
      case 'delete-agent':
        UI.confirm('این مشاور حذف شود؟ فایل‌ها و قراردادهای او بدون مسئول می‌مانند.', function () {
          S.remove('agents', id);
          render();
        });
        break;

      /* settings */
      case 'edit-office': openOfficeForm(); break;
      case 'change-pass': openChangePass(); break;
      case 'logout':
        UI.confirm('از حساب کاربری خارج شوید؟', function () {
          S.logout();
          showAuth('login');
        }, { title: 'خروج از حساب', okLabel: 'بله، خارج شو' });
        break;
      case 'export-db': exportDB(); break;
      case 'import-db': importDB(); break;
      case 'reset-demo':
        UI.confirm('داده‌های فعلی با داده‌های نمونه جایگزین شود؟ (کاربران هم پاک می‌شوند و باید حساب مدیر را دوباره بسازید)', function () {
          S.resetDemo();
          UI.toast('داده‌های نمونه بازنشانی شد', 'ok');
          S.logout();
          showAuth('setup');
        });
        break;
      case 'clear-db':
        UI.confirm('همه فایل‌ها، متقاضیان و قراردادها پاک شود؟ (کاربران هم پاک می‌شوند)', function () {
          S.clearAll();
          UI.toast('همه داده‌ها پاک شد', 'ok');
          S.logout();
          showAuth('setup');
        });
        break;

      /* pipeline */
      case 'move-prop':
        S.upsert('properties', { id: id, status: el.getAttribute('data-stage') });
        UI.toast('مرحله تغییر کرد', 'ok');
        render();
        break;
      case 'move-client':
        S.upsert('clients', { id: id, status: el.getAttribute('data-stage') });
        UI.toast('مرحله تغییر کرد', 'ok');
        render();
        break;

      /* weekly calendar */
      case 'cal-prev':
        F.calendar.weekStart = C.addDaysISO(F.calendar.weekStart || P.weekStartOf(C.todayISO()), -7);
        F.calendar.selected = F.calendar.weekStart;
        render();
        break;
      case 'cal-next':
        F.calendar.weekStart = C.addDaysISO(F.calendar.weekStart || P.weekStartOf(C.todayISO()), 7);
        F.calendar.selected = F.calendar.weekStart;
        render();
        break;
      case 'cal-day':
        F.calendar.selected = el.getAttribute('data-date');
        render();
        break;
      case 'cal-today':
        F.calendar.weekStart = P.weekStartOf(C.todayISO());
        F.calendar.selected = C.todayISO();
        render();
        break;

      /* viewings */
      case 'new-viewing':
        openViewingForm(null, {
          clientId: el.getAttribute('data-client') || '',
          propertyId: el.getAttribute('data-property') || ''
        });
        break;
      case 'viewing-status':
        S.upsert('viewings', { id: id, status: el.getAttribute('data-status') });
        UI.toast('وضعیت بازدید ثبت شد', 'ok');
        render();
        break;

      /* tickets */
      case 'new-ticket': openTicketForm(); break;
      case 'ticket-reply': openTicketReply(id); break;
      case 'ticket-assign': openTicketAssign(id); break;
      case 'ticket-toggle':
        var tk = S.rawFind('tickets', id);
        if (tk) {
          S.upsert('tickets', { id: id, status: tk.status === 'بسته' ? 'باز' : 'بسته' });
          render();
        }
        break;

      /* reports */
      case 'export-csv':
        P.exportCSV(el.getAttribute('data-type'));
        break;

      /* print */
      case 'print-properties': P.printList('properties'); break;
      case 'print-clients': P.printList('clients'); break;

      /* share link & sms */
      case 'share-link': sharePropertyLink(id); break;
      case 'make-collection': openCollectionBuilder(null); break;
      case 'client-collection': openCollectionBuilder(id); break;
      case 'sms-client':
        var sc = S.find('clients', id);
        if (sc) openSms(sc.phone, clientSmsText(sc));
        break;

      /* attendance */
      case 'att-in':
        S.checkIn((S.me() || {}).id);
        UI.toast('ورود ثبت شد', 'ok');
        render();
        break;
      case 'att-out':
        S.checkOut((S.me() || {}).id);
        UI.toast('خروج ثبت شد', 'ok');
        render();
        break;

      /* users */
      case 'toggle-agent':
        var tu = S.rawFind('agents', id);
        if (tu) {
          S.upsert('agents', { id: id, active: tu.active === false });
          UI.toast(tu.active === false ? 'کاربر فعال شد' : 'کاربر غیرفعال شد', 'ok');
          render();
        }
        break;

      /* settings */
      case 'edit-districts': openDistricts(); break;
      case 'edit-bot': openBotForm(); break;
      case 'import-bot': importFromBot(); break;
      case 'passkey':
        registerPasskey(S.me());
        break;
      case 'restore-backup':
        (function (date) {
          UI.confirm('اطلاعات به نسخهٔ ' + C.faDate(date) + ' برگردد؟ تغییرات بعد از آن تاریخ از دست می‌رود.', function () {
            if (S.restoreBackup(date)) {
              UI.toast('بازیابی انجام شد', 'ok');
              if (!S.hasAccounts()) showAuth('setup');
              else if (!S.me()) showAuth('login');
              else render();
            } else {
              UI.toast('این نسخه پیدا نشد', 'err');
            }
          });
        })(el.getAttribute('data-date'));
        break;

      /* contract shares */
      case 'contract-shares': openShares(id); break;
      case 'payroll-expense': payrollExpense(); break;
    }
  });

  /* keyboard: esc closes sheet */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') UI.closeSheet();
  });

  window.addEventListener('hashchange', render);

  /* ---------- sign in / sign up ---------- */
  function authCard(title, desc, inner) {
    return '<div class="auth-card">' +
      '<div class="auth-logo">' + C.initials(S.db.office.name || 'ام') + '</div>' +
      '<h2>' + title + '</h2>' +
      '<p class="muted">' + desc + '</p>' +
      '<div class="auth-fields">' + inner + '</div>' +
      '</div>';
  }

  function showAuth(mode) {
    appEl.classList.add('hidden');
    authRoot.classList.remove('hidden');
    var pkUser = passkeyUser();

    if (mode === 'setup') {
      authRoot.innerHTML = authCard(
        'راه‌اندازی اولیه',
        'اولین حساب مدیر دفتر را بسازید؛ بعد از ورود می‌توانید برای همکاران کاربر و رمز عبور بسازید و دسترسی هر کدام را تعیین کنید.',
        '<form id="authForm" autocomplete="on">' +
        '<div class="field"><label for="auName">نام و نام خانوادگی</label>' +
        '<input id="auName" name="name" type="text" autocomplete="name" placeholder="مثلاً سارا محمدی"></div>' +
        '<div class="field"><label for="auUser">نام کاربری</label>' +
        '<input id="auUser" name="username" type="text" dir="ltr" autocapitalize="off" autocomplete="username" placeholder="admin"></div>' +
        '<div class="field"><label for="auPass">رمز عبور</label>' +
        '<input id="auPass" name="new-password" type="password" autocomplete="new-password" placeholder="حداقل ۴ کاراکتر"></div>' +
        '<div class="field"><label for="auPass2">تکرار رمز عبور</label>' +
        '<input id="auPass2" name="confirm-password" type="password" autocomplete="new-password"></div>' +
        '<button type="submit" class="btn btn-primary btn-block mt" id="auSubmit">ساخت حساب و ورود</button>' +
        '</form>'
      );
      document.getElementById('authForm').addEventListener('submit', function (e) {
        e.preventDefault();
        doSetup();
      });
    } else {
      authRoot.innerHTML = authCard(
        C.esc(S.db.office.name || 'املاک‌یار'),
        'برای ورود، نام کاربری و رمز عبور خود را وارد کنید. آیکون کلید بالای صفحه‌کلید، رمز ذخیره‌شده در «رمزهای اپل» را با فیس‌آیدی یا اثر انگشت پر می‌کند.',
        '<form id="authForm" autocomplete="on">' +
        '<div class="field"><label for="auUser">نام کاربری</label>' +
        '<input id="auUser" name="username" type="text" dir="ltr" autocapitalize="off" autocomplete="username"></div>' +
        '<div class="field"><label for="auPass">رمز عبور</label>' +
        '<input id="auPass" name="password" type="password" autocomplete="current-password"></div>' +
        '<button type="submit" class="btn btn-primary btn-block mt" id="auSubmit">ورود به برنامه</button>' +
        (pkUser ? '<button type="button" class="btn btn-soft btn-block mt" id="auBio">ورود با فیس‌آیدی / اثر انگشت — ' + C.esc(pkUser.name) + '</button>' : '') +
        '</form>'
      );
      document.getElementById('authForm').addEventListener('submit', function (e) {
        e.preventDefault();
        doLogin();
      });
      var bioBtn = document.getElementById('auBio');
      if (bioBtn) bioBtn.addEventListener('click', function () { doBiometric(pkUser); });
    }
    var first = authRoot.querySelector('input');
    if (first && window.innerWidth > 700) first.focus();
  }

  /* ---------- passkey (Face ID / Touch ID) ---------- */
  function b64url(buf) {
    var bytes = new Uint8Array(buf), s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromB64url(str) {
    var s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function bioSupported() {
    return !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create && window.isSecureContext);
  }
  function passkeyUser() {
    var last = '';
    try { last = localStorage.getItem('amlakyar.passkey.last') || ''; } catch (e) { }
    var list = S.rawAll('agents').filter(function (a) { return a.passkey && a.active !== false; });
    if (last) {
      for (var i = 0; i < list.length; i++) if (list[i].id === last) return list[i];
    }
    return list[0] || null;
  }
  function registerPasskey(user) {
    if (!bioSupported()) {
      UI.toast('این مرورگر ورود با فیس‌آیدی را پشتیبانی نمی‌کند', 'err');
      return;
    }
    var challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    var userId = new Uint8Array(16);
    crypto.getRandomValues(userId);
    navigator.credentials.create({
      publicKey: {
        challenge: challenge,
        rp: { name: (S.db.office && S.db.office.name) || 'املاک‌یار', id: location.hostname },
        user: { id: userId, name: user.username || user.name, displayName: user.name || 'کاربر' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
        timeout: 60000,
        attestation: 'none'
      }
    }).then(function (cred) {
      S.upsert('agents', { id: user.id, passkey: b64url(cred.rawId) });
      try { localStorage.setItem('amlakyar.passkey.last', user.id); } catch (e) { }
      UI.toast('ورود با فیس‌آیدی / اثر انگشت فعال شد', 'ok');
      render();
    }).catch(function (err) {
      UI.toast('فعال‌سازی انجام نشد' + (err && err.name === 'NotAllowedError' ? ' (لغو شد)' : ''), 'err');
    });
  }
  function doBiometric(user, onDone) {
    if (!user || !user.passkey) return;
    var challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    navigator.credentials.get({
      publicKey: {
        challenge: challenge,
        allowCredentials: [{ type: 'public-key', id: fromB64url(user.passkey), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60000
      }
    }).then(function () {
      S.loginAs(user.id);
      try { localStorage.setItem('amlakyar.passkey.last', user.id); } catch (e) { }
      if (onDone) onDone(); else startApp();
    }).catch(function () {
      UI.toast('تأیید هویت انجام نشد؛ با رمز عبور وارد شوید', 'err');
    });
  }

  /* ---------- auto lock after inactivity ---------- */
  var lastActivity = Date.now();
  var locked = false;

  function lockMinutes() {
    var v = S.db.office ? S.db.office.autoLockMin : 1;
    if (v === undefined || v === null || v === '') return 1;
    return C.num(v);
  }

  var lastPersist = 0;

  function persistActivity() {
    try { localStorage.setItem('amlakyar.lastactivity', String(lastActivity)); } catch (e) { }
    lastPersist = Date.now();
  }

  function touchActivity() {
    if (locked) return;
    lastActivity = Date.now();
    if (Date.now() - lastPersist > 10000) persistActivity();
  }

  function lockNow() {
    var u = S.me();
    if (!u || locked) return;
    locked = true;
    persistActivity();
    UI.closeSheet();
    var hasBio = !!u.passkey;
    authRoot.classList.remove('hidden');
    appEl.classList.add('hidden');
    authRoot.innerHTML = authCard(
      'برنامه قفل شد',
      'برای ادامه، رمز عبور «' + C.esc(u.name) + '» را وارد کن' + (hasBio ? ' یا از فیس‌آیدی / اثر انگشت استفاده کن.' : '.'),
      '<form id="lockForm" autocomplete="on">' +
      '<input type="text" name="username" autocomplete="username" value="' + C.esc(u.username || '') + '" style="position:absolute;opacity:0;height:1px;width:1px">' +
      '<div class="field"><label for="lkPass">رمز عبور</label>' +
      '<input id="lkPass" name="password" type="password" autocomplete="current-password"></div>' +
      '<button type="submit" class="btn btn-primary btn-block mt">باز کردن</button>' +
      (hasBio ? '<button type="button" class="btn btn-soft btn-block mt" id="lkBio">باز کردن با فیس‌آیدی / اثر انگشت</button>' : '') +
      '<button type="button" class="btn btn-ghost btn-block mt" id="lkOut">خروج از حساب</button>' +
      '</form>'
    );
    var form = document.getElementById('lockForm');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var pass = document.getElementById('lkPass').value;
      if (!S.checkPass(u.id, pass)) { UI.toast('رمز عبور اشتباه است', 'err'); return; }
      unlockNow();
    });
    var bio = document.getElementById('lkBio');
    if (bio) bio.addEventListener('click', function () { doBiometric(u, unlockNow); });
    document.getElementById('lkOut').addEventListener('click', function () {
      S.logout();
      locked = false;
      showAuth('login');
    });
  }

  function unlockNow() {
    locked = false;
    lastActivity = Date.now();
    persistActivity();
    authRoot.classList.add('hidden');
    authRoot.innerHTML = '';
    appEl.classList.remove('hidden');
    try { runRentReminders(); } catch (e) { }
    render();
  }

  function checkLock() {
    if (locked) return;
    if (!S.me()) return;
    var mins = lockMinutes();
    if (!mins) return;
    if (Date.now() - lastActivity >= mins * 60000) lockNow();
  }

  ['click', 'keydown', 'touchstart', 'scroll', 'input'].forEach(function (evt) {
    document.addEventListener(evt, touchActivity, true);
  });
  setInterval(checkLock, 4000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') checkLock();
  });

  function doSetup() {
    var name = document.getElementById('auName').value.trim();
    var username = document.getElementById('auUser').value.trim();
    var p1 = document.getElementById('auPass').value;
    var p2 = document.getElementById('auPass2').value;
    if (!name) return UI.toast('نام را وارد کنید', 'err');
    if (username.length < 3) return UI.toast('نام کاربری حداقل ۳ کاراکتر باشد', 'err');
    if (p1.length < 4) return UI.toast('رمز عبور حداقل ۴ کاراکتر باشد', 'err');
    if (p1 !== p2) return UI.toast('رمز عبور و تکرارش یکی نیستند', 'err');
    if (S.findByUsername(username)) return UI.toast('این نام کاربری قبلاً ثبت شده است', 'err');
    var user = S.upsert('agents', { name: name, username: username, role: 'مدیر', active: true, phone: '' });
    S.setPassword(user.id, p1);
    S.login(username, p1);
    UI.toast('حساب مدیر ساخته شد', 'ok');
    startApp();
  }

  function doLogin() {
    var username = document.getElementById('auUser').value.trim();
    var pass = document.getElementById('auPass').value;
    if (!username || !pass) return UI.toast('نام کاربری و رمز عبور را وارد کنید', 'err');
    var res = S.login(username, pass);
    if (!res.ok) return UI.toast(res.error, 'err');
    startApp();
  }

  function startApp(fresh) {
    authRoot.classList.add('hidden');
    authRoot.innerHTML = '';
    appEl.classList.remove('hidden');
    if (fresh !== false) lastActivity = Date.now();
    persistActivity();
    try { runRentReminders(); } catch (e) { }
    if (!location.hash) location.hash = '#/dashboard';
    render();
  }

  /* ---------- boot ---------- */
  S.load();
  try {
    var savedActivity = parseInt(localStorage.getItem('amlakyar.lastactivity') || '0', 10);
    if (savedActivity) lastActivity = savedActivity;
  } catch (e) { }
  if (!S.hasAccounts()) showAuth('setup');
  else if (!S.me()) showAuth('login');
  else {
    startApp(false);
    checkLock();
  }
})(window);
