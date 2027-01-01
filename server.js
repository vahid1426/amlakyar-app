'use strict';
/* Amlakyar server: serves the web CRM and runs the Telegram bot (long polling, zero dependencies) */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT || '8080', 10);
const TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const ADMIN_ENV = (process.env.ADMIN_CHAT_ID || '').trim();
/* keep only the site base, even if a full page address was given */
function siteBase(u) {
  let s = String(u || '').trim().replace(/#.*$/, '').replace(/\/+$/, '');
  s = s.replace(/\/(index|share)\.html$/i, '').replace(/\/index\.html\/?$/i, '');
  return s.replace(/\/+$/, '');
}
const PUBLIC_URL = siteBase(process.env.PUBLIC_URL) || 'https://amlak.freemilk.app';
const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || '').trim();
const REDIS_TOKEN = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
const OFFICE_NAME = (process.env.OFFICE_NAME || 'املاک‌یار').trim();
const OFFICE_PHONE = (process.env.OFFICE_PHONE || '').trim();
const ROOT = __dirname;
const API = 'https://api.telegram.org/bot' + TOKEN + '/';

/* ---------------- helpers ---------------- */
const FA_D = '۰۱۲۳۴۵۶۷۸۹';
function toFa(v) { return String(v === null || v === undefined ? '' : v).replace(/[0-9]/g, d => FA_D[+d]); }
function toEn(v) {
  return String(v || '').replace(/[۰-۹]/g, d => String(FA_D.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}
function sep(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '٬'); }
function esc(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function money(n) { n = Number(n) || 0; return n ? toFa(sep(n)) + ' تومان' : '—'; }
function shortMoney(n) {
  n = Number(n) || 0;
  if (!n) return '—';
  const a = Math.abs(n);
  if (a >= 1e9) return toFa((n / 1e9).toFixed(a >= 1e10 ? 0 : 1).replace(/\.0$/, '')) + ' میلیارد';
  if (a >= 1e6) return toFa((n / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace(/\.0$/, '')) + ' میلیون';
  return toFa(sep(n));
}

/* Jalali date */
const J_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
const div = (a, b) => ~~(a / b);
const mod = (a, b) => a - ~~(a / b) * b;
function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}
function d2j(jdn) {
  let gy = (function (jdn) {
    let j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    const i = div(mod(j, 1461), 4) * 5 + 308;
    const gd = div(mod(i, 153), 5) + 1;
    const gm = mod(div(i, 153), 12) + 1;
    return div(j, 1461) - 100100 + div(8 - gm, 6);
  })(jdn);
  let jy = gy - 621;
  const r = jalCal(jy, false).march;
  const jdn1f = g2d(gy, 3, r);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (jalCal(jy, false).leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}
function jalCal(jy, withoutLeap) {
  let leapJ = -14, jp = BREAKS[0], jm, jump, n;
  for (let i = 1; i < BREAKS.length; i++) {
    jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const gy = jy + 621;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (withoutLeap) return { gy, march };
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
function faDateLong(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d)) return '';
  const j = d2j(g2d(d.getFullYear(), d.getMonth() + 1, d.getDate()));
  return toFa(j.jd) + ' ' + J_MONTHS[j.jm - 1] + ' ' + toFa(j.jy);
}

/* money inside free text: «۲ میلیارد و ۵۰۰ میلیون» */
function parseAmount(text) {
  let s = toEn(String(text || '')).replace(/[,٬\s\u200c]/g, '');
  if (!s) return 0;
  const re = /(\d+(?:\.\d+)?)(میلیارد|میلیون|هزار)?/g;
  let m, total = 0, found = false;
  while ((m = re.exec(s))) {
    found = true;
    let v = parseFloat(m[1]);
    const u = m[2];
    if (u === 'میلیارد') v *= 1e9;
    else if (u === 'میلیون') v *= 1e6;
    else if (u === 'هزار') v *= 1e3;
    total += v;
  }
  return found ? Math.round(total) : 0;
}

/* ---------------- storage ---------------- */
const mem = { props: [], states: {}, meta: {} };
const FILE = path.join('/tmp', 'amlakyar-bot.json');

async function redis(...args) {
  if (!REDIS_URL || !REDIS_TOKEN) return null;
  const r = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + REDIS_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
async function kvGet(key) {
  try {
    if (REDIS_URL && REDIS_TOKEN) {
      const v = await redis('GET', key);
      return v ? String(v) : null;
    }
  } catch (e) { console.error('kvGet', e.message); }
  return mem.states.__file && mem.states.__file[key] !== undefined ? mem.states.__file[key] : null;
}
async function kvSet(key, value) {
  try {
    if (REDIS_URL && REDIS_TOKEN) { await redis('SET', key, value); return; }
  } catch (e) { console.error('kvSet', e.message); }
  if (!mem.states.__file) mem.states.__file = {};
  mem.states.__file[key] = value;
  try { fs.writeFileSync(FILE, JSON.stringify(mem.states.__file)); } catch (e) { }
}
function loadFileCache() {
  try {
    if (fs.existsSync(FILE) && !mem.states.__file) {
      mem.states.__file = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    }
  } catch (e) { }
  if (!mem.states.__file) mem.states.__file = {};
}
loadFileCache();

async function getProps() {
  try {
    const raw = await kvGet('amlak:props');
    if (raw) return JSON.parse(raw);
  } catch (e) { console.error('getProps', e.message); }
  return mem.props;
}
async function saveProps(list) {
  mem.props = list;
  await kvSet('amlak:props', JSON.stringify(list));
}
async function getMeta() {
  try {
    const raw = await kvGet('amlak:meta');
    if (raw) return JSON.parse(raw);
  } catch (e) { }
  return mem.meta;
}
async function saveMeta(meta) {
  mem.meta = meta;
  await kvSet('amlak:meta', JSON.stringify(meta));
}
async function getState(chatId) {
  if (mem.states[chatId]) return mem.states[chatId];
  const raw = await kvGet('amlak:state:' + chatId);
  if (raw) { try { return JSON.parse(raw); } catch (e) { } }
  return null;
}
async function setState(chatId, st) {
  if (!st) {
    delete mem.states[chatId];
    await kvSet('amlak:state:' + chatId, '');
    return;
  }
  mem.states[chatId] = st;
  await kvSet('amlak:state:' + chatId, JSON.stringify(st));
}

/* ---------------- telegram ---------------- */
let polling = false;
let offset = 0;

async function tg(method, payload) {
  const r = await fetch(API + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {})
  });
  return r.json();
}
function send(chatId, text, keyboard) {
  return tg('sendMessage', {
    chat_id: chatId, text: text, parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: keyboard ? { inline_keyboard: keyboard } : undefined
  });
}
function edit(chatId, messageId, text, keyboard) {
  return tg('editMessageText', {
    chat_id: chatId, message_id: messageId, text: text, parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: keyboard ? { inline_keyboard: keyboard } : undefined
  });
}
function answer(id, text) { return tg('answerCallbackQuery', { callback_query_id: id, text: text || '' }); }

async function adminChat() {
  if (ADMIN_ENV) return ADMIN_ENV;
  const meta = await getMeta();
  return meta.adminChat || '';
}

const STEPS = ['type', 'deal', 'district', 'area', 'rooms', 'price', 'note', 'photos', 'phone', 'confirm'];
const TYPES = ['آپارتمان', 'ویلا', 'زمین', 'مغازه', 'اداری', 'کلنگی', 'سوئیت'];
const DEALS = ['فروش', 'رهن و اجاره', 'مشارکت'];

function stepLabel(step) {
  const idx = STEPS.indexOf(step) + 1;
  return '<b>مرحله ' + toFa(idx) + ' از ' + toFa(STEPS.length) + '</b>\n';
}

function menuKeyboard(chatId) {
  const kb = [
    [{ text: '🏠 ثبت فایل ملک', callback_data: 'm:new' }],
    [{ text: '🔎 جست‌وجوی فایل‌ها', callback_data: 'm:search' }, { text: '📋 فایل‌های من', callback_data: 'm:mine' }],
    [{ text: 'ℹ️ راهنما', callback_data: 'm:help' }]
  ];
  if (/^https:\/\//.test(PUBLIC_URL)) kb.unshift([{ text: '📱 باز کردن سامانه املاک', web_app: { url: PUBLIC_URL } }]);
  return kb;
}

async function showMenu(chatId, messageId) {
  const text = '👋 خوش آمدی به ربات <b>' + OFFICE_NAME + '</b>\n\n' +
    'اینجا می‌توانی فایل ملک خودت را در چند مرحله ساده ثبت کنی تا کارشناسان ما بررسی کنند، ' +
    'یا فایل‌های موجود را ببینی.\n\nیکی از گزینه‌ها را انتخاب کن:';
  if (messageId) await edit(chatId, messageId, text, menuKeyboard(chatId));
  else await send(chatId, text, menuKeyboard(chatId));
}

function summaryOf(p) {
  const lines = [];
  lines.push('🏠 <b>' + esc(p.type) + ' ' + toFa(p.area) + ' متری</b>');
  lines.push('📌 ' + esc(p.deal || '') + ' • ' + esc(p.district || ''));
  if (p.rooms) lines.push('🛏 ' + toFa(p.rooms) + ' اتاق');
  if (p.price) lines.push('💰 قیمت: ' + money(p.price));
  if (p.deposit) lines.push('💰 ودیعه: ' + money(p.deposit));
  if (p.rent) lines.push('📅 اجاره ماهانه: ' + money(p.rent));
  if (p.note) lines.push('📝 ' + esc(p.note));
  lines.push('☎️ ' + esc(p.ownerPhone || '—') + ' • 👤 ' + esc(p.ownerName || '—'));
  lines.push('کد فایل: <code>' + esc(p.code) + '</code>  •  ' + faDateLong(p.createdAt));
  return lines.join('\n');
}

function shareLink(p) {
  const payload = {
    code: p.code, deal: p.deal, type: p.type, status: 'فعال',
    district: p.district, address: p.address || '', area: p.area, rooms: p.rooms,
    floor: '', year: '', document: '', features: [], note: p.note || '',
    price: p.price || 0, deposit: p.deposit || 0, rent: p.rent || 0,
    agent: OFFICE_NAME, agentPhone: p.ownerPhone || OFFICE_PHONE,
    office: OFFICE_NAME, officePhone: OFFICE_PHONE, stamp: new Date().toISOString().slice(0, 10)
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  return PUBLIC_URL + '/share.html#d=' + b64;
}

/* ---------------- wizard ---------------- */
async function startWizard(chatId) {
  await setState(chatId, { step: 'type', data: {} });
  await send(chatId, stepLabel('type') + 'نوع ملک را انتخاب کن:',
    TYPES.map(t => [{ text: t, callback_data: 'w:type:' + t }]));
}

async function askDeal(chatId) {
  await send(chatId, stepLabel('deal') + 'نوع معامله چیست؟',
    [DEALS.map(d => ({ text: d, callback_data: 'w:deal:' + d }))]);
}

async function askRooms(chatId) {
  await send(chatId, stepLabel('rooms') + 'چند اتاق دارد؟',
    [[1, 2, 3, 4, 5].map(n => ({ text: toFa(n) + ' اتاق', callback_data: 'w:rooms:' + n })),
    [{ text: 'بیشتر / ندارد', callback_data: 'w:rooms:0' }]]);
}

async function askPrice(chatId, st) {
  if (st.data.deal === 'رهن و اجاره') {
    await setState(chatId, Object.assign({}, st, { step: 'deposit' }));
    await send(chatId, stepLabel('price') + 'مبلغ <b>ودیعه</b> را بنویس.\nمثال: <code>۵۰۰ میلیون</code> یا <code>۳ میلیارد</code>');
  } else {
    await setState(chatId, Object.assign({}, st, { step: 'price' }));
    await send(chatId, stepLabel('price') + 'مبلغ کل را بنویس.\nمثال: <code>۱۲ میلیارد و ۵۰۰ میلیون</code>');
  }
}

async function askPhotos(chatId) {
  await send(chatId, stepLabel('photos') + 'عکس‌های ملک را بفرست (تا ۱۰ عکس). هر وقت تمام شد دکمه «تمام شد» را بزن.',
    [[{ text: 'تمام شد ✅', callback_data: 'w:photos:done' }]]);
}

async function askPhone(chatId, preset) {
  const kb = [];
  if (!preset) kb.push([{ text: '📱 ارسال شماره من', request_contact: true }]);
  await send(chatId, stepLabel('phone') + 'شماره تماس‌ات را بنویس تا کارشناس ما تماس بگیرد.\nمثال: <code>09121234567</code>', kb);
}

async function sendConfirm(chatId, st) {
  st.step = 'confirm';
  await setState(chatId, st);
  const p = st.data;
  p.code = p.code || ('T-' + (Math.floor(Math.random() * 9000) + 1000));
  const text = stepLabel('confirm') + 'این اطلاعات را تأیید می‌کنی؟\n\n' + summaryOf(p) +
    '\n\n🖼 عکس‌ها: ' + toFa((p.photos || []).length) + ' عدد';
  await send(chatId, text, [[
    { text: '✅ ثبت نهایی', callback_data: 'w:save' },
    { text: '✏️ از اول', callback_data: 'w:restart' }
  ], [{ text: 'لغو', callback_data: 'm:menu' }]]);
}

async function saveFromWizard(chatId, st) {
  const list = await getProps();
  const p = st.data;
  p.id = 'p' + Date.now().toString(36);
  p.status = 'pending';
  p.chatId = chatId;
  p.createdAt = new Date().toISOString();
  p.code = p.code || ('T-' + (Math.floor(Math.random() * 9000) + 1000));
  list.unshift(p);
  await saveProps(list);
  await setState(chatId, null);

  const admin = await adminChat();
  if (admin) {
    const kb = [[
      { text: '✅ تأیید و انتشار', callback_data: 'adm:ok:' + p.id },
      { text: '❌ رد', callback_data: 'adm:no:' + p.id }
    ]];
    const head = '📥 <b>فایل جدید از ربات</b>\n\n' + summaryOf(p) +
      '\n👤 ' + esc(p.sender || '') + (p.username ? ' (@' + esc(p.username) + ')' : '');
    if ((p.photos || []).length) await tg('sendPhoto', { chat_id: admin, photo: p.photos[0], caption: head, parse_mode: 'HTML', reply_markup: { inline_keyboard: kb } });
    else await send(admin, head, kb);
    await send(chatId, '✅ فایلت ثبت شد و برای بررسی به کارشناس فرستادم.\nکد پیگیری: <code>' + p.code + '</code>\nبه‌زودی نتیجه را همین‌جا بهت می‌گویم.');
  } else {
    p.status = 'published';
    await saveProps(await getProps().then(l => l.map(x => x.id === p.id ? p : x)));
    await send(chatId, '✅ فایل تو ثبت و منتشر شد.\nکد فایل: <code>' + p.code + '</code>\n\n🔗 لینک اشتراک:\n' + shareLink(p));
  }
}

/* ---------------- bot update handling ---------------- */
async function handleUpdate(upd) {
  if (upd.callback_query) return handleCallback(upd.callback_query);
  if (!upd.message) return;
  const msg = upd.message;
  const chatId = msg.chat.id;
  const name = [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' ');
  const username = msg.from.username || '';
  const st = await getState(chatId);

  /* contact share or photos go before text routing */
  if (msg.contact && st && st.step === 'phone') {
    st.data.ownerPhone = toEn(msg.contact.phone_number);
    st.data.ownerName = st.data.ownerName || name;
    return sendConfirm(chatId, st);
  }
  if (msg.photo && msg.photo.length) {
    if (!st || st.step !== 'photos') return;
    const fileId = msg.photo[msg.photo.length - 1].file_id;
    st.data.photos = (st.data.photos || []).concat([fileId]);
    await setState(chatId, st);
    if (st.data.photos.length >= 10) {
      await setState(chatId, Object.assign({}, st, { step: 'phone' }));
      return askPhone(chatId);
    }
    return tg('sendMessage', { chat_id: chatId, text: '📸 عکس ' + toFa(st.data.photos.length) + ' ذخیره شد. عکس بعدی یا «تمام شد» را بزن.' });
  }

  const text = (msg.text || msg.caption || '').trim();
  if (!text) return;

  if (/^\/start/.test(text) || text === '/menu') {
    await setState(chatId, null);
    const meta = await getMeta();
    if (!meta.users) meta.users = {};
    meta.users[chatId] = { name, username, at: new Date().toISOString() };
    await saveMeta(meta);
    return showMenu(chatId);
  }
  if (/^\/admin/.test(text)) {
    const admin = await adminChat();
    if (!admin) {
      await send(chatId, '🔐 می‌خواهی این حساب <b>مدیر</b> ربات شود؟ بعد از این، همه فایل‌های جدید برای تأیید به تو می‌آید.',
        [[{ text: 'بله، مدیر من هستم', callback_data: 'adm:claim' }]]);
      return;
    }
    if (String(admin) === String(chatId)) {
      const list = await getProps();
      const pending = list.filter(p => p.status === 'pending');
      await send(chatId, '🛠 پنل مدیر\nفایل‌های منتشرشده: ' + toFa(list.filter(p => p.status === 'published').length) +
        '\nدر انتظار تأیید: ' + toFa(pending.length));
      for (const p of pending.slice(0, 10)) {
        await send(chatId, summaryOf(p), [[
          { text: '✅ تأیید و انتشار', callback_data: 'adm:ok:' + p.id },
          { text: '❌ رد', callback_data: 'adm:no:' + p.id }
        ]]);
      }
      return;
    }
    return send(chatId, 'این دستور فقط برای مدیر است.');
  }
  if (/^\/help/.test(text)) {
    return send(chatId, '📖 <b>راهنما</b>\n\n• «ثبت فایل ملک»: در ۱۰ مرحله کوتاه فایلت را ثبت می‌کنی؛ کارشناس ما بررسی و تأیید می‌کند.\n• «جست‌وجوی فایل‌ها»: فایل‌های آماده را ببین.\n• «فایل‌های من»: وضعیت فایل‌هایی که ثبت کردی.\n\n' + OFFICE_NAME + (OFFICE_PHONE ? ' — ' + OFFICE_PHONE : ''));
  }

  if (!st) return showMenu(chatId);

  switch (st.step) {
    case 'district': {
      if (text.length < 2) return send(chatId, 'نام محله را درست‌تر بنویس (حداقل ۲ حرف).');
      st.data.district = text;
      st.step = 'area';
      await setState(chatId, st);
      return send(chatId, stepLabel('area') + 'متراژ ملک چند متر است؟\nمثال: <code>۱۲۰</code>');
    }
    case 'area': {
      const n = parseInt(toEn(text).replace(/[^\d]/g, ''), 10);
      if (!n || n < 15 || n > 5000) return send(chatId, 'عدد متراژ بین ۱۵ تا ۵۰۰۰ باشد. مثال: <code>۱۲۰</code>');
      st.data.area = n;
      await setState(chatId, Object.assign({}, st, { step: 'rooms' }));
      return askRooms(chatId);
    }
    case 'rooms': {
      const n = parseInt(toEn(text).replace(/[^\d]/g, ''), 10) || 0;
      st.data.rooms = n;
      await setState(chatId, st);
      return askPrice(chatId, Object.assign({}, st, { step: 'price' }));
    }
    case 'price': {
      const amount = parseAmount(text);
      if (!amount) return send(chatId, 'مبلغ را درست بنویس. مثال: <code>۱۲ میلیارد و ۵۰۰ میلیون</code>');
      st.data.price = amount;
      st.step = 'note';
      await setState(chatId, st);
      return send(chatId, stepLabel('note') + 'توضیحات و امکانات ملک (پارکینگ، آسانسور، بازسازی و…) را بنویس.',
        [[{ text: 'بدون توضیح', callback_data: 'w:note:skip' }]]);
    }
    case 'deposit': {
      const amount = parseAmount(text);
      if (!amount) return send(chatId, 'مبلغ ودیعه را درست بنویس. مثال: <code>۵۰۰ میلیون</code>');
      st.data.deposit = amount;
      st.step = 'rent';
      await setState(chatId, st);
      return send(chatId, 'اجاره ماهانه چقدر است؟\nمثال: <code>۱۸ میلیون</code>');
    }
    case 'rent': {
      const amount = parseAmount(text);
      if (!amount) return send(chatId, 'اجاره ماهانه را درست بنویس. مثال: <code>۱۸ میلیون</code>');
      st.data.rent = amount;
      st.step = 'note';
      await setState(chatId, st);
      return send(chatId, stepLabel('note') + 'توضیحات و امکانات ملک را بنویس.',
        [[{ text: 'بدون توضیح', callback_data: 'w:note:skip' }]]);
    }
    case 'note': {
      st.data.note = text;
      st.step = 'photos';
      await setState(chatId, st);
      return askPhotos(chatId);
    }
    case 'phone': {
      const phone = toEn(text).replace(/[^\d+]/g, '');
      if (phone.length < 10) return send(chatId, 'شماره تماس را درست بنویس. مثال: <code>09121234567</code>');
      st.data.ownerPhone = phone;
      st.data.ownerName = st.data.ownerName || name;
      st.data.sender = name;
      st.data.username = username;
      return sendConfirm(chatId, st);
    }
    default:
      return showMenu(chatId);
  }
}

async function listPublished(deal) {
  const list = await getProps();
  return list.filter(p => p.status === 'published' && (!deal || p.deal === deal)).slice(0, 10);
}

async function showProperty(chatId, id) {
  const list = await getProps();
  const p = list.find(x => x.id === id);
  if (!p) return send(chatId, 'این فایل پیدا نشد.');
  const kb = [];
  if (p.status === 'published') kb.push([{ text: '🔗 لینک اشتراک فایل', url: shareLink(p) }]);
  if (p.ownerPhone) kb.push([{ text: '☎️ تماس با کارشناس', url: 'tel:' + p.ownerPhone }]);
  if ((p.photos || []).length) {
    for (const ph of p.photos.slice(1, 5)) await tg('sendPhoto', { chat_id: chatId, photo: ph });
  }
  if ((p.photos || []).length) {
    return tg('sendPhoto', { chat_id: chatId, photo: p.photos[0], caption: summaryOf(p), parse_mode: 'HTML', reply_markup: kb.length ? { inline_keyboard: kb } : undefined });
  }
  return send(chatId, summaryOf(p), kb.length ? kb : undefined);
}

async function handleCallback(cq) {
  const chatId = cq.message ? cq.message.chat.id : (cq.from && cq.from.id);
  const messageId = cq.message ? cq.message.message_id : null;
  const data = cq.data || '';
  await answer(cq.id);

  if (data.startsWith('w:')) {
    const [, key, val] = data.split(':');
    const st = (await getState(chatId)) || { step: 'type', data: {} };
    if (key === 'type') {
      st.data.type = val;
      st.step = 'deal';
      await setState(chatId, st);
      await send(chatId, stepLabel('deal') + 'نوع معامله چیست؟',
        [DEALS.map(d => ({ text: d, callback_data: 'w:deal:' + d }))]);
    } else if (key === 'deal') {
      st.data.deal = val;
      st.step = 'district';
      await setState(chatId, st);
      await send(chatId, stepLabel('district') + 'ملک در کدام محله یا منطقه است؟\nمثال: <code>سعادت‌آباد</code>');
    } else if (key === 'rooms') {
      st.data.rooms = parseInt(val, 10) || 0;
      await setState(chatId, st);
      await askPrice(chatId, Object.assign({}, st, { step: 'price' }));
    } else if (key === 'note' && val === 'skip') {
      st.data.note = '';
      st.step = 'photos';
      await setState(chatId, st);
      await askPhotos(chatId);
    } else if (key === 'photos' && val === 'done') {
      st.step = 'phone';
      await setState(chatId, st);
      await askPhone(chatId, st.data.phoneShared);
    } else if (key === 'restart') {
      await startWizard(chatId);
    } else if (key === 'save') {
      await saveFromWizard(chatId, st);
    }
    return;
  }

  if (data.startsWith('adm:')) {
    const [, act, arg] = data.split(':');
    if (act === 'claim') {
      const meta = await getMeta();
      meta.adminChat = String(chatId);
      await saveMeta(meta);
      return send(chatId, '✅ شدی مدیر ربات. از این به بعد فایل‌های جدید برای تأیید به تو می‌آید. /admin');
    }
    const admin = await adminChat();
    if (String(admin) !== String(chatId)) return;
    const list = await getProps();
    const p = list.find(x => x.id === arg);
    if (!p) return;
    if (act === 'ok') {
      p.status = 'published';
      await saveProps(list);
      if (messageId) await edit(chatId, messageId, summaryOf(p) + '\n\n✅ منتشر شد', [[{ text: '🔗 لینک اشتراک', url: shareLink(p) }]]);
      await send(p.chatId, '🎉 فایل شما تأیید و منتشر شد!\nکد فایل: <code>' + p.code + '</code>\n\n🔗 لینک اشتراک:\n' + shareLink(p));
    } else if (act === 'no') {
      p.status = 'rejected';
      await saveProps(list);
      if (messageId) await edit(chatId, messageId, summaryOf(p) + '\n\n❌ رد شد');
      await send(p.chatId, 'متأسفانه فایل با کد <code>' + p.code + '</code> تأیید نشد. برای اطلاعات بیشتر با ما تماس بگیر.');
    }
    return;
  }

  if (data === 'm:new') return startWizard(chatId);
  if (data === 'm:menu') return showMenu(chatId, messageId);
  if (data === 'm:help') return send(chatId, '📖 راهنما:\nثبت فایل در چند مرحله ساده؛ جست‌وجو بین فایل‌ها؛ پیگیری فایل‌های خودت. برای شروع /start');
  if (data === 'm:search') {
    return send(chatId, '🔎 کدام نوع معامله؟', [[
      { text: 'فروش', callback_data: 'sr:فروش' },
      { text: 'رهن و اجاره', callback_data: 'sr:رهن و اجاره' }
    ]]);
  }
  if (data.startsWith('sr:')) {
    const deal = data.slice(3);
    const items = await listPublished(deal);
    if (!items.length) return send(chatId, 'فعلاً فایلی در این بخش نداریم.');
    const kb = items.map(p => [{ text: p.type + ' ' + toFa(p.area) + ' متری — ' + p.district + ' — ' + shortMoney(p.price || p.deposit), callback_data: 'v:' + p.id }]);
    return send(chatId, '🔎 ' + toFa(items.length) + ' فایل ' + deal + ': روی هر کدام بزن تا کامل ببینی:', kb);
  }
  if (data.startsWith('v:')) return showProperty(chatId, data.slice(2));
  if (data === 'm:mine') {
    const list = await getProps();
    const mine = list.filter(p => String(p.chatId) === String(chatId));
    if (!mine.length) return send(chatId, 'هنوز فایلی ثبت نکرده‌ای. از منو «ثبت فایل ملک» را بزن.');
    const kb = mine.slice(0, 10).map(p => [{
      text: (p.status === 'published' ? '✅ ' : p.status === 'pending' ? '⏳ ' : '❌ ') + p.code + ' — ' + p.type + ' ' + p.district,
      callback_data: 'v:' + p.id
    }]);
    return send(chatId, '📋 فایل‌های تو:', kb);
  }
}

/* ---------------- serverless (webhook) mode ---------------- */
const WEBHOOK_PATH = '/api/telegram/webhook';
let webhookActive = false;
let selfBase = '';
let lastWebhookTry = 0;

function rememberHost(req) {
  try {
    const proto = String((req.headers['x-forwarded-proto'] || 'https').split(',')[0]).trim() || 'https';
    const host = String((req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0]).trim();
    if (!host || /localhost|127\.0\.0\.1/.test(host)) return '';
    const base = proto + '://' + host;
    if (base !== selfBase) {
      selfBase = base;
      ensureWebhook(true).catch(() => { });
    }
    return base;
  } catch (e) { return ''; }
}

async function ensureWebhook(force) {
  if (!TOKEN || !selfBase) return false;
  if (!force && Date.now() - lastWebhookTry < 60000) return webhookActive;
  lastWebhookTry = Date.now();
  const wantUrl = selfBase + WEBHOOK_PATH;
  try {
    const info = await tg('getWebhookInfo', {});
    if (info.ok && info.result && info.result.url === wantUrl) {
      webhookActive = true;
      return true;
    }
    const meta = await getMeta();
    const secret = meta.webhookSecret || crypto.randomBytes(16).toString('hex');
    const r = await tg('setWebhook', {
      url: wantUrl,
      secret_token: secret,
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: false
    });
    if (r.ok) {
      meta.webhookSecret = secret;
      meta.webhookUrl = wantUrl;
      await saveMeta(meta);
      webhookActive = true;
      console.log('Webhook set:', wantUrl);
      return true;
    }
    console.error('setWebhook failed:', r.description || r.error_code);
  } catch (e) {
    console.error('ensureWebhook:', e.message);
  }
  return false;
}

/* if Telegram cannot reach the webhook (e.g. a proxy login redirect), fall back to polling */
async function webhookWatchdog() {
  if (!TOKEN) return;
  while (true) {
    await new Promise(r => setTimeout(r, 45000));
    if (!webhookActive) continue;
    try {
      const info = await tg('getWebhookInfo', {});
      const r = info && info.result;
      if (!info.ok || !r) continue;
      const recentError = r.last_error_date && (Math.floor(Date.now() / 1000) - r.last_error_date < 900);
      if (recentError && r.last_error_message) {
        await tg('deleteWebhook', { drop_pending_updates: false });
        webhookActive = false;
        lastWebhookTry = Date.now() + 10 * 60000;
        console.log('Webhook unreachable (' + r.last_error_message + ') — switched to polling');
      }
    } catch (e) { }
  }
}

async function pollLoop() {
  if (!TOKEN || polling) return;
  polling = true;
  console.log('Bot polling started');
  while (true) {
    if (webhookActive) { await new Promise(r => setTimeout(r, 30000)); continue; }
    try {
      const r = await fetch(API + 'getUpdates?timeout=25&offset=' + offset + '&allowed_updates=' + encodeURIComponent(JSON.stringify(['message', 'callback_query'])));
      const data = await r.json();
      if (!data.ok && data.error_code === 409) {
        /* webhook is set on another instance — stand down */
        webhookActive = true;
        console.log('Polling paused: webhook is active');
      }
      if (data.ok && Array.isArray(data.result) && data.result.length) {
        for (const upd of data.result) {
          offset = upd.update_id + 1;
          try { await handleUpdate(upd); } catch (e) { console.error('update error', e); }
        }
      }
    } catch (e) {
      await new Promise(r => setTimeout(r, 2500));
    }
    await new Promise(r => setTimeout(r, 200));
  }
}

/* ---------------- http server ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon'
};

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);
  rememberHost(req);

  if (p === WEBHOOK_PATH && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2000000) req.destroy(); });
    req.on('end', async () => {
      try {
        const meta = await getMeta();
        const given = req.headers['x-telegram-bot-api-secret-token'] || '';
        if (meta.webhookSecret && given && given !== meta.webhookSecret) {
          res.writeHead(401, { 'Content-Type': 'text/plain' });
          return res.end('no');
        }
        const upd = JSON.parse(body || '{}');
        webhookActive = true;
        if (upd.update_id) {
          try { await handleUpdate(upd); } catch (e) { console.error('update error', e); }
        }
      } catch (e) { console.error('webhook error', e); }
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok');
    });
    return;
  }

  if (p.startsWith('/api/')) {
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }); return res.end(); }
    if (p === '/api/health') {
      const meta = await getMeta();
      return json(res, 200, {
        ok: true, bot: !!TOKEN,
        mode: webhookActive ? 'webhook' : 'polling',
        store: (REDIS_URL && REDIS_TOKEN) ? 'redis' : 'memory',
        publicUrl: PUBLIC_URL, self: selfBase || null,
        webhook: meta.webhookUrl || null,
        office: { name: OFFICE_NAME, phone: OFFICE_PHONE }
      });
    }
    if (p === '/api/properties') {
      try {
        const list = await getProps();
        const items = list.filter(x => x.status === 'published').map(x => ({
          id: x.id, code: x.code, deal: x.deal, type: x.type, district: x.district,
          area: x.area, rooms: x.rooms, price: x.price || 0, deposit: x.deposit || 0, rent: x.rent || 0,
          note: x.note || '', ownerName: x.ownerName || '', ownerPhone: x.ownerPhone || '',
          createdAt: x.createdAt, status: x.status,
          tgUser: [x.sender, x.username ? '@' + x.username : ''].filter(Boolean).join(' '),
          photos: (x.photos || []).map(f => '/api/photo?f=' + encodeURIComponent(f))
        }));
        return json(res, 200, { ok: true, items, office: { name: OFFICE_NAME, phone: OFFICE_PHONE } });
      } catch (e) {
        return json(res, 500, { ok: false, error: e.message });
      }
    }
    if (p === '/api/photo') {
      const f = url.searchParams.get('f');
      if (!f || !TOKEN) { res.writeHead(404); return res.end(); }
      try {
        const g = await tg('getFile', { file_id: f });
        if (!g.ok) { res.writeHead(404); return res.end(); }
        const r2 = await fetch('https://api.telegram.org/file/bot' + TOKEN + '/' + g.result.file_path);
        const buf = Buffer.from(await r2.arrayBuffer());
        res.writeHead(200, { 'Content-Type': r2.headers.get('content-type') || 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' });
        return res.end(buf);
      } catch (e) { res.writeHead(404); return res.end(); }
    }
    return json(res, 404, { ok: false });
  }

  /* static files */
  let filePath = path.join(ROOT, p === '/' ? '/index.html' : p);
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) {
      const alt = path.join(ROOT, 'index.html');
      if (!path.extname(p) && fs.existsSync(alt)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(fs.readFileSync(alt));
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Amlakyar server on ' + PORT + ' | bot:' + (TOKEN ? 'on' : 'off') + ' | store:' + ((REDIS_URL && REDIS_TOKEN) ? 'redis' : 'memory'));
  webhookWatchdog().catch(() => { });
  if (TOKEN && process.env.WEBHOOK_BASE) {
    selfBase = siteBase(process.env.WEBHOOK_BASE);
    ensureWebhook(true)
      .then(ok => { if (!ok) pollLoop(); })
      .catch(() => pollLoop());
  } else {
    pollLoop();
  }
});
