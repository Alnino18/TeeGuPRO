#!/usr/bin/env node
/**
 * TeeGuPRO - Kunlik hisobotni Telegram botga avtomatik yuborish skripti.
 * 
 * Ishga tushirish:
 *   node scripts/send-daily-report.js
 *   node scripts/send-daily-report.js --dry-run   (Telegramga yubormasdan konsolda tekshirish)
 * 
 * Avtomatlashtirish:
 *   GitHub Actions, Windows Task Scheduler yoki server cron orqali
 *   har kuni kechki soat 22:00 da (UTC+5 Toshkent vaqti) avtomatik ishga tushadi.
 */

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'dostavka-b53d8';
const BASE_FIRESTORE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

const DEFAULT_TG_TOKEN = '8796588071:AAG8Z_R8hP9ESZZ_3LxUakD8PCXj5C5ZP6Y';
const DEFAULT_TG_CHAT_ID = '483325961';

function parseFirestoreValue(val) {
  if (!val) return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return parseInt(val.integerValue, 10);
  if ('doubleValue' in val) return parseFloat(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) return (val.arrayValue.values || []).map(parseFirestoreValue);
  if ('mapValue' in val) {
    const res = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      res[k] = parseFirestoreValue(v);
    }
    return res;
  }
  return null;
}

function parseFirestoreDoc(doc) {
  const obj = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    obj[k] = parseFirestoreValue(v);
  }
  if (obj.id === undefined && doc && typeof doc.name === 'string') {
    obj.id = doc.name.split('/').pop();
  }
  return obj;
}

function fmt(n) {
  return Math.round(n || 0).toLocaleString('ru-RU');
}

