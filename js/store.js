/* Data layer: localStorage persistence, seed demo data, matching engine, helpers */
(function (global) {
  'use strict';
  var C = global.Core;
  var KEY = 'amlakyar.db.v1';

  var DEALS = ['فروش', 'رهن و اجاره', 'مشارکت'];
  var PROP_TYPES = ['آپارتمان', 'ویلا', 'زمین', 'مغازه', 'اداری', 'کلنگی', 'سوئیت', 'باغ', 'انبار'];
  var PROP_STATUS = ['فعال', 'رزرو', 'معامله شده', 'آرشیو'];
  var CLIENT_KINDS = ['خریدار', 'مستاجر', 'فروشنده', 'موجر'];
  var CLIENT_DEALS = ['خرید', 'اجاره', 'رهن', 'فروش ملک', 'اجاره دادن'];
  var CLIENT_STATUS = ['جدید', 'پیگیری', 'بازدید', 'مذاکره', 'قرارداد', 'باخته'];
  var SOURCES = ['دیوار', 'شیپور', 'تماس مستقیم', 'معرفی دوستان', 'اینستاگرام', 'وب‌سایت', 'مراجعه حضوری', 'بنر و تراکت'];
  var FEATURES = ['پارکینگ', 'انباری', 'آسانسور', 'بالکن', 'استخر', 'سونا', 'روف گاردن', 'حیاط', 'مبله', 'بازسازی شده', 'کمد دیواری', 'لابی', 'نگهبانی', 'شومینه', 'درب ریموت', 'آنتن مرکزی', 'سیستم امنیتی', 'کولر گازی'];
  var DOC_TYPES = ['تک برگ', 'منگوله‌دار', 'قولنامه‌ای', 'شش دانگ', 'اوقافی', 'سرقفلی', 'بدون سند'];
  var DIRECTIONS = ['شمالی', 'جنوبی', 'شرقی', 'غربی', 'شمالی-جنوبی', 'شرقی-غربی'];
  var CONTRACT_KINDS = ['مبایعه‌نامه', 'اجاره‌نامه', 'رهن کامل', 'مشارکت', 'پیش‌نویس توافق'];
  var CONTRACT_STATUS = ['پیش‌نویس', 'امضا شده', 'تکمیل شده', 'فسخ'];
  var TXN_KINDS = ['درآمد', 'هزینه', 'چک دریافتی', 'چک پرداختی'];
  var TXN_CATEGORIES = ['کمیسیون', 'ودیعه', 'اجاره', 'تبلیغات', 'اجاره دفتر', 'حقوق و پورسانت', 'آب و برق و شارژ', 'مالیات', 'سایر'];
  var ACT_TYPES = ['تماس', 'بازدید', 'پیگیری', 'جلسه', 'پیام'];
  var ROLES = ['مدیر', 'مشاور', 'منشی', 'همکار'];

  var db = null;

  function defaultDB() {
    return {
      v: 2,
      office: {
        name: 'املاک‌یار',
        agent: 'دفتر املاک مرکزی',
        phone: '۰۲۱-۸۸۷۷۶۶۵۵',
        address: 'تهران، سعادت‌آباد، بلوار دریا',
        city: 'تهران',
        salePct: 0.5,
        rentPct: 25,
        autoLockMin: 1,
        rentReminderOn: true,
        rentReminderDay: 1,
        smsNumber: '',
        districts: ['سعادت‌آباد', 'پونک', 'جنت‌آباد', 'نیاوران', 'ولنجک', 'شهرک غرب', 'تهرانپارس', 'یوسف‌آباد', 'لواسان']
      },
      agents: [], properties: [], clients: [], activities: [], contracts: [], transactions: [],
      viewings: [], tickets: [], attendance: [], smsLog: []
    };
  }

  /* ---------- demo data ---------- */
  function seed() {
    var d = defaultDB();
    var t = C.todayISO();
    var d0 = function (n) { return C.addDaysISO(t, n); };

    d.agents = [
      { id: 'a1', name: 'سارا محمدی', phone: '۰۹۱۲۱۱۱۲۲۳۳', role: 'مدیر', active: true },
      { id: 'a2', name: 'امیر رستمی', phone: '۰۹۱۲۳۳۳۴۴۵۵', role: 'مشاور', active: true },
      { id: 'a3', name: 'نگار کاظمی', phone: '۰۹۱۲۵۵۵۶۶۷۷', role: 'مشاور', active: true },
      { id: 'a4', name: 'حسین دادگر', phone: '۰۹۱۲۷۷۷۸۸۹۹', role: 'مشاور', active: true }
    ];

    function P(o) {
      return Object.assign({
        id: C.uid('p'), code: '', deal: 'فروش', type: 'آپارتمان', status: 'فعال',
        city: 'تهران', district: '', address: '', area: 0, landArea: 0, rooms: 2,
        floor: 0, totalFloors: 0, year: 1395, document: 'تک برگ', direction: 'شمالی',
        price: 0, deposit: 0, rent: 0, ownerName: '', ownerPhone: '', agentId: 'a2',
        features: [], note: '', images: [], sharedWith: [], createdAt: t, updatedAt: t
      }, o);
    }

    d.properties = [
      P({ id: 'p1', code: 'F-1001', deal: 'فروش', type: 'آپارتمان', district: 'سعادت‌آباد', address: 'بلوار دریا، کوچه ۱۲', area: 120, rooms: 3, floor: 5, totalFloors: 8, year: 1398, price: 12500000000, document: 'تک برگ', features: ['پارکینگ', 'انباری', 'آسانسور', 'بالکن', 'لابی', 'کمد دیواری'], ownerName: 'آقای تهرانی', ownerPhone: '۰۹۱۲۱۲۳۴۵۶۷', agentId: 'a2', note: 'فول امکانات، نور عالی، سند تک برگ آماده انتقال.' }),
      P({ id: 'p2', code: 'R-1002', deal: 'رهن و اجاره', type: 'آپارتمان', district: 'پونک', address: 'بلوار همیلا، خیابان ۱۷', area: 85, rooms: 2, floor: 2, totalFloors: 5, year: 1392, deposit: 500000000, rent: 18000000, features: ['پارکینگ', 'آسانسور', 'انباری'], ownerName: 'خانم رحیمی', ownerPhone: '۰۹۱۲۲۲۲۳۳۴۴', agentId: 'a3', note: 'بازسازی نشده اما تمیز و قابل سکونت.' }),
      P({ id: 'p3', code: 'F-1003', deal: 'فروش', type: 'ویلا', district: 'لواسان', address: 'منطقه گلندوک، جاده تلو', area: 350, landArea: 1000, rooms: 5, year: 1400, price: 45000000000, document: 'شش دانگ', features: ['پارکینگ', 'استخر', 'سونا', 'حیاط', 'روف گاردن', 'نگهبانی'], ownerName: 'آقای فرهادی', ownerPhone: '۰۹۱۲۹۹۹۸۸۷۷', agentId: 'a1', note: 'ویو عالی، سند شش دانگ، امکان مذاکره تا ۴۲ میلیارد.' }),
      P({ id: 'p4', code: 'R-1004', deal: 'رهن و اجاره', type: 'مغازه', district: 'جنت‌آباد', address: 'بلوار جنت‌آباد جنوبی', area: 42, year: 1388, deposit: 1000000000, rent: 45000000, features: ['درب ریموت', 'سیستم امنیتی'], ownerName: 'آقای کاظمی', ownerPhone: '۰۹۱۲۴۴۴۵۵۶۶', agentId: 'a4', note: 'بر اصلی، مناسب کافه یا دفتر خدماتی.' }),
      P({ id: 'p5', code: 'F-1005', deal: 'فروش', type: 'آپارتمان', district: 'نیاوران', address: 'خیابان شهید باهنر', area: 180, rooms: 4, floor: 3, totalFloors: 6, year: 1396, price: 32000000000, document: 'تک برگ', features: ['پارکینگ', 'انباری', 'آسانسور', 'لابی', 'نگهبانی', 'روف گاردن'], ownerName: 'خانم افشار', ownerPhone: '۰۹۱۲۱۱۱۹۹۸۸', agentId: 'a1', note: 'برند جدید، دو پارکینگ.' }),
      P({ id: 'p6', code: 'F-1006', deal: 'فروش', type: 'زمین', district: 'شهریار', address: 'شهرک وائین', area: 400, landArea: 400, rooms: 0, price: 9000000000, document: 'منگوله‌دار', features: [], ownerName: 'آقای بهرامی', ownerPhone: '۰۹۱۲۸۸۸۷۷۶۶', agentId: 'a4', note: 'دو بر، آماده ساخت.' }),
      P({ id: 'p7', code: 'R-1007', deal: 'رهن و اجاره', type: 'اداری', district: 'شهرک غرب', address: 'فاز ۳، خیابان ایران‌زمین', area: 110, rooms: 3, floor: 4, totalFloors: 10, year: 1397, deposit: 3000000000, rent: 90000000, document: 'تک برگ', features: ['پارکینگ', 'آسانسور', 'لابی', 'نگهبانی', 'کولر گازی'], ownerName: 'شرکت آرمان', ownerPhone: '۰۲۱۸۸۰۰۱۱۲۲', agentId: 'a2', note: 'مناسب شرکت‌های فنی، پارکینگ مهمان دارد.' }),
      P({ id: 'p8', code: 'F-1008', deal: 'فروش', type: 'آپارتمان', district: 'تهرانپارس', address: 'خیابان جامی', area: 75, rooms: 2, floor: 1, totalFloors: 4, year: 1389, price: 6800000000, document: 'قولنامه‌ای', features: ['پارکینگ', 'انباری'], ownerName: 'آقای ملکی', ownerPhone: '۰۹۱۲۱۳۱۳۱۳۱', agentId: 'a3', note: 'مناسب زوج جوان، امکان تبدیل به کلید.' }),
      P({ id: 'p9', code: 'R-1009', deal: 'رهن و اجاره', type: 'سوئیت', district: 'ولنجک', address: 'خیابان ۱۹ شرقی', area: 45, rooms: 1, floor: 0, totalFloors: 1, year: 1401, deposit: 800000000, rent: 25000000, features: ['پارکینگ', 'آسانسور', 'مبله'], ownerName: 'خانم سلطانی', ownerPhone: '۰۹۱۲۱۷۱۷۱۶۶', agentId: 'a3', note: 'مبله کامل، مناسب مجرد یا زوج کم‌جمعیت.' }),
      P({ id: 'p10', code: 'F-1010', deal: 'فروش', type: 'کلنگی', district: 'یوسف‌آباد', address: 'خیابان اسدآبادی', area: 200, landArea: 200, rooms: 3, year: 1358, price: 21000000000, document: 'تک برگ', features: ['حیاط'], ownerName: 'آقای صادقی', ownerPhone: '۰۹۱۲۶۶۶۵۵۴۴', agentId: 'a4', note: 'موقعیت عالی برای مشارکت ساختمانی.' }),
      P({ id: 'p11', code: 'F-1011', deal: 'فروش', type: 'آپارتمان', district: 'سعادت‌آباد', address: 'خیابان ۳۵ شرقی', area: 95, rooms: 2, floor: 3, totalFloors: 7, year: 1401, price: 9800000000, document: 'تک برگ', features: ['پارکینگ', 'انباری', 'آسانسور', 'لابی'], ownerName: 'خانم جعفری', ownerPhone: '۰۹۱۲۴۵۴۵۶۶۷', agentId: 'a2', note: 'احداث ۱۴۰۱، در حد نوساز.', status: 'رزرو' }),
      P({ id: 'p12', code: 'R-1012', deal: 'رهن و اجاره', type: 'آپارتمان', district: 'جنت‌آباد', address: 'بلوار اباذر', area: 90, rooms: 2, floor: 4, totalFloors: 6, year: 1394, deposit: 700000000, rent: 22000000, features: ['پارکینگ', 'آسانسور', 'بالکن'], ownerName: 'آقای نعمتی', ownerPhone: '۰۹۱۲۳۴۴۵۶۶۷', agentId: 'a3', note: 'پایان بازسازی تا دو هفته دیگر.' })
    ];

    function Cl(o) {
      return Object.assign({
        id: C.uid('c'), code: '', name: '', phone: '', kind: 'خریدار', deal: 'خرید',
        budgetMin: 0, budgetMax: 0, depositMax: 0, rentMax: 0, districts: [],
        propertyType: '', minArea: 0, rooms: 0, status: 'جدید', source: 'دیوار',
        agentId: 'a2', sharedWith: [], note: '', createdAt: t
      }, o);
    }

    d.clients = [
      Cl({ id: 'c1', code: 'M-2001', name: 'آقای رضایی', phone: '۰۹۱۲۴۴۴۱۱۲۲', kind: 'خریدار', deal: 'خرید', budgetMin: 9000000000, budgetMax: 13000000000, districts: ['سعادت‌آباد', 'پونک'], propertyType: 'آپارتمان', minArea: 105, rooms: 3, status: 'پیگیری', source: 'دیوار', agentId: 'a2', note: 'فوری، تسهیلات بانکی ۴ میلیاردی دارد.' }),
      Cl({ id: 'c2', code: 'M-2002', name: 'خانم موسوی', phone: '۰۹۱۲۳۳۳۲۲۱۱', kind: 'مستاجر', deal: 'اجاره', depositMax: 600000000, rentMax: 25000000, districts: ['پونک', 'جنت‌آباد', 'سعادت‌آباد'], propertyType: 'آپارتمان', minArea: 80, rooms: 2, status: 'بازدید', source: 'معرفی دوستان', agentId: 'a3', note: 'بدون حیوان خانگی، از اول ماه آینده.' }),
      Cl({ id: 'c3', code: 'M-2003', name: 'آقای کریمی', phone: '۰۹۱۲۵۵۵۴۴۳۳', kind: 'خریدار', deal: 'خرید', budgetMin: 30000000000, budgetMax: 42000000000, districts: ['لواسان', 'فشم', 'نیاوران'], propertyType: 'ویلا', minArea: 250, rooms: 4, status: 'مذاکره', source: 'اینستاگرام', agentId: 'a1', note: 'برای سکونت دائم، استخر اولویت دارد.' }),
      Cl({ id: 'c4', code: 'M-2004', name: 'خانم احمدی', phone: '۰۹۱۲۶۶۶۷۷۸۸', kind: 'موجر', deal: 'اجاره دادن', depositMax: 2000000000, districts: ['نیاوران'], propertyType: 'آپارتمان', minArea: 150, rooms: 3, status: 'جدید', source: 'مراجعه حضوری', agentId: 'a1', note: 'ملک در اختیار ما برای اجاره یا فروش.' }),
      Cl({ id: 'c5', code: 'M-2005', name: 'آقای نوری', phone: '۰۹۱۲۷۷۷۸۸۹۹', kind: 'مستاجر', deal: 'اجاره', depositMax: 3000000000, rentMax: 100000000, districts: ['شهرک غرب', 'سعادت‌آباد'], propertyType: 'اداری', minArea: 100, rooms: 2, status: 'پیگیری', source: 'وب‌سایت', agentId: 'a2', note: 'شرکت نرم‌افزاری، ۱۲ نفر پرسنل.' }),
      Cl({ id: 'c6', code: 'M-2006', name: 'شرکت آریا', phone: '۰۲۱۸۸۱۱۲۲۳۳', kind: 'خریدار', deal: 'خرید', budgetMin: 8000000000, budgetMax: 15000000000, districts: ['جنت‌آباد', 'سعادت‌آباد'], propertyType: 'مغازه', minArea: 40, status: 'پیگیری', source: 'بنر و تراکت', agentId: 'a4', note: 'دنبال ملک سرمایه‌گذاری با رهن بالا.' }),
      Cl({ id: 'c7', code: 'M-2007', name: 'آقای صادقی', phone: '۰۹۱۲۶۶۶۵۵۴۴', kind: 'فروشنده', deal: 'فروش ملک', districts: ['یوسف‌آباد'], propertyType: 'کلنگی', status: 'مذاکره', source: 'تماس مستقیم', agentId: 'a4', note: 'آماده مشارکت با سازنده.' })
    ];

    function A(o) {
      return Object.assign({
        id: C.uid('act'), title: '', type: 'تماس', dueDate: t, done: false,
        clientId: '', propertyId: '', agentId: 'a2', note: '', createdAt: t
      }, o);
    }
    d.activities = [
      A({ id: 't1', title: 'تماس مجدد با آقای رضایی درباره فایل سعادت‌آباد', type: 'تماس', dueDate: d0(0), clientId: 'c1', propertyId: 'p1', agentId: 'a2' }),
      A({ id: 't2', title: 'هماهنگی بازدید خانم موسوی از فایل پونک', type: 'بازدید', dueDate: d0(0), clientId: 'c2', propertyId: 'p2', agentId: 'a3' }),
      A({ id: 't3', title: 'ارسال فایل ویلا به آقای کریمی', type: 'پیام', dueDate: d0(-1), clientId: 'c3', propertyId: 'p3', agentId: 'a1' }),
      A({ id: 't4', title: 'پیگیری چک کمیسیون معامله تهرانپارس', type: 'پیگیری', dueDate: d0(1) }),
      A({ id: 't5', title: 'جلسه با شرکت آریا برای فایل مغازه جنت‌آباد', type: 'جلسه', dueDate: d0(2), clientId: 'c6', propertyId: 'p4', agentId: 'a4' }),
      A({ id: 't6', title: 'تمدید قرارداد اجاره واحد شهریار', type: 'پیگیری', dueDate: d0(5) }),
      A({ id: 't7', title: 'تماس اولیه با آقای نوری', type: 'تماس', dueDate: d0(-3), clientId: 'c5', agentId: 'a2', done: true }),
      A({ id: 't8', title: 'ثبت آگهی فایل نیاوران در دیوار', type: 'پیگیری', dueDate: d0(-2), propertyId: 'p5', agentId: 'a1', done: true })
    ];

    function Ct(o) {
      return Object.assign({
        id: C.uid('ct'), code: '', kind: 'مبایعه‌نامه', propertyId: '', clientId: '',
        date: t, startDate: t, endDate: C.addDaysISO(t, 365), price: 0, deposit: 0, rent: 0,
        commission1: 0, commission2: 0, status: 'پیش‌نویس', agentId: 'a2', note: '', createdAt: t
      }, o);
    }
    d.contracts = [
      Ct({ id: 'ct1', code: 'C-3001', kind: 'مبایعه‌نامه', propertyId: 'p8', clientId: 'c1', date: d0(-9), price: 6600000000, commission1: 33000000, commission2: 33000000, status: 'امضا شده', agentId: 'a3', note: 'کلید خورده، تسویه با چک ۱۰ روزه.' }),
      Ct({ id: 'ct2', code: 'C-3002', kind: 'اجاره‌نامه', propertyId: 'p12', clientId: 'c2', date: d0(-3), startDate: d0(10), endDate: d0(375), deposit: 700000000, rent: 22000000, commission1: 5500000, commission2: 5500000, status: 'پیش‌نویس', agentId: 'a3', note: 'در انتظار تایید مالک.' }),
      Ct({ id: 'ct3', code: 'C-3003', kind: 'مبایعه‌نامه', propertyId: 'p11', clientId: 'c3', date: d0(-2), price: 9700000000, commission1: 48500000, commission2: 48500000, status: 'پیش‌نویس', agentId: 'a2', note: '' })
    ];

    function Tx(o) {
      return Object.assign({
        id: C.uid('tx'), title: '', kind: 'درآمد', category: 'کمیسیون', amount: 0,
        date: t, dueDate: '', status: 'تسویه', contractId: '', note: ''
      }, o);
    }
    d.transactions = [
      Tx({ id: 'x1', title: 'کمیسیون مبایعه‌نامه C-3001 (فروشنده)', kind: 'درآمد', category: 'کمیسیون', amount: 33000000, date: d0(-9), status: 'تسویه', contractId: 'ct1' }),
      Tx({ id: 'x2', title: 'کمیسیون مبایعه‌نامه C-3001 (خریدار)', kind: 'چک دریافتی', category: 'کمیسیون', amount: 33000000, date: d0(-9), dueDate: d0(6), status: 'در انتظار', contractId: 'ct1' }),
      Tx({ id: 'x3', title: 'اجاره ماهانه دفتر', kind: 'هزینه', category: 'اجاره دفتر', amount: 25000000, date: d0(-5), status: 'تسویه' }),
      Tx({ id: 'x4', title: 'تبلیغات دیوار و بنر', kind: 'هزینه', category: 'تبلیغات', amount: 4200000, date: d0(-12), status: 'تسویه' }),
      Tx({ id: 'x5', title: 'پورسانت مشاور - نگار کاظمی', kind: 'هزینه', category: 'حقوق و پورسانت', amount: 18000000, date: d0(-4), status: 'تسویه' }),
      Tx({ id: 'x6', title: 'ودیعه واحد پونک', kind: 'چک دریافتی', category: 'ودیعه', amount: 500000000, date: d0(-1), dueDate: d0(9), status: 'در انتظار' }),
      Tx({ id: 'x7', title: 'شارژ و آب و برق دفتر', kind: 'هزینه', category: 'آب و برق و شارژ', amount: 2600000, date: d0(-2), status: 'تسویه' })
    ];

    d.viewings = [
      { id: 'v1', clientId: 'c2', propertyId: 'p2', date: d0(1), time: '17:30', status: 'در انتظار', agentId: 'a3', note: 'همراه همسرش می‌آید.' },
      { id: 'v2', clientId: 'c1', propertyId: 'p1', date: d0(2), time: '11:00', status: 'تایید شده', agentId: 'a2', note: '' }
    ];
    d.tickets = [
      { id: 'k1', title: 'پیگیری سند فایل سعادت‌آباد', body: 'مالک گفته سند تا آخر هفته آماده می‌شود؛ لطفاً پیگیری شود.', status: 'باز', priority: 'متوسط', assignedTo: 'a2', createdAt: t, createdBy: 'a1', replies: [] }
    ];

    return d;
  }

  /* ---------- persistence ---------- */
  var COLLS = ['agents', 'properties', 'clients', 'activities', 'contracts', 'transactions', 'viewings', 'tickets', 'attendance', 'smsLog'];

  function normalizeDB() {
    if (!db.office) db.office = defaultDB().office;
    if (!Array.isArray(db.office.districts)) db.office.districts = defaultDB().office.districts;
    COLLS.forEach(function (k) { if (!Array.isArray(db[k])) db[k] = []; });
    if (db.office.rentReminderOn === undefined) db.office.rentReminderOn = true;
    if (!db.office.rentReminderDay) db.office.rentReminderDay = 1;
    db.properties.forEach(function (p) {
      if (!Array.isArray(p.sharedWith)) p.sharedWith = [];
      if (!p.visibility) p.visibility = 'شخصی';
      if (p.stage === undefined) p.stage = '';
    });
    db.clients.forEach(function (c) {
      if (!Array.isArray(c.sharedWith)) c.sharedWith = [];
      if (!c.visibility) c.visibility = 'شخصی';
    });
    db.contracts.forEach(function (ct) { if (!Array.isArray(ct.shares)) ct.shares = []; });
    return db;
  }

  function load() {
    if (db) return db;
    try {
      var raw = localStorage.getItem(KEY);
      db = raw ? JSON.parse(raw) : seed();
    } catch (e) {
      db = seed();
    }
    return normalizeDB();
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      autoBackup();
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- automatic daily backups ---------- */
  var BAK_PREFIX = 'amlakyar.bak.';
  var BAK_KEEP = 7;

  function autoBackup() {
    try {
      var key = BAK_PREFIX + C.todayISO();
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify(db));
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(BAK_PREFIX) === 0) keys.push(k);
      }
      keys.sort();
      while (keys.length > BAK_KEEP) localStorage.removeItem(keys.shift());
    } catch (e) { }
  }

  function listBackups() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(BAK_PREFIX) === 0) out.push(k.slice(BAK_PREFIX.length));
      }
    } catch (e) { }
    return out.sort().reverse();
  }

  function restoreBackup(date) {
    try {
      var raw = localStorage.getItem(BAK_PREFIX + date);
      if (!raw) return false;
      importDB(JSON.parse(raw));
      return true;
    } catch (e) { return false; }
  }

  function resetDemo() { db = seed(); save(); return db; }
  function clearAll() {
    db = defaultDB();
    save();
    return db;
  }
  function importDB(obj) {
    if (!obj || typeof obj !== 'object' || !obj.office) throw new Error('فایل پشتیبان معتبر نیست');
    db = obj;
    normalizeDB();
    save();
    return db;
  }

  /* ---------- accounts & access ---------- */
  var SESSION_KEY = 'amlakyar.session.v1';
  var SCOPED = { properties: 1, clients: 1, contracts: 1, activities: 1 };

  function rawAll(coll) { return load()[coll] || []; }
  function rawFind(coll, id) {
    var list = rawAll(coll);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function sessionId() {
    try { return localStorage.getItem(SESSION_KEY) || ''; } catch (e) { return ''; }
  }
  function setSession(id) {
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { }
  }
  function me() {
    var id = sessionId();
    if (!id) return null;
    var a = rawFind('agents', id);
    return (a && a.active !== false) ? a : null;
  }
  function isManager(u) { return !!(u && (u.role === 'مدیر' || u.role === 'منشی')); }
  function hasAccounts() {
    return rawAll('agents').some(function (a) { return !!(a.username && a.pass); });
  }
  function findByUsername(username) {
    var u = String(username || '').trim().toLowerCase();
    if (!u) return null;
    var list = rawAll('agents');
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].username || '').trim().toLowerCase() === u) return list[i];
    }
    return null;
  }
  function login(username, password) {
    var a = findByUsername(username);
    if (!a) return { ok: false, error: 'نام کاربری پیدا نشد' };
    if (a.active === false) return { ok: false, error: 'این حساب غیرفعال است' };
    if (!a.pass) return { ok: false, error: 'برای این کاربر رمزی تعیین نشده است' };
    if (C.hashPass(password, a.salt) !== a.pass) return { ok: false, error: 'رمز عبور اشتباه است' };
    setSession(a.id);
    return { ok: true, user: a };
  }
  function logout() { setSession(''); }
  function loginAs(userId) {
    var a = rawFind('agents', userId);
    if (!a || a.active === false) return null;
    setSession(userId);
    return a;
  }
  function checkPass(userId, password) {
    var a = rawFind('agents', userId);
    return !!(a && a.pass && C.hashPass(password, a.salt) === a.pass);
  }
  function setPassword(userId, password) {
    var a = rawFind('agents', userId);
    if (!a) return false;
    a.salt = C.makeSalt();
    a.pass = C.hashPass(password, a.salt);
    save();
    return true;
  }
  function can(perm) {
    var u = me();
    if (!u) return false;
    if (perm === 'manageUsers') return u.role === 'مدیر';
    if (perm === 'deleteData') return u.role === 'مدیر';
    if (perm === 'editOffice') return u.role === 'مدیر' || u.role === 'منشی';
    if (perm === 'viewFinance') return u.role === 'مدیر' || u.role === 'منشی';
    if (perm === 'shareFiles') return u.role === 'مدیر';
    if (perm === 'assign') return u.role === 'مدیر' || u.role === 'منشی';
    return true;
  }
  function sharedWithMe(x, u) { return (x.sharedWith || []).indexOf(u.id) !== -1; }
  function visibleTo(coll, x, u) {
    if (!u || isManager(u)) return true;
    if (coll === 'properties' || coll === 'clients') {
      if (x.visibility === 'عمومی') return true;
      return x.agentId === u.id || sharedWithMe(x, u);
    }
    if (coll === 'contracts') {
      if (x.agentId === u.id) return true;
      var p = rawFind('properties', x.propertyId), c = rawFind('clients', x.clientId);
      return !!((p && visibleTo('properties', p, u)) || (c && visibleTo('clients', c, u)));
    }
    if (coll === 'activities') {
      if (x.agentId === u.id || x.createdBy === u.id || x.assignedBy === u.id) return true;
      var p2 = x.propertyId ? rawFind('properties', x.propertyId) : null;
      var c2 = x.clientId ? rawFind('clients', x.clientId) : null;
      return !!((p2 && visibleTo('properties', p2, u)) || (c2 && visibleTo('clients', c2, u)));
    }
    return true;
  }

  /* ---------- attendance ---------- */
  function todayAttendance(userId) {
    var today = C.todayISO();
    var list = rawAll('attendance');
    for (var i = 0; i < list.length; i++) {
      if (list[i].userId === userId && list[i].date === today) return list[i];
    }
    return null;
  }
  function checkIn(userId) {
    var rec = { userId: userId, date: C.todayISO(), inAt: timeNow(), outAt: '' };
    return upsert('attendance', rec);
  }
  function checkOut(userId) {
    var rec = todayAttendance(userId);
    if (!rec) return null;
    return upsert('attendance', { id: rec.id, outAt: timeNow() });
  }
  function timeNow() {
    var d = new Date();
    return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
  }

  /* ---------- CRUD ---------- */
  function all(coll) {
    var list = rawAll(coll);
    var u = me();
    if (!u || !SCOPED[coll] || isManager(u)) return list;
    return list.filter(function (x) { return visibleTo(coll, x, u); });
  }
  function find(coll, id) {
    var x = rawFind(coll, id);
    if (!x) return null;
    var u = me();
    if (!SCOPED[coll] || !u || isManager(u) || visibleTo(coll, x, u)) return x;
    return null;
  }
  function upsert(coll, item) {
    load();
    var list = db[coll];
    var now = C.todayISO();
    if (!item.id) {
      item.id = C.uid(coll.slice(0, 2));
      item.createdAt = item.createdAt || now;
      item.updatedAt = now;
      item.code = item.code || nextCode(coll);
      item.createdBy = item.createdBy || ((me() || {}).id || '');
      list.unshift(item);
    } else {
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === item.id) {
          list[i] = Object.assign({}, list[i], item, { updatedAt: now });
          item = list[i];
          break;
        }
      }
    }
    save();
    return item;
  }
  function remove(coll, id) {
    load();
    db[coll] = db[coll].filter(function (x) { return x.id !== id; });
    save();
  }
  function nextCode(coll) {
    var prefix = { properties: 'F', clients: 'M', contracts: 'C' }[coll] || 'X';
    var num = 1000;
    rawAll(coll).forEach(function (x) {
      var m = String(x.code || '').match(/(\d+)\s*$/);
      if (m) num = Math.max(num, parseInt(m[1], 10));
    });
    return prefix + '-' + (num + 1);
  }

  /* ---------- matching engine ---------- */
  var DEAL_MAP = { 'خرید': 'فروش', 'اجاره': 'رهن و اجاره', 'رهن': 'رهن و اجاره' };

  function matchScore(prop, client) {
    var reasons = [], score = 0;
    if (!prop || !client) return { score: 0, reasons: reasons };
    if (prop.status !== 'فعال') return { score: 0, reasons: ['فایل فعال نیست'] };

    var wanted = DEAL_MAP[client.deal];
    if (wanted) {
      if (prop.deal !== wanted) return { score: 0, reasons: ['نوع معامله متفاوت'] };
      score += 20;
    } else {
      score += 20;
    }

    if (client.districts && client.districts.length) {
      if (client.districts.indexOf(prop.district) !== -1) {
        score += 20;
        reasons.push('محله مطابق');
      }
    } else {
      score += 20;
    }

    var budgetOk = false, budgetNear = false;
    if (client.deal === 'خرید' || client.deal === 'فروش ملک') {
      var max = C.num(client.budgetMax), min = C.num(client.budgetMin), price = C.num(prop.price);
      if (max && price) {
        if (price <= max && (!min || price >= min)) { budgetOk = true; score += 30; reasons.push('قیمت در بودجه'); }
        else if (price <= max * 1.12) { budgetNear = true; score += 14; reasons.push('کمی بالاتر از بودجه'); }
      }
    } else if (client.deal === 'اجاره' || client.deal === 'رهن' || client.deal === 'اجاره دادن') {
      var dm = C.num(client.depositMax), rm = C.num(client.rentMax);
      var dep = C.num(prop.deposit), rn = C.num(prop.rent);
      if ((!dm || dep <= dm * 1.08) && (!rm || rn <= rm * 1.08)) { budgetOk = true; score += 30; reasons.push('ودیعه و اجاره در بودجه'); }
      else if ((!dm || dep <= dm * 1.2) || (!rm || rn <= rm * 1.2)) { budgetNear = true; score += 14; reasons.push('نزدیک به بودجه'); }
    } else {
      score += 30;
    }

    if (!client.minArea || C.num(prop.area) >= C.num(client.minArea)) { score += 10; }
    if (!client.rooms || C.num(prop.rooms) >= C.num(client.rooms)) score += 10;
    if (!client.propertyType || client.propertyType === prop.type) score += 10;
    else if (client.propertyType !== prop.type) score -= 6;

    if (budgetOk && client.districts && client.districts.indexOf(prop.district) !== -1) {
      reasons.unshift('تطبیق کامل');
    }
    score = Math.max(0, Math.min(100, Math.round(score)));
    if (score < 45) return { score: 0, reasons: [] };
    return { score: score, reasons: reasons, near: budgetNear };
  }

  function matchesForClient(client) {
    return all('properties')
      .map(function (p) { var m = matchScore(p, client); return { property: p, score: m.score, reasons: m.reasons }; })
      .filter(function (x) { return x.score > 0; })
      .sort(function (a, b) { return b.score - a.score; });
  }

  function matchesForProperty(prop) {
    return all('clients')
      .map(function (c) { var m = matchScore(prop, c); return { client: c, score: m.score, reasons: m.reasons }; })
      .filter(function (x) { return x.score > 0; })
      .sort(function (a, b) { return b.score - a.score; });
  }

  /* ---------- stats ---------- */
  function stats() {
    var month = C.monthKey(C.todayISO());
    var props = all('properties'), clients = all('clients'), contracts = all('contracts'), txns = all('transactions');
    var activeProps = props.filter(function (p) { return p.status === 'فعال'; }).length;
    var activeClients = clients.filter(function (c) { return c.status !== 'باخته' && c.status !== 'قرارداد'; }).length;
    var monthContracts = contracts.filter(function (c) { return C.monthKey(c.date) === month && c.status !== 'فسخ'; });
    var monthCommission = monthContracts.reduce(function (s, c) { return s + C.num(c.commission1) + C.num(c.commission2); }, 0);
    var monthIncome = txns.filter(function (t) { return C.monthKey(t.date) === month && (t.kind === 'درآمد' || t.kind === 'چک دریافتی'); })
      .reduce(function (s, t) { return s + C.num(t.amount); }, 0);
    var monthExpense = txns.filter(function (t) { return C.monthKey(t.date) === month && (t.kind === 'هزینه' || t.kind === 'چک پرداختی'); })
      .reduce(function (s, t) { return s + C.num(t.amount); }, 0);
    var pending = txns.filter(function (t) { return t.status === 'در انتظار' && (t.kind === 'چک دریافتی' || t.kind === 'درآمد'); })
      .reduce(function (s, t) { return s + C.num(t.amount); }, 0);
    var today = C.todayISO();
    var dueToday = all('activities').filter(function (a) { return !a.done && a.dueDate <= today; });
    var byDeal = {};
    props.forEach(function (p) { byDeal[p.deal] = (byDeal[p.deal] || 0) + 1; });
    var byStatus = {};
    props.forEach(function (p) { byStatus[p.status] = (byStatus[p.status] || 0) + 1; });
    var byDistrict = {};
    props.forEach(function (p) { if (p.status === 'فعال') byDistrict[p.district] = (byDistrict[p.district] || 0) + 1; });
    var agentStats = all('agents').map(function (ag) {
      return {
        agent: ag,
        props: props.filter(function (p) { return p.agentId === ag.id; }).length,
        clients: clients.filter(function (c) { return c.agentId === ag.id; }).length,
        contracts: contracts.filter(function (c) { return c.agentId === ag.id && c.status !== 'فسخ'; }).length,
        commission: contracts.filter(function (c) { return c.agentId === ag.id && c.status !== 'فسخ'; })
          .reduce(function (s, c) { return s + C.num(c.commission1) + C.num(c.commission2); }, 0)
      };
    });
    return {
      activeProps: activeProps, activeClients: activeClients,
      monthContracts: monthContracts.length, monthCommission: monthCommission,
      monthIncome: monthIncome, monthExpense: monthExpense, pending: pending,
      dueToday: dueToday, byDeal: byDeal, byStatus: byStatus, byDistrict: byDistrict,
      agentStats: agentStats, totalProps: props.length, totalClients: clients.length
    };
  }

  global.Store = {
    DEALS: DEALS, PROP_TYPES: PROP_TYPES, PROP_STATUS: PROP_STATUS,
    CLIENT_KINDS: CLIENT_KINDS, CLIENT_DEALS: CLIENT_DEALS, CLIENT_STATUS: CLIENT_STATUS,
    SOURCES: SOURCES, FEATURES: FEATURES, DOC_TYPES: DOC_TYPES, DIRECTIONS: DIRECTIONS,
    CONTRACT_KINDS: CONTRACT_KINDS, CONTRACT_STATUS: CONTRACT_STATUS,
    TXN_KINDS: TXN_KINDS, TXN_CATEGORIES: TXN_CATEGORIES, ACT_TYPES: ACT_TYPES, ROLES: ROLES,
    load: load, save: save, get db() { return load(); },
    resetDemo: resetDemo, clearAll: clearAll, importDB: importDB,
    listBackups: listBackups, restoreBackup: restoreBackup,
    todayAttendance: todayAttendance, checkIn: checkIn, checkOut: checkOut, timeNow: timeNow,
    all: all, find: find, rawAll: rawAll, rawFind: rawFind, upsert: upsert, remove: remove, nextCode: nextCode,
    me: me, hasAccounts: hasAccounts, findByUsername: findByUsername, login: login, loginAs: loginAs, logout: logout,
    setPassword: setPassword, checkPass: checkPass, can: can, visibleTo: visibleTo, isManager: isManager,
    matchScore: matchScore, matchesForClient: matchesForClient, matchesForProperty: matchesForProperty,
    stats: stats
  };
})(window);
