const firebaseConfig = {
  apiKey: "AIzaSyBpa1Bfj4L8q1itRh1BjHgyzIyIi-rzmSk",
  authDomain: "dostavka-b53d8.firebaseapp.com",
  projectId: "dostavka-b53d8",
  storageBucket: "dostavka-b53d8.firebasestorage.app",
  messagingSenderId: "1029089462422",
  appId: "1:1029089462422:web:937317b437139f31771ab7"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

if (typeof db.enablePersistence === 'function') {
  db.enablePersistence({ synchronizeTabs: true }).catch(err => {
    if (err.code === 'failed-precondition') {
      console.warn("Agent persistence failed: multiple tabs open");
    } else if (err.code === 'unimplemented') {
      console.warn("Agent persistence not supported by browser");
    }
  });
}

let allAgents = [];
let myOrders = [];
try {
  const cachedOrders = JSON.parse(localStorage.getItem('teegu_cached_agent_orders') || 'null');
  if (Array.isArray(cachedOrders) && cachedOrders.length) myOrders = cachedOrders;
} catch (e) {}

const DEFAULT_PRODUCTS = [
  {id:'funchoza', name:'Фунчоза', nameUz:'Funchoza', price:25000, emoji:'🍜', unit:'kg'},
  {id:'morkovcha',name:'Морковча', nameUz:'Sabzi', price:25000, emoji:'🥕', unit:'kg'},
  {id:'sologurc', name:'Сол огурцы', nameUz:'Tuzlangan bodring', price:20000, emoji:'🥒', unit:'kg'},
  {id:'kapusta', name:'Сладкая капуста', nameUz:'Shirin karam', price:20000, emoji:'🥬', unit:'kg'},
  {id:'kuksi', name:'Кукси', nameUz:'Kuksi', price:35000, emoji:'🍝', unit:'шт'},
];
let PRODUCTS = DEFAULT_PRODUCTS;
try {
  const cachedProds = JSON.parse(localStorage.getItem('teegu_cached_products') || 'null');
  if (Array.isArray(cachedProds) && cachedProds.length) PRODUCTS = cachedProds;
} catch (e) {}

let CLIENTS = [];
try {
  const cachedClients = JSON.parse(localStorage.getItem('teegu_cached_clients_list') || 'null');
  if (Array.isArray(cachedClients) && cachedClients.length) CLIENTS = cachedClients;
} catch (e) {}
let cart = {};

let currentLat = null;
let currentLng = null;
let agentMapInstance = null;
let SETTINGS = {};
let AGENT_RULES = [];
try {
  const _cachedRules = JSON.parse(localStorage.getItem('teegu_business_rules') || 'null');
  if (Array.isArray(_cachedRules)) AGENT_RULES = _cachedRules;
} catch (e) {}
let UNPAID_ORDERS = [];

let loggedAgentName = localStorage.getItem('agentAuth') || null;
let agentUnsubs = [];
let agentOrdersUnsub = null;
let isAgentOrderSubmitting = false;
let agentLastClientId = null;
let agentMapInitializing = false;
let pendingAgentLat = null;
let pendingAgentLng = null;
let agentAppliedThemeVarKeys = new Set();
let agentToastTimer = null;

function isAgentCreditPayment(p) {
  return ['консигнация', 'qarz', 'nasiya', 'долг'].includes(String(p || '').trim().toLowerCase());
}

function escapeAttr(str) {
  return escapeHTML(str);
}

function getAgentOrdersCacheKey() {
  return loggedAgentName ? `teegu_cached_agent_orders_${loggedAgentName}` : 'teegu_cached_agent_orders';
}

function stopListeners() {
  agentUnsubs.forEach(fn => { try { if (typeof fn === 'function') fn(); } catch (e) {} });
  agentUnsubs = [];
  agentOrdersUnsub = null;
}

function populateAgentClientDatalist() {
  const list = document.getElementById('clientList');
  if (!list) return;
  list.innerHTML = (CLIENTS || []).map(c => `<option value="${escapeAttr((c.name || '') + (c.phone ? ' — ' + c.phone : ''))}"></option>`).join('');
}

db.collection('settings').doc('main').onSnapshot(snap => {
  if (snap.exists) {
    SETTINGS = snap.data();
    if (Array.isArray(SETTINGS.businessRules)) {
      AGENT_RULES = SETTINGS.businessRules;
      try { localStorage.setItem('teegu_business_rules', JSON.stringify(AGENT_RULES)); } catch (e) {}
      try { renderProducts(); } catch (e) {}
    }
    if (SETTINGS.uiConfig && typeof applySharedUiConfig === 'function') {
      applySharedUiConfig(SETTINGS.uiConfig, 'agent');
    }
  }
});

db.collection('agents').onSnapshot(snap => {
  allAgents = snap.docs.map(d => d.data());
  const select = document.getElementById('agentSelect');
  if(select) {
    select.innerHTML = '<option value="">-- Tanlang --</option>' + allAgents.map(a => `<option value="${escapeAttr(a.name||'')}">${escapeHTML(a.name||'')}</option>`).join('');
  }
}, err => {
  alert("Firebase xatosi: " + err.message + "\nIltimos, Firebase Rules'da agents uchun ruxsat borligini tekshiring.");
});

function getTodayDateString() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function initAgentDateInput() {
  const el = document.getElementById('agentOrderDate');
  if (el && !el.value) {
    el.value = getTodayDateString();
  }
}

function init() {
  initAgentDateInput();
  if (loggedAgentName) {
    showMainScreen();
    startListeners();
  } else {
    showLoginScreen();
  }
}

function showLoginScreen() {
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('mainScreen').style.display = 'none';
}

function showMainScreen() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('mainScreen').style.display = 'block';
  document.getElementById('agentNameDisplay').innerText = loggedAgentName;
  initAgentDateInput();
}

