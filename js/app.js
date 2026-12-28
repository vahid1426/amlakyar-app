/* App shell: hash router, navigation, delegated actions, forms wiring */
(function (global) {
  'use strict';
  var C = global.Core, S = global.Store, UI = global.UI, P = global.Pages, F = global.Filters;

  var NAV = [
    { page: 'dashboard', label: 'داشبورد', icon: '📊' },
    { page: 'properties', label: 'فایل‌ها', icon: '🏠' },
    { page: 'clients', label: 'متقاضیان', icon: '👥' },
    { page: 'contracts', label: 'قراردادها', icon: '📄' },
    { page: 'finance', label: 'مالی', icon: '💼', perm: 'viewFinance' },
    { page: 'tasks', label: 'پیگیری‌ها', icon: '✅' },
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
      case 'tasks': html = P.tasks(); break;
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
    if (page === 'finance') return S.can('viewFinance');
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
    }
    if (r.page === 'clients') {
      P.renderClientList();
      var cs = document.getElementById('clientSearch');
      if (cs) cs.addEventListener('input', debounce(function () { F.clients.q = cs.value; P.renderClientList(); }, 120));
      bind('clientKind', function (v) { F.clients.kind = v; P.renderClientList(); });
      bind('clientStatus', function (v) { F.clients.status = v; P.renderClientList(); });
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
    var values = a ? C.clone(a) : Object.assign({
      type: 'تماس', dueDate: C.todayISO(), agentId: (S.all('agents')[0] || {}).id
    }, preset || {});
    UI.openForm({
      title: a ? 'ویرایش پیگیری' : 'ثبت پیگیری جدید',
      fields: P.activityFields(),
      values: values,
      submitLabel: a ? 'ذخیره' : 'ثبت پیگیری',
      onSubmit: function (data) {
        if (a) data.id = a.id; else data.done = false;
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
        openTaskForm(null, {
          clientId: el.getAttribute('data-client') || '',
          propertyId: el.getAttribute('data-property') || ''
        });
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
    if (mode === 'setup') {
      authRoot.innerHTML = authCard(
        'راه‌اندازی اولیه',
        'اولین حساب مدیر دفتر را بسازید؛ بعد از ورود می‌توانید برای همکاران کاربر و رمز عبور بسازید و دسترسی هر کدام را تعیین کنید.',
        '<div class="field"><label>نام و نام خانوادگی</label><input id="auName" type="text" placeholder="مثلاً سارا محمدی"></div>' +
        '<div class="field"><label>نام کاربری</label><input id="auUser" type="text" dir="ltr" autocapitalize="off" autocomplete="username" placeholder="admin"></div>' +
        '<div class="field"><label>رمز عبور</label><input id="auPass" type="password" autocomplete="new-password" placeholder="حداقل ۴ کاراکتر"></div>' +
        '<div class="field"><label>تکرار رمز عبور</label><input id="auPass2" type="password" autocomplete="new-password"></div>' +
        '<button type="button" class="btn btn-primary btn-block mt" id="auSubmit">ساخت حساب و ورود</button>'
      );
      document.getElementById('auSubmit').addEventListener('click', doSetup);
      bindEnter(['auName', 'auUser', 'auPass', 'auPass2'], doSetup);
    } else {
      authRoot.innerHTML = authCard(
        C.esc(S.db.office.name || 'املاک‌یار'),
        'برای ورود، نام کاربری و رمز عبور خود را وارد کنید.',
        '<div class="field"><label>نام کاربری</label><input id="auUser" type="text" dir="ltr" autocapitalize="off" autocomplete="username"></div>' +
        '<div class="field"><label>رمز عبور</label><input id="auPass" type="password" autocomplete="current-password"></div>' +
        '<button type="button" class="btn btn-primary btn-block mt" id="auSubmit">ورود به برنامه</button>'
      );
      document.getElementById('auSubmit').addEventListener('click', doLogin);
      bindEnter(['auUser', 'auPass'], doLogin);
    }
    var first = authRoot.querySelector('input');
    if (first && window.innerWidth > 700) first.focus();
  }

  function bindEnter(ids, fn) {
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('keydown', function (e) { if (e.key === 'Enter') fn(); });
    });
  }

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

  function startApp() {
    authRoot.classList.add('hidden');
    authRoot.innerHTML = '';
    appEl.classList.remove('hidden');
    if (!location.hash) location.hash = '#/dashboard';
    render();
  }

  /* ---------- boot ---------- */
  S.load();
  if (!S.hasAccounts()) showAuth('setup');
  else if (!S.me()) showAuth('login');
  else startApp();
})(window);
