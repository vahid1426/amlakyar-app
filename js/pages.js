/* Page renderers. Each function returns an HTML string for #view. */
(function (global) {
  'use strict';
  var C = global.Core, S = global.Store, UI = global.UI;

  var Filters = {
    properties: { q: '', deal: '', type: '', status: '', sort: 'new' },
    clients: { q: '', kind: '', status: '' },
    contracts: { q: '', status: '' },
    finance: { kind: '', status: '' },
    tasks: { show: 'open' }
  };

  /* ---------- shared helpers ---------- */
  function typeIcon(t) {
    return ({ 'آپارتمان': '🏢', 'ویلا': '🏡', 'زمین': '🌄', 'مغازه': '🏬', 'اداری': '🏢', 'کلنگی': '🏚️', 'سوئیت': '🏠', 'باغ': '🌳', 'انبار': '📦' })[t] || '🏠';
  }
  function statusClass(s) {
    return ({ 'فعال': 'active', 'رزرو': 'reserve', 'معامله شده': 'done', 'آرشیو': 'archive' })[s] || '';
  }
  function clientStatusClass(s) {
    return ({ 'جدید': 'active', 'پیگیری': 'reserve', 'بازدید': 'reserve', 'مذاکره': 'hot', 'قرارداد': 'done', 'باخته': 'archive' })[s] || '';
  }
  function agentName(id) {
    var a = S.find('agents', id);
    return a ? a.name : '—';
  }
  function agentOptions(optional) {
    var opts = S.all('agents').filter(function (a) { return a.active !== false; }).map(function (a) { return { value: a.id, label: a.name + ' — ' + a.role }; });
    return opts;
  }
  function propertyOptions() {
    return S.all('properties').map(function (p) {
      return { value: p.id, label: p.code + ' | ' + p.type + ' ' + C.toFa(p.area) + 'م ' + p.district };
    });
  }
  function clientOptions() {
    return S.all('clients').map(function (c) { return { value: c.id, label: c.name + ' — ' + c.kind }; });
  }
  function propTitle(p) {
    return p.type + ' ' + C.toFa(p.area) + ' متری' + (p.district ? ' در ' + p.district : '');
  }
  function statusBadge(s) { return '<span class="badge ' + statusClass(s) + '">' + C.esc(s) + '</span>'; }
  function clientStatusBadge(s) { return '<span class="badge ' + clientStatusClass(s) + '">' + C.esc(s) + '</span>'; }
  function dealBadge(d) {
    var cls = d === 'فروش' ? 'hot' : (d === 'رهن و اجاره' ? 'reserve' : 'done');
    return '<span class="badge ' + cls + '">' + C.esc(d) + '</span>';
  }
  function kv(label, value) {
    if (value === '' || value === null || value === undefined || value === 0) return '';
    return '<div class="item"><div class="k">' + C.esc(label) + '</div><div class="v">' + value + '</div></div>';
  }
  function emptyBox(icon, text, actionHTML) {
    return '<div class="empty"><span class="big">' + icon + '</span>' + C.esc(text) + (actionHTML ? '<div class="mt">' + actionHTML + '</div>' : '') + '</div>';
  }
  function accessItem(x) {
    var names = sharedNames(x);
    var txt = names.length ? names.join('، ') : 'فقط مدیر و مشاور مسئول';
    return '<div class="item"><div class="k">دسترسی کاربران</div><div class="v">' + C.esc(txt) + '</div></div>';
  }
  function backLink(hash, label) {
    return '<a class="btn btn-ghost btn-sm no-print" href="#' + hash + '">→ ' + C.esc(label) + '</a>';
  }

  function userOptions(exceptId) {
    return S.rawAll('agents').filter(function (a) {
      return a.id !== exceptId && a.active !== false;
    }).map(function (a) {
      return { value: a.id, label: a.name + (a.role ? ' — ' + a.role : '') };
    });
  }
  function sharedNames(x) {
    return (x.sharedWith || []).map(function (id) {
      var a = S.rawFind('agents', id);
      return a ? a.name : '';
    }).filter(Boolean);
  }

  /* ---------- field schemas ---------- */
  function propertyFields() {
    var fields = [
      { name: 'deal', label: 'نوع معامله', type: 'select', options: S.DEALS, required: true },
      { name: 'type', label: 'نوع ملک', type: 'select', options: S.PROP_TYPES, required: true },
      { name: 'status', label: 'وضعیت فایل', type: 'select', options: S.PROP_STATUS },
      { name: 'city', label: 'شهر', type: 'text', placeholder: 'تهران' },
      { name: 'district', label: 'محله / منطقه', type: 'text', required: true, placeholder: 'مثلاً سعادت‌آباد' },
      { name: 'address', label: 'آدرس', type: 'text', wide: true, placeholder: 'خیابان، کوچه، پلاک' },
      { name: 'area', label: 'متراژ (متر مربع)', type: 'number', required: true },
      { name: 'landArea', label: 'متراژ زمین', type: 'number' },
      { name: 'rooms', label: 'تعداد اتاق', type: 'number' },
      { name: 'floor', label: 'طبقه', type: 'number' },
      { name: 'totalFloors', label: 'تعداد طبقات', type: 'number' },
      { name: 'year', label: 'سال ساخت (شمسی)', type: 'number' },
      { name: 'document', label: 'نوع سند', type: 'select', options: S.DOC_TYPES },
      { name: 'direction', label: 'جهت ساختمان', type: 'select', options: S.DIRECTIONS },
      { name: 'price', label: 'قیمت کل (تومان)', type: 'money', help: 'برای فایل فروش' },
      { name: 'deposit', label: 'ودیعه (تومان)', type: 'money', help: 'برای رهن و اجاره' },
      { name: 'rent', label: 'اجاره ماهانه (تومان)', type: 'money' },
      { name: 'ownerName', label: 'نام مالک', type: 'text' },
      { name: 'ownerPhone', label: 'تلفن مالک', type: 'tel', placeholder: '۰۹۱۲۰۰۰۰۰۰۰' },
      { name: 'agentId', label: 'مشاور مسئول', type: 'select', options: agentOptions },
      { name: 'features', label: 'امکانات', type: 'checks', options: S.FEATURES, wide: true },
      { name: 'note', label: 'توضیحات', type: 'textarea', wide: true, placeholder: 'نکات مهم ملک، شرایط مالک، وضعیت سند...' }
    ];
    if (S.can('shareFiles')) {
      fields.splice(fields.length - 1, 0, {
        name: 'sharedWith', label: 'دسترسی کاربران', type: 'checks', options: userOptions((S.me() || {}).id),
        wide: true, help: 'بهجز مدیر، فقط کاربرانی که انتخاب می‌کنید این فایل را می‌بینند.'
      });
    }
    return fields;
  }

  function clientFields() {
    var fields = [
      { name: 'name', label: 'نام متقاضی', type: 'text', required: true },
      { name: 'phone', label: 'تلفن همراه', type: 'tel', placeholder: '۰۹۱۲۰۰۰۰۰۰۰' },
      { name: 'kind', label: 'نوع متقاضی', type: 'select', options: S.CLIENT_KINDS, required: true },
      { name: 'deal', label: 'نوع درخواست', type: 'select', options: S.CLIENT_DEALS, required: true },
      { name: 'status', label: 'وضعیت پیگیری', type: 'select', options: S.CLIENT_STATUS },
      { name: 'source', label: 'منبع آشنایی', type: 'select', options: S.SOURCES },
      { name: 'budgetMin', label: 'حداقل بودجه (تومان)', type: 'money' },
      { name: 'budgetMax', label: 'حداکثر بودجه (تومان)', type: 'money' },
      { name: 'depositMax', label: 'حداکثر ودیعه (تومان)', type: 'money' },
      { name: 'rentMax', label: 'حداکثر اجاره ماهانه (تومان)', type: 'money' },
      { name: 'districts', label: 'مناطق مورد نظر', type: 'text', wide: true, placeholder: 'با ویرگول جدا کنید: سعادت‌آباد، پونک', help: 'برای تطبیق هوشمند فایل‌ها' },
      { name: 'propertyType', label: 'نوع ملک مورد نظر', type: 'select', options: S.PROP_TYPES },
      { name: 'minArea', label: 'حداقل متراژ', type: 'number' },
      { name: 'rooms', label: 'حداقل تعداد اتاق', type: 'number' },
      { name: 'agentId', label: 'مشاور مسئول', type: 'select', options: agentOptions },
      { name: 'note', label: 'توضیحات', type: 'textarea', wide: true, placeholder: 'نیازها و نکات مهم مشتری' }
    ];
    if (S.can('shareFiles')) {
      fields.splice(fields.length - 1, 0, {
        name: 'sharedWith', label: 'دسترسی کاربران', type: 'checks', options: userOptions((S.me() || {}).id),
        wide: true, help: 'بهجز مدیر، فقط کاربرانی که انتخاب می‌کنید این متقاضی را می‌بینند.'
      });
    }
    return fields;
  }

  function activityFields() {
    return [
      { name: 'title', label: 'عنوان پیگیری', type: 'text', required: true, wide: true, placeholder: 'مثلاً تماس مجدد برای بازدید' },
      { name: 'type', label: 'نوع', type: 'select', options: S.ACT_TYPES, required: true },
      { name: 'dueDate', label: 'تاریخ سررسید', type: 'date', required: true },
      { name: 'clientId', label: 'متقاضی مرتبط', type: 'select', options: clientOptions },
      { name: 'propertyId', label: 'فایل مرتبط', type: 'select', options: propertyOptions },
      { name: 'agentId', label: 'مشاور', type: 'select', options: agentOptions },
      { name: 'note', label: 'توضیحات', type: 'textarea', wide: true }
    ];
  }

  function contractFields() {
    return [
      { name: 'kind', label: 'نوع قرارداد', type: 'select', options: S.CONTRACT_KINDS, required: true },
      { name: 'status', label: 'وضعیت', type: 'select', options: S.CONTRACT_STATUS },
      { name: 'propertyId', label: 'فایل ملکی', type: 'select', options: propertyOptions, required: true },
      { name: 'clientId', label: 'متقاضی / خریدار', type: 'select', options: clientOptions },
      { name: 'date', label: 'تاریخ قرارداد', type: 'date', required: true },
      { name: 'startDate', label: 'تاریخ شروع (اجاره)', type: 'date' },
      { name: 'endDate', label: 'تاریخ پایان (اجاره)', type: 'date' },
      { name: 'price', label: 'مبلغ فروش (تومان)', type: 'money' },
      { name: 'deposit', label: 'ودیعه (تومان)', type: 'money' },
      { name: 'rent', label: 'اجاره ماهانه (تومان)', type: 'money' },
      { name: 'commission1', label: 'کمیسیون سهم مالک (تومان)', type: 'money', help: 'خالی بگذارید تا خودکار محاسبه شود' },
      { name: 'commission2', label: 'کمیسیون سهم خریدار/مستأجر (تومان)', type: 'money', help: 'خالی بگذارید تا خودکار محاسبه شود' },
      { name: 'agentId', label: 'مشاور معامله', type: 'select', options: agentOptions },
      { name: 'note', label: 'توضیحات', type: 'textarea', wide: true }
    ];
  }

  function txnFields() {
    return [
      { name: 'kind', label: 'نوع تراکنش', type: 'select', options: S.TXN_KINDS, required: true },
      { name: 'category', label: 'دسته‌بندی', type: 'select', options: S.TXN_CATEGORIES },
      { name: 'title', label: 'عنوان', type: 'text', required: true, wide: true, placeholder: 'مثلاً کمیسیون مبایعه‌نامه پلاک ۱۲' },
      { name: 'amount', label: 'مبلغ (تومان)', type: 'money', required: true },
      { name: 'date', label: 'تاریخ ثبت', type: 'date', required: true },
      { name: 'dueDate', label: 'تاریخ سررسید (برای چک)', type: 'date' },
      { name: 'status', label: 'وضعیت', type: 'select', options: ['تسویه', 'در انتظار'] },
      { name: 'note', label: 'توضیحات', type: 'textarea', wide: true }
    ];
  }

  function agentFields() {
    return [
      { name: 'name', label: 'نام و نام خانوادگی', type: 'text', required: true },
      { name: 'username', label: 'نام کاربری', type: 'text', placeholder: 'حروف انگلیسی، مثلاً amir', help: 'برای ورود به برنامه' },
      { name: 'password', label: 'رمز عبور', type: 'password', placeholder: 'حداقل ۴ کاراکتر', help: 'در ویرایش، خالی بگذارید تا رمز فعلی بماند' },
      { name: 'phone', label: 'تلفن', type: 'tel' },
      { name: 'role', label: 'نقش', type: 'select', options: S.ROLES },
      { name: 'active', label: 'فعال', type: 'check', checkLabel: 'کاربر فعال است' }
    ];
  }

  function officeFields() {
    return [
      { name: 'name', label: 'نام دفتر املاک', type: 'text', required: true },
      { name: 'agent', label: 'عنوان / شعار', type: 'text' },
      { name: 'phone', label: 'تلفن دفتر', type: 'tel' },
      { name: 'city', label: 'شهر', type: 'text' },
      { name: 'address', label: 'آدرس', type: 'text', wide: true },
      { name: 'salePct', label: 'درصد کمیسیون فروش (از هر طرف)', type: 'number', help: 'مقدار متعارف: ۰.۵ درصد از هر طرف' },
      { name: 'rentPct', label: 'درصد کمیسیون اجاره', type: 'number', help: 'مقدار متعارف: ۲۵ درصد یک ماه اجاره از هر طرف' }
    ];
  }

  /* ---------- dashboard ---------- */
  function dashboard() {
    var s = S.stats();
    var today = C.todayISO();
    var upcoming = S.all('activities').filter(function (a) { return !a.done && a.dueDate <= C.addDaysISO(today, 1); })
      .sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : 1; });
    var recent = S.all('properties').slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    }).slice(0, 4);
    var contracts = S.all('contracts').slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }).slice(0, 3);

    var html = '<div class="page-head"><div><h1 class="page-title">داشبورد دفتر</h1>' +
      '<p>' + C.faWeekday(today) + ' ' + C.faDateLong(today) + ' — خلاصه وضعیت امروز</p></div></div>';

    html += '<div class="kpis">' +
      kpi('فایل‌های فعال', C.toFa(s.activeProps), 'از ' + C.toFa(s.totalProps) + ' فایل', '') +
      kpi('متقاضیان در جریان', C.toFa(s.activeClients), 'از ' + C.toFa(s.totalClients) + ' متقاضی', 'blue') +
      kpi('قراردادهای این ماه', C.toFa(s.monthContracts), 'کمیسیون: ' + C.shortMoney(s.monthCommission), 'alt') +
      kpi('پیگیری عقب‌افتاده', C.toFa(s.dueToday.length), 'نیاز به اقدام امروز', s.dueToday.length ? 'red' : '') +
      '</div>';

    html += '<div class="section-title"><h3>اقدامات امروز</h3><a class="btn btn-ghost btn-sm" href="#/tasks">همه پیگیری‌ها</a></div>';
    if (!upcoming.length) {
      html += '<div class="card">' + emptyBox('✅', 'پیگیری سررسیدشده‌ای ندارید. کار خوبی کردید!', '') + '</div>';
    } else {
      html += '<div class="card"><div class="timeline">' + upcoming.slice(0, 5).map(taskItem).join('') + '</div></div>';
    }

    html += '<div class="section-title"><h3>وضعیت فایل‌ها و متقاضیان</h3></div><div class="grid-2">';
    html += '<div class="card"><div class="card-head"><h3>ترکیب فایل‌ها به تفکیک معامله</h3></div>' + barChart(s.byDeal) + '</div>';
    html += '<div class="card"><div class="card-head"><h3>وضعیت فایل‌ها</h3></div>' + barChart(s.byStatus) + '</div>';
    html += '</div>';

    html += '<div class="section-title"><h3>مالی این ماه</h3><a class="btn btn-ghost btn-sm" href="#/finance">جزئیات مالی</a></div>';
    html += '<div class="kpis">' +
      kpi('درآمد ماه', C.shortMoney(s.monthIncome), 'تومان', 'alt') +
      kpi('هزینه ماه', C.shortMoney(s.monthExpense), 'تومان', 'red') +
      kpi('مطالبات در انتظار', C.shortMoney(s.pending), 'چک و درآمد تسویه‌نشده', 'blue') +
      kpi('سود خالص ماه', C.shortMoney(s.monthIncome - s.monthExpense), 'تومان', '') +
      '</div>';

    html += '<div class="section-title"><h3>تازه‌ترین فایل‌ها</h3><a class="btn btn-ghost btn-sm" href="#/properties">همه فایل‌ها</a></div>';
    html += '<div class="list">' + (recent.length ? recent.map(propertyRow).join('') : emptyBox('🏠', 'هنوز فایلی ثبت نشده')) + '</div>';

    if (contracts.length) {
      html += '<div class="section-title"><h3>آخرین قراردادها</h3><a class="btn btn-ghost btn-sm" href="#/contracts">همه قراردادها</a></div>';
      html += '<div class="list">' + contracts.map(contractRow).join('') + '</div>';
    }
    return html;
  }

  function kpi(label, val, hint, cls) {
    return '<div class="kpi ' + (cls || '') + '"><div class="label">' + C.esc(label) + '</div>' +
      '<div class="val">' + val + '</div><div class="hint">' + C.esc(hint || '') + '</div></div>';
  }

  function barChart(map) {
    var keys = Object.keys(map || {});
    if (!keys.length) return '<div class="empty">داده‌ای موجود نیست</div>';
    var max = Math.max.apply(null, keys.map(function (k) { return map[k]; }));
    return '<div class="bar-chart">' + keys.map(function (k) {
      var pct = max ? Math.round((map[k] / max) * 100) : 0;
      return '<div class="bar-row"><span class="bar-label">' + C.esc(k) + '</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + pct + '%"></span></span>' +
        '<span class="bar-val">' + C.toFa(map[k]) + '</span></div>';
    }).join('') + '</div>';
  }

  /* ---------- activities ---------- */
  function taskItem(a) {
    var late = !a.done && a.dueDate < C.todayISO();
    var linked = [];
    if (a.clientId) { var c = S.find('clients', a.clientId); if (c) linked.push('👤 ' + c.name); }
    if (a.propertyId) { var p = S.find('properties', a.propertyId); if (p) linked.push('🏠 ' + p.code); }
    return '<div class="tl-item ' + (a.done ? 'done' : '') + (late ? ' late' : '') + '">' +
      '<button class="check-btn ' + (a.done ? 'on' : '') + '" data-act="toggle-task" data-id="' + a.id + '" title="انجام شد">✓</button>' +
      '<div class="tl-body" data-act="edit-task" data-id="' + a.id + '" style="cursor:pointer">' +
      '<div class="tl-title">' + C.esc(a.title) + '</div>' +
      '<div class="tl-meta">' + C.esc(a.type) + ' • ' + C.relDay(a.dueDate) + (linked.length ? ' • ' + C.esc(linked.join(' | ')) : '') + '</div>' +
      '</div>' +
      '<button class="icon-btn" data-act="delete-task" data-id="' + a.id + '" title="حذف">🗑</button>' +
      '</div>';
  }

  /* ---------- properties ---------- */
  function filteredProperties() {
    var f = Filters.properties;
    var list = S.all('properties').slice();
    if (f.q) {
      var q = f.q.toLowerCase();
      list = list.filter(function (p) {
        return [p.code, p.district, p.address, p.type, p.ownerName, p.ownerPhone, p.note, (p.features || []).join(' ')].join(' ').toLowerCase().indexOf(q) !== -1;
      });
    }
    if (f.deal) list = list.filter(function (p) { return p.deal === f.deal; });
    if (f.type) list = list.filter(function (p) { return p.type === f.type; });
    if (f.status) list = list.filter(function (p) { return p.status === f.status; });
    if (f.sort === 'price') list.sort(function (a, b) { return (C.num(b.price) || C.num(b.deposit)) - (C.num(a.price) || C.num(a.deposit)); });
    else if (f.sort === 'area') list.sort(function (a, b) { return C.num(b.area) - C.num(a.area); });
    else list.sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    return list;
  }

  function propertyRow(p) {
    var thumb = (p.images && p.images[0]) ? '<img src="' + C.esc(p.images[0]) + '" alt="">' : typeIcon(p.type);
    var meta = ['📍 ' + p.district];
    if (C.num(p.area)) meta.push(C.toFa(p.area) + ' متر');
    if (C.num(p.rooms)) meta.push(C.toFa(p.rooms) + ' خواب');
    if (p.ownerName) meta.push('مالک: ' + p.ownerName);
    return '<div class="row" data-act="open" data-href="#/property/' + p.id + '">' +
      '<div class="thumb">' + thumb + '</div>' +
      '<div class="row-main">' +
      '<div class="row-title">' + C.esc(propTitle(p)) + ' ' + statusBadge(p.status) + '</div>' +
      '<div class="row-sub">' + C.esc(meta.join(' • ')) + '</div>' +
      '</div>' +
      '<div style="text-align:left"><div class="row-price">' + C.esc(C.priceLabel(p)) + '</div>' +
      '<div class="muted small ltr">' + C.esc(p.code) + '</div></div>' +
      '</div>';
  }

  function properties() {
    var f = Filters.properties;
    var html = '<div class="page-head"><div><h1 class="page-title">فایل‌های ملکی</h1>' +
      '<p>مدیریت کامل فایل‌های فروش، رهن و اجاره</p></div>' +
      '<button class="btn btn-primary" data-act="new-property">+ فایل جدید</button></div>';

    html += '<div class="toolbar">' +
      '<input type="search" id="propSearch" placeholder="جستجو در کد فایل، محله، آدرس، مالک یا امکانات..." value="' + C.esc(f.q) + '">' +
      selectFilter('propDeal', S.DEALS, f.deal, 'نوع معامله') +
      selectFilter('propType', S.PROP_TYPES, f.type, 'نوع ملک') +
      selectFilter('propStatus', S.PROP_STATUS, f.status, 'وضعیت') +
      '<select id="propSort">' +
      opt('new', 'جدیدترین', f.sort) + opt('price', 'گران‌ترین', f.sort) + opt('area', 'بزرگ‌ترین متراژ', f.sort) +
      '</select></div>';

    html += '<div id="propCount" class="muted" style="margin:0 4px 8px"></div>';
    html += '<div class="list" id="propList"></div>';
    return html;
  }

  function selectFilter(id, options, current, placeholder) {
    var h = '<select id="' + id + '"><option value="">' + C.esc(placeholder) + '</option>';
    options.forEach(function (o) { h += opt(o, o, current); });
    return h + '</select>';
  }
  function opt(v, label, cur) {
    return '<option value="' + C.esc(v) + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + C.esc(label) + '</option>';
  }

  function renderPropertyList() {
    var el = document.getElementById('propList');
    if (!el) return;
    var list = filteredProperties();
    var count = document.getElementById('propCount');
    if (count) count.textContent = C.toFa(list.length) + ' فایل نمایش داده می‌شود';
    el.innerHTML = list.length ? list.map(propertyRow).join('') :
      emptyBox('🏠', 'فایلی با این فیلترها پیدا نشد', '<button class="btn btn-primary btn-sm" data-act="new-property">ثبت فایل جدید</button>');
  }

  function propertyDetail(id) {
    var p = S.find('properties', id);
    if (!p) return notFound();
    var matches = S.matchesForProperty(p);
    var contracts = S.all('contracts').filter(function (c) { return c.propertyId === p.id; });
    var acts = S.all('activities').filter(function (a) { return a.propertyId === p.id; })
      .sort(function (a, b) { return String(a.dueDate).localeCompare(String(b.dueDate)); });

    var html = '<div class="no-print" style="margin-bottom:10px">' + backLink('/properties', 'بازگشت به فایل‌ها') + '</div>';

    html += '<div class="card">' +
      '<div class="card-head"><div>' +
      '<div class="chips" style="margin-bottom:6px">' + dealBadge(p.deal) + statusBadge(p.status) +
      '<span class="chip ltr">' + C.esc(p.code) + '</span></div>' +
      '<h2 style="font-size:17px">' + C.esc(propTitle(p)) + '</h2>' +
      '<div class="muted">' + C.esc(p.address || '') + (p.address ? ' • ' : '') + C.esc(p.city || '') + '</div>' +
      '</div></div>' +
      '<div class="price-box">' +
      (C.num(p.price) ? '<div class="p"><div class="k">قیمت کل</div><div class="v">' + C.money(p.price) + '</div></div>' : '') +
      (C.num(p.deposit) ? '<div class="p"><div class="k">ودیعه</div><div class="v">' + C.money(p.deposit) + '</div></div>' : '') +
      (C.num(p.rent) ? '<div class="p"><div class="k">اجاره ماهانه</div><div class="v">' + C.money(p.rent) + '</div></div>' : '') +
      (C.num(p.price) && C.num(p.area) ? '<div class="p"><div class="k">هر متر</div><div class="v">' + C.shortMoney(C.num(p.price) / C.num(p.area)) + ' تومان</div></div>' : '') +
      '</div>' +
      '<div class="btn-row no-print">' +
      '<button class="btn btn-soft btn-sm" data-act="edit-property" data-id="' + p.id + '">ویرایش</button>' +
      '<button class="btn btn-primary btn-sm" data-act="make-story" data-id="' + p.id + '">ساخت استوری</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="share-property" data-id="' + p.id + '">کپی متن آگهی</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="new-task" data-property="' + p.id + '">ثبت پیگیری</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="new-contract" data-property="' + p.id + '">ثبت قرارداد</button>' +
      '<button class="btn btn-danger btn-sm" data-act="delete-property" data-id="' + p.id + '">حذف</button>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><h3>مشخصات ملک</h3></div><div class="kv">' +
      kv('نوع ملک', C.esc(p.type)) +
      kv('متراژ', C.toFa(p.area) + ' متر مربع') +
      kv('متراژ زمین', p.landArea ? C.toFa(p.landArea) + ' متر' : '') +
      kv('اتاق', p.rooms ? C.toFa(p.rooms) : '') +
      kv('طبقه', p.floor !== undefined && p.floor !== '' ? C.toFa(p.floor) + ' از ' + C.toFa(p.totalFloors || 0) : '') +
      kv('سال ساخت', p.year ? C.toFa(p.year) : '') +
      kv('نوع سند', C.esc(p.document || '')) +
      kv('جهت', C.esc(p.direction || '')) +
      kv('امکانات', (p.features || []).length ? C.esc(p.features.join('، ')) : '') +
      kv('ثبت شده در', C.faDate(p.createdAt)) +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><h3>مالک و مشاور</h3></div>' +
      '<div class="kv">' +
      kv('نام مالک', C.esc(p.ownerName || '—')) +
      kv('تلفن مالک', p.ownerPhone ? '<a class="ltr" href="' + C.telLink(p.ownerPhone) + '">' + C.esc(p.ownerPhone) + '</a>' : '—') +
      kv('مشاور مسئول', C.esc(agentName(p.agentId))) +
      accessItem(p) +
      kv('آخرین به‌روزرسانی', C.faDate(p.updatedAt || p.createdAt)) +
      '</div></div>';

    if (p.note) {
      html += '<div class="card"><div class="card-head"><h3>توضیحات</h3></div><p style="margin:0;font-size:13.5px">' + C.esc(p.note) + '</p></div>';
    }

    html += '<div class="card"><div class="card-head"><h3>تصاویر و نقشه</h3>' +
      '<button class="btn btn-ghost btn-sm no-print" data-act="add-image" data-id="' + p.id + '">+ افزودن تصویر</button></div>';
    if ((p.images || []).length) {
      html += '<div class="gallery">' + p.images.map(function (src, i) {
        return '<div style="position:relative"><img src="' + C.esc(src) + '" alt="تصویر ' + (i + 1) + '" data-act="view-image" data-src="' + C.esc(src) + '">' +
          '<button class="icon-btn no-print" style="position:absolute;top:4px;left:4px;width:26px;height:26px;font-size:12px" data-act="remove-image" data-id="' + p.id + '" data-i="' + i + '">✕</button></div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty">تصویری ثبت نشده است. با دکمه بالا عکس‌های ملک را اضافه کنید.</div>';
    }
    if (p.address) {
      html += '<div class="mt"><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://maps.google.com/?q=' + encodeURIComponent((p.city || '') + ' ' + p.address + ' ' + p.district) + '">📍 نمایش روی نقشه</a></div>';
    }
    html += '</div>';

    html += '<div class="card"><div class="card-head"><h3>متقاضیان منطبق (' + C.toFa(matches.length) + ')</h3></div>';
    if (matches.length) {
      html += '<div class="list">' + matches.map(function (m) {
        return '<div class="row" data-act="open" data-href="#/client/' + m.client.id + '">' +
          '<div class="match-score" style="--p:' + m.score + '"><span>' + C.toFa(m.score) + '٪</span></div>' +
          '<div class="row-main"><div class="row-title">' + C.esc(m.client.name) + ' ' + clientStatusBadge(m.client.status) + '</div>' +
          '<div class="row-sub">' + C.esc(m.client.kind + ' • ' + (m.client.deal || '') + ' • ' + (m.reasons || []).join('، ')) + '</div></div>' +
          '</div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty">متقاضی منطبقی برای این فایل ثبت نشده است.</div>';
    }
    html += '</div>';

    if (acts.length) {
      html += '<div class="card"><div class="card-head"><h3>پیگیری‌ها</h3></div><div class="timeline">' + acts.map(taskItem).join('') + '</div></div>';
    }
    if (contracts.length) {
      html += '<div class="card"><div class="card-head"><h3>قراردادها</h3></div><div class="list">' + contracts.map(contractRow).join('') + '</div></div>';
    }
    return html;
  }

  /* ---------- clients ---------- */
  function filteredClients() {
    var f = Filters.clients;
    var list = S.all('clients').slice();
    if (f.q) {
      var q = f.q.toLowerCase();
      list = list.filter(function (c) {
        return [c.name, c.phone, c.note, c.source, (c.districts || []).join(' '), c.propertyType].join(' ').toLowerCase().indexOf(q) !== -1;
      });
    }
    if (f.kind) list = list.filter(function (c) { return c.kind === f.kind; });
    if (f.status) list = list.filter(function (c) { return c.status === f.status; });
    list.sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    return list;
  }

  function clientRow(c) {
    var need = [];
    if (c.deal === 'خرید' || c.deal === 'فروش ملک') {
      if (C.num(c.budgetMax)) need.push('بودجه تا ' + C.shortMoney(c.budgetMax));
    } else {
      if (C.num(c.depositMax)) need.push('ودیعه تا ' + C.shortMoney(c.depositMax));
      if (C.num(c.rentMax)) need.push('اجاره تا ' + C.shortMoney(c.rentMax));
    }
    if ((c.districts || []).length) need.push(c.districts.join('، '));
    if (c.propertyType) need.push(c.propertyType);
    return '<div class="row" data-act="open" data-href="#/client/' + c.id + '">' +
      '<div class="thumb">👤</div>' +
      '<div class="row-main">' +
      '<div class="row-title">' + C.esc(c.name) + ' ' + clientStatusBadge(c.status) + '</div>' +
      '<div class="row-sub">' + C.esc(c.kind + (need.length ? ' • ' + need.join(' • ') : '')) + '</div>' +
      '</div>' +
      '<div style="text-align:left"><div class="row-price ltr">' + C.esc(c.phone || '') + '</div>' +
      '<div class="muted small ltr">' + C.esc(c.code || '') + '</div></div>' +
      '</div>';
  }

  function clients() {
    var f = Filters.clients;
    var html = '<div class="page-head"><div><h1 class="page-title">متقاضیان</h1>' +
      '<p>ثبت درخواست مشتریان و تطبیق هوشمند با فایل‌ها</p></div>' +
      '<button class="btn btn-primary" data-act="new-client">+ متقاضی جدید</button></div>';

    html += '<div class="toolbar">' +
      '<input type="search" id="clientSearch" placeholder="جستجو در نام، تلفن، منطقه یا توضیحات..." value="' + C.esc(f.q) + '">' +
      selectFilter('clientKind', S.CLIENT_KINDS, f.kind, 'نوع متقاضی') +
      selectFilter('clientStatus', S.CLIENT_STATUS, f.status, 'وضعیت') +
      '</div>';
    html += '<div id="clientCount" class="muted" style="margin:0 4px 8px"></div>';
    html += '<div class="list" id="clientList"></div>';
    return html;
  }

  function renderClientList() {
    var el = document.getElementById('clientList');
    if (!el) return;
    var list = filteredClients();
    var count = document.getElementById('clientCount');
    if (count) count.textContent = C.toFa(list.length) + ' متقاضی نمایش داده می‌شود';
    el.innerHTML = list.length ? list.map(clientRow).join('') :
      emptyBox('👥', 'متقاضی‌ای با این فیلترها پیدا نشد', '<button class="btn btn-primary btn-sm" data-act="new-client">ثبت متقاضی</button>');
  }

  function clientDetail(id) {
    var c = S.find('clients', id);
    if (!c) return notFound();
    var matches = S.matchesForClient(c);
    var acts = S.all('activities').filter(function (a) { return a.clientId === c.id; })
      .sort(function (a, b) { return String(a.dueDate).localeCompare(String(b.dueDate)); });
    var contracts = S.all('contracts').filter(function (x) { return x.clientId === c.id; });

    var html = '<div class="no-print" style="margin-bottom:10px">' + backLink('/clients', 'بازگشت به متقاضیان') + '</div>';
    html += '<div class="card">' +
      '<div class="chips" style="margin-bottom:6px">' +
      '<span class="badge ' + (c.kind === 'خریدار' || c.kind === 'مستاجر' ? 'reserve' : 'done') + '">' + C.esc(c.kind) + '</span>' +
      clientStatusBadge(c.status) + '<span class="chip ltr">' + C.esc(c.code || '') + '</span></div>' +
      '<h2 style="font-size:17px">' + C.esc(c.name) + '</h2>' +
      '<div class="muted">' + (c.phone ? '<a class="ltr" href="' + C.telLink(c.phone) + '">' + C.esc(c.phone) + '</a>' : 'بدون شماره') +
      ' • منبع: ' + C.esc(c.source || '—') + ' • مشاور: ' + C.esc(agentName(c.agentId)) + '</div>' +
      '<div class="btn-row no-print mt">' +
      '<button class="btn btn-soft btn-sm" data-act="edit-client" data-id="' + c.id + '">ویرایش</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="new-task" data-client="' + c.id + '">ثبت پیگیری</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="new-contract" data-client="' + c.id + '">ثبت قرارداد</button>' +
      '<button class="btn btn-danger btn-sm" data-act="delete-client" data-id="' + c.id + '">حذف</button>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><h3>نیاز مشتری</h3></div><div class="kv">' +
      kv('نوع درخواست', C.esc(c.deal || '')) +
      kv('بازه بودجه', C.num(c.budgetMin) || C.num(c.budgetMax)
        ? C.shortMoney(c.budgetMin || 0) + ' تا ' + C.shortMoney(c.budgetMax || 0) + ' تومان' : '') +
      kv('حداکثر ودیعه', C.num(c.depositMax) ? C.shortMoney(c.depositMax) + ' تومان' : '') +
      kv('حداکثر اجاره ماهانه', C.num(c.rentMax) ? C.shortMoney(c.rentMax) + ' تومان' : '') +
      kv('مناطق مورد نظر', (c.districts || []).length ? C.esc(c.districts.join('، ')) : '') +
      kv('نوع ملک', C.esc(c.propertyType || '')) +
      kv('حداقل متراژ', c.minArea ? C.toFa(c.minArea) + ' متر' : '') +
      kv('حداقل اتاق', c.rooms ? C.toFa(c.rooms) : '') +
      accessItem(c) +
      kv('تاریخ ثبت', C.faDate(c.createdAt)) +
      '</div>' + (c.note ? '<p class="mt" style="margin-bottom:0;font-size:13.5px">' + C.esc(c.note) + '</p>' : '') + '</div>';

    html += '<div class="card"><div class="card-head"><h3>فایل‌های منطبق (' + C.toFa(matches.length) + ')</h3></div>';
    if (matches.length) {
      html += '<div class="list">' + matches.map(function (m) {
        var p = m.property;
        return '<div class="row" data-act="open" data-href="#/property/' + p.id + '">' +
          '<div class="match-score" style="--p:' + m.score + '"><span>' + C.toFa(m.score) + '٪</span></div>' +
          '<div class="row-main"><div class="row-title">' + C.esc(propTitle(p)) + '</div>' +
          '<div class="row-sub">' + C.esc((m.reasons || []).join('، ') || 'شباهت کلی') + '</div></div>' +
          '<div class="row-price">' + C.esc(C.priceLabel(p)) + '</div></div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty">برای این متقاضی فایل مناسبی در سیستم فعال نیست.</div>';
    }
    html += '</div>';

    html += '<div class="card"><div class="card-head"><h3>پیگیری‌ها</h3>' +
      '<button class="btn btn-ghost btn-sm no-print" data-act="new-task" data-client="' + c.id + '">+ پیگیری</button></div>' +
      (acts.length ? '<div class="timeline">' + acts.map(taskItem).join('') + '</div>' : '<div class="empty">پیگیری‌ای ثبت نشده است.</div>') +
      '</div>';

    if (contracts.length) {
      html += '<div class="card"><div class="card-head"><h3>قراردادها</h3></div><div class="list">' + contracts.map(contractRow).join('') + '</div></div>';
    }
    return html;
  }

  /* ---------- contracts ---------- */
  function filteredContracts() {
    var f = Filters.contracts;
    var list = S.all('contracts').slice();
    if (f.q) {
      var q = f.q.toLowerCase();
      list = list.filter(function (x) {
        var p = S.find('properties', x.propertyId), c = S.find('clients', x.clientId);
        return [x.code, x.kind, p ? p.district + ' ' + p.code : '', c ? c.name : '', x.note].join(' ').toLowerCase().indexOf(q) !== -1;
      });
    }
    if (f.status) list = list.filter(function (x) { return x.status === f.status; });
    list.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    return list;
  }

  function contractRow(ct) {
    var p = S.find('properties', ct.propertyId);
    var cl = S.find('clients', ct.clientId);
    var total = C.num(ct.commission1) + C.num(ct.commission2);
    var amount = C.num(ct.price) ? C.money(ct.price) : (C.num(ct.deposit) ? 'ودیعه ' + C.shortMoney(ct.deposit) + (C.num(ct.rent) ? ' / اجاره ' + C.shortMoney(ct.rent) : '') : '—');
    return '<div class="row" data-act="open" data-href="#/contract/' + ct.id + '">' +
      '<div class="thumb">📄</div>' +
      '<div class="row-main">' +
      '<div class="row-title">' + C.esc(ct.kind) + ' <span class="badge ' + (ct.status === 'امضا شده' || ct.status === 'تکمیل شده' ? 'done' : ct.status === 'فسخ' ? 'archive' : 'reserve') + '">' + C.esc(ct.status) + '</span></div>' +
      '<div class="row-sub">' + C.esc((p ? propTitle(p) : 'بدون فایل') + (cl ? ' • ' + cl.name : '')) + '</div>' +
      '<div class="row-sub">' + C.faDate(ct.date) + ' • کمیسیون: ' + C.shortMoney(total) + ' تومان</div>' +
      '</div>' +
      '<div style="text-align:left"><div class="row-price">' + C.esc(amount) + '</div>' +
      '<div class="muted small ltr">' + C.esc(ct.code) + '</div></div></div>';
  }

  function contracts() {
    var f = Filters.contracts;
    var html = '<div class="page-head"><div><h1 class="page-title">قراردادها</h1>' +
      '<p>مبایعه‌نامه، اجاره‌نامه، رهن و محاسبه کمیسیون</p></div>' +
      '<button class="btn btn-primary" data-act="new-contract">+ قرارداد جدید</button></div>';
    html += '<div class="toolbar">' +
      '<input type="search" id="contractSearch" placeholder="جستجو در کد قرارداد، ملک یا طرفین..." value="' + C.esc(f.q) + '">' +
      selectFilter('contractStatus', S.CONTRACT_STATUS, f.status, 'وضعیت') + '</div>';
    html += '<div class="list" id="contractList"></div>';
    return html;
  }

  function renderContractList() {
    var el = document.getElementById('contractList');
    if (!el) return;
    var list = filteredContracts();
    el.innerHTML = list.length ? list.map(contractRow).join('') :
      emptyBox('📄', 'قراردادی ثبت نشده است', '<button class="btn btn-primary btn-sm" data-act="new-contract">ثبت قرارداد</button>');
  }

  function contractDetail(id) {
    var ct = S.find('contracts', id);
    if (!ct) return notFound();
    var p = S.find('properties', ct.propertyId);
    var cl = S.find('clients', ct.clientId);
    var total = C.num(ct.commission1) + C.num(ct.commission2);
    var o = S.db.office;

    var html = '<div class="no-print" style="margin-bottom:10px">' + backLink('/contracts', 'بازگشت به قراردادها') + '</div>';

    html += '<div class="card no-print"><div class="chips" style="margin-bottom:8px">' +
      '<span class="badge ' + (ct.status === 'امضا شده' || ct.status === 'تکمیل شده' ? 'done' : ct.status === 'فسخ' ? 'archive' : 'reserve') + '">' + C.esc(ct.status) + '</span>' +
      '<span class="chip ltr">' + C.esc(ct.code) + '</span></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn-primary btn-sm" data-act="print-page">چاپ / PDF</button>' +
      '<button class="btn btn-soft btn-sm" data-act="edit-contract" data-id="' + ct.id + '">ویرایش</button>' +
      (ct.status !== 'امضا شده' ? '<button class="btn btn-ghost btn-sm" data-act="sign-contract" data-id="' + ct.id + '">علامت‌گذاری به‌عنوان امضا شده</button>' : '') +
      '<button class="btn btn-ghost btn-sm" data-act="contract-commission" data-id="' + ct.id + '">ثبت کمیسیون در مالی</button>' +
      '<button class="btn btn-danger btn-sm" data-act="delete-contract" data-id="' + ct.id + '">حذف</button>' +
      '</div></div>';

    html += '<div class="card contract-doc">' +
      '<h2>' + C.esc(ct.kind) + '</h2>' +
      '<div class="meta">' + C.esc(o.name) + ' — ' + C.esc(o.phone || '') + ' • شماره ' + C.esc(ct.code) + ' • تاریخ ' + C.faDateLong(ct.date) + '</div>' +
      '<div class="clause"><b>طرفین قرارداد</b><br>' +
      'مالک: ' + C.esc((p && p.ownerName) || '...................') + ' — تلفن: ' + C.esc((p && p.ownerPhone) || '...................') + '<br>' +
      'خریدار / مستأجر: ' + C.esc((cl && cl.name) || '...................') + ' — تلفن: ' + C.esc((cl && cl.phone) || '...................') + '</div>' +
      '<div class="clause"><b>مشخصات ملک</b><br>' +
      (p ? C.esc(propTitle(p)) + '<br>' + C.esc([p.address, p.city, p.district].filter(Boolean).join('، ')) +
        '<br>متراژ: ' + C.toFa(p.area) + ' متر مربع' + (p.rooms ? ' • اتاق: ' + C.toFa(p.rooms) : '') +
        (p.document ? ' • سند: ' + C.esc(p.document) : '') + ' • کد فایل: ' + C.esc(p.code) : '...................') + '</div>';

    html += '<div class="clause"><b>شرایط مالی</b><br>';
    if (C.num(ct.price)) html += 'مبلغ کل معامله: ' + C.money(ct.price) + ' (' + C.faWords(ct.price) + ' تومان)<br>';
    if (C.num(ct.deposit)) html += 'ودیعه: ' + C.money(ct.deposit) + ' (' + C.faWords(ct.deposit) + ' تومان)<br>';
    if (C.num(ct.rent)) html += 'اجاره ماهانه: ' + C.money(ct.rent) + ' (' + C.faWords(ct.rent) + ' تومان)<br>';
    if (ct.startDate) html += 'مدت اجاره: از ' + C.faDateLong(ct.startDate) + ' تا ' + C.faDateLong(ct.endDate) + '<br>';
    html += 'کمیسیون سهم مالک: ' + C.money(ct.commission1) + '<br>' +
      'کمیسیون سهم خریدار/مستأجر: ' + C.money(ct.commission2) + '<br>' +
      '<b>جمع کمیسیون: ' + C.money(total) + '</b></div>';

    html += '<div class="clause"><b>تعهدات و شرایط</b><br>' +
      '۱) طرفین متعهد به اجرای کامل مفاد این قرارداد هستند.<br>' +
      '۲) کلیه توافق‌های شفاهی خارج از این قرارداد فاقد اعتبار است.<br>' +
      '۳) طرفین از کمیسیون و شرایط معامله مطلع و به آن رضایت داده‌اند.<br>' +
      '۴) این قرارداد در ' + (C.faWords(3)) + ' نسخه تنظیم و اعتبار قانونی دارد.' + (ct.note ? '<br>۵) ' + C.esc(ct.note) : '') + '</div>' +
      (ct.agentId ? '<div class="clause">مشاور رسمی معامله: ' + C.esc(agentName(ct.agentId)) + '</div>' : '') +
      '<div class="sign"><div>امضای مالک</div><div>امضای خریدار / مستأجر</div><div>مهر و امضای دفتر</div></div>' +
      '</div>';

    if (p) {
      html += '<div class="card no-print"><div class="card-head"><h3>فایل مرتبط</h3></div>' + propertyRow(p) + '</div>';
    }
    return html;
  }

  /* ---------- finance ---------- */
  function filteredTxns() {
    var f = Filters.finance;
    var list = S.all('transactions').slice();
    if (f.kind) list = list.filter(function (t) { return t.kind === f.kind; });
    if (f.status) list = list.filter(function (t) { return t.status === f.status; });
    list.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    return list;
  }

  function txnRow(t) {
    var incoming = t.kind === 'درآمد' || t.kind === 'چک دریافتی';
    var cls = t.status === 'در انتظار' ? 'reserve' : (incoming ? 'active' : 'archive');
    return '<div class="row">' +
      '<div class="thumb">' + (incoming ? '📈' : '📉') + '</div>' +
      '<div class="row-main">' +
      '<div class="row-title">' + C.esc(t.title) + ' <span class="badge ' + cls + '">' + C.esc(t.status) + '</span></div>' +
      '<div class="row-sub">' + C.esc(t.kind + ' • ' + (t.category || 'سایر') + ' • ' + C.faDate(t.date) +
        (t.dueDate ? ' • سررسید ' + C.faDate(t.dueDate) + ' (' + C.relDay(t.dueDate) + ')' : '')) + '</div>' +
      '</div>' +
      '<div style="text-align:left">' +
      '<div class="row-price" style="color:' + (incoming ? 'var(--ok)' : 'var(--danger)') + '">' + C.money(t.amount) + '</div>' +
      '<div class="btn-row no-print" style="justify-content:flex-end;margin-top:4px">' +
      '<button class="btn btn-ghost btn-sm" data-act="toggle-txn" data-id="' + t.id + '">' + (t.status === 'در انتظار' ? 'تسویه شد' : 'در انتظار') + '</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="edit-txn" data-id="' + t.id + '">ویرایش</button>' +
      '<button class="btn btn-danger btn-sm" data-act="delete-txn" data-id="' + t.id + '">حذف</button>' +
      '</div></div></div>';
  }

  function finance() {
    var f = Filters.finance;
    var s = S.stats();
    var html = '<div class="page-head"><div><h1 class="page-title">مدیریت مالی</h1>' +
      '<p>کمیسیون‌ها، درآمدها، هزینه‌ها و چک‌ها</p></div>' +
      '<button class="btn btn-primary" data-act="new-txn">+ تراکنش جدید</button></div>';

    html += '<div class="kpis">' +
      kpi('درآمد ماه', C.shortMoney(s.monthIncome), 'تومان', 'alt') +
      kpi('هزینه ماه', C.shortMoney(s.monthExpense), 'تومان', 'red') +
      kpi('سود خالص', C.shortMoney(s.monthIncome - s.monthExpense), 'تومان', '') +
      kpi('مطالبات در انتظار', C.shortMoney(s.pending), 'تومان', 'blue') +
      '</div>';

    html += '<div class="toolbar">' +
      selectFilter('finKind', S.TXN_KINDS, f.kind, 'نوع تراکنش') +
      selectFilter('finStatus', ['تسویه', 'در انتظار'], f.status, 'وضعیت') +
      '</div>';
    html += '<div class="list" id="txnList"></div>';
    return html;
  }

  function renderTxnList() {
    var el = document.getElementById('txnList');
    if (!el) return;
    var list = filteredTxns();
    el.innerHTML = list.length ? list.map(txnRow).join('') :
      emptyBox('💼', 'تراکنشی با این فیلترها ثبت نشده است', '<button class="btn btn-primary btn-sm" data-act="new-txn">ثبت تراکنش</button>');
  }

  /* ---------- tasks ---------- */
  function tasks() {
    var today = C.todayISO();
    var all = S.all('activities').slice().sort(function (a, b) { return String(a.dueDate).localeCompare(String(b.dueDate)); });
    var open = all.filter(function (a) { return !a.done; });
    var late = open.filter(function (a) { return a.dueDate < today; });
    var todayList = open.filter(function (a) { return a.dueDate === today; });
    var future = open.filter(function (a) { return a.dueDate > today; });
    var done = all.filter(function (a) { return a.done; }).slice(0, 20);

    var html = '<div class="page-head"><div><h1 class="page-title">پیگیری‌ها و وظایف</h1>' +
      '<p>' + C.toFa(open.length) + ' پیگیری باز، ' + C.toFa(late.length) + ' عقب‌افتاده</p></div>' +
      '<button class="btn btn-primary" data-act="new-task">+ پیگیری جدید</button></div>';

    function group(title, items, emptyText) {
      return '<div class="section-title"><h3>' + C.esc(title) + ' (' + C.toFa(items.length) + ')</h3></div>' +
        '<div class="card">' + (items.length ? '<div class="timeline">' + items.map(taskItem).join('') + '</div>' :
          '<div class="empty">' + C.esc(emptyText) + '</div>') + '</div>';
    }
    html += group('عقب‌افتاده', late, 'موردی عقب نیفتاده است');
    html += group('امروز', todayList, 'برای امروز پیگیری‌ای ثبت نشده');
    html += group('پیش رو', future, 'پیگیری آینده‌ای ثبت نشده');
    html += group('انجام‌شده', done, 'هنوز موردی انجام نشده');
    return html;
  }

  /* ---------- users & team ---------- */
  function team() {
    var s = S.stats();
    var users = S.rawAll('agents');
    var html = '<div class="page-head"><div><h1 class="page-title">کاربران و دسترسی‌ها</h1>' +
      '<p>هر کاربر نام کاربری و رمز عبور خودش را دارد و فقط فایل‌های مجاز خودش را می‌بیند.</p></div>' +
      '<button class="btn btn-primary" data-act="new-agent">+ کاربر جدید</button></div>';

    html += '<div class="kpis">' +
      kpi('کاربران', C.toFa(users.length), 'حساب ثبت‌شده', '') +
      kpi('آماده ورود', C.toFa(users.filter(function (u) { return u.active !== false && u.username && u.pass; }).length), 'با نام کاربری و رمز', 'blue') +
      kpi('فایل‌های فعال', C.toFa(s.activeProps), 'در کل دفتر', 'alt') +
      kpi('کمیسیون ماه', C.shortMoney(s.monthCommission), 'تومان', 'red') +
      '</div>';

    if (!users.length) {
      html += '<div class="card mt">' + emptyBox('👤', 'کاربری ثبت نشده است', '<button class="btn btn-primary btn-sm" data-act="new-agent">افزودن کاربر</button>') + '</div>';
    } else {
      html += '<div class="mt">' + s.agentStats.map(function (st) {
        var a = st.agent;
        var ready = a.username && a.pass;
        return '<div class="card">' +
          '<div class="card-head"><div><div class="row-title">' + C.esc(a.name) +
          ' <span class="badge ' + (a.active === false ? 'archive' : 'active') + '">' + C.esc(a.role) + '</span>' +
          (ready ? '' : ' <span class="badge reserve">بدون رمز</span>') + '</div>' +
          '<div class="muted">' + (a.username ? 'نام کاربری: <span class="ltr">' + C.esc(a.username) + '</span>' : 'نام کاربری تعیین نشده') +
          (a.phone ? ' • <span class="ltr">' + C.esc(a.phone) + '</span>' : '') + '</div></div>' +
          '<div class="btn-row no-print">' +
          '<button class="btn btn-ghost btn-sm" data-act="edit-agent" data-id="' + a.id + '">ویرایش</button>' +
          '<button class="btn btn-soft btn-sm" data-act="agent-password" data-id="' + a.id + '">' + (ready ? 'تغییر رمز' : 'تعیین رمز') + '</button>' +
          (a.role === 'مدیر' ? '' : '<button class="btn btn-danger btn-sm" data-act="delete-agent" data-id="' + a.id + '">حذف</button>') +
          '</div></div>' +
          '<div class="kv">' +
          kv('فایل‌های ثبت‌شده', C.toFa(st.props)) +
          kv('فایل‌های اشتراکی', C.toFa(rawSharedCount(a.id))) +
          kv('متقاضیان', C.toFa(st.clients)) +
          kv('قراردادها', C.toFa(st.contracts)) +
          kv('کمیسیون', C.shortMoney(st.commission) + ' تومان') +
          '</div>' +
          '</div>';
      }).join('') + '</div>';
    }
    return html;
  }

  function rawSharedCount(userId) {
    return S.rawAll('properties').filter(function (p) {
      return (p.sharedWith || []).indexOf(userId) !== -1;
    }).length;
  }

  /* ---------- tools ---------- */
  function tools() {
    var o = S.db.office;
    var html = '<div class="page-head"><div><h1 class="page-title">ابزارهای محاسبه</h1>' +
      '<p>محاسبه‌گر کمیسیون و اقساط وام مسکن</p></div></div>';

    html += '<div class="grid-2">' +
      '<div class="card"><div class="card-head"><h3>محاسبه کمیسیون معامله</h3></div>' +
      '<div class="form-grid">' +
      '<div class="field"><label>نوع معامله</label><select id="calcKind"><option value="sale">فروش</option><option value="rent">رهن و اجاره</option></select></div>' +
      '<div class="field"><label>مبلغ (تومان)</label><input type="text" inputmode="numeric" id="calcAmount" placeholder="مثلاً ۱۰۰۰۰۰۰۰۰۰۰"></div>' +
      '<div class="field"><label>درصد کمیسیون هر طرف</label><input type="text" inputmode="decimal" id="calcPct" value="' + C.toFa(o.salePct) + '"></div>' +
      '<div class="field"><label>&nbsp;</label><button class="btn btn-primary" id="calcBtn">محاسبه</button></div>' +
      '</div><div class="calc-out" id="calcOut">مبلغ را وارد کنید تا کمیسیون محاسبه شود.</div></div>' +

      '<div class="card"><div class="card-head"><h3>محاسبه قسط وام</h3></div>' +
      '<div class="form-grid">' +
      '<div class="field"><label>مبلغ وام (تومان)</label><input type="text" inputmode="numeric" id="loanAmount" placeholder="مثلاً ۴۰۰۰۰۰۰۰۰۰"></div>' +
      '<div class="field"><label>مدت (ماه)</label><input type="text" inputmode="numeric" id="loanMonths" value="۱۲۰"></div>' +
      '<div class="field"><label>نرخ سود سالانه (٪)</label><input type="text" inputmode="decimal" id="loanRate" value="۱۸"></div>' +
      '<div class="field"><label>&nbsp;</label><button class="btn btn-primary" id="loanBtn">محاسبه</button></div>' +
      '</div><div class="calc-out" id="loanOut">مبلغ وام را وارد کنید.</div></div>' +
      '</div>';
    return html;
  }

  /* ---------- settings ---------- */
  function settings() {
    var o = S.db.office;
    var db = S.db;
    var u = S.me() || {};
    var html = '<div class="page-head"><div><h1 class="page-title">تنظیمات</h1>' +
      '<p>حساب کاربری، مشخصات دفتر، نرخ کمیسیون و پشتیبان‌گیری اطلاعات</p></div></div>';

    html += '<div class="card"><div class="card-head"><h3>حساب کاربری من</h3>' +
      '<span class="badge active">' + C.esc(u.role || '') + '</span></div>' +
      '<div class="kv">' +
      kv('نام', C.esc(u.name || '')) +
      kv('نام کاربری', '<span class="ltr">' + C.esc(u.username || '') + '</span>') +
      '</div>' +
      '<div class="btn-row no-print mt">' +
      '<button class="btn btn-soft btn-sm" data-act="change-pass">تغییر رمز عبور</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="logout">خروج از حساب</button>' +
      (S.can('manageUsers') ? '<a class="btn btn-ghost btn-sm" href="#/team">مدیریت کاربران</a>' : '') +
      '</div>' +
      '<p class="muted" style="margin-bottom:0">' + (S.isManager(u)
        ? 'شما به همهٔ فایل‌ها و بخش‌های برنامه دسترسی دارید.'
        : 'شما فقط فایل‌ها و متقاضیانی را می‌بینید که مشاور مسئول آن‌ها هستید یا برای شما به اشتراک گذاشته شده‌اند.') + '</p></div>';

    html += '<div class="card"><div class="card-head"><h3>مشخصات دفتر</h3>' +
      (S.can('editOffice') ? '<button class="btn btn-soft btn-sm" data-act="edit-office">ویرایش</button>' : '') + '</div>' +
      '<div class="kv">' +
      kv('نام دفتر', C.esc(o.name)) +
      kv('عنوان', C.esc(o.agent || '—')) +
      kv('تلفن', C.esc(o.phone || '—')) +
      kv('شهر', C.esc(o.city || '—')) +
      kv('آدرس', C.esc(o.address || '—')) +
      kv('کمیسیون فروش', C.toFa(o.salePct) + '٪ از هر طرف') +
      kv('کمیسیون اجاره', C.toFa(o.rentPct) + '٪ یک ماه اجاره از هر طرف') +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><h3>پشتیبان‌گیری و بازیابی</h3></div>' +
      '<p class="muted">اطلاعات این برنامه فقط روی همین مرورگر ذخیره می‌شود. برای اطمینان، فایل پشتیبان بگیرید.</p>' +
      '<div class="btn-row">' +
      '<button class="btn btn-primary btn-sm" data-act="export-db">دریافت فایل پشتیبان</button>' +
      (S.can('manageUsers') ? '<button class="btn btn-ghost btn-sm" data-act="import-db">بازیابی از فایل</button>' : '') +
      (S.can('manageUsers') ? '<button class="btn btn-ghost btn-sm" data-act="reset-demo">بازنشانی داده‌های نمونه</button>' : '') +
      (S.can('manageUsers') ? '<button class="btn btn-danger btn-sm" data-act="clear-db">پاک کردن همه داده‌ها</button>' : '') +
      '</div>' +
      '<p class="muted mt" style="margin-bottom:0">' + C.toFa(db.properties.length) + ' فایل، ' +
      C.toFa(db.clients.length) + ' متقاضی، ' + C.toFa(db.contracts.length) + ' قرارداد، ' +
      C.toFa(db.transactions.length) + ' تراکنش، ' + C.toFa(db.activities.length) + ' پیگیری</p></div>';

    html += '<div class="card"><div class="card-head"><h3>راهنمای سریع</h3></div>' +
      '<div class="muted" style="font-size:13px;line-height:2">' +
      '• ابتدا فایل ملک را ثبت کنید (فروش، رهن و اجاره یا مشارکت) تا در جستجو و تطبیق قرار بگیرد.<br>' +
      '• متقاضی را با نیازهایش ثبت کنید؛ سامانه فایل‌های منطبق را با درصد تطبیق نشان می‌دهد.<br>' +
      '• برای هر تماس یا بازدید، «پیگیری» ثبت کنید تا در داشبورد و صفحه پیگیری‌ها بیاید.<br>' +
      '• پس از توافق، قرارداد بسازید؛ کمیسیون خودکار محاسبه و قابل ویرایش است.<br>' +
      '• پرداخت‌ها و چک‌ها را در بخش مالی ثبت کنید تا مطالبات در انتظار را ببینید.' +
      '</div></div>';
    return html;
  }

  function notFound() {
    return '<div class="card">' + emptyBox('🔍', 'صفحه مورد نظر پیدا نشد', '<a class="btn btn-primary btn-sm" href="#/dashboard">بازگشت به داشبورد</a>') + '</div>';
  }

  function shareText(p) {
    var lines = [];
    lines.push((p.deal === 'فروش' ? '🏠 فایل فروش ' : '🔑 فایل رهن و اجاره ') + p.type + ' ' + p.area + ' متری');
    lines.push('📍 ' + (p.district || '') + (p.address ? '، ' + p.address : ''));
    if (C.num(p.price)) lines.push('💰 قیمت: ' + C.money(p.price));
    if (C.num(p.deposit)) lines.push('💰 ودیعه: ' + C.money(p.deposit));
    if (C.num(p.rent)) lines.push('📅 اجاره ماهانه: ' + C.money(p.rent));
    var specs = [];
    if (C.num(p.rooms)) specs.push(p.rooms + ' خواب');
    if (p.floor !== '' && p.floor !== undefined) specs.push('طبقه ' + p.floor);
    if (p.year) specs.push('سال ' + p.year);
    if (p.document) specs.push('سند ' + p.document);
    if (specs.length) lines.push('📋 ' + specs.join(' • '));
    if ((p.features || []).length) lines.push('✅ ' + p.features.join('، '));
    if (p.note) lines.push('📝 ' + p.note);
    lines.push('کد فایل: ' + p.code);
    lines.push('☎️ ' + (S.db.office.name || 'دفتر املاک') + ' — ' + (S.db.office.phone || ''));
    return lines.join('\n');
  }

  global.Filters = Filters;
  global.Pages = {
    dashboard: dashboard, properties: properties, propertyDetail: propertyDetail, clients: clients,
    clientDetail: clientDetail, contracts: contracts, contractDetail: contractDetail, finance: finance,
    tasks: tasks, team: team, tools: tools, settings: settings, notFound: notFound,
    renderPropertyList: renderPropertyList, renderClientList: renderClientList,
    renderContractList: renderContractList, renderTxnList: renderTxnList,
    propertyFields: propertyFields, clientFields: clientFields, activityFields: activityFields,
    contractFields: contractFields, txnFields: txnFields, agentFields: agentFields, officeFields: officeFields,
    shareText: shareText, propertyRow: propertyRow, clientRow: clientRow, agentOptions: agentOptions,
    propertyOptions: propertyOptions, clientOptions: clientOptions
  };
})(window);