function login() {
  const name = document.getElementById('agentSelect').value;
  const pin = document.getElementById('agentPin').value;
  
  if(!name || !pin) {
    showToast('Agent va PIN kodni kiriting', 'error');
    return;
  }
  
  const agent = allAgents.find(a => a.name === name);
  if(agent && String(agent.pin) === String(pin)) {
    loggedAgentName = name;
    localStorage.setItem('agentAuth', name);
    showToast('Tizimga kirdingiz', 'success');
    showMainScreen();
    startListeners();
  } else {
    showToast("Noto'g'ri PIN kod", 'error');
  }
}

function logout() {
  stopListeners();
  localStorage.removeItem('agentAuth');
  localStorage.removeItem('teegu_cached_agent_orders');
  loggedAgentName = null;
  myOrders = [];
  UNPAID_ORDERS = [];
  cart = {};
  currentLat = null;
  currentLng = null;
  pendingAgentLat = null;
  pendingAgentLng = null;
  agentLastClientId = null;
  const pinEl = document.getElementById('agentPin');
  if (pinEl) pinEl.value = '';
  const clEl = document.getElementById('orderClient');
  if (clEl) clEl.value = '';
  const addrEl = document.getElementById('orderAddress');
  if (addrEl) addrEl.value = '';
  const noteEl = document.getElementById('orderNote');
  if (noteEl) noteEl.value = '';
  const dispEl = document.getElementById('coordDisplay');
  if (dispEl) dispEl.style.display = 'none';
  const histEl = document.getElementById('historyList');
  if (histEl) histEl.innerHTML = '';
  try { switchTab('new'); } catch (e) {}
  showLoginScreen();
}

function startListeners() {
  if(!loggedAgentName) return;
  stopListeners();

  // Pre-render ONLY this agent's cached state (prevents cross-agent history leak)
  try {
    const cachedAgentOrders = JSON.parse(localStorage.getItem(getAgentOrdersCacheKey()) || 'null');
    if (Array.isArray(cachedAgentOrders) && cachedAgentOrders.length) {
      myOrders = cachedAgentOrders;
      renderHistory();
    }
  } catch (e) {}
  try { populateAgentClientDatalist(); } catch (e) {}
  try { renderProducts(); } catch (e) {}
  
  // Listen for products
  agentUnsubs.push(db.collection('products').onSnapshot(snap => {
    if (!snap.empty) {
      PRODUCTS = snap.docs.map(d => {
        const data = d.data();
        if (!data.id) data.id = d.id;
        return data;
      }).filter(Boolean).sort((a,b) => (a.order ?? 999) - (b.order ?? 999));
      try {
        localStorage.setItem('teegu_cached_products', JSON.stringify(PRODUCTS));
      } catch (e) {}
    }
    renderProducts();
  }, err => {
    console.warn("Agent products listener error (using cached):", err.message);
    renderProducts();
  }));
  
  // Listen for clients
  agentUnsubs.push(db.collection('clients').onSnapshot(snap => {
    CLIENTS = snap.docs.map(d => {
      const data = d.data();
      if (!data.id) data.id = d.id;
      return data;
    });
    try {
      localStorage.setItem('teegu_cached_clients_list', JSON.stringify(CLIENTS));
    } catch (e) {}
    populateAgentClientDatalist();
  }, err => {
    console.warn("Agent clients listener error (using cached):", err.message);
    populateAgentClientDatalist();
  }));
  
  // Listen for agent's recent orders
  agentOrdersUnsub = db.collection('orders')
    .where('agent', '==', loggedAgentName)
    .onSnapshot(snap => {
      myOrders = snap.docs.map(d => d.data());
      myOrders.sort((a,b) => new Date(b.date || 0) - new Date(a.date || 0) || (Number(b.id) || 0) - (Number(a.id) || 0));
      try {
        localStorage.setItem(getAgentOrdersCacheKey(), JSON.stringify(myOrders));
        localStorage.setItem('teegu_cached_agent_orders', JSON.stringify(myOrders));
      } catch (e) {}
      renderHistory();
    }, err => {
      console.warn("Orders listener error (using cached):", err.message);
      try {
        const cached = JSON.parse(localStorage.getItem(getAgentOrdersCacheKey()) || 'null');
        if (Array.isArray(cached) && cached.length) {
          myOrders = cached;
          renderHistory();
        }
      } catch (e) {}
    });
  agentUnsubs.push(agentOrdersUnsub);

  // Track unpaid credit orders for dynamic business rule enforcement
  agentUnsubs.push(db.collection('orders')
    .where('debtPaid', '==', false)
    .onSnapshot(snap => {
      UNPAID_ORDERS = snap.docs.map(d => d.data());
    }, () => {}));
}