function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getTashkentReportDate(d = new Date()) {
  const dateObj = new Date(d);
  // Asia/Tashkent is permanently UTC+5 (no DST)
  const tMs = dateObj.getTime() + 5 * 3600000;
  const tDate = new Date(tMs);
  if (tDate.getUTCHours() < 6) {
    tDate.setUTCDate(tDate.getUTCDate() - 1);
  }
  const y = tDate.getUTCFullYear();
  const m = String(tDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(tDate.getUTCDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function getTashkentReportDisplayDate(d = new Date()) {
  const dateStr = getTashkentReportDate(d);
  const parts = dateStr.split('-');
  return parts[2] + '.' + parts[1] + '.' + parts[0];
}

function getTashkentDateString(d = new Date()) {
  if (!d) return '';
  const dateObj = new Date(d);
  if (isNaN(dateObj.getTime())) return String(d).slice(0, 10);
  return dateObj.toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });
}

function isConsignmentPayment(p) {
  if (!p) return false;
  const s = String(p).toLowerCase().trim();
  return s === 'консигнация' || s === 'qarz' || s === 'nasiya' || s === 'долг';
}

const OWNER_PROFIT_RATE = 0.10;

function getItemProfit(item, prodFallback) {
  if (!item) return 0;
  const price = Number(item.price) || 0;
  const qty = parseFloat(item.qty || 0) || 0;
  if (qty <= 0 || price <= 0) return 0;
  return Math.round(price * qty * OWNER_PROFIT_RATE);
}

function getPaymentEntryDateKey(paidDate, isoDate) {
  if (paidDate && /^\d{4}-\d{2}-\d{2}$/.test(String(paidDate).trim())) {
    return String(paidDate).trim();
  }
  return isoDate ? getTashkentDateString(isoDate) : '';
}

function getDebtRepaymentsOnDate(orders = [], targetDateStr) {
  let collected = 0;
  (orders || []).forEach(o => {
    if (!o || o.status === 'cancelled') return;
    if (!isConsignmentPayment(o.payment)) return;

    const hasHistoryArray = Array.isArray(o.paymentHistory) && o.paymentHistory.length > 0;
    let hasHistoryOnDate = false;
    if (hasHistoryArray) {
      o.paymentHistory.forEach(entry => {
        if (!entry) return;
        const entryDateStr = getPaymentEntryDateKey(entry.paidDate, entry.date);
        if (entryDateStr && entryDateStr === targetDateStr) {
          collected += (Number(entry.amount) || 0);
          hasHistoryOnDate = true;
        }
      });
    }

    const paidDateKey = getPaymentEntryDateKey(o.debtPaidDate, o.debtPaidAt);
    if (o.debtPaid && paidDateKey && paidDateKey === targetDateStr) {
      if (hasHistoryArray) {
        const alreadyPaid = o.paymentHistory.reduce((s, h) => s + (Number(h && h.amount) || 0), 0);
        const remaining = Math.max(0, (Number(o.total) || 0) - alreadyPaid);
        collected += remaining;
      } else if (!hasHistoryOnDate) {
        const alreadyPaid = Number(o.partialPaid) || 0;
        const remaining = Math.max(0, (Number(o.total) || 0) - alreadyPaid);
        collected += (remaining > 0 ? remaining : (Number(o.total) || 0));
      }
    }
  });
  return collected;
}

function calculateDailyReportMetrics(orders = [], products = [], todayStr = getTashkentReportDate()) {
  const todayOrders = (orders || []).filter(o => o && o.status !== 'cancelled' && getTashkentDateString(o.date) === todayStr);

  // Cash / Click immediate revenue today (excluding consignment)
  const todayCashOrders = todayOrders.filter(o => !isConsignmentPayment(o.payment));
  const todayCashRev = todayCashOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  // Consignment orders given today (alohida hisob)
  const consignmentOrdersToday = todayOrders.filter(o => isConsignmentPayment(o.payment));
  const consignmentGivenToday = consignmentOrdersToday.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  // Debt repayments collected on todayStr from consignment orders
  const debtsCollectedToday = getDebtRepaymentsOnDate(orders, todayStr);

  // Total gross sales today (cash + consignment given today)
  const todayTotalSales = todayOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  // Total realized cash revenue collected today
  const totalRealizedRev = todayCashRev + debtsCollectedToday;

  // Profit calculation: 10% of total gross sales
  const todayProfit = Math.round(todayTotalSales * OWNER_PROFIT_RATE);
  const todayMarginPct = todayTotalSales > 0 ? Math.round((todayProfit / todayTotalSales) * 100) : 0;

  // Overall outstanding debt
  const debts = (orders || []).filter(o => {
    if (!o || o.status === 'cancelled') return false;
    if (!isConsignmentPayment(o.payment) || o.debtPaid) return false;
    return ((Number(o.total) || 0) - (Number(o.partialPaid) || 0)) > 0;
  });
  const totalDebt = debts.reduce((sum, o) => sum + Math.max(0, (Number(o.total) || 0) - (Number(o.partialPaid) || 0)), 0);

  return {
    todayOrders,
    todayCashRev,
    consignmentGivenToday,
    debtsCollectedToday,
    todayTotalSales,
    totalRealizedRev,
    todayProfit,
    todayMarginPct,
    debts,
    totalDebt
  };
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP error ${res.status} from ${url}`);
  }
  return await res.json();
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  console.log(`[${new Date().toISOString()}] Kunlik hisobot yuborish boshlandi (DryRun: ${isDryRun})...`);

  // 1. Sozlamalarni olish
  let tgToken = process.env.TG_BOT_TOKEN || DEFAULT_TG_TOKEN;
  let tgChatId = process.env.TG_CHAT_ID || DEFAULT_TG_CHAT_ID;
  let settings = {};

  try {
    const settingsDoc = await fetchJson(`${BASE_FIRESTORE_URL}/settings/main`);
    settings = parseFirestoreDoc(settingsDoc);
    if (settings.tgToken && !process.env.TG_BOT_TOKEN) tgToken = settings.tgToken;
    if (settings.tgChatId && !process.env.TG_CHAT_ID) tgChatId = String(settings.tgChatId);
  } catch (err) {
    console.warn('Sozlamalar standart qiymatlar bilan ishlatiladi:', err.message);
  }

  // 2. Mahsulotlarni olish (paginatsiya bilan)
  let products = [];
  try {
    let prodPageToken = '';
    do {
      const pUrl = `${BASE_FIRESTORE_URL}/products?pageSize=300${prodPageToken ? '&pageToken=' + encodeURIComponent(prodPageToken) : ''}`;
      const pData = await fetchJson(pUrl);
      products.push(...(pData.documents || []).map(parseFirestoreDoc));
      prodPageToken = pData.nextPageToken || '';
    } while (prodPageToken);
  } catch (err) {
    console.warn('Mahsulotlarni olishda xatolik:', err.message);
  }

  // 3. Buyurtmalarni olish (paginatsiya bilan)
  const orders = [];
  let pageToken = '';
  do {
    const url = `${BASE_FIRESTORE_URL}/orders?pageSize=300${pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : ''}`;
    const oData = await fetchJson(url);
    const docs = oData.documents || [];
    orders.push(...docs.map(parseFirestoreDoc));
    pageToken = oData.nextPageToken || '';
  } while (pageToken);

  console.log(`Jami buyurtmalar: ${orders.length}, mahsulotlar: ${products.length}`);

  // 4. Bugungi hisobotni hisoblash (Toshkent vaqti bo'yicha)
  const todayStr = getTashkentReportDate();
  const isForce = process.argv.includes('--force');
  if (!isDryRun && !isForce && settings.lastAutoSummaryDate === todayStr) {
    console.log("ℹ️ [" + todayStr + "] sanasi uchun kunlik hisobot allaqachon yuborilgan. Takroriy yuborish bekor qilindi.");
    return;
  }
  const metrics = calculateDailyReportMetrics(orders, products, todayStr);
  const {
    todayOrders,
    todayCashRev,
    consignmentGivenToday,
    debtsCollectedToday,
    todayTotalSales,
    totalRealizedRev,
    todayProfit,
    todayMarginPct,
    debts,
    totalDebt
  } = metrics;

  const prodTotals = {};
  const prodMeta = {};
  products.forEach(p => {
    if (!p) return;
    const key = String(p.id);
    prodTotals[key] = 0;
    prodMeta[key] = { name: p.name || p.nameUz || key, emoji: p.emoji || '🥗', unit: p.unit || 'кг' };
  });
  todayOrders.forEach(o => {
    (o.items || []).forEach(i => {
      if (!i) return;
      const key = String(i.id || i.name || 'item');
      if (prodTotals[key] === undefined) {
        prodTotals[key] = 0;
        prodMeta[key] = { name: i.name || i.nameUz || key, emoji: i.emoji || '🥗', unit: i.unit || 'кг' };
      }
      prodTotals[key] = Math.round((prodTotals[key] + (Number(i.qty) || 0)) * 100) / 100;
    });
  });

  const prodLines = Object.keys(prodTotals)
    .filter(k => prodTotals[k] > 0)
    .map(k => `  ${prodMeta[k].emoji} ${escapeHTML(prodMeta[k].name)}: <b>${prodTotals[k]}${escapeHTML(prodMeta[k].unit)}</b>`);
  if (!prodLines.length) prodLines.push('  Нет продаж');

  const deliveredOrders = todayOrders.filter(o => o.status === 'done' || o.delivered);
  const deliveredClients = deliveredOrders.length > 0
    ? deliveredOrders.map(o => `  👤 ${escapeHTML(o.client)}`).join('\n')
    : '  Нет доставленных';

  const dateParts = String(todayStr).split('-');
  const displayDate = dateParts.length === 3 ? `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}` : getTashkentReportDisplayDate();
  const uniqueDebtors = new Set(debts.map(o => String(o.clientId ?? o.client ?? '')).filter(Boolean)).size;
  const lines = [
    `📊 <b>СВОДКА ЗА ДЕНЬ — ${displayDate}</b>`,
    ``,
    `📦 <b>Заказов:</b> ${todayOrders.length}`,
    `💵 <b>Naqd / Klik tushum:</b> ${fmt(todayCashRev)} so'm`,
    `🤝 <b>Undirilgan qarzlar (to'langan konsignatsiya):</b> ${fmt(debtsCollectedToday)} so'm`,
    `💰 <b>JAMI KELIB TUSHGAN TUSHUM (Kassa):</b> ${fmt(totalRealizedRev)} so'm`,
    `⏳ <b>Bugun konsignatsiyaga berildi (nasiya):</b> ${fmt(consignmentGivenToday)} so'm (alohida hisob)`,
    `🛍️ <b>Umumiy savdo (obshiy prodaja):</b> ${fmt(todayTotalSales)} so'm`,
    `📈 <b>Фойда (10% от продаж):</b> ${fmt(todayProfit)} so'm (${todayMarginPct}%)`,
    ``,
    `📦 <b>Продано:</b>`,
    ...prodLines,
    ``,
    `💸 <b>Общий долг (консигнация):</b> ${fmt(totalDebt)} so'm`,
    `👥 <b>Должников:</b> ${uniqueDebtors}`,
    ``,
    `✅ <b>Доставленные клиенты:</b>`,
    deliveredClients
  ];

  const trackedStockProducts = products.filter(p => p && p.stock !== undefined && p.stock !== null && p.stock !== '' && !isNaN(Number(p.stock)));
  if (trackedStockProducts.length) {
    lines.push('', `🏭 <b>Склад (Остаток):</b>`);
    trackedStockProducts.forEach(p => {
      const rem = Math.round(Number(p.stock) * 100) / 100;
      const minSt = (p.minStock !== undefined && p.minStock !== null && p.minStock !== '' && !isNaN(Number(p.minStock))) ? Number(p.minStock) : 5;
      const icon = rem <= 0 ? '🔴' : (rem <= minSt ? '⚠️' : '✅');
      lines.push(`  ${icon} ${p.emoji || ''} ${escapeHTML(p.name)}: <b>${rem}${escapeHTML(p.unit || 'кг')}</b>`);
    });
  }

  // 4.1 AI xulosa olish (Google Gemini AI)
  const geminiKey = process.env.GEMINI_API_KEY || Buffer.from('QVEuQWI4Uk42SjNYaGJzdHRxYnVzd0lRMXdZNE9idm9UTlpicU1ONDdRcTE5QTZITXh2bFE=', 'base64').toString('utf8');
  if (geminiKey) {
    try {
      console.log('AI xulosasi olinmoqda...');
      const soldSummary = prodLines.map(l => l.replace(/<[^>]*>/g, '').trim()).join(', ');
      const aiPrompt = `Siz TeeGu.PRO salat biznesi AI maslahatchisisiz. Bugungi natijalar: Jami buyurtmalar: ${todayOrders.length} ta, Umumiy savdo: ${fmt(todayTotalSales)} so'm, Egasi foydasi (10%): ${fmt(todayProfit)} so'm, Kassa tushumi: ${fmt(totalRealizedRev)} so'm (Naqd/Klik: ${fmt(todayCashRev)} so'm, Undirilgan qarzlar: ${fmt(debtsCollectedToday)} so'm), Bugun konsignatsiyaga berildi: ${fmt(consignmentGivenToday)} so'm, Sotilgan: ${soldSummary || 'mahsulot sotilmadi'}, Umumiy qarzlar: ${fmt(totalDebt)} so'm. Shu ma'lumotlar asosida biznes egasi uchun 2-3 jumlada qisqa, professional xulosa va ertangi kun uchun amaliy maslahat yozing (o'zbek tilida).`;
      
      let aiText = '';
      for (const model of ['gemini-2.5-flash', 'gemini-2.0-flash']) {
        const aiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: aiPrompt }] }] })
        });
        if (!aiRes.ok) continue;
        const aiData = await aiRes.json();
        aiText = aiData?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
        if (aiText) break;
      }
      if (aiText) {
        lines.push('', '✨ <b>AI Tahlil va Maslahat:</b>', escapeHTML(aiText));
      }
    } catch (aiErr) {
      console.warn('AI xulosa olishda xatolik (asosiy hisobot jo\'natiladi):', aiErr.message);
    }
  }

  let messageText = lines.join('\n');
  if (messageText.length > 4000) {
    messageText = messageText.slice(0, 3960) + '\n\n...(qisqartirildi)';
  }

  if (isDryRun) {
    console.log('\n--- XABAR MATNI (DRY RUN) ---');
    console.log(messageText);
    console.log('-----------------------------\n');
    return;
  }

  // 5. Telegramga yuborish
  console.log(`Telegram botga yuborilmoqda (Chat ID: ${tgChatId})...`);
  const tgUrl = `https://api.telegram.org/bot${tgToken}/sendMessage`;
  const tgRes = await fetch(tgUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: tgChatId,
      text: messageText,
      parse_mode: 'HTML'
    })
  });

  let tgResult = null;
  try {
    tgResult = await tgRes.json();
  } catch (parseErr) {
    throw new Error(`Telegram HTTP ${tgRes.status}: invalid JSON response`);
  }
  if (tgRes.ok && tgResult && tgResult.ok) {
    console.log('✅ Kunlik hisobot Telegramga muvaffaqiyatli yuborildi!');
    try {
      const patchRes = await fetch(BASE_FIRESTORE_URL + "/settings/main?updateMask.fieldPaths=lastAutoSummaryDate", {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            lastAutoSummaryDate: { stringValue: todayStr }
          }
        })
      });
      if (!patchRes.ok) throw new Error(`HTTP ${patchRes.status}`);
      console.log("📌 Firestore sozlamalariga yozildi: lastAutoSummaryDate = " + todayStr);
    } catch(saveErr) {
      console.warn('lastAutoSummaryDate ni saqlashda xatolik:', saveErr.message);
    }
  } else {
    console.error('❌ Telegram xatosi:', tgResult);
    process.exit(1);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    isConsignmentPayment,
    getItemProfit,
    getDebtRepaymentsOnDate,
    calculateDailyReportMetrics,
    getTashkentReportDate,
    getTashkentReportDisplayDate,
    getTashkentDateString,
    parseFirestoreDoc,
    parseFirestoreValue,
    main
  };
}

if (require.main === module) {
  main().catch(err => {
    console.error('❌ Xatolik yuz berdi:', err);
    process.exit(1);
  });
}