function switchTab(tab) {
  document.getElementById('tab-new').classList.remove('active');
  document.getElementById('tab-history').classList.remove('active');
  
  document.getElementById('view-new').style.display = 'none';
  document.getElementById('view-history').style.display = 'none';
  
  document.getElementById('tab-'+tab).classList.add('active');
  document.getElementById('view-'+tab).style.display = 'block';
}


function onClientSelectChange() {
  const clientInput = document.getElementById('orderClient').value.trim();
  const found = CLIENTS.find(c => {
    const s = c.name + (c.phone ? ' — ' + c.phone : '');
    return s === clientInput || c.name === clientInput;
  });
  const nextId = found ? String(found.id) : null;
  if (nextId !== agentLastClientId) {
    agentLastClientId = nextId;
    const addrEl = document.getElementById('orderAddress');
    const dispEl = document.getElementById('coordDisplay');
    const valEl = document.getElementById('coordVal');
    if (found) {
      if (addrEl) addrEl.value = found.address || '';
      const fLat = parseFloat(found.lat);
      const fLng = parseFloat(found.lng);
      if (Number.isFinite(fLat) && Number.isFinite(fLng)) {
        currentLat = fLat;
        currentLng = fLng;
        if (dispEl) dispEl.style.display = 'block';
        if (valEl) valEl.innerText = currentLat.toFixed(5) + ', ' + currentLng.toFixed(5);
      } else {
        currentLat = null;
        currentLng = null;
        if (dispEl) dispEl.style.display = 'none';
      }
    } else {
      if (addrEl) addrEl.value = '';
      currentLat = null;
      currentLng = null;
      if (dispEl) dispEl.style.display = 'none';
    }
  }
  renderProducts();
}

function getProductPrice(p) {
  const clientInput = document.getElementById('orderClient')?.value.trim();
  if (clientInput) {
    const found = CLIENTS.find(c => {
      const s = c.name + (c.phone ? ' — ' + c.phone : '');
      return s === clientInput || c.name === clientInput;
    });
    const cp = found && found.customPrices ? found.customPrices[p.id] : undefined;
    if (cp !== undefined && cp !== null && cp !== '' && !isNaN(Number(cp))) {
      return Number(cp);
    }
  }
  return p.price || 0;
}

function renderProducts() {
  const container = document.getElementById('productsList');
  if(!PRODUCTS.length) {
    container.innerHTML = 'Yuklanmoqda...';
    return;
  }
  
  container.innerHTML = PRODUCTS.map(p => {
    const qty = cart[p.id] || 0;
    const price = getProductPrice(p);
    const pName = p.nameUz || p.name || 'Mahsulot';
    const hasStock = p.stock !== undefined && p.stock !== null && p.stock !== '' && !isNaN(Number(p.stock));
    const stockVal = hasStock ? Math.round(Number(p.stock) * 100) / 100 : null;
    const minSt = getAgentProductMinStock(p);
    const pUnitEsc = escapeHTML(p.unit || 'kg');
    const stockBadge = hasStock
      ? `<span style="display:inline-block;margin-left:6px;padding:2px 7px;border-radius:8px;font-size:10px;font-weight:700;background:${stockVal <= minSt ? 'rgba(247,90,90,.16)' : 'rgba(45,212,160,.14)'};color:${stockVal <= minSt ? '#f75a5a' : '#2dd4a0'}">${stockVal <= 0 ? 'Tugagan (0 ' + pUnitEsc + ')' : 'Sklad: ' + stockVal + ' ' + pUnitEsc}</span>`
      : '';
    const pIdAttr = escapeAttr(String(p.id));
    return `
      <div class="product-row">
        <div style="flex:1; min-width:0;">
          <div style="font-weight:700; font-size:14px; overflow-wrap:anywhere;">${p.emoji || '🥗'} ${escapeHTML(pName)}${stockBadge}</div>
          <div style="font-size:12px; color:var(--text2)">${Number(price).toLocaleString('ru-RU')} so'm / ${pUnitEsc}</div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
          <button class="qty-btn" data-pid="${pIdAttr}" onclick="updateQty(this.dataset.pid, -1)">-</button>
          <div style="font-weight:800; font-size:15px; min-width:24px; text-align:center;">${qty}</div>
          <button class="qty-btn" data-pid="${pIdAttr}" onclick="updateQty(this.dataset.pid, 1)">+</button>
        </div>
      </div>
    `;
  }).join('');
  
  calcTotal();
}

function updateQty(id, sign) {
  const key = String(id);
  const p = PRODUCTS.find(x => String(x.id) === key);
  const storeKey = p ? p.id : id;
  if (!cart[storeKey]) cart[storeKey] = 0;

  let step = 0.5;
  if (p && p.step && !isNaN(Number(p.step)) && Number(p.step) > 0) {
    step = Number(p.step);
  } else if (p && (p.unit === 'sht' || p.unit === 'dona' || p.unit === 'ta' || p.unit === 'шт')) {
    step = 1;
  }

  let next = Math.round((Number(cart[storeKey]) + sign * step) * 100) / 100;
  if (next < 0) next = 0;

  if (sign > 0 && p && p.stock !== undefined && p.stock !== null && p.stock !== '' && !isNaN(Number(p.stock))) {
    const avail = Math.max(0, Number(p.stock));
    if (avail <= 0) {
      showToast(`${p.nameUz || p.name}: sklad tugagan!`, 'error');
      return;
    }
    if (next > avail) {
      next = avail;
      showToast(`${p.nameUz || p.name}: maksimal qoldiq ${avail} ${p.unit || 'kg'}`, 'error');
    }
  }

  cart[storeKey] = next;
  renderProducts();
}

function calcTotal() {
  let total = 0;
  PRODUCTS.forEach(p => {
    if(cart[p.id]) total += cart[p.id] * getProductPrice(p);
  });
  document.getElementById('orderTotalSum').innerText = Math.round(total).toLocaleString('ru-RU');
}

function submitOrder() {
  if (isAgentOrderSubmitting) return;
  const clientInput = document.getElementById('orderClient').value.trim();
  const address = document.getElementById('orderAddress').value.trim();
  const payment = document.getElementById('orderPayment').value;
  const note = document.getElementById('orderNote').value.trim();
  
  if(!clientInput) {
    showToast('Mijozni kiriting yoki tanlang', 'error');
    return;
  }
  
  const items = [];
  let total = 0;
  PRODUCTS.forEach(p => {
    if(cart[p.id] > 0) {
      const price = getProductPrice(p);
      items.push({
        id: p.id,
        name: p.name || '',
        nameUz: p.nameUz || p.name || '',
        emoji: p.emoji || '🥗',
        qty: Number(cart[p.id]),
        price: Number(price) || 0,
        unit: p.unit || 'kg'
      });
      total += Number(cart[p.id]) * (Number(price) || 0);
    }
  });
  
  if(items.length === 0) {
    showToast("Hech qanday mahsulot tanlanmadi", 'error');
    return;
  }
  
  // Parse client name and phone
  let cName = clientInput;
  let cPhone = '';
  
  if(clientInput.includes(' — ')) {
    const parts = clientInput.split(' — ');
    cName = parts[0];
    cPhone = parts[1];
  } else {
    // try to extract phone if any
    const m = clientInput.match(/[\d\+\s\-\(\)]{9,}/);
    if(m) {
      cPhone = m[0].trim();
      cName = clientInput.replace(cPhone, '').trim();
    }
  }
  
  if (!cName) cName = cPhone || clientInput;
  // Find existing client to reuse their ID, or create new ID
  let finalClientId = Date.now();
  const existingClient = CLIENTS.find(c => {
    const displayStr = c.name + (c.phone ? ' — ' + c.phone : '');
    return displayStr === clientInput || (c.name === cName && c.phone === cPhone) || c.name === cName;
  });
  
  if (existingClient && existingClient.id !== undefined && existingClient.id !== null) {
    finalClientId = existingClient.id;
  }
  const finalPhone = cPhone || (existingClient && existingClient.phone) || '';
  const finalAddress = address || (existingClient && existingClient.address) || '';

  const ruleCheck = evaluateAgentOrderRules({
    clientId: existingClient ? existingClient.id : finalClientId,
    clientName: cName,
    items,
    payment,
    rules: AGENT_RULES,
    orders: UNPAID_ORDERS.length ? UNPAID_ORDERS : myOrders
  });
  if (ruleCheck.blocked) {
    showToast('🚫 ' + ruleCheck.errors[0], 'error');
    return;
  }

  const orderId = Date.now();
  const isDebt = isAgentCreditPayment(payment);

  let orderDateIso = new Date().toISOString();
  const dateInputEl = document.getElementById('agentOrderDate');
  const selectedDateVal = dateInputEl ? dateInputEl.value : '';
  if (selectedDateVal && /^\d{4}-\d{2}-\d{2}$/.test(selectedDateVal)) {
    const now = new Date();
    const [yr, mo, da] = selectedDateVal.split('-').map(Number);
    const targetDate = new Date(yr, mo - 1, da, now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
    orderDateIso = targetDate.toISOString();
  }

  const orderData = {
    id: orderId,
    date: orderDateIso,
    client: cName,
    clientId: finalClientId,
    phone: finalPhone,
    address: finalAddress,
    lat: (currentLat && Number.isFinite(currentLat)) ? currentLat : (existingClient?.lat || null),
    lng: (currentLng && Number.isFinite(currentLng)) ? currentLng : (existingClient?.lng || null),
    items: items,
    total: total,
    payment: payment,
    note: note,
    status: 'new',
    type: 'Dostavka',
    agent: loggedAgentName,
    sent: false,
    delivered: false,
    sentSheets: false,
    courier: '',
    partialPaid: 0,
    debtPaid: !isDebt,
    stockDeducted: true
  };

  isAgentOrderSubmitting = true;
  const submitBtn = document.getElementById('agentSubmitBtn');
  if (submitBtn) submitBtn.disabled = true;

  const batch = db.batch();
  const tgToken = SETTINGS.tgToken || atob('ODc5NjU4ODA3MTpBQUc4Wl9SOGhQOUVTWlpfM0x4VWFrRDhQQ1hqNUM1WlA2WQ==');
  const tgChatId = SETTINGS.tgChatId || '483325961';
  const stockChanges = [];
  items.forEach(i => {
    const p = PRODUCTS.find(x => String(x.id) === String(i.id));
    if (p && p.stock !== undefined && p.stock !== null && p.stock !== '' && !isNaN(Number(p.stock))) {
      const oldVal = Number(p.stock);
      const newVal = Math.round((oldVal - Number(i.qty)) * 100) / 100;
      const prodRef = db.collection('products').doc(String(p.id));
      const incVal = (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue && firebase.firestore.FieldValue.increment)
        ? firebase.firestore.FieldValue.increment(-i.qty)
        : newVal;
      batch.set(prodRef, { stock: incVal }, { merge: true });
      p.stock = newVal;
      stockChanges.push({ p, oldVal, newVal, minSt: getAgentProductMinStock(p) });
    }
  });
  batch.set(db.collection('orders').doc(String(orderId)), orderData);

  const cIdStr = String(orderData.clientId);
  if (!existingClient) {
    const clientUpdate = {
      id: finalClientId,
      name: cName,
      phone: finalPhone,
      address: finalAddress,
      type: 'кафе'
    };
    if (currentLat && currentLng) { clientUpdate.lat = currentLat; clientUpdate.lng = currentLng; }
    batch.set(db.collection('clients').doc(cIdStr), clientUpdate, { merge: true });
  } else {
    const clientPatch = {};
    if (cPhone) clientPatch.phone = cPhone;
    if (address) clientPatch.address = address;
    if (currentLat && currentLng) { clientPatch.lat = currentLat; clientPatch.lng = currentLng; }
    if (Object.keys(clientPatch).length > 0) {
      batch.set(db.collection('clients').doc(cIdStr), clientPatch, { merge: true });
    }
  }

  let batchFailed = false;
  const sendPostCommitAlerts = () => {
    if (batchFailed) return;
    stockChanges.forEach(({ p, newVal, minSt }) => {
      if (newVal <= minSt && tgToken && tgChatId) {
        const warning = `⚠️ Diqqat! ${p.nameUz || p.name} zaxirasi kam qoldi (Agent buyurtmasi)! Qoldiq: ${newVal} ${p.unit||'kg'}`;
        fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: tgChatId, text: warning })
        }).catch(() => {});
      }
    });
    sendToTelegram(orderData).then(ok => {
      if (ok) {
        db.collection('orders').doc(String(orderId)).update({ sent: true }).catch(() => {});
      }
    });
    if (ruleCheck.largeOrderAlertKg && tgToken && tgChatId) {
      const bigMsg = `🚨 KATTA BUYURTMA (Agent: ${loggedAgentName}, ${ruleCheck.largeOrderAlertKg} kg)!\n👤 Mijoz: ${cName}`;
      fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: tgChatId, text: bigMsg })
      }).catch(() => {});
    }
  };

  try {
    batch.commit()
      .then(sendPostCommitAlerts)
      .catch(err => {
        batchFailed = true;
        stockChanges.forEach(({ p, oldVal }) => { p.stock = oldVal; });
        renderProducts();
        showToast("Xatolik: " + err.message, 'error');
      });

    showToast("Buyurtma yuborildi!", 'success');
    try {
      if(document.getElementById('orderClient')) document.getElementById('orderClient').value = '';
      if(document.getElementById('orderAddress')) document.getElementById('orderAddress').value = '';
      if(document.getElementById('orderNote')) document.getElementById('orderNote').value = '';
      if(document.getElementById('orderPayment')) document.getElementById('orderPayment').value = 'Naqd';
      if(document.getElementById('agentOrderDate')) document.getElementById('agentOrderDate').value = getTodayDateString();
      if(document.getElementById('coordDisplay')) document.getElementById('coordDisplay').style.display = 'none';
    } catch(e) {}
    currentLat = null;
    currentLng = null;
    pendingAgentLat = null;
    pendingAgentLng = null;
    agentLastClientId = null;
    Object.keys(cart).forEach(k => delete cart[k]);
    cart = {};
    renderProducts();
    switchTab('history');
  } finally {
    isAgentOrderSubmitting = false;
    if (submitBtn) submitBtn.disabled = false;
  }
}

function renderHistory() {
  const container = document.getElementById('historyList');
  if(!myOrders.length) {
    container.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text2)">Sizda hozircha buyurtmalar yo'q</div>`;
    return;
  }
  
  container.innerHTML = myOrders.map(o => {
    const d = new Date(o.date);
    const dateStr = isNaN(d.getTime()) ? '—' : (d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'}));
    
    let statusText = '⏳ Yangi';
    let statusColor = 'var(--text2)';
    
    if (o.status === 'done' || o.delivered) { statusText = '✅ Yetkazildi'; statusColor = 'var(--green)'; }
    else if (o.status === 'delivering') { statusText = '🛵 Yuborildi'; statusColor = 'var(--accent)'; }
    else if (o.status === 'preparing' || o.status === 'accepted') { statusText = '🧑‍🍳 Tayyorlanmoqda'; statusColor = '#3b82f6'; }
    else if (o.status === 'cancelled') { statusText = '❌ Bekor qilindi'; statusColor = 'var(--danger)'; }
    
    const itemsArr = Array.isArray(o.items) ? o.items : [];
    return `
      <div class="order-card">
        <div class="order-header">
          <div class="order-id">#${escapeHTML(String(o.id || '').slice(-4))}</div>
          <div class="order-date">${dateStr}</div>
        </div>
        <div class="order-client">${escapeHTML(o.client || 'Mijoz')}</div>
        <div style="font-size:13px; color:var(--text2); margin-bottom:8px;">${itemsArr.map(i => escapeHTML(`${i.qty || 0}${i.unit || 'kg'} ${i.nameUz || i.name || ''}`)).join(', ')}</div>
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div style="font-weight:900; font-size:16px;">${(Number(o.total) || 0).toLocaleString('ru-RU')} so'm</div>
          <div style="font-weight:700; font-size:13px; color:${statusColor}">${statusText}</div>
        </div>
      </div>
    `;
  }).join('');
}

function showToast(msg, type='info') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.className = 'toast ' + type + ' show';
  if (agentToastTimer) clearTimeout(agentToastTimer);
  agentToastTimer = setTimeout(() => { t.className = 'toast ' + type; }, 3000);
}

// TELEGRAM LOGIC

function escapeHTML(str) {
  if (str === undefined || str === null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

async function sendToTelegram(order) {
  const tgToken = SETTINGS.tgToken || '8796588071:AAG8Z_R8hP9ESZZ_3LxUakD8PCXj5C5ZP6Y';
  const tgChatId = SETTINGS.tgChatId || '483325961';
  if(!tgToken || !tgChatId) return false;
  
  const pi = {'Naqd': '💵', 'Karta': '💳', 'Qarz': '📒'};
  const d = new Date(order.date);
  const ds = d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'});
  let l = [`🆕 <b>Yangi buyurtma (Agent)</b>`, ``, `👤 <b>${escapeHTML(order.client)}</b>`];
  if(order.phone) l.push(`📞 ${escapeHTML(order.phone)}`);
  if(order.agent) l.push(`👨‍💼 Agent: <b>${escapeHTML(order.agent)}</b>`);
  l.push(``, `🛒 <b>Buyurtma:</b>`);
  order.items.forEach((i, n) => {
    l.push(`  ${n+1}. ${i.emoji||''} ${escapeHTML(i.name)} - <b>${i.qty}${escapeHTML(i.unit||'kg')}</b> (${Math.round(i.qty*i.price).toLocaleString('ru-RU')} so'm)`);
  });
  l.push(``, `💰 <b>Jami: ${Math.round(order.total).toLocaleString('ru-RU')} so'm</b>`, `${pi[order.payment]||'💳'} ${escapeHTML(order.payment)}`);
  if(order.note) l.push(`📝 ${escapeHTML(order.note)}`);
  if(order.address) l.push(`📍 ${escapeHTML(order.address)}`);
  l.push(``, `🕒 ${ds}`);
  
  try {
    const r = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({chat_id: tgChatId, text: l.join('\n'), parse_mode: 'HTML'})
    });
    return (await r.json()).ok;
  } catch(e) {
    return false;
  }
}

// MAP LOGIC
function openAgentMap() {
  document.getElementById('agentMapModal').style.display = 'flex';
  
  if(!agentMapInstance && !agentMapInitializing && window.ymaps) {
    agentMapInitializing = true;
    ymaps.ready(() => {
      agentMapInitializing = false;
      const center = (currentLat && currentLng) ? [currentLat, currentLng] : (pendingAgentLat && pendingAgentLng ? [pendingAgentLat, pendingAgentLng] : [41.2995, 69.2401]);
      agentMapInstance = new ymaps.Map("agentYandexMap", {
        center: center,
        zoom: 14,
        controls: ['zoomControl']
      });
    });
  } else if (!window.ymaps) {
    showToast("Xarita yuklanmadi (internetni tekshiring)", 'error');
  } else if (agentMapInstance) {
    try {
      if (agentMapInstance.container && typeof agentMapInstance.container.fitToViewport === 'function') {
        setTimeout(() => { try { agentMapInstance.container.fitToViewport(); } catch (e) {} }, 60);
      }
    } catch (e) {}
    if (currentLat && currentLng) agentMapInstance.setCenter([currentLat, currentLng]);
  }
}

function closeAgentMap() {
  document.getElementById('agentMapModal').style.display = 'none';
}

function saveAgentMap() {
  if (agentMapInstance) {
    const center = agentMapInstance.getCenter();
    currentLat = center[0];
    currentLng = center[1];
  } else if (pendingAgentLat !== null && pendingAgentLng !== null) {
    currentLat = pendingAgentLat;
    currentLng = pendingAgentLng;
  }
  if (currentLat !== null && currentLng !== null) {
    const dispEl = document.getElementById('coordDisplay');
    const valEl = document.getElementById('coordVal');
    if (dispEl) dispEl.style.display = 'block';
    if (valEl) valEl.innerText = currentLat.toFixed(5) + ', ' + currentLng.toFixed(5);
    showToast("Joylashuv saqlandi!", 'success');
  }
  closeAgentMap();
}

function getMyLocation() {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    showToast("🔒 GPS uchun HTTPS ulanish talab qilinadi.", 'error');
    return;
  }
  if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
    showToast("Qurilmangiz joylashuv aniqlashni qo'llab-quvvatlamaydi", 'error');
    return;
  }
  showToast("Joylashuv aniqlanmoqda...", 'info');
  const onSuccess = position => {
    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    pendingAgentLat = lat;
    pendingAgentLng = lng;
    if (agentMapInstance) {
      agentMapInstance.setCenter([lat, lng], 16);
    }
    showToast("Joylashuv topildi", 'success');
  };
  const onFinalError = err => {
    if (err && err.code === 1) {
      showToast("📍 Joylashuvga ruxsat berilmagan. Brauzer yoki telefon sozlamalaridan GPS ruxsatini yoqing.", 'error');
    } else {
      showToast("Joylashuvni aniqlab bo'lmadi. GPS yoniqligiga ishonch hosil qiling.", 'error');
    }
  };
  navigator.geolocation.getCurrentPosition(
    onSuccess,
    err => {
      if (err && (err.code === 2 || err.code === 3)) {
        navigator.geolocation.getCurrentPosition(
          onSuccess,
          onFinalError,
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 }
        );
      } else {
        onFinalError(err);
      }
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
  );
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  const __onAgentViewportChange = () => {
    try {
      if (agentMapInstance && agentMapInstance.container && typeof agentMapInstance.container.fitToViewport === 'function') {
        agentMapInstance.container.fitToViewport();
      }
    } catch (e) {}
  };
  window.addEventListener('resize', __onAgentViewportChange);
  window.addEventListener('orientationchange', __onAgentViewportChange);
}

function applySharedUiConfig(cfg, appName) {
  if (!cfg || typeof cfg !== 'object') return;
  try { localStorage.setItem('teegu_ui_config', JSON.stringify(cfg)); } catch (e) {}
  const cssLines = [];
  const rootRules = [];
  const nextThemeVars = cfg.themeVars || {};
  if (typeof document !== 'undefined' && document.documentElement && document.documentElement.style && typeof document.documentElement.style.removeProperty === 'function') {
    agentAppliedThemeVarKeys.forEach(oldKey => {
      if (!(oldKey in nextThemeVars)) {
        document.documentElement.style.removeProperty(oldKey);
        agentAppliedThemeVarKeys.delete(oldKey);
      }
    });
  }
  Object.entries(nextThemeVars).forEach(([k, v]) => {
    if (/^--[a-zA-Z0-9-]+$/.test(k) && v) {
      rootRules.push(`${k}: ${v} !important;`);
      agentAppliedThemeVarKeys.add(k);
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement.style && typeof document.documentElement.style.setProperty === 'function') {
        document.documentElement.style.setProperty(k, v);
      }
    }
  });
  if (cfg.layout && cfg.layout.radius) {
    rootRules.push(`--r: ${cfg.layout.radius} !important; --r2: ${cfg.layout.radius} !important;`);
  }
  if (rootRules.length) cssLines.push(`:root { ${rootRules.join(' ')} }`);
  if (cfg.layout && cfg.layout.fontScale) {
    cssLines.push(`body { font-size: ${Math.round(14 * cfg.layout.fontScale)}px !important; }`);
  }
  Object.entries(cfg.styles || {}).forEach(([sel, entry]) => {
    if (!entry) return;
    const sc = entry.scope || 'admin';
    if (sc !== 'all' && sc !== appName) return;
    const decls = Object.entries(entry.props || entry)
      .filter(([pk, pv]) => pk !== 'scope' && pv !== undefined && pv !== '')
      .map(([pk, pv]) => `${pk}: ${pv} !important;`);
    if (decls.length) cssLines.push(`${sel} { ${decls.join(' ')} }`);
  });
  Object.entries(cfg.visibility || {}).forEach(([sel, vis]) => {
    if (vis === false && sel && !/[<>{};]/.test(sel)) cssLines.push(`${sel} { display: none !important; }`);
  });
  if (typeof document !== 'undefined') {
    let styleEl = document.getElementById('teeguAiCustomStyles');
    if (!styleEl && document.head && typeof document.createElement === 'function') {
      styleEl = document.createElement('style');
      styleEl.id = 'teeguAiCustomStyles';
      if (typeof document.head.appendChild === 'function') document.head.appendChild(styleEl);
    }
    if (styleEl) styleEl.textContent = cssLines.join('\n');
    Object.entries(cfg.renames || {}).forEach(([sel, entry]) => {
      const val = typeof entry === 'string' ? entry : (entry && entry.text);
      const sc = typeof entry === 'object' && entry ? (entry.scope || 'admin') : 'admin';
      if (val && (sc === 'all' || sc === appName)) {
        try { const el = document.querySelector(sel); if (el) el.textContent = val; } catch (e) {}
      }
    });
  }
}

function getAgentProductMinStock(p) {
  if (Array.isArray(AGENT_RULES)) {
    const sp = AGENT_RULES.find(r => r && r.enabled && r.type === 'warehouse_low_alert_kg' && p && String(r.productId) === String(p.id));
    if (sp && !isNaN(Number(sp.thresholdKg))) return Math.max(0, Number(sp.thresholdKg));
    const gl = AGENT_RULES.find(r => r && r.enabled && r.type === 'warehouse_low_alert_kg' && (!r.productId || r.productId === 'all'));
    if (gl && !isNaN(Number(gl.thresholdKg))) return Math.max(0, Number(gl.thresholdKg));
  }
  return (p && p.minStock !== undefined && p.minStock !== null && p.minStock !== '' && !isNaN(Number(p.minStock))) ? Number(p.minStock) : 5;
}

function evaluateAgentOrderRules(opts = {}) {
  const { clientId, clientName, items = [], payment = '', rules = AGENT_RULES, orders = [] } = opts;
  const activeRules = (Array.isArray(rules) ? rules : []).filter(r => r && r.enabled);
  const errors = [];
  let largeOrderAlertKg = null;
  const isCredit = isAgentCreditPayment(payment);
  const totalQty = items.reduce((s, i) => s + (Number(i.qty) || 0), 0);
  const totalKg = items.filter(i => !i.unit || !['шт', 'sht', 'dona', 'ta'].includes(String(i.unit).toLowerCase()))
    .reduce((s, i) => s + (Number(i.qty) || 0), 0) || totalQty;

  let unpaidTotal = 0;
  let oldestUnpaidDays = 0;
  const now = Date.now();
  (orders || []).forEach(o => {
    if (!o || o.status === 'cancelled' || o.debtPaid) return;
    if (String(o.clientId) !== String(clientId)) return;
    if (!isAgentCreditPayment(o.payment)) return;
    const rem = Math.max(0, (Number(o.total) || 0) - (Number(o.partialPaid) || 0));
    if (rem > 0) {
      unpaidTotal += rem;
      const dAge = Math.floor((now - new Date(o.date).getTime()) / 86400000);
      if (dAge > oldestUnpaidDays) oldestUnpaidDays = dAge;
    }
  });

  activeRules.forEach(rule => {
    if (rule.type === 'block_debt_above' && isCredit && Number(rule.limit) > 0 && unpaidTotal > Number(rule.limit)) {
      errors.push(`Qoida: ${clientName || 'Mijoz'} qarzi (${Math.round(unpaidTotal).toLocaleString('ru-RU')} so'm) ${Math.round(Number(rule.limit)).toLocaleString('ru-RU')} limitidan oshgan — qarzga berilmaydi!`);
    } else if (rule.type === 'max_order_debt_days' && isCredit && Number(rule.maxDays) > 0 && unpaidTotal > 0 && oldestUnpaidDays >= Number(rule.maxDays)) {
      errors.push(`Qoida: ${oldestUnpaidDays} kunlik to'lanmagan qarz bor (limit ${rule.maxDays} kun)!`);
    } else if (rule.type === 'min_order_kg' && Number(rule.minKg) > 0 && totalKg > 0 && totalKg < Number(rule.minKg)) {
      errors.push(`Qoida: eng kam buyurtma ${rule.minKg} kg (hozir ${Math.round(totalKg * 10) / 10} kg)!`);
    } else if (rule.type === 'large_order_alert_kg' && Number(rule.thresholdKg) > 0 && totalKg >= Number(rule.thresholdKg)) {
      largeOrderAlertKg = Math.round(totalKg * 10) / 10;
    }
  });

  return { blocked: errors.length > 0, errors, largeOrderAlertKg };
}

try {
  const cachedUi = JSON.parse(localStorage.getItem('teegu_ui_config') || 'null');
  if (cachedUi) applySharedUiConfig(cachedUi, 'agent');
} catch (e) {}

init();
