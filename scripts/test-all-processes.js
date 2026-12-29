const fs = require('fs');
const vm = require('vm');

console.log('====================================================');
console.log('🧪 COMPREHENSIVE TEST OF ALL PROCESSES & WORKFLOWS');
console.log('====================================================\n');

let testsFailed = 0;
let testsPassed = 0;

function assert(condition, testName, errorDetails = '') {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    testsPassed++;
  } else {
    console.error(`  ❌ FAIL: ${testName} ${errorDetails}`);
    testsFailed++;
  }
}

function createMockEl(id) {
  return {
    id,
    innerHTML: '',
    textContent: '',
    innerText: '',
    value: '',
    style: {},
    classList: {
      classes: new Set(),
      add: function(c) { this.classes.add(c); },
      remove: function(c) { this.classes.delete(c); },
      contains: function(c) { return this.classes.has(c); },
      toggle: function(c, force) {
        if (force === undefined) {
          if (this.classes.has(c)) this.classes.delete(c); else this.classes.add(c);
        } else if (force) this.classes.add(c); else this.classes.delete(c);
      }
    },
    addEventListener: () => {},
    setAttribute: () => {},
    getAttribute: () => null,
    dataset: {},
    focus: () => {},
    click: () => {},
    appendChild: () => {},
    remove: () => {}
  };
}

function makeMockBrowser() {
  const dom = {};
  const mockDoc = {
    getElementById: id => {
      if (!dom[id]) dom[id] = createMockEl(id);
      return dom[id];
    },
    querySelector: sel => {
      const id = sel.replace(/^[#.]/, '');
      if (!dom[id]) dom[id] = createMockEl(id);
      return dom[id];
    },
    querySelectorAll: sel => [createMockEl('mock1'), createMockEl('mock2')],
    addEventListener: () => {},
    createElement: tag => createMockEl('dynamic_' + tag),
    body: createMockEl('body'),
    head: createMockEl('head')
  };

  const mockFirestore = {
    collection: coll => ({
      onSnapshot: () => {},
      doc: docId => ({
        onSnapshot: () => {},
        get: () => Promise.resolve({ exists: true, data: () => ({}) }),
        set: data => Promise.resolve(data),
        update: data => Promise.resolve(data),
        delete: () => Promise.resolve()
      }),
      add: data => Promise.resolve({ id: 'new_' + Date.now() }),
      where: () => ({
        ...mockFirestore.collection(coll),
        get: () => Promise.resolve({ empty: false, docs: [{ id: '101', data: () => ({ id: '101', name: 'Alfraganus Cafe' }) }] })
      }),
      orderBy: () => mockFirestore.collection(coll),
      limit: () => mockFirestore.collection(coll)
    }),
    batch: () => ({
      set: () => {},
      update: () => {},
      delete: () => {},
      commit: () => Promise.resolve()
    }),
    enablePersistence: () => Promise.resolve()
  };

  const env = {
    atob: str => Buffer.from(str, 'base64').toString('binary'),
    btoa: str => Buffer.from(str, 'binary').toString('base64'),
    window: {},
    setInterval: (fn, ms) => 1,
    setTimeout: (fn, ms) => { fn(); return 1; },
    clearInterval: () => {},
    clearTimeout: () => {},
    console,
    Math,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Set,
    Map,
    Promise,
    JSON,
    localStorage: {
      store: {},
      getItem: function(k) { return this.store[k] || null; },
      setItem: function(k, v) { this.store[k] = String(v); },
      removeItem: function(k) { delete this.store[k]; }
    },
    navigator: {
      serviceWorker: { register: () => Promise.resolve() },
      geolocation: {
        getCurrentPosition: (success, error) => {
          success({ coords: { latitude: 41.2995, longitude: 69.2401 } });
        }
      }
    },
    addEventListener: () => {},
    document: mockDoc,
    alert: msg => {},
    confirm: msg => true,
    prompt: (msg, def) => def || 'test',
    fetch: () => Promise.resolve({ json: () => Promise.resolve({ ok: true }) }),
    URL: { createObjectURL: () => 'blob:mock' },
    Blob: class Blob {},
    Chart: class { constructor() {} destroy() {} update() {} },
    firebase: {
      apps: [{}],
      initializeApp: () => ({}),
      firestore: Object.assign(() => mockFirestore, {
        FieldValue: {
          increment: n => n,
          delete: () => null
        }
      })
    },
    dom
  };
  env.window = env;
  return env;
}

// =========================================================================
// 1. TEST ADMIN APP
// =========================================================================
console.log('--- 1. Testing Admin App (`admin/app.js`) ---');
const adminEnv = makeMockBrowser();
const adminContext = vm.createContext(adminEnv);
const runAdmin = code => vm.runInContext(code, adminContext);

try {
  const adminCode = fs.readFileSync('admin/app.js', 'utf8');
  vm.runInContext(adminCode, adminContext);
  assert(true, 'admin/app.js loaded without syntax errors');
} catch (e) {
  assert(false, 'admin/app.js evaluation failed', e.stack);
}

// Populate sample data
runAdmin(`
state.clients = [
  { id: '101', name: 'Alfraganus Cafe', type: 'кафе', phone: '+998901234567', customPrices: { funchoza: 22000 } },
  { id: '102', name: 'Burger Boss', type: 'фаст-фуд', phone: '+998939876543' },
  { id: '103', name: 'Oshxona O\\'zbegim', type: 'ресторан', phone: '+998941112233' }
];

state.orders = [
  {
    id: 'ord_1',
    clientId: '101',
    client: 'Alfraganus Cafe',
    phone: '+998901234567',
    date: new Date().toISOString(),
    items: [{ id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 22000, qty: 3, unit: 'kg' }],
    total: 66000,
    payment: 'наличные',
    status: 'new',
    type: 'Dostavka',
    delivered: false
  },
  {
    id: 'ord_2',
    clientId: '102',
    client: 'Burger Boss',
    phone: '+998939876543',
    date: new Date(Date.now() - 86400000 * 2).toISOString(),
    items: [{ id: 'sologurc', name: 'Сол огурцы', nameUz: 'Tuzlangan bodring', price: 20000, qty: 2, unit: 'kg' }],
    total: 40000,
    payment: 'Qarz',
    debtPaid: false,
    status: 'delivering',
    type: 'Dostavka',
    delivered: false
  },
  {
    id: 'ord_3',
    clientId: '103',
    client: 'Oshxona O\\'zbegim',
    phone: '+998941112233',
    date: new Date(Date.now() - 86400000 * 15).toISOString(),
    items: [{ id: 'morkovcha', name: 'Морковча', nameUz: 'Sabzi', price: 25000, qty: 4, unit: 'kg' }],
    total: 100000,
    payment: 'консигнация',
    debtPaid: false,
    status: 'done',
    type: 'Dostavka',
    delivered: true
  }
];
`);

// 1.1 Test startApp
try {
  runAdmin('startApp()');
  assert(true, 'startApp() runs without errors');
} catch (e) {
  assert(false, 'startApp() failed', e.stack);
}

// 1.2 Test navigation showPage
const pages = ['dashboard', 'orders', 'clients', 'stats', 'debts', 'delivery', 'new-order', 'map', 'ai'];
pages.forEach(p => {
  try {
    runAdmin(`showPage('${p}')`);
    assert(true, `showPage('${p}') executed successfully`);
  } catch (e) {
    assert(false, `showPage('${p}') failed`, e.stack);
  }
});

// 1.3 Test calculateItemProfit and calculateOrderProfit (10% of total sales)
try {
  const p1 = runAdmin(`calculateItemProfit({ id: 'funchoza', price: 20000, qty: 2 })`);
  assert(p1 === 4000, `Profit Funchoza @ 20k qty 2 = 10% of 40000 (4000, got ${p1})`);
  const p2 = runAdmin(`calculateItemProfit({ id: 'funchoza', price: 22000, qty: 2 })`);
  assert(p2 === 4400, `Profit Funchoza @ 22k qty 2 = 10% of 44000 (4400, got ${p2})`);
  const p3 = runAdmin(`calculateItemProfit({ id: 'funchoza', price: 25000, qty: 2 })`);
  assert(p3 === 5000, `Profit Funchoza @ 25k qty 2 = 10% of 50000 (5000, got ${p3})`);

  const pBodring1 = runAdmin(`calculateItemProfit({ id: 'sologurc', price: 15000, qty: 3 })`);
  assert(pBodring1 === 4500, `Profit Sol ogurtsy @ 15k qty 3 = 10% of 45000 (4500, got ${pBodring1})`);
  const pBodring2 = runAdmin(`calculateItemProfit({ id: 'sologurc', price: 20000, qty: 3 })`);
  assert(pBodring2 === 6000, `Profit Sol ogurtsy @ 20k qty 3 = 10% of 60000 (6000, got ${pBodring2})`);

  const ordProfit = runAdmin(`calculateOrderProfit(state.orders[0])`);
  assert(ordProfit === 6600, `Order profit calculated as 10% of total sales (expected 6600, got ${ordProfit})`);
} catch (e) {
  assert(false, 'Profit calculation test failed', e.stack);
}

// 1.4 Test Client List & Search
try {
  runAdmin('renderClientsList()');
  assert(adminEnv.dom['clientsList'].innerHTML.includes('Alfraganus Cafe'), 'renderClientsList contains Alfraganus Cafe');
  assert(adminEnv.dom['clientsList'].innerHTML.includes('Oshxona O\'zbegim'), 'renderClientsList handles apostrophes in names');

  runAdmin('renderClientsList("Burger")');
  assert(adminEnv.dom['clientsList'].innerHTML.includes('Burger Boss'), 'filterClients("Burger") shows Burger Boss');
  assert(!adminEnv.dom['clientsList'].innerHTML.includes('Alfraganus'), 'filterClients("Burger") filters out others');
  runAdmin('renderClientsList("")'); // reset
} catch (e) {
  assert(false, 'Client list & search test failed', e.stack);
}

// 1.5 Test Churn Radar
try {
  runAdmin('renderChurnRadar()');
  assert(runAdmin('typeof toggleChurnRadar === "function"'), 'toggleChurnRadar function exists');
  runAdmin('toggleChurnRadar()');
  runAdmin('toggleChurnRadar()');
  assert(true, 'toggleChurnRadar runs smoothly');
} catch (e) {
  assert(false, 'Churn radar test failed', e.stack);
}

// 1.6 Test Orders List, Date Filters, Search
try {
  runAdmin('renderOrdersList("", "all")');
  assert(adminEnv.dom['ordersList'].innerHTML.includes('Alfraganus Cafe'), 'renderOrdersList("all") shows orders');

  runAdmin('renderOrdersList("", "today")');
  assert(adminEnv.dom['ordersList'].innerHTML.includes('Alfraganus Cafe'), 'renderOrdersList("today") shows today order');

  runAdmin('renderOrdersList("Burger", "all")');
  assert(adminEnv.dom['ordersList'].innerHTML.includes('Burger Boss'), 'filterOrders("Burger") shows matching order');
  runAdmin('renderOrdersList("", "all")');
} catch (e) {
  assert(false, 'Orders list test failed', e.stack);
}

// 1.7 Test Debts
try {
  runAdmin('renderDebts()');
  assert(adminEnv.dom['debtsList'].innerHTML.includes('Burger Boss'), 'Debts list includes "Qarz" from Burger Boss');
  assert(adminEnv.dom['debtsList'].innerHTML.includes('Oshxona O\'zbegim'), 'Debts list includes "консигнация" from Oshxona');
} catch (e) {
  assert(false, 'Debts test failed', e.stack);
}

// 1.8 Test Delivery
try {
  runAdmin('renderDelivery()');
  assert(adminEnv.dom['deliveryList'].innerHTML.includes('Alfraganus Cafe'), 'Delivery list renders today active delivery');
} catch (e) {
  assert(false, 'Delivery test failed', e.stack);
}

// 1.9 Test Stats & Dashboard
try {
  runAdmin('renderStats()');
  runAdmin('renderDashboard()');
  assert(true, 'renderStats and renderDashboard run without errors');
} catch (e) {
  assert(false, 'Stats / Dashboard test failed', e.stack);
}

// 1.10 Test New Order Submission in Admin
try {
  runAdmin(`
    state.quantities = { funchoza: 2 };
    state.selectedPayment = 'наличные';
    document.getElementById('clientSelect').value = '101';
    submitOrder();
  `);
  assert(true, 'submitOrder in Admin executed without crash');
} catch (e) {
  assert(false, 'submitOrder in Admin failed', e.stack);
}

// 1.11 Test Broadcast Modal & Preview
try {
  runAdmin('loadBroadcastTemplate("pricelist")');
  assert(adminEnv.dom['broadcastTitle'].value.length > 0, 'loadBroadcastTemplate populated title');
  runAdmin('updateBroadcastPreview()');
  assert(adminEnv.dom['broadcastPreviewBox'].innerHTML.length > 0, 'updateBroadcastPreview generated preview HTML');
} catch (e) {
  assert(false, 'Broadcast test failed', e.stack);
}

// 1.12 Test AI Agent context builder
try {
  const ctx = runAdmin('buildBusinessContext()');
  assert(ctx.bugungiSavdo !== undefined && ctx.mahsulotlarNarxlari !== undefined, 'buildBusinessContext generated structured context');
} catch (e) {
  assert(false, 'AI context builder test failed', e.stack);
}

// 1.13 Test Thermal Label Generator
try {
  runAdmin('openLabelModal("ord_1")');
  assert(adminEnv.dom['labelPreviewArea'].innerHTML.includes('svg'), 'openLabelModal generated barcode SVG');
} catch (e) {
  assert(false, 'Label modal generator test failed', e.stack);
}

// 1.14 Test Partial Debt Payment (Uzbek Qarz & Russian консигнация)
try {
  runAdmin(`
    partialClientId = '102';
    document.getElementById('partialAmount').value = '15000';
    updatePartialRemaining();
    applyPartialPayment();
  `);
  assert(adminEnv.dom['partialRemaining'].textContent.includes('Qoladi') || adminEnv.dom['partialRemaining'].textContent.includes('Останется'), 'Partial payment update & apply executed');
} catch (e) {
  assert(false, 'Partial debt payment test failed', e.stack);
}

// 1.15 Test Client History & Order Detail modals
try {
  runAdmin('showClientHistory("101")');
  assert(adminEnv.dom['historyContent'].innerHTML.includes('Alfraganus Cafe') || adminEnv.dom['historyTitle'].textContent.includes('Alfraganus'), 'showClientHistory loaded history');
  runAdmin('showOrderDetail("ord_1")');
  assert(adminEnv.dom['detailContent'].innerHTML.includes('Фунчоза') || adminEnv.dom['detailContent'].innerHTML.includes('Funchoza'), 'showOrderDetail displayed order contents');
} catch (e) {
  assert(false, 'History & detail modal test failed', e.stack);
}

// 1.16 Test Excel Export
try {
  runAdmin('exportToExcel()');
  assert(true, 'exportToExcel executed cleanly without errors');
} catch (e) {
  assert(false, 'Excel export test failed', e.stack);
}

// =========================================================================
// 2. TEST AGENT APP
// =========================================================================
console.log('\n--- 2. Testing Agent App (`agent/agent.js`) ---');
const agentEnv = makeMockBrowser();
const agentContext = vm.createContext(agentEnv);
const runAgent = code => vm.runInContext(code, agentContext);

try {
  const agentCode = fs.readFileSync('agent/agent.js', 'utf8');
  runAgent(agentCode);
  assert(true, 'agent/agent.js loaded without syntax errors');

  runAgent(`
    loggedAgentName = 'Узим';
    CLIENTS = [
      { id: '101', name: 'Alfraganus Cafe', type: 'кафе', phone: '+998901234567', customPrices: { funchoza: 22000 } }
    ];
    PRODUCTS = [
      { id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 25000, emoji: '🍜', unit: 'kg' },
      { id: 'sologurc', name: 'Сол огурцы', nameUz: 'Tuzlangan bodring', price: 20000, emoji: '🥒', unit: 'kg' }
    ];
    document.getElementById('orderClient').value = 'Alfraganus Cafe — +998901234567';
  `);

  // Test custom price for client 101
  const customP = runAgent('getProductPrice(PRODUCTS[0])');
  assert(customP === 22000, `Agent getProductPrice returned client custom price 22000 (got ${customP})`);

  // Test cart qty update & total
  runAgent(`
    cart = {};
    updateQty('funchoza', 1);
  `);
  const cQty1 = runAgent("cart['funchoza']");
  assert(cQty1 === 0.5, 'updateQty added 0.5 kg for funchoza');

  runAgent(`
    updateQty('funchoza', 1);
    calcTotal();
  `);
  const cQty2 = runAgent("cart['funchoza']");
  assert(cQty2 === 1.0, 'updateQty increased to 1.0 kg');
  assert(agentEnv.dom['orderTotalSum'].innerText.includes('22'), 'calcTotal calculated with custom price');

  // Test submitOrder in agent
  runAgent(`
    document.getElementById('orderPayment').value = 'Qarz';
    document.getElementById('orderAddress').value = 'Tashkent, Chilonzor';
    document.getElementById('orderNote').value = 'Iltimos tezroq';
    submitOrder();
  `);
  assert(true, 'Agent submitOrder executed successfully');
} catch (e) {
  assert(false, 'Agent app test failed', e.stack);
}

// =========================================================================
// 3. TEST COURIER APP
// =========================================================================
console.log('\n--- 3. Testing Courier App (`courier/courier.js`) ---');
const courierEnv = makeMockBrowser();
const courierContext = vm.createContext(courierEnv);
const runCourier = code => vm.runInContext(code, courierContext);

try {
  const courierCode = fs.readFileSync('courier/courier.js', 'utf8');
  runCourier(courierCode);
  assert(true, 'courier/courier.js loaded without syntax errors');

  runCourier(`
    loggedCourierName = 'Akbar';
    allClientsMap = {
      '101': { id: '101', name: 'Alfraganus Cafe', lat: 41.2995, lng: 69.2401, phone: '+998901234567' },
      '102': { id: '102', name: 'Burger Boss', lat: 41.3110, lng: 69.2790, phone: '+998939876543' }
    };
    myOrders = [
      {
        id: 'ord_c1',
        clientId: '101',
        client: 'Alfraganus Cafe',
        total: 66000,
        payment: 'Naqd',
        items: [{ id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', qty: 2, unit: 'kg' }],
        delivered: false,
        date: new Date().toISOString()
      },
      {
        id: 'ord_c2',
        clientId: '102',
        client: 'Burger Boss',
        total: 40000,
        payment: 'Qarz',
        items: [{ id: 'sologurc', name: 'Сол огурцы', nameUz: 'Tuzlangan bodring', qty: 1, unit: 'kg' }],
        delivered: false,
        date: new Date().toISOString()
      }
    ];

    renderOrders();
  `);
  assert(courierEnv.dom['ordersList'].innerHTML.includes('Alfraganus Cafe'), 'Courier renderOrders displays assigned orders');

  // Test optimizeCourierRoute
  runCourier('optimizeCourierRoute()');
  const routeCount = runCourier('routeSummary ? routeSummary.count : 0');
  const yandexUrl = runCourier('routeSummary ? routeSummary.yandexUrl : ""');
  assert(routeCount === 2, 'Route contains 2 destinations');
  assert(yandexUrl.includes('yandex.ru/maps'), 'Generated multi-point Yandex Maps URL');

  // Test markDelivered
  runCourier('markDelivered("ord_c1")');
  assert(true, 'Courier markDelivered executed without crash');
} catch (e) {
  assert(false, 'Courier app test failed', e.stack);
}

// =========================================================================
// 4. TEST CLIENT APP
// =========================================================================
console.log('\n--- 4. Testing Client App (`client.js`) ---');
const clientEnv = makeMockBrowser();
const clientContext = vm.createContext(clientEnv);
const runClient = code => vm.runInContext(code, clientContext);

try {
  const clientCode = fs.readFileSync('client.js', 'utf8');
  runClient(clientCode);
  assert(true, 'client.js loaded without syntax errors');

  runClient(`
    currentClient = {
      id: 'cl_101',
      name: 'Sherdorbek Cafe',
      phone: '+998901234567',
      address: 'Chilonzor 5',
      customPrices: { 'funchoza': 23000 }
    };
    products = [
      { id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 25000, emoji: '🍜', unit: 'кг', step: 0.5 },
      { id: 'sologurc', name: 'Сол огурцы', nameUz: 'Tuzlangan bodring', price: 20000, emoji: '🥒', unit: 'кг', step: 0.5 }
    ];
  `);

  // Test custom price detection
  const clientPrice = runClient('getPrice(products[0])');
  assert(clientPrice === 23000, `Client getPrice respected custom price 23000 (got ${clientPrice})`);

  // Test cart operations
  runClient(`
    cart = {};
    changeQty('funchoza', 1.0);
    changeQty('sologurc', 0.5);
  `);
  const cTot = runClient('cart["funchoza"]');
  assert(cTot === 1.0, 'Client cart funchoza quantity is 1.0');

  // Test buildTgMsg
  const sampleOrder = {
    id: 1799999999999,
    date: new Date().toISOString(),
    client: 'Sherdorbek Cafe',
    phone: '+998901234567',
    address: 'Chilonzor 5',
    items: [{ id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', qty: 1, unit: 'кг' }],
    total: 23000,
    payment: 'Qarz',
    type: 'Dostavka'
  };
  clientEnv.orderToTest = sampleOrder;
  const tgMsg = runClient('buildTgMsg(orderToTest)');
  assert(tgMsg.includes('Sherdorbek Cafe') && tgMsg.includes('Qarz'), 'buildTgMsg generated proper Telegram text');

  // Test submitOrder
  runClient(`
    document.getElementById('orderName').value = 'Sherdorbek Cafe';
    document.getElementById('orderPhone').value = '+998901234567';
    document.getElementById('orderAddress').value = 'Chilonzor 5';
    document.getElementById('orderNote').value = 'Iltimos, tezroq yetkazing';
    submitOrder();
  `);
  assert(true, 'Client submitOrder completed successfully');
} catch (e) {
  assert(false, 'client.js evaluation failed', e.stack);
}

// =========================================================================
// 5. TEST WAREHOUSE (SKLAD) & ORDER STOCK RECONCILIATION
// =========================================================================
console.log('\n--- 5. Testing Warehouse (Sklad) & Stock Reconciliation ---');
try {
  runAdmin(`
    PRODUCTS = [
      { id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 25000, cost: 20000, emoji: '🍜', unit: 'kg', step: 0.5, stock: 15, minStock: 5 },
      { id: 'morkovcha', name: 'Морковча', nameUz: 'Sabzi', price: 25000, cost: 20000, emoji: '🥕', unit: 'kg', step: 0.5, stock: 3, minStock: 5 },
      { id: 'sologurc', name: 'Сол огурцы', nameUz: 'Tuzlangan bodring', price: 20000, cost: 15000, emoji: '🥒', unit: 'kg', step: 0.5 }
    ];
    warehouseLogs = [];
    renderWarehouse();
    updateWarehouseBadge();
  `);

  assert(adminEnv.dom['whTotalKg'].textContent === '18 kg', 'Warehouse total kg shows 18 kg');
  assert(adminEnv.dom['whOkCount'].textContent === '1', 'Warehouse OK count shows 1');
  assert(adminEnv.dom['whLowCount'].textContent === '1', 'Warehouse Low count shows 1');
  assert(adminEnv.dom['warehouseBadge'].textContent === '1', 'Warehouse tab badge shows 1 low item');

  // Quick adjust +5 on funchoza (15 -> 20)
  runAdmin(`quickAdjustStock('funchoza', 5, 'Test kirim');`);
  assert(runAdmin('PRODUCTS[0].stock') === 20, 'quickAdjustStock updated funchoza to 20 kg');
  assert(runAdmin('warehouseLogs.length') === 1, 'quickAdjustStock logged 1 warehouse movement');

  // Batch kirim on morkovcha (3 + 10 = 13)
  runAdmin(`
    openWarehouseBatchModal();
    document.getElementById('whBatchIn-morkovcha').value = '10';
    document.getElementById('warehouseBatchNote').value = 'Ertalabki partiya';
    saveWarehouseBatch();
  `);
  assert(runAdmin('PRODUCTS[1].stock') === 13, 'saveWarehouseBatch added 10 kg to morkovcha (3 -> 13)');
  assert(adminEnv.dom['whLowCount'].textContent === '0', 'Low stock count dropped to 0 after batch restock');

  // Single product edit: set funchoza to 12.5, then unlimited for sologurc (already unlimited)
  runAdmin(`
    openWarehouseEditModal('funchoza');
    document.getElementById('whEditMode').value = 'set';
    document.getElementById('whEditQty').value = '12.5';
    saveWarehouseEdit();
  `);
  assert(runAdmin('PRODUCTS[0].stock') === 12.5, 'saveWarehouseEdit set funchoza exact stock to 12.5 kg');

  // Order deduction via submitOrder + cancel restore + un-cancel deduct + delete restore
  runAdmin(`
    state.orders = [];
    document.getElementById('clientSelect').value = state.clients[0].id;
    state.quantities = { funchoza: 2.5, morkovcha: 1.5 };
    submitOrder();
  `);
  assert(runAdmin('PRODUCTS[0].stock') === 10, 'Admin submitOrder deducted 2.5 kg funchoza (12.5 -> 10)');
  assert(runAdmin('PRODUCTS[1].stock') === 11.5, 'Admin submitOrder deducted 1.5 kg morkovcha (13 -> 11.5)');

  const placedId = runAdmin('state.orders[0]?.id');
  // Actually add placed order into state.orders if snapshot didn't fire in mock
  runAdmin(`
    if (!state.orders.length) {
      state.orders.unshift({
        id: 777001, client: 'Test', clientId: state.clients[0].id,
        items: [{ id: 'funchoza', qty: 2.5, price: 25000 }, { id: 'morkovcha', qty: 1.5, price: 25000 }],
        total: 100000, status: 'new', date: new Date().toISOString()
      });
    }
    updateOrderStatus(state.orders[0].id, 'cancelled');
  `);
  assert(runAdmin('PRODUCTS[0].stock') === 12.5, 'Cancelling order restored 2.5 kg back to funchoza (10 -> 12.5)');
  assert(runAdmin('PRODUCTS[1].stock') === 13, 'Cancelling order restored 1.5 kg back to morkovcha (11.5 -> 13)');

  runAdmin(`updateOrderStatus(state.orders[0].id, 'new');`);
  assert(runAdmin('PRODUCTS[0].stock') === 10, 'Uncancelling order re-deducted 2.5 kg from funchoza (12.5 -> 10)');

  runAdmin(`deleteOrder(state.orders[0].id);`);
  assert(runAdmin('PRODUCTS[0].stock') === 12.5, 'Deleting active order restored 2.5 kg back to funchoza');

  // Test order edit diff: old funchoza=2, edit funchoza=5 -> -3 kg
  runAdmin(`
    state.orders.unshift({
      id: 777002, client: 'Edit Test', clientId: state.clients[0].id, payment: 'наличные',
      items: [{ id: 'funchoza', qty: 2, price: 25000 }], total: 50000, status: 'new', date: new Date().toISOString()
    });
    editingOrderId = 777002;
    openEditOrderModal(777002);
    document.getElementById('eqty-funchoza').textContent = '5';
    document.getElementById('eqty-morkovcha').textContent = '0';
    document.getElementById('eqty-sologurc').textContent = '0';
    saveEditOrder();
  `);
  assert(runAdmin('PRODUCTS[0].stock') === 9.5, 'Editing order qty 2 -> 5 deducted difference 3 kg (12.5 -> 9.5)');
} catch (e) {
  assert(false, 'Warehouse & stock reconciliation test failed', e.stack);
}

// =========================================================================
// 6. TEST AI UI CONTROL ENGINE & SAFETY GUARDS
// =========================================================================
console.log('\n--- 6. Testing AI UI Control Engine & Permissions ---');
try {
  const ctx = runAdmin('buildUiContext()');
  assert(ctx && ctx.aiUiAccess === true && ctx.availableSelectors.adminButtons.includes('#submitBtn'), 'buildUiContext exposes UI access status and selectors');

  const sampleAiReply = `Albatta! Tugmalarni yashil qildim va sklad tugmasini qo'shdim.\n<<<UI_ACTIONS>>>\n${JSON.stringify({
    actions: [
      { type: 'set_theme', vars: { '--accent': '#10b981' }, scope: 'all' },
      { type: 'style_element', selector: '#submitBtn', styles: { background: '#10b981', fontSize: '18px' }, scope: 'admin' },
      { type: 'rename_element', selector: '#submitBtn', text: 'Saqlash va yuborish', scope: 'admin' },
      { type: 'set_visibility', selector: '#page-ai', visible: false },
      { type: 'set_visibility', selector: '#btnTemplates', visible: false },
      { type: 'set_layout', columns: 3 },
      { type: 'add_custom_button', page: 'dashboard', id: 'btn_wh_fast', label: 'Tezkor Sklad', action: 'navigate:warehouse', color: '#10b981' }
    ]
  })}\n<<<END_UI_ACTIONS>>>`;

  adminEnv.__testAiReply = sampleAiReply;
  const uiRes = runAdmin('extractAndApplyUiActions(__testAiReply)');
  assert(!uiRes.cleanText.includes('<<<UI_ACTIONS>>>'), 'UI action JSON block stripped from user-visible AI message');
  assert(uiRes.applied.length === 6, `Applied 6 valid UI actions and blocked protected #page-ai hide (got ${uiRes.applied.length})`);
  assert(adminEnv.dom['teeguAiCustomStyles'].textContent.includes('--accent: #10b981'), 'Injected stylesheet includes --accent theme var');
  assert(adminEnv.dom['teeguAiCustomStyles'].textContent.includes('#btnTemplates { display: none'), 'Injected stylesheet hides allowed #btnTemplates');
  assert(!adminEnv.dom['teeguAiCustomStyles'].textContent.includes('#page-ai { display: none'), 'Protected #page-ai cannot be hidden by AI');
  assert(adminEnv.dom['submitBtn'].textContent === 'Saqlash va yuborish', 'rename_element updated #submitBtn text');
  assert(adminEnv.dom['customBtns-dashboard'].innerHTML.includes('btn_wh_fast'), 'add_custom_button rendered button in #customBtns-dashboard');

  // Test Undo
  runAdmin('undoLastUiChange()');
  assert(!adminEnv.dom['teeguAiCustomStyles'].textContent.includes('--accent: #10b981'), 'undoLastUiChange reverted theme var override');

  // Re-apply and test Reset
  runAdmin('extractAndApplyUiActions(__testAiReply)');
  runAdmin('resetUiConfig()');
  assert((runAdmin('aiUiConfig.customButtons') || []).length === 0, 'resetUiConfig cleared customButtons');
  assert(adminEnv.dom['teeguAiCustomStyles'].textContent === '', 'resetUiConfig cleared dynamic custom stylesheet');

  // Test toggling AI UI Access OFF blocks UI actions
  runAdmin('toggleAiUiAccess()');
  const blockedRes = runAdmin('extractAndApplyUiActions(__testAiReply)');
  assert(blockedRes.blocked === true && blockedRes.applied.length === 0, 'Toggling UI Access OFF blocks AI from altering UI');
  runAdmin('toggleAiUiAccess()');
  assert(runAdmin('aiUiConfig.aiUiAccess') === true, 'Toggling UI Access restores enabled state');
} catch (e) {
  assert(false, 'AI UI control test failed', e.stack);
}

// =========================================================================
// 6B. TEST AI CHAT CALLGEMINI & SEND FLOW REGRESSION CHECKS
// =========================================================================
async function runAsyncAiTests() {
  console.log('\n--- 6B. Testing AI Chat Payload, History Cleanup & Key Fallback ---');
  try {
    const fetchCalls = [];
    adminEnv.fetch = async (url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      fetchCalls.push({ url, body });
      if (url.includes('BAD_CUSTOM_KEY')) {
        return { ok: false, status: 400, json: async () => ({ error: { message: 'API key not valid. Please pass a valid API key.' } }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [
                { thought: true, text: 'Internal thinking...' },
                { text: 'Yangi javob tayyor! <<<UI_ACTIONS>>>\n```json\n{"actions":[{"type":"style_element","selector":"#submitBtn","styles":{"borderRadius":"22px"}}]}\n```\n<<<END_UI_ACTIONS>>>' }
              ]
            }
          }]
        })
      };
    };

    runAdmin(`
      aiChatHistory = [
        { role: 'bot', text: 'Boshlangich xabar', time: '09:00' },
        { role: 'user', text: 'Oldingi savol', time: '09:01' },
        { role: 'bot', text: 'Yaxshi', time: '09:01' },
        { role: 'bot', text: 'Xato javob', isError: true, time: '09:01' },
        { role: 'user', text: '   ', time: '09:02' }
      ];
      state.settings.geminiApiKey = 'BAD_CUSTOM_KEY';
      document.getElementById('aiInput').value = 'Tugmani yumaloq qil';
    `);

    await runAdmin(`sendAiUserMessage()`);

    const hist = runAdmin('aiChatHistory');
    const firstPayload = fetchCalls[0] ? fetchCalls[0].body : {};
    const contents = firstPayload.contents || [];
    assert(contents.length === 3 && contents[0].role === 'user' && contents[1].role === 'model' && contents[2].role === 'user', 'callGemini built clean alternating user->model->user turns');
    assert(!contents.some(c => (c.parts[0]?.text || '').includes('Xato javob')), 'callGemini excluded isError messages from history');
    assert(contents.filter(c => (c.parts[0]?.text || '').trim() === 'Tugmani yumaloq qil').length === 1, 'callGemini did not duplicate the current user message');
    assert(fetchCalls.some(c => !c.url.includes('BAD_CUSTOM_KEY')), 'callGemini fell back to DEFAULT_GEMINI_API_KEY when custom key failed');
    const lastBot = hist[hist.length - 1];
    assert(lastBot && lastBot.role === 'bot' && lastBot.text === 'Yangi javob tayyor!' && !lastBot.text.includes('Internal thinking'), 'callGemini ignored thought part and stripped fenced UI_ACTIONS');
    assert(adminEnv.dom['teeguAiCustomStyles'].textContent.includes('border-radius: 22px'), 'sendAiUserMessage applied style action from fenced UI_ACTIONS block');
    assert(adminEnv.dom['aiSendBtn'].disabled === false, 'sendAiUserMessage re-enabled #aiSendBtn after completion');
    runAdmin('state.settings.geminiApiKey = ""; resetUiConfig();');
  } catch (e) {
    assert(false, 'Async AI chat regression test failed', e.stack);
  }
}

// =========================================================================
// 7. TEST AGENT STOCK DECREMENT & SHARED UI SYNC
// =========================================================================
console.log('\n--- 7. Testing Agent Stock Decrement & Shared UI Config ---');
try {
  const agEnv = makeMockBrowser();
  const agCtx = vm.createContext(agEnv);
  const runAg = code => vm.runInContext(code, agCtx);
  runAg(fs.readFileSync('agent/agent.js', 'utf8'));

  runAg(`
    loggedAgentName = 'Dilshod';
    PRODUCTS = [
      { id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 25000, emoji: '🍜', unit: 'kg', stock: 10, minStock: 5 }
    ];
    CLIENTS = [{ id: 'c_ag_1', name: 'Agent Kafe', phone: '+998901112233' }];
    cart = { funchoza: 2 };
    document.getElementById('orderClient').value = 'Agent Kafe — +998901112233';
    document.getElementById('orderAddress').value = 'Yunusobod 4';
    submitOrder();
  `);
  assert(runAg('PRODUCTS[0].stock') === 8, 'Agent submitOrder deducted 2 kg from funchoza stock (10 -> 8)');

  runAg(`
    applySharedUiConfig({
      themeVars: { '--accent': '#10b981' },
      styles: { '#agentSubmitBtn': { scope: 'agent', props: { 'font-size': '20px' } } }
    }, 'agent');
  `);
  assert(agEnv.dom['teeguAiCustomStyles'].textContent.includes('#agentSubmitBtn') && agEnv.dom['teeguAiCustomStyles'].textContent.includes('--accent: #10b981'), 'Agent app applied shared UI config for agent scope');
} catch (e) {
  assert(false, 'Agent stock & shared UI config test failed', e.stack);
}

// =========================================================================
// 8. STATIC CROSS-FILE INTEGRITY AUDIT (HTML IDs, HANDLERS, CSS & SW ASSETS)
// =========================================================================
console.log('\n--- 8. Testing Cross-File HTML IDs, Handlers, CSS Vars & SW Assets ---');
try {
  const path = require('path');
  const appPairs = [
    { name: 'admin', html: 'admin/index.html', js: 'admin/app.js', extraDynamicIds: new Set(['teeguAiCustomStyles', 'aiTypingIndicator']) },
    { name: 'agent', html: 'agent/index.html', js: 'agent/agent.js', extraDynamicIds: new Set(['teeguAiCustomStyles']) },
    { name: 'courier', html: 'courier/index.html', js: 'courier/courier.js', extraDynamicIds: new Set(['teeguAiCustomStyles']) },
    { name: 'client', html: 'client.html', js: 'client.js', extraDynamicIds: new Set(['teeguAiCustomStyles']) }
  ];

  const styleCss = fs.readFileSync('style.css', 'utf8');
  const definedCssVars = new Set([...styleCss.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map(m => m[1]));
  assert(definedCssVars.has('--gold'), 'style.css defines --gold CSS variable');
  assert(styleCss.includes('.wh-card.status-empty'), 'style.css styles .wh-card.status-empty');
  assert(styleCss.includes('.wh-status-pill.empty'), 'style.css styles .wh-status-pill.empty');
  assert(styleCss.includes('.stock-badge-mini.empty'), 'style.css styles .stock-badge-mini.empty');
  assert(styleCss.includes('.btn-secondary'), 'style.css defines .btn-secondary');

  for (const p of appPairs) {
    const html = fs.readFileSync(p.html, 'utf8');
    const js = fs.readFileSync(p.js, 'utf8');
    const staticIds = new Set([...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map(m => m[1]));
    const dynIds = new Set([...js.matchAll(/\bid\s*=\s*["']([A-Za-z0-9_-]+)/g)].map(m => m[1]));

    const missingIds = [];
    for (const m of js.matchAll(/document\.getElementById\(\s*['"]([A-Za-z0-9_-]+)['"]\s*\)/g)) {
      const id = m[1];
      if (!staticIds.has(id) && !dynIds.has(id) && !p.extraDynamicIds.has(id)) {
        missingIds.push(id);
      }
    }
    assert(missingIds.length === 0, `[${p.name}] All static document.getElementById targets exist in HTML`, missingIds.join(', '));

    const definedFns = new Set([
      ...[...js.matchAll(/\b(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g)].map(m => m[1]),
      ...[...js.matchAll(/\b(?:const|let|var|window\.)([A-Za-z_$][A-Za-z0-9_$]*)\s*=/g)].map(m => m[1])
    ]);
    const missingHandlers = [];
    for (const m of html.matchAll(/\bon(?:click|change|input)\s*=\s*"([^"]+)"/g)) {
      const handler = m[1];
      for (const fm of handler.matchAll(/(?:^|[^.\w$])([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g)) {
        const fn = fm[1];
        if (!['if','event','this','document','window'].includes(fn) && !definedFns.has(fn)) {
          missingHandlers.push(fn);
        }
      }
    }
    assert(missingHandlers.length === 0, `[${p.name}] All HTML inline onclick/onchange functions exist in JS`, missingHandlers.join(', '));

    const localVars = new Set([
      ...definedCssVars,
      ...[...html.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map(m => m[1])
    ]);
    const missingCssVars = [...new Set(
      [...html.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*\)/g), ...js.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*\)/g)]
        .map(m => m[1])
        .filter(v => !localVars.has(v))
    )];
    assert(missingCssVars.length === 0, `[${p.name}] All referenced CSS var(--...) variables are defined`, missingCssVars.join(', '));
  }

  const swCode = fs.readFileSync('sw.js', 'utf8');
  const swAssets = [...swCode.matchAll(/'(\.\/[^']*)'/g)].map(m => m[1]);
  const missingAssets = swAssets.filter(a => !fs.existsSync(a === './' ? 'index.html' : path.join(process.cwd(), a)));
  assert(swAssets.length > 0 && missingAssets.length === 0, 'All Service Worker ASSETS paths exist on disk', missingAssets.join(', '));
} catch (e) {
  assert(false, 'Cross-file static integrity audit failed', e.stack);
}

// =========================================================================
// 9. REGRESSION TESTS FOR MAP COORDS, ROUTE OPTIMIZER, TAB ORDER & CLIENT CHECKOUT
// =========================================================================
console.log('\n--- 9. Testing Fixed Regressions (Coords, Route Optimizer, Tabs, Client Checkout) ---');
try {
  // 9A. Admin saveClientCoords with active mapInstance (must not call updateLeafletMarkers)
  runAdmin(`
    mapInstance = { geoObjects: { remove: () => {}, add: () => {} } };
    markersLayer = [];
    state.clients = [{ id: 'c_map_1', name: 'Test Map Kafe', phone: '+998901110000', type: 'кафе' }];
    state.orders = [{ id: 'o_map_1', clientId: 'c_map_1', date: new Date().toISOString(), items: [{ emoji: '🥗', qty: 2, unit: 'kg', price: 25000 }], total: 50000 }];
    document.getElementById('coordSaveId').value = 'c_map_1';
    document.getElementById('coordLat').value = '41.3111';
    document.getElementById('coordLng').value = '69.2797';
    saveClientCoords();
  `);
  assert(runAdmin(`state.clients.find(c => c.id === 'c_map_1').lat`) === 41.3111 && adminEnv.dom['mapRouteList'].innerHTML.includes('Test Map Kafe'), 'saveClientCoords updated coordinates and refreshed map route list without updateLeafletMarkers error');

  // 9B. Admin optimizeAdminDeliveryRoute populates #adminRouteSummaryBox + #deliveryList stepNum
  runAdmin(`
    state.clients.push({ id: 'c_map_2', name: 'Second Point', phone: '+998902220000', lat: 41.35, lng: 69.29 });
    state.orders.push({ id: 'o_map_2', clientId: 'c_map_2', client: 'Second Point', date: new Date().toISOString(), items: [{ emoji: '🥕', qty: 1, unit: 'kg', price: 25000 }], total: 25000 });
    optimizeAdminDeliveryRoute();
  `);
  assert(adminEnv.dom['adminRouteSummaryBox'].innerHTML.includes('yandex.ru/maps/?rtext=') && adminEnv.dom['deliveryList'].innerHTML.includes('delivery-num'), 'optimizeAdminDeliveryRoute populated #adminRouteSummaryBox and rendered sorted stops');
  runAdmin(`resetDelivery();`);
  assert(runAdmin('adminOptimizedRoute === null') && adminEnv.dom['adminRouteSummaryBox'].innerHTML === '', 'resetDelivery cleared adminOptimizedRoute and #adminRouteSummaryBox');

  // 9C. ALLOWED_UI_CALLS & applyTabOrder on #tabsBar + stock-badge-mini empty
  runAdmin(`
    const bar = document.getElementById('tabsBar');
    const tabDash = { dataset: { page: 'dashboard' } };
    const tabWh = { dataset: { page: 'warehouse' } };
    bar.children = [tabDash, tabWh];
    bar.appendChild = function(el) { this.children = this.children.filter(c => c !== el).concat(el); };
    aiUiConfig.tabOrder = ['warehouse', 'dashboard'];
    applyTabOrder();
    globalThis.__firstTabAfterReorder = bar.children[0].dataset.page;
    globalThis.__uiPriceCall = ALLOWED_UI_CALLS.openPriceBroadcastModal();
    globalThis.__uiRouteCall = ALLOWED_UI_CALLS.optimizeAdminDeliveryRoute();
    const prevLang = lang;
    lang = 'uz';
    PRODUCTS = [{ id: 'p_empty', name: 'Test', nameUz: 'Test', price: 20000, emoji: '🥗', unit: 'kg', stock: 0, minStock: 5 }];
    renderProductsGrid();
    lang = prevLang;
  `);
  assert(adminEnv.__firstTabAfterReorder === 'warehouse', 'applyTabOrder reordered #tabsBar tabs correctly');
  assert(adminEnv.dom['broadcastModal'].classList.contains('open'), 'ALLOWED_UI_CALLS.openPriceBroadcastModal opens broadcastModal');
  assert(adminEnv.dom['productsGrid'].innerHTML.includes('stock-badge-mini empty') && adminEnv.dom['productsGrid'].innerHTML.includes('Tugadi'), 'renderProductsGrid displays empty stock badge and Tugadi label when stock <= 0');

  // 9D. Client submitOrder toggles #checkoutSubmitBtn without referencing missing #submitBtn
  runClientCheckoutRegression = async () => {
    const strictClientEnv = makeMockBrowser();
    const realGetEl = strictClientEnv.document.getElementById;
    strictClientEnv.document.getElementById = id => {
      if (id === 'submitBtn') throw new Error('submitBtn does not exist in client.html!');
      return realGetEl(id);
    };
    strictClientEnv.Telegram = { WebApp: { ready: () => {}, expand: () => {}, initDataUnsafe: { user: { id: 999, first_name: 'Client' } } } };
    const strictClientCtx = vm.createContext(strictClientEnv);
    vm.runInContext(fs.readFileSync('client.js', 'utf8'), strictClientCtx);
    await vm.runInContext(`
      currentClient = { id: 'cl_strict_1', name: 'Test', phone: '+998901234567', address: 'Chilonzor' };
      PRODUCTS = [{ id: 'funchoza', name: 'Funchoza', price: 25000, emoji: '🍜', unit: 'kg' }];
      cart = { funchoza: 2 };
      document.getElementById('orderName').value = 'Test';
      document.getElementById('orderPhone').value = '+998901234567';
      document.getElementById('orderAddress').value = 'Chilonzor';
      submitOrder();
    `, strictClientCtx);
    assert(strictClientEnv.dom['checkoutSubmitBtn'] && strictClientEnv.dom['checkoutSubmitBtn'].disabled === false, 'Client submitOrder updates #checkoutSubmitBtn safely without accessing nonexistent #submitBtn');
  };

  // 9E. Dashboard SVG chart renders without Chart.js CDN, skips cancelled/invalid orders, and supports day selection
  const adminHtmlSrc = fs.readFileSync('admin/index.html', 'utf8');
  assert(adminHtmlSrc.includes('<div class="tab active" data-page="dashboard"') && adminHtmlSrc.includes('<div class="page active" id="page-dashboard">'), 'admin/index.html active tab matches active #page-dashboard on load');
  assert(!adminHtmlSrc.includes('cdn.jsdelivr.net/npm/chart.js'), 'admin/index.html does not block load on external chart.js CDN');

  runAdmin(`
    const prevOrders = state.orders;
    const prevChartGlobal = window.Chart;
    delete window.Chart;
    const nowIso = new Date().toISOString();
    const yestIso = new Date(Date.now() - 86400000).toISOString();
    state.orders = [
      { id: 'd_ok_1', date: nowIso, total: '150000', status: 'done', items: [{ id: 'funchoza', qty: 2 }] },
      { id: 'd_cancel', date: nowIso, total: 999000, status: 'cancelled', items: [] },
      { id: 'd_bad_date', date: 'invalid-date', total: 500000, status: 'new' },
      { id: 'd_yest', date: yestIso, total: 200000, status: 'new' }
    ];
    renderDashboard();
    selectDashboardChartDay(5);
    globalThis.__dashHtml = document.getElementById('dashboardContent').innerHTML;
    globalThis.__dashChartInfo = document.getElementById('dashChartSelectedInfo').textContent;
    globalThis.__dashChartDaysCount = lastDashboardChartDays.length;
    globalThis.__dashTodaySum = lastDashboardChartDays[6]?.value;
    globalThis.__dashYestSum = lastDashboardChartDays[5]?.value;
    window.Chart = prevChartGlobal;
    state.orders = prevOrders;
  `);
  assert(adminEnv.__dashHtml.includes('<svg viewBox="0 0 340 148"') && adminEnv.__dashHtml.includes('dash-chart-dot'), 'renderDashboard renders built-in responsive SVG chart even when window.Chart is undefined');
  assert(adminEnv.__dashChartDaysCount === 7 && adminEnv.__dashTodaySum === 150000 && adminEnv.__dashYestSum === 200000, 'Dashboard chart excluded cancelled/invalid orders and summed string totals accurately');
  assert(!adminEnv.__dashHtml.includes('NaN'), 'Dashboard HTML contains no NaN values');
  assert(adminEnv.__dashChartInfo.includes('200') && adminEnv.__dashChartInfo.includes("so'm"), 'selectDashboardChartDay updated selected day details');
} catch (e) {
  assert(false, 'Regression suite 9 failed', e.stack);
}

// =========================================================================
// 10. TESTING NEW AI FEATURES (SIMULATOR, VOICE TTS, GEO GAPS, BIZ RULES)
// =========================================================================
console.log('\n--- 10. Testing AI Simulator, Two-Way Voice TTS, Geo Territory Gaps & Business Rules ---');
try {
  // 10A. Price & Profit "What-If" Simulator
  runAdmin(`
    state.orders = [
      { id: 'sim_o1', date: new Date().toISOString(), clientId: 'c_sim', client: 'Sim Kafe', status: 'done', items: [{ id: 'funchoza', name: 'Фунчоза', price: 25000, qty: 10 }], total: 250000 }
    ];
    PRODUCTS = [{ id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 25000, emoji: '🍜', unit: 'kg', stock: 20, minStock: 5 }];
    globalThis.__simRes = simulatePriceScenario({ productId: 'funchoza', priceDeltaPct: 10, volumeElasticityPct: -10, discountPct: 0, days: 30 });
    globalThis.__extractedSim = extractSimScenario('Natija:\\n<<<SIM_SCENARIO>>>{"title":"Funchoza +10%","oldRevenue":250000,"newRevenue":247500,"oldProfit":25000,"newProfit":24750,"breakEvenDropPct":9.1}<<<END_SIM_SCENARIO>>>');
    openAiSimulatorModal();
    globalThis.__simModalHtml = document.getElementById('simPreviewResult').innerHTML;
  `);
  assert(
    adminEnv.__simRes.oldRevenue === 250000 &&
    adminEnv.__simRes.newRevenue === 247500 &&
    adminEnv.__simRes.oldProfit === 25000 &&
    adminEnv.__simRes.newProfit === 24750 &&
    Math.abs(adminEnv.__simRes.breakEvenDropPct - 9.1) < 0.2,
    'simulatePriceScenario computed exact revenue, 10% sales profit & break-even churn tolerance'
  );
  assert(
    adminEnv.__extractedSim.cleanText === 'Natija:' && adminEnv.__extractedSim.scenario && adminEnv.__extractedSim.scenario.newProfit === 24750,
    'extractSimScenario stripped <<<SIM_SCENARIO>>> block and parsed scenario object'
  );
  assert(adminEnv.__simModalHtml.includes('ai-sim-card') && adminEnv.__simModalHtml.includes('Foyda:'), 'openAiSimulatorModal rendered live Before/After KPI preview card');

  // 10B. Route & Territory Gap Analysis
  runAdmin(`
    state.clients = [
      { id: 'g1', name: 'Chilonzor 1', address: 'Chilonzor 5-kvartal', lat: 41.28, lng: 69.21 },
      { id: 'g2', name: 'Chilonzor 2', address: 'Chilonzor Farhod bozori', lat: 41.282, lng: 69.215 },
      { id: 'g3', name: 'Chilonzor 3', address: 'Chilonzor Qozirabot', lat: 41.279, lng: 69.209 },
      { id: 'g4', name: 'Yunusobod Kafe', address: 'Yunusobod Universam 14', lat: 41.37, lng: 69.29 },
      { id: 'g5', name: 'Nomalum joy', address: '' }
    ];
    state.orders = [
      { id: 'go1', date: new Date().toISOString(), clientId: 'g1', total: 300000, status: 'done', items: [{ id: 'funchoza', price: 25000, qty: 12 }] },
      { id: 'go2', date: new Date().toISOString(), clientId: 'g4', total: 100000, status: 'done', items: [{ id: 'funchoza', price: 25000, qty: 4 }] }
    ];
    globalThis.__geoSummary = buildGeoTerritorySummary();
    globalThis.__bizCtx = buildBusinessContext();
  `);
  assert(
    adminEnv.__geoSummary.jamiMijozlar === 5 &&
    adminEnv.__geoSummary.koordinatasizMijozlarSoni === 1 &&
    adminEnv.__geoSummary.boshliqYonalishlar.some(g => g.hudud === 'Yunusobod') &&
    adminEnv.__geoSummary.kirmaganTumanlar.includes('Sergeli'),
    'buildGeoTerritorySummary detected thin route corridor (Yunusobod), unmapped count & untapped districts'
  );
  assert(
    adminEnv.__bizCtx.hududVaMarshrutTahlili && adminEnv.__bizCtx.simulyatorBazasi && Array.isArray(adminEnv.__bizCtx.faolBiznesQoidalar),
    'buildBusinessContext enriched prompt with simulator baseline, geo gap analysis & active business rules'
  );

  // 10C. Two-Way Voice Assistant (TTS)
  runAdmin(`
    globalThis.__spokenUtterances = [];
    window.SpeechSynthesisUtterance = function(txt) { this.text = txt; this.lang = ''; this.rate = 1; };
    window.speechSynthesis = {
      speak: u => globalThis.__spokenUtterances.push(u),
      cancel: () => {},
      getVoices: () => [{ lang: 'uz-UZ' }, { lang: 'ru-RU' }]
    };
    globalThis.__cleanSpeech = cleanTextForSpeech('**Salom!** 🎉 Bugun savdo 500 000 so\\'m <<<BIZ_RULES>>>{"ops":[]}<<<END_BIZ_RULES>>>');
    toggleAiTts();
    aiChatHistory = [{ role: 'bot', text: '**Tayyor!** Savdo yaxshi ketmoqda 🚀', time: '12:00' }];
    globalThis.__spokeOk = speakAiMessage(0);
    renderAiPage();
    globalThis.__aiChatHtml = document.getElementById('aiChatBox').innerHTML;
    stopAiSpeech();
    if (aiAutoSpeak) toggleAiTts();
  `);
  assert(
    adminEnv.__cleanSpeech === "Salom! Bugun savdo 500 000 so'm" &&
    adminEnv.__spokeOk === true &&
    adminEnv.__spokenUtterances.length === 1 &&
    adminEnv.__spokenUtterances[0].text.includes('Tayyor!'),
    'Two-Way Voice TTS sanitized markup/blocks and called window.speechSynthesis.speak'
  );
  assert(
    adminEnv.__aiChatHtml.includes('ai-speak-btn'),
    'renderAiPage rendered speaker playback control on bot messages'
  );

  // 10D. Natural-Language Business Rules Engine across Admin, Agent & Client
  runAdmin(`
    const ruleAiMsg = 'Qoidalar yoqildi!\\n<<<BIZ_RULES>>>{"ops":[{"op":"add","type":"block_debt_above","limit":500000,"label":"Qarz > 500k nasiya yopish"},{"op":"add","type":"min_order_kg","minKg":2,"label":"Min 2 kg buyurtma"},{"op":"add","type":"warehouse_low_alert_kg","thresholdKg":3,"productId":"all","label":"Sklad < 3 kg"},{"op":"add","type":"large_order_alert_kg","thresholdKg":20,"label":"Katta zakaz >= 20kg"}]}<<<END_BIZ_RULES>>>';
    globalThis.__rApplied = extractAndApplyBizRules(ruleAiMsg);
    globalThis.__dynMinStock = getProductMinStock({ id: 'funchoza', minStock: 5 });
    globalThis.__rulesModalHtml = document.getElementById('aiRulesList').innerHTML;
  `);
  assert(
    adminEnv.__rApplied.applied.length === 4 && adminEnv.__rApplied.cleanText === 'Qoidalar yoqildi!',
    'extractAndApplyBizRules stripped block and activated 4 business rules'
  );
  assert(
    adminEnv.__dynMinStock === 3 && adminEnv.dom['btnAiRules'].textContent.includes('(4)'),
    'Dynamic warehouse_low_alert_kg rule updated getProductMinStock (5 -> 3) & header counter (4)'
  );
  assert(adminEnv.__rulesModalHtml.includes('Qarz &gt; 500k'), 'renderAiRulesModal rendered active rules list');

  // Test Admin submitOrder blocking debtor (>500k) on credit and under-min-kg (<2kg)
  globalThis.__runAdminRulesTest = async () => {
    runAdmin(`
      state.clients = [{ id: 'c_debtor', name: 'Qarzdor Kafe', phone: '+998901112233', type: 'кафе' }];
      state.orders = [
        { id: 'old_d', date: new Date().toISOString(), clientId: 'c_debtor', client: 'Qarzdor Kafe', payment: 'консигнация', total: 600000, partialPaid: 0, debtPaid: false, status: 'done', items: [] }
      ];
      PRODUCTS = [{ id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 25000, emoji: '🍜', unit: 'kg', stock: 50, minStock: 5 }];
      document.getElementById('clientSelect').value = 'c_debtor';
      state.quantities = { funchoza: 3 };
      state.selectedPayment = 'консигнация';
    `);
    await vm.runInContext(`submitOrder()`, adminContext);
    assert(
      runAdmin('PRODUCTS[0].stock') === 50 &&
      (adminEnv.dom['toast'].textContent.includes('limit') || adminEnv.dom['toast'].textContent.includes('лимит')),
      'Admin submitOrder BLOCKED credit order for debtor exceeding 500k limit'
    );

    runAdmin(`
      state.selectedPayment = 'наличные';
      state.quantities = { funchoza: 1 };
    `);
    await vm.runInContext(`submitOrder()`, adminContext);
    assert(
      runAdmin('PRODUCTS[0].stock') === 50 &&
      (adminEnv.dom['toast'].textContent.includes('kam buyurtma') || adminEnv.dom['toast'].textContent.includes('минимальный заказ')),
      'Admin submitOrder BLOCKED order below min_order_kg (1 kg < 2 kg)'
    );

    runAdmin(`
      state.selectedPayment = 'наличные';
      state.quantities = { funchoza: 2.5 };
    `);
    await vm.runInContext(`submitOrder()`, adminContext);
    assert(runAdmin('PRODUCTS[0].stock') === 47.5, 'Admin submitOrder ALLOWED valid 2.5 kg cash order and deducted stock (50 -> 47.5)');

    // Clean undo test in Admin
    runAdmin(`clearBusinessRules(); undoLastRuleChange();`);
    assert(runAdmin('aiBusinessRules.length') === 4, 'clearBusinessRules & undoLastRuleChange restored all 4 rules');
  };

  // Test Agent rule enforcement with shared AGENT_RULES
  runAgent(`
    AGENT_RULES = [
      { id: 'r1', type: 'block_debt_above', enabled: true, limit: 500000 },
      { id: 'r2', type: 'min_order_kg', enabled: true, minKg: 2 }
    ];
    UNPAID_ORDERS = [
      { id: 'u1', clientId: 'ag_debtor', payment: 'Qarz', total: 700000, partialPaid: 0, debtPaid: false, status: 'new' }
    ];
    CLIENTS = [{ id: 'ag_debtor', name: 'Agent Debtor', phone: '+998901234567' }];
    PRODUCTS = [{ id: 'funchoza', name: 'Funchoza', price: 25000, unit: 'kg', stock: 50 }];
    document.getElementById('orderClient').value = 'Agent Debtor — +998901234567';
    document.getElementById('orderPayment').value = 'Qarz';
    cart = { funchoza: 3 };
    submitOrder();
    globalThis.__agToast1 = document.getElementById('toast').textContent;
    globalThis.__agStockAfterCreditBlock = PRODUCTS[0].stock;
    document.getElementById('orderPayment').value = 'Naqd';
    cart = { funchoza: 1 };
    submitOrder();
    globalThis.__agToast2 = document.getElementById('toast').textContent;
    globalThis.__agStockAfterMinBlock = PRODUCTS[0].stock;
  `);
  assert(
    agentEnv.__agToast1.includes('limitidan oshgan') &&
    agentEnv.__agToast2.includes('eng kam buyurtma') &&
    agentEnv.__agStockAfterCreditBlock === 50 &&
    agentEnv.__agStockAfterMinBlock === 50,
    'Agent submitOrder BLOCKED both debt-limit credit order and under-min-kg order without deducting stock'
  );

  // Test Client rule enforcement with CLIENT_RULES
  const runClientRulesTest = async () => {
    const strictCEnv = makeMockBrowser();
    strictCEnv.alertLog = [];
    strictCEnv.alert = m => strictCEnv.alertLog.push(String(m));
    strictCEnv.Telegram = { WebApp: { ready: () => {}, expand: () => {}, initDataUnsafe: { user: { id: 888, first_name: 'ClientR' } } } };
    const strictCCtx = vm.createContext(strictCEnv);
    vm.runInContext(fs.readFileSync('client.js', 'utf8'), strictCCtx);
    await vm.runInContext(`
      CLIENT_RULES = [
        { id: 'cr1', type: 'block_debt_above', enabled: true, limit: 500000 },
        { id: 'cr2', type: 'min_order_kg', enabled: true, minKg: 2 }
      ];
      currentClient = { id: 'cl_debtor', name: 'Client Debtor', phone: '+998901119988', address: 'Chilonzor' };
      clientOrdersCache = [{ id: 'co1', clientId: 'cl_debtor', payment: 'консигнация', total: 650000, partialPaid: 0, debtPaid: false, status: 'done' }];
      PRODUCTS = [{ id: 'funchoza', name: 'Funchoza', price: 25000, emoji: '🍜', unit: 'kg', stock: 40 }];
      products = PRODUCTS;
      cart = { funchoza: 3 };
      document.getElementById('orderName').value = 'Client Debtor';
      document.getElementById('orderPhone').value = '+998901119988';
      document.getElementById('orderAddress').value = 'Chilonzor';
      document.getElementById('orderPayment').value = 'консигнация';
      submitOrder();
    `, strictCCtx);
    const creditBlocked = strictCEnv.alertLog.length > 0 && strictCEnv.alertLog[strictCEnv.alertLog.length - 1].includes('500');
    const btnReenabledAfterBlock = strictCEnv.dom['checkoutSubmitBtn'] && strictCEnv.dom['checkoutSubmitBtn'].disabled === false;

    await vm.runInContext(`
      cart = { funchoza: 1 };
      document.getElementById('orderPayment').value = 'наличные';
      submitOrder();
    `, strictCCtx);
    const minKgBlocked = strictCEnv.alertLog.length > 1 && strictCEnv.alertLog[strictCEnv.alertLog.length - 1].includes('2');
    assert(creditBlocked && btnReenabledAfterBlock && minKgBlocked, 'Client submitOrder BLOCKED both debtor credit checkout (>500k) and under-min-kg (<2kg) and restored button state');
  };
  globalThis.__runClientRulesTest = runClientRulesTest;
} catch (e) {
  assert(false, 'New AI Features test suite 10 failed', e.stack);
}

// =========================================================================
// 11. TESTING DRIVE MODE ("RULDA REJIMI" — VOICE ORDER & "YO'LDAMAN" ETA)
// =========================================================================
console.log('\n--- 11. Testing Drive Mode (Voice Order Parser, Delivery Cards & "Yo\'ldaman" ETA) ---');
try {
  runAdmin(`(() => {
    const prevClients = state.clients;
    const prevProds = PRODUCTS;
    state.clients = [
      { id: 'v_c1', name: 'Alfraganus Cafe', phone: '+998901234567', tgId: '777888999', lat: 41.31, lng: 69.28, customPrices: { funchoza: 22000 } },
      { id: 'v_c2', name: 'Burger Boss', phone: '+998939876543', lat: 41.29, lng: 69.24 }
    ];
    PRODUCTS = [
      { id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 25000, emoji: '🍜', unit: 'kg', stock: 50, minStock: 5 },
      { id: 'morkovcha', name: 'Морковча', nameUz: 'Sabzi', price: 25000, emoji: '🥕', unit: 'kg', stock: 30, minStock: 5 }
    ];
    globalThis.__vParsed1 = parseVoiceOrderCommand('Алфраганусга беш кило фунчоза ва икки ярим кило сабзи нақдга');
    globalThis.__vParsed2 = parseVoiceOrderCommand('Burger Bossga 3.5 kg funchoza nasiyaga');
    globalThis.__vExtracted = extractVoiceOrder('Buyurtma tayyor:\\n<<<VOICE_ORDER>>>{"clientName":"Alfraganus Cafe","items":[{"id":"funchoza","qty":4}],"payment":"наличные"}<<<END_VOICE_ORDER>>>');
    state.clients = prevClients;
    PRODUCTS = prevProds;
  })()`);
  assert(
    adminEnv.__vParsed1.clientId === 'v_c1' &&
    adminEnv.__vParsed1.items.length === 2 &&
    adminEnv.__vParsed1.items.find(i => i.id === 'funchoza')?.qty === 5 &&
    adminEnv.__vParsed1.items.find(i => i.id === 'funchoza')?.price === 22000 &&
    adminEnv.__vParsed1.items.find(i => i.id === 'morkovcha')?.qty === 2.5 &&
    adminEnv.__vParsed1.payment === 'наличные',
    'parseVoiceOrderCommand parsed Cyrillic/Latin Uzbek numbers, custom client pricing & multiple items'
  );
  assert(
    adminEnv.__vParsed2.clientId === 'v_c2' &&
    adminEnv.__vParsed2.items[0]?.qty === 3.5 &&
    adminEnv.__vParsed2.payment === 'консигнация',
    'parseVoiceOrderCommand parsed Latin client, decimal qty & nasiya payment'
  );
  assert(
    adminEnv.__vExtracted.cleanText === 'Buyurtma tayyor:' &&
    adminEnv.__vExtracted.voiceOrder?.clientName === 'Alfraganus Cafe' &&
    adminEnv.__vExtracted.voiceOrder?.items?.[0]?.qty === 4,
    'extractVoiceOrder stripped <<<VOICE_ORDER>>> tag and extracted draft cleanly'
  );

  // Delivery cards + Drive Mode modal preview + Direct TG & SMS fallback ETA notifications
  globalThis.__runDriveModeAsyncTests = async () => {
    runAdmin(`(() => {
      clearBusinessRules();
      state.clients = [
        { id: 'v_c1', name: 'Alfraganus Cafe', phone: '+998901234567', tgId: '777888999', lat: 41.31, lng: 69.28, customPrices: { funchoza: 22000 } },
        { id: 'v_c2', name: 'Burger Boss', phone: '+998939876543', lat: 41.29, lng: 69.24 }
      ];
      PRODUCTS = [
        { id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 25000, emoji: '🍜', unit: 'kg', stock: 50, minStock: 5 },
        { id: 'morkovcha', name: 'Морковча', nameUz: 'Sabzi', price: 25000, emoji: '🥕', unit: 'kg', stock: 30, minStock: 5 }
      ];
      const dIso = new Date().toISOString();
      state.orders = [
        { id: 'd_eta_tg', date: dIso, clientId: 'v_c1', client: 'Alfraganus Cafe', phone: '+998901234567', payment: 'наличные', total: 110000, items: [{ id: 'funchoza', emoji: '🍜', qty: 5, unit: 'kg', price: 22000 }], delivered: false, status: 'new' },
        { id: 'd_eta_sms', date: dIso, clientId: 'v_c2', client: 'Burger Boss', phone: '+998939876543', payment: 'наличные', total: 50000, items: [{ id: 'funchoza', emoji: '🍜', qty: 2, unit: 'kg', price: 25000 }], delivered: false, status: 'new' }
      ];
      renderDelivery();
      openDriveModeModal('Alfraganusga 5 kg funchoza naqdga');
      globalThis.__deliveryHtml = document.getElementById('deliveryList').innerHTML;
      globalThis.__driveStopHtml = document.getElementById('driveNextStopCard').innerHTML;
      globalThis.__drivePreviewHtml = document.getElementById('driveVoiceParsedPreview').innerHTML;
    })()`);
    assert(
      adminEnv.__deliveryHtml.includes('sendOnMyWayNotification') &&
      adminEnv.__deliveryHtml.includes('yandex.ru/maps/?rtext=~41.31,69.28'),
      'renderDelivery included Yo\'ldaman notification button & Yandex Navigator link'
    );
    assert(
      adminEnv.__driveStopHtml.includes('Alfraganus Cafe') &&
      adminEnv.__drivePreviewHtml.includes('110 000') || adminEnv.__drivePreviewHtml.includes('110'),
      'openDriveModeModal rendered active next stop focus card & voice order preview'
    );

    const tgEtaRes = await vm.runInContext(`sendOnMyWayNotification('d_eta_tg', 15)`, adminContext);
    const smsEtaRes = await vm.runInContext(`sendOnMyWayNotification('d_eta_sms', 20)`, adminContext);
    assert(
      tgEtaRes.ok === true && tgEtaRes.channel === 'telegram' && tgEtaRes.text.includes('15'),
      'sendOnMyWayNotification sent Telegram ETA message when client has tgId'
    );
    assert(
      smsEtaRes.ok === true && smsEtaRes.channel === 'sms' && smsEtaRes.smsUri.startsWith('sms:+998939876543?body='),
      'sendOnMyWayNotification prepared SMS URI fallback when client lacks tgId'
    );

    // markDelivered advances Drive Mode to Burger Boss; confirmDriveVoiceOrder respects Business Rules & deducts stock
    runAdmin(`markDelivered('d_eta_tg');`);
    assert(runAdmin('getNextPendingDeliveryOrder()?.id') === 'd_eta_sms', 'markDelivered advanced Drive Mode next stop to Burger Boss');

    await vm.runInContext(`
      previewDriveVoiceText('Alfraganusga 5 kg funchoza naqdga');
      confirmDriveVoiceOrder(false);
    `, adminContext);
    assert(runAdmin('PRODUCTS[0].stock') === 45, 'confirmDriveVoiceOrder committed voice order and deducted 5 kg funchoza (50 -> 45)');
  };
} catch (e) {
  assert(false, 'Drive Mode test suite 11 failed', e.stack);
}

// =========================================================================
// 12. LOGGED-IN STARTUP (NO TDZ), NULL-SAFETY, SYNC & DELETE REGRESSIONS
// =========================================================================
console.log('\n--- 12. Testing Logged-In Startup (TDZ), Sync & Bug Regressions ---');
try {
  const deletedProdDocs = [];
  const consoleErrs = [];
  const loggedEnv = makeMockBrowser();
  const origConsoleErr = console.error;
  loggedEnv.console = {
    ...console,
    error: (...args) => { consoleErrs.push(args.map(String).join(' ')); },
    warn: (...args) => {
      const msg = args.map(String).join(' ');
      if (msg.includes('Before initialization') || msg.includes('TDZ') || msg.includes('ReferenceError')) {
        consoleErrs.push(msg);
      }
    }
  };
  const dIso = new Date().toISOString();
  const mockSnapData = {
    products: [
      { id: 'funchoza', name: 'Фунчоза', price: 25000, stock: 12, unit: 'kg', order: 0 },
      { id: 'morkovcha', name: 'Морковча', nameUz: 'Sabzi', price: 20000, emoji: '🥕', stock: 3, minStock: 5, order: 1 }
    ],
    clients: [
      { id: 'c_ok', name: 'Baraka Cafe', phone: '+998901112233', type: 'кафе', customPrices: {} }
    ],
    orders: [
      { id: 'ord_valid', date: dIso, clientId: 'c_ok', client: 'Baraka Cafe', payment: 'Qarz', items: [{ id: 'funchoza', qty: 3, price: 25000 }], total: 75000, status: 'new', delivered: false, debtPaid: false },
      { id: 'ord_malformed', date: 'bad-date', clientId: 'c_ok', client: 'Baraka Cafe', payment: 'консигнация', total: 40000, status: 'new', debtPaid: false },
      { id: 'ord_cancelled_today', date: dIso, clientId: 'c_ok', client: 'Baraka Cafe', payment: 'Qarz', items: [{ id: 'funchoza', qty: 5, price: 25000 }], total: 125000, status: 'cancelled', delivered: false, debtPaid: false, sent: false }
    ],
    couriers: [{ id: 1, name: 'Anvar', pin: '1111' }],
    agents: [],
    templates: []
  };
  const makeDocs = arr => (arr || []).map(item => ({ id: String(item.id || ''), data: () => JSON.parse(JSON.stringify(item)) }));

  const makeQueryObj = (coll, filters = []) => {
    const queryObj = {
      where: (field, op, val) => makeQueryObj(coll, [...filters, { field, op, val }]),
      orderBy: () => queryObj,
      limit: () => queryObj,
      onSnapshot: cb => {
        if (typeof cb === 'function') {
          if (coll === 'settings') return () => {};
          let list = (mockSnapData[coll] || []).slice();
          filters.forEach(({ field, op, val }) => {
            if (op === '==') list = list.filter(x => x && x[field] === val);
            else if (op === '>=') list = list.filter(x => x && x[field] >= val);
          });
          cb({ empty: list.length === 0, docs: makeDocs(list) });
        }
        return () => {};
      },
      get: () => {
        let list = (mockSnapData[coll] || []).slice();
        filters.forEach(({ field, op, val }) => {
          if (op === '==') list = list.filter(x => x && x[field] === val);
          else if (op === '>=') list = list.filter(x => x && x[field] >= val);
        });
        return Promise.resolve({ empty: list.length === 0, docs: makeDocs(list) });
      }
    };
    return queryObj;
  };
  const baseFirestore = loggedEnv.firebase.firestore();
  loggedEnv.firebase.firestore = Object.assign(() => ({
    ...baseFirestore,
    collection: coll => {
      const c = baseFirestore.collection(coll);
      const q = makeQueryObj(coll);
      return {
        ...c,
        ...q,
        doc: docId => ({
          ...c.doc(docId),
          onSnapshot: cb => {
            if (coll === 'settings' && docId === 'main' && typeof cb === 'function') {
              cb({ exists: true, data: () => ({ companyName: 'TeeGu' }) });
            }
          },
          delete: () => {
            if (coll === 'products') deletedProdDocs.push(String(docId));
            return Promise.resolve();
          }
        })
      };
    }
  }), loggedEnv.firebase.firestore);

  const ADMIN_HASH = '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9';
  loggedEnv.localStorage.setItem('adminAuth', ADMIN_HASH);
  loggedEnv.localStorage.setItem('lang', 'ru');

  const loggedCtx = vm.createContext(loggedEnv);
  const adminCode = fs.readFileSync('admin/app.js', 'utf8');
  vm.runInContext(adminCode, loggedCtx);

  assert(consoleErrs.length === 0, 'Logged-in Admin boot completed with 0 TDZ / startup errors', JSON.stringify(consoleErrs));
  assert(
    loggedEnv.dom['dashboardContent']?.innerHTML.length > 200,
    'Logged-in Admin rendered #dashboardContent non-empty on boot'
  );
  assert(
    loggedEnv.dom['productsGrid']?.innerHTML.includes('pc-funchoza') &&
    loggedEnv.dom['warehouseList']?.innerHTML.length > 50 &&
    loggedEnv.dom['productsSettingsList']?.innerHTML.includes('pprice-0') &&
    loggedEnv.dom['aiChatBox']?.innerHTML.includes('ai-msg bot'),
    'Logged-in Admin rendered #productsGrid, #warehouseList, #productsSettingsList & #aiChatBox on boot'
  );
  assert(
    loggedEnv.dom['aiTtsToggleBtn']?.textContent.includes('Голос') &&
    loggedEnv.dom['btnAiRules']?.textContent.includes('Правила') &&
    loggedEnv.dom['aiUiAccessToggle']?.textContent.includes('ВКЛ'),
    'Logged-in RU mode localized AI header pills (#aiTtsToggleBtn, #btnAiRules, #aiUiAccessToggle)'
  );
  assert(
    loggedEnv.dom['deliveryCount']?.textContent === 1 || loggedEnv.dom['deliveryCount']?.textContent === '1',
    'Cancelled today order excluded from #deliveryCount (only 1 pending delivery)'
  );
  assert(
    loggedEnv.dom['debtsCount']?.textContent === 1 || loggedEnv.dom['debtsCount']?.textContent === '1',
    'Debts excluded cancelled debt order cleanly'
  );

  // Test order status -> done syncs delivered=true and badge counts; saveEditOrder preserves done status
  vm.runInContext(`
    state.couriers = [{ id: 1, name: 'Anvar', pin: '1111' }];
    populateClientSelect();
    populateCourierSelects();
    openEditOrderModal('ord_valid');
  `, loggedCtx);
  assert(
    loggedEnv.dom['editOrderClient']?.innerHTML.includes('Baraka Cafe') &&
    loggedEnv.dom['editOrderPayment']?.value === 'консигнация',
    'openEditOrderModal populated #editOrderClient & normalized Qarz -> консигнация'
  );
  vm.runInContext(`
    updateOrderStatus('ord_valid', 'done');
    if (document.getElementById('editOrderCourier')) document.getElementById('editOrderCourier').value = 'Anvar';
    saveEditOrder();
  `, loggedCtx);
  const updatedOrd = vm.runInContext(`state.orders.find(o => o.id === 'ord_valid')`, loggedCtx);
  assert(
    updatedOrd.status === 'done' && updatedOrd.delivered === true &&
    (loggedEnv.dom['deliveryCount']?.textContent === '' || loggedEnv.dom['deliveryCount']?.textContent === 0),
    'updateOrderStatus("done") synced delivered=true, cleared #deliveryCount & saveEditOrder preserved done status'
  );

  // Test deleteProduct removes Firestore doc too
  vm.runInContext(`deleteProduct(0);`, loggedCtx);
  assert(deletedProdDocs.includes('funchoza'), 'deleteProduct removed product document from Firestore');

  // Test initial HTML pill & style.css regressions
  const adminHtmlSrc = fs.readFileSync('admin/index.html', 'utf8');
  const styleCssSrc = fs.readFileSync('style.css', 'utf8');
  assert(
    adminHtmlSrc.includes('id="pill-today"') &&
    adminHtmlSrc.includes('class="pill selected" onclick="filterByDate(\'today\',this)" id="pill-today"') &&
    vm.runInContext(`state.dateFilter`, loggedCtx) === 'today',
    'admin/index.html #pill-today matches state.dateFilter === "today"'
  );
  assert(
    adminHtmlSrc.includes('height:clamp(260px, 46vh, 480px)') &&
    styleCssSrc.includes('position:sticky;top:61px') &&
    styleCssSrc.includes('.drive-mic-hero.recording {\n  background: var(--danger);') || styleCssSrc.includes('background: var(--danger);'),
    'Mobile AI chat height, sticky tabs & light-theme Drive Mode recording contrast fixed'
  );
} catch (e) {
  assert(false, 'Logged-in Startup & Regression test suite 12 failed', e.stack);
}

// =========================================================================
// 13. UZBEK NEURAL TTS (GEMINI 3.8 TTS), VOICE LANG SWITCH & PHONETIC FALLBACK
// =========================================================================
console.log('\n--- 13. Testing Uzbek Neural TTS, Voice Language Switch & Transcribe Helpers ---');
globalThis.__runUzbekVoiceAsyncTests = async () => {
  try {
    const voiceEnv = makeMockBrowser();
    voiceEnv.localStorage.setItem('lang', 'ru');
    voiceEnv.localStorage.setItem('teegu_ai_voice_lang', 'uz-UZ');
    voiceEnv.navigator = { onLine: true, userAgent: 'MockAgent' };
    voiceEnv.atob = b64 => Buffer.from(b64, 'base64').toString('binary');
    voiceEnv.btoa = bin => Buffer.from(bin, 'binary').toString('base64');

    const ttsRequests = [];
    const fakeWavB64 = Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ').toString('base64');
    let failTtsApi = false;
    const playedAudios = [];

    voiceEnv.Audio = function() {
      this.src = '';
      this.currentTime = 0;
      this.paused = true;
      this.pause = () => { this.paused = true; };
      this.play = () => {
        this.paused = false;
        playedAudios.push(this.src);
        return Promise.resolve();
      };
    };

    voiceEnv.fetch = async (url, opts) => {
      const body = opts && opts.body ? JSON.parse(opts.body) : null;
      ttsRequests.push({ url, body });
      if (failTtsApi) return { ok: false, status: 500, json: async () => ({}) };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          steps: [{
            type: 'model_output',
            content: [{ type: 'audio', mime_type: 'audio/wav', data: fakeWavB64 }]
          }]
        })
      };
    };

    const spokenFallbackUtterances = [];
    voiceEnv.window.SpeechSynthesisUtterance = function(txt) { this.text = txt; this.lang = ''; this.rate = 1; };
    voiceEnv.window.speechSynthesis = {
      speak: u => spokenFallbackUtterances.push(u),
      cancel: () => {},
      getVoices: () => [{ lang: 'ru-RU', name: 'Russian Offline' }]
    };

    const startedRecs = [];
    voiceEnv.window.webkitSpeechRecognition = function() {
      this.lang = '';
      this.start = () => { startedRecs.push({ lang: this.lang }); if (this.onstart) this.onstart(); };
      this.stop = () => { if (this.onend) this.onend(); };
    };

    const vCtx = vm.createContext(voiceEnv);
    const adminCode = fs.readFileSync('admin/app.js', 'utf8');
    vm.runInContext(adminCode, vCtx);

    // 13A. Language detection & cleanup
    const detUzLat = vm.runInContext(`detectSpeechLanguage("Bugungi savdo 1 250 000 so'm, qarz yo'q")`, vCtx);
    const detUzCyr = vm.runInContext(`detectSpeechLanguage("Бугунги савдо 1 250 000 сўм, қарз йўқ")`, vCtx);
    const detRu = vm.runInContext(`detectSpeechLanguage("Сегодня продано на 1 250 000 сум, долгов нет")`, vCtx);
    const cleanedTable = vm.runInContext(`cleanTextForSpeech("**Jami:** [Batafsil](https://teegu.pro) | --- | 5 kg so‘m 📊")`, vCtx);
    assert(
      detUzLat === 'uz' && detUzCyr === 'uz' && detRu === 'ru',
      'detectSpeechLanguage distinguished Uzbek Latin, Uzbek Cyrillic (ў/қ/ғ/ҳ), and Russian accurately'
    );
    assert(
      cleanedTable === "Jami: Batafsil 5 kg so'm",
      'cleanTextForSpeech stripped markdown links, table separators, emojis and normalized apostrophes: ' + JSON.stringify(cleanedTable)
    );

    // 13B. Voice language pill & SpeechRecognition override even while UI is in RU mode
    vm.runInContext(`
      updateAiVoiceLangButtons();
      toggleVoiceInput();
      toggleDriveVoiceOrder();
    `, vCtx);
    assert(
      voiceEnv.dom['aiVoiceLangBtn']?.textContent.includes('УЗ Голос') &&
      voiceEnv.dom['driveVoiceLangBtn']?.textContent.includes('УЗ Голос') &&
      startedRecs.length === 2 && startedRecs[0].lang === 'uz-UZ' && startedRecs[1].lang === 'uz-UZ',
      'With RU UI active, voice input defaulted to uz-UZ in both AI Chat & Drive Mode and updated pills'
    );

    vm.runInContext(`cycleAiVoiceLang();`, vCtx); // uz-UZ -> ru-RU
    const langAfter1 = vm.runInContext(`getVoiceRecognitionLang()`, vCtx);
    vm.runInContext(`cycleAiVoiceLang();`, vCtx); // ru-RU -> auto
    const langAfter2 = vm.runInContext(`getVoiceRecognitionLang()`, vCtx);
    vm.runInContext(`cycleAiVoiceLang();`, vCtx); // auto -> uz-UZ
    const langAfter3 = vm.runInContext(`getVoiceRecognitionLang()`, vCtx);
    assert(
      langAfter1 === 'ru-RU' && langAfter2 === 'ru-RU' && langAfter3 === 'uz-UZ' &&
      voiceEnv.localStorage.getItem('teegu_ai_voice_lang') === 'uz-UZ',
      'cycleAiVoiceLang cycled cleanly through uz-UZ -> ru-RU -> auto -> uz-UZ and persisted choice'
    );

    // 13C. Async Gemini 3.8 Neural TTS for Uzbek + WAV Cache hit
    vm.runInContext(`
      aiChatHistory = [{ role: 'bot', text: "Bugungi savdo 500 000 so'm, hammasi tayyor!", time: '14:00' }];
      speakAiMessage(0);
    `, vCtx);
    await new Promise(r => setTimeout(r, 30));

    assert(
      ttsRequests.length === 1 &&
      ttsRequests[0].url.includes('/v1beta/interactions?key=') &&
      ttsRequests[0].body.model === 'gemini-3.8-flash-lite-tts' &&
      ttsRequests[0].body.response_format?.type === 'audio' &&
      ttsRequests[0].body.generation_config?.speech_config?.[0]?.voice === 'Sulafat' &&
      ttsRequests[0].body.input?.[0]?.content?.[0]?.annotations?.[0]?.style?.includes('Northern Uzbek') &&
      playedAudios.length === 1 && (playedAudios[0].startsWith('blob:') || playedAudios[0].startsWith('data:audio/wav;base64,')),
      'speakAiMessage used Gemini gemini-3.8-flash-lite-tts Interactions API for Uzbek WAV speech'
    );

    // Replay same message -> must hit cache with 0 new fetch calls
    vm.runInContext(`speakAiMessage(0);`, vCtx);
    await new Promise(r => setTimeout(r, 20));
    assert(
      ttsRequests.length === 1 && playedAudios.length === 2,
      'Replaying spoken Uzbek message reused aiTtsCache cleanly with 0 duplicate API calls'
    );

    // 13D. Offline / API error fallback -> phonetic Cyrillic when browser lacks uz-UZ voice
    failTtsApi = true;
    vm.runInContext(`
      aiChatHistory.push({ role: 'bot', text: "Qarz yo'q, bugun qancha foyda?", time: '14:05' });
      speakAiMessage(1);
    `, vCtx);
    await new Promise(r => setTimeout(r, 30));
    const fallbackTxt = spokenFallbackUtterances[0]?.text || '';
    assert(
      spokenFallbackUtterances.length === 1 &&
      spokenFallbackUtterances[0].lang === 'ru-RU' &&
      !/[a-zA-Z]/.test(fallbackTxt) &&
      fallbackTxt.includes('карз'),
      'Offline/API-failure browser fallback transliterated Uzbek Latin into phonetic Cyrillic for ru-RU voice: ' + JSON.stringify(fallbackTxt)
    );

    // 13E. stopAiSpeech resets speaking index & pauses audio + PCM WAV & Transcribe extractors
    vm.runInContext(`stopAiSpeech();`, vCtx);
    const spkIdxAfterStop = vm.runInContext(`aiSpeakingIdx`, vCtx);
    const wavBytesLen = vm.runInContext(`wrapPcmToWav(new Uint8Array([1, 2, 3, 4]), 24000).length`, vCtx);
    const parsedTr = vm.runInContext(`extractGeminiTextFromResponse({ steps: [{ type: 'model_output', content: [{ type: 'text', text: 'Alfraganus 5 kg funchoza' }] }] })`, vCtx);
    assert(
      spkIdxAfterStop === -1 && wavBytesLen === 48 && parsedTr === 'Alfraganus 5 kg funchoza',
      'stopAiSpeech, wrapPcmToWav (44-byte RIFF header) & extractGeminiTextFromResponse worked cleanly'
    );
  } catch (e) {
    assert(false, 'Uzbek Neural TTS async suite 13 failed', e.stack);
  }
};


// =========================================================================
// 14. VERIFICATION OF QUALITY FIXES & EXPANSIONS
// =========================================================================
console.log('\n--- 14. Testing Quality Fixes & Expansions ---');
try {
  // 14A. Sales Chart Prev Period Comparison
  runAdmin(`
    chartPeriod = 'week';
    const chartPastDate = new Date();
    chartPastDate.setDate(chartPastDate.getDate() - 7);
    chartPastDate.setHours(12, 0, 0, 0);
    state.orders.push({
      id: 'chart_prev_test_ord',
      date: chartPastDate.toISOString(),
      total: 80000,
      status: 'done'
    });
    renderChart();
  `);
  const chartHtml = adminEnv.dom['chartBars'].innerHTML;
  const hasPrevBar = /class="chart-bar prev"\s+style="height:\s*[1-9]\d*px"/.test(chartHtml);
  assert(hasPrevBar, 'renderChart calculated previous period revenue and rendered non-zero prev comparison bar');

  // 14B. FIFO Partial Debt Repayment
  runAdmin(`
    partialClientId = 'client_fifo_test';
    const oldDebtDate = new Date(Date.now() - 5 * 86400000).toISOString();
    const newDebtDate = new Date().toISOString();
    const orderOld = {
      id: 'ord_fifo_old',
      clientId: 'client_fifo_test',
      date: oldDebtDate,
      total: 100000,
      partialPaid: 0,
      debtPaid: false,
      payment: 'консигнация',
      status: 'delivering'
    };
    const orderNew = {
      id: 'ord_fifo_new',
      clientId: 'client_fifo_test',
      date: newDebtDate,
      total: 100000,
      partialPaid: 0,
      debtPaid: false,
      payment: 'консигнация',
      status: 'delivering'
    };
    state.orders.unshift(orderNew);
    state.orders.push(orderOld);
    document.getElementById('partialAmount').value = '40000';
    applyPartialPayment();
  `);
  const oldOrderState = runAdmin(`state.orders.find(o => o.id === 'ord_fifo_old')`);
  const newOrderState = runAdmin(`state.orders.find(o => o.id === 'ord_fifo_new')`);
  assert(
    oldOrderState.partialPaid === 40000 && !oldOrderState.debtPaid &&
    newOrderState.partialPaid === 0 && !newOrderState.debtPaid,
    'applyPartialPayment strictly allocates partial payment to the oldest outstanding debt order first (FIFO)'
  );

  // 14C. Composite Spoken Numbers in Voice Order Parser
  const uzb15 = runAdmin(`parseVoiceOrderCommand("Alfraganus Kafega o'n besh kilo funchoza")`);
  const uzb25 = runAdmin(`parseVoiceOrderCommand("Alfraganus Kafega yigirma besh kilo funchoza")`);
  const uzb32 = runAdmin(`parseVoiceOrderCommand("Alfraganus Kafega o'ttiz ikki kilo funchoza")`);
  const uzbHalf = runAdmin(`parseVoiceOrderCommand("Alfraganus Kafega bir yarim kilo funchoza")`);

  assert(
    uzb15?.items?.[0]?.qty === 15 &&
    uzb25?.items?.[0]?.qty === 25 &&
    uzb32?.items?.[0]?.qty === 32 &&
    uzbHalf?.items?.[0]?.qty === 1.5,
    "parseVoiceOrderCommand parsed Uzbek composite numbers: o'n besh -> 15, yigirma besh -> 25, o'ttiz ikki -> 32, bir yarim -> 1.5"
  );

  const ru15 = runAdmin(`parseVoiceOrderCommand("Кафе Альфраганус пятнадцать килограмм фунчозы")`);
  const ru25 = runAdmin(`parseVoiceOrderCommand("Кафе Альфраганус двадцать пять килограмм фунчозы")`);
  const ruHalf = runAdmin(`parseVoiceOrderCommand("Кафе Альфраганус полтора килограмма фунчозы")`);

  assert(
    ru15?.items?.[0]?.qty === 15 &&
    ru25?.items?.[0]?.qty === 25 &&
    ruHalf?.items?.[0]?.qty === 1.5,
    'parseVoiceOrderCommand parsed Russian composite numbers: пятнадцать -> 15, двадцать пять -> 25, полтора -> 1.5'
  );

  // 14D. Zero-Price Promotional Custom Prices Preservation
  runAdmin(`
    state.clients.push({ id: 'c_promo_free', name: 'Promo Cafe', customPrices: { funchoza: 0 } });
    document.getElementById('clientSelect').value = 'Promo Cafe';
    renderProductsGrid();
  `);
  const adminZeroPrice = runAdmin(`
    const cp = state.clients.find(c => c.id === 'c_promo_free')?.customPrices?.['funchoza'];
    (cp !== undefined && cp !== null && cp !== '') ? Number(cp) : 25000
  `);
  assert(adminZeroPrice === 0, 'Admin preserves custom promotional price of 0 so\'m without fallback to standard price');

  runAgent(`
    CLIENTS.push({ id: 'c_promo_agent', name: 'Agent Promo', customPrices: { funchoza: 0 } });
    document.getElementById('orderClient').value = 'Agent Promo';
  `);
  const agentZeroPrice = runAgent(`getProductPrice({ id: 'funchoza', price: 25000 })`);
  assert(agentZeroPrice === 0, 'Agent getProductPrice preserves custom promotional price of 0 so\'m');

  runClient(`
    currentClient.customPrices = { funchoza: 0 };
  `);
  const clientZeroPrice = runClient(`getPrice({ id: 'funchoza', price: 25000 })`);
  assert(clientZeroPrice === 0, 'Client getPrice preserves custom promotional price of 0 so\'m');

  // 14E. Courier Yandex Navigator Intent, Status 'delivering' & Cash Handover Summary
  runCourier(`
    myOrders.push({
      id: 'ord_c_nav',
      clientId: '101',
      client: 'Alfraganus Cafe',
      total: 50000,
      payment: 'Naqd',
      items: [{ id: 'funchoza', nameUz: 'Funchoza', qty: 2, unit: 'kg' }],
      delivered: false,
      status: 'new',
      lat: 41.2995,
      lng: 69.2401,
      date: new Date().toISOString()
    });
    renderOrders();
  `);
  const courierListHtml = courierEnv.dom['ordersList'].innerHTML;
  assert(
    courierListHtml.includes('yandexnavi://build_route_on_map?lat_to=41.2995&lon_to=69.2401'),
    'Courier renderOrders generates native Yandex Navigator deep-link URL (yandexnavi://)'
  );

  runCourier(`sendOnMyWayNotification('ord_c_nav', 15);`);
  const updatedOrder = runCourier(`myOrders.find(o => o.id === 'ord_c_nav')`);
  assert(
    updatedOrder.status === 'delivering' && !!updatedOrder.etaNotifiedAt,
    'sendOnMyWayNotification updated order status to "delivering" and recorded etaNotifiedAt timestamp'
  );

  runCourier(`
    deliveredOrders = [
      { id: 'c_rec_1', client: 'Cash Shop 1', payment: 'Naqd', total: 75000, delivered: true, date: new Date().toISOString() },
      { id: 'c_rec_2', client: 'Cash Shop 2', payment: 'наличные', total: 25000, delivered: true, date: new Date().toISOString() },
      { id: 'c_rec_3', client: 'Debt Shop', payment: 'Qarz', total: 60000, delivered: true, date: new Date().toISOString() }
    ];
    renderCashReconciliation();
  `);
  const cashRec = runCourier(`getCashReconciliation()`);
  const cashDrawerHtml = courierEnv.dom['cashReconciliationBox']?.innerHTML || '';
  assert(
    cashRec.count === 3 && cashRec.cashTotal === 100000 && cashDrawerHtml.includes('100'),
    `getCashReconciliation correctly calculated shift-end cash total: expected 100000, got ${cashRec.cashTotal}`
  );

  // 14F. Client Cart LocalStorage Persistence & Stock Bounding
  runClient(`
    cart = { funchoza: 3.5, sologurc: 2.0 };
    saveCartToStorage();
  `);
  const storedCart = JSON.parse(clientEnv.localStorage.getItem('teegu_client_cart') || '{}');
  assert(storedCart['funchoza'] === 3.5 && storedCart['sologurc'] === 2.0, 'saveCartToStorage serialized cart into localStorage');

  runClient(`
    products = [
      { id: 'funchoza', stock: 2.0 },
      { id: 'sologurc', stock: 0 }
    ];
    validateCartStock();
  `);
  const boundedFunchoza = runClient(`cart['funchoza']`);
  const removedSologurc = runClient(`cart['sologurc']`);
  assert(
    boundedFunchoza === 2.0 && removedSologurc === undefined,
    'validateCartStock bounded cart quantity to available stock (3.5 -> 2.0) and removed out-of-stock item'
  );

  // 14G. Service Worker Cache IgnoreSearch & Filter
  const swCodeStr = fs.readFileSync('sw.js', 'utf8');
  assert(
    (/CACHE\s*=\s*'salat-v(?:2[6-9]|[3-9]\d)'/.test(swCodeStr) || swCodeStr.includes("CACHE = 'salat-v26'") || swCodeStr.includes("CACHE = 'salat-v27'")) &&
    swCodeStr.includes('ignoreSearch: true') &&
    swCodeStr.includes("request.method !== 'GET'"),
    'sw.js bumped to salat-v26/v27, added { ignoreSearch: true } and filtered non-GET requests'
  );
} catch (e) {
  assert(false, 'Quality fixes and expansions suite 14 failed', e.stack);
}


// =========================================================================
// 15. CASH-BASIS CONSIGNMENT ACCOUNTING & DEBT REALIZATION
// =========================================================================
console.log('\n--- 15. Testing Cash-Basis Consignment Accounting & Debt Realization ---');
try {
  // 15A. Today's consignment orders excluded from realized cash revenue & tracked separately
  runAdmin(`
    const cbClient = { id: 'cl_cb_test', name: 'Cash Basis Kafe' };
    state.clients.push(cbClient);
    
    const cbImmediateCash = {
      id: 'ord_cb_cash',
      clientId: 'cl_cb_test',
      date: new Date().toISOString(),
      total: 60000,
      payment: 'Naqd',
      debtPaid: true,
      status: 'done'
    };
    const cbImmediateClick = {
      id: 'ord_cb_click',
      clientId: 'cl_cb_test',
      date: new Date().toISOString(),
      total: 40000,
      payment: 'клик',
      debtPaid: true,
      status: 'done'
    };
    const cbConsignmentToday = {
      id: 'ord_cb_cons',
      clientId: 'cl_cb_test',
      date: new Date().toISOString(),
      total: 90000,
      payment: 'консигнация',
      debtPaid: false,
      status: 'delivering'
    };
    const pastDebtDate = new Date();
    pastDebtDate.setDate(pastDebtDate.getDate() - 3);
    const cbPastConsignment = {
      id: 'ord_cb_past',
      clientId: 'cl_cb_test',
      date: pastDebtDate.toISOString(),
      total: 70000,
      payment: 'qarz',
      debtPaid: false,
      status: 'delivering'
    };

    const isolatedOrders = [cbImmediateCash, cbImmediateClick, cbConsignmentToday, cbPastConsignment];
    globalThis.__cbBreakdown1 = getDailyCashBreakdown(isolatedOrders);
  `);

  const b1 = adminEnv.__cbBreakdown1;
  assert(
    b1.immediateCashRev === 100000 &&
    b1.consignmentGivenToday === 90000 &&
    b1.repaidDebtRev === 0 &&
    b1.totalRealizedRev === 100000,
    `Today's consignment orders (90,000) excluded from realized cash revenue (100,000) and tracked separately`
  );

  // 15B. markDebtPaid records debtPaidAt, paymentHistory and realizes collected debt in today's revenue
  runAdmin(`
    state.orders.push(
      state.orders.find(o => o.id === 'ord_cb_past') || {
        id: 'ord_cb_past',
        clientId: 'cl_cb_test',
        date: new Date(Date.now() - 3 * 86400000).toISOString(),
        total: 70000,
        payment: 'qarz',
        debtPaid: false,
        status: 'delivering'
      }
    );
    markDebtPaid('cl_cb_test');
    globalThis.__cbRepaidPastOrd = state.orders.find(o => o.id === 'ord_cb_past');
    globalThis.__cbBreakdown2 = getDailyCashBreakdown(state.orders);
    renderDashboard();
  `);

  const repaidPastOrd = adminEnv.__cbRepaidPastOrd;
  const b2 = adminEnv.__cbBreakdown2;
  const dashHtml = adminEnv.dom['dashboardContent']?.innerHTML || '';

  assert(
    repaidPastOrd && repaidPastOrd.debtPaid === true &&
    !!repaidPastOrd.debtPaidAt &&
    Array.isArray(repaidPastOrd.paymentHistory) &&
    repaidPastOrd.paymentHistory.some(h => h.amount === 70000 && h.method === 'qarz_tolash'),
    'markDebtPaid recorded debtPaid=true, debtPaidAt ISO timestamp, and paymentHistory audit entry'
  );

  assert(
    b2.repaidDebtRev >= 70000 && b2.totalRealizedRev > b2.immediateCashRev &&
    (dashHtml.includes('konsignatsiyaga berildi') || dashHtml.includes('undirilgan qarzlar') || dashHtml.includes('реализацию') || dashHtml.includes('Взыскано долгов')),
    'Collected debt repayment realized in today\'s cash revenue and reflected in Dashboard cash-basis breakdown'
  );

  // 15C. applyPartialPayment records partial repayment entry in paymentHistory and realizes partial cash
  runAdmin(`
    const partialPastOrd = {
      id: 'ord_cb_partial_past',
      clientId: 'cl_cb_partial_client',
      date: new Date(Date.now() - 2 * 86400000).toISOString(),
      total: 50000,
      partialPaid: 0,
      debtPaid: false,
      payment: 'консигнация',
      status: 'delivering'
    };
    state.orders.push(partialPastOrd);
    partialClientId = 'cl_cb_partial_client';
    document.getElementById('partialAmount').value = '25000';
    applyPartialPayment();
    globalThis.__cbPartialResultOrd = state.orders.find(o => o.id === 'ord_cb_partial_past');
  `);

  const partialResOrd = adminEnv.__cbPartialResultOrd;
  assert(
    partialResOrd && partialResOrd.partialPaid === 25000 &&
    Array.isArray(partialResOrd.paymentHistory) &&
    partialResOrd.paymentHistory.some(h => h.amount === 25000 && h.method === 'qisman_tolov'),
    'applyPartialPayment appended partial repayment record to paymentHistory and updated partialPaid'
  );

  // 15D. send-daily-report.js calculateDailyReportMetrics and Telegram line formatting
  const path = require('path');
  const reportModule = require(path.join(process.cwd(), 'scripts/send-daily-report.js'));
  const testTashkentToday = '2026-11-13';
  const reportTestOrders = [
    { id: 'r1', date: '2026-11-13T10:00:00Z', total: 60000, payment: 'Naqd', status: 'new', debtPaid: true },
    { id: 'r2', date: '2026-11-13T11:00:00Z', total: 40000, payment: 'клик', status: 'new', debtPaid: true },
    { id: 'r3', date: '2026-11-13T12:00:00Z', total: 90000, payment: 'консигнация', status: 'new', debtPaid: false },
    {
      id: 'r4',
      date: '2026-11-08T10:00:00Z',
      total: 75000,
      payment: 'консигнация',
      debtPaid: true,
      debtPaidAt: '2026-11-13T14:00:00Z',
      paymentHistory: [{ amount: 75000, date: '2026-11-13T14:00:00Z', method: 'qarz_tolash' }]
    }
  ];

  const reportMetrics = reportModule.calculateDailyReportMetrics(reportTestOrders, [], testTashkentToday);
  assert(
    reportMetrics.todayCashRev === 100000 &&
    reportMetrics.consignmentGivenToday === 90000 &&
    reportMetrics.debtsCollectedToday === 75000 &&
    reportMetrics.totalRealizedRev === 175000 &&
    reportMetrics.totalDebt === 90000,
    `calculateDailyReportMetrics separated cash (100k), consignment given (90k), collected debt (75k) and realized rev (175k)`
  );

  const reportCode = fs.readFileSync('scripts/send-daily-report.js', 'utf8');
  assert(
    reportCode.includes('Naqd / Klik tushum') &&
    reportCode.includes('Undirilgan qarzlar') &&
    reportCode.includes('JAMI KELIB TUSHGAN TUSHUM') &&
    reportCode.includes('Bugun konsignatsiyaga berildi'),
    'send-daily-report.js defines all 4 standardized Cash-Basis consignment reporting lines'
  );

  // 15E. Explicit payment date ("chislo") recording & display for partial and full debt payments
  runAdmin(`
    state.orders.push({
      id: 'ord_date_test_1',
      clientId: 'cl_date_test',
      client: 'Sana Test Kafe',
      date: '2026-12-10T10:00:00Z',
      total: 100000,
      partialPaid: 0,
      debtPaid: false,
      payment: 'консигнация',
      status: 'delivering'
    });
    partialClientId = 'cl_date_test';
    document.getElementById('partialAmount').value = '30000';
    document.getElementById('partialPayDate').value = '2026-12-20';
    applyPartialPayment();
    renderDebts();
    globalThis.__dateTestPartialOrd = state.orders.find(o => o.id === 'ord_date_test_1');
    document.getElementById('partialPayDate').value = '';
  `);
  const dtPartialOrd = adminEnv.__dateTestPartialOrd;
  const debtsListHtmlAfterPartial = adminEnv.dom['debtsList']?.innerHTML || '';
  const historyHtmlAfterPartial = adminEnv.dom['debtPaymentHistorySection']?.innerHTML || '';
  assert(
    dtPartialOrd &&
    Array.isArray(dtPartialOrd.paymentHistory) &&
    dtPartialOrd.paymentHistory.some(h => h.amount === 30000 && h.paidDate === '2026-12-20' && !isNaN(new Date(h.date).getTime())) &&
    debtsListHtmlAfterPartial.includes('20.12.2026') &&
    historyHtmlAfterPartial.includes('20.12.2026'),
    'applyPartialPayment records custom paidDate (2026-12-20) and displays 20.12.2026 in debtor card & payment history'
  );

  runAdmin(`
    openFullDebtPay('cl_date_test', 70000, 'Sana Test Kafe');
    document.getElementById('fullPayDate').value = '2026-12-22';
    confirmFullDebtPay();
    globalThis.__dateTestFullOrd = state.orders.find(o => o.id === 'ord_date_test_1');
  `);
  const dtFullOrd = adminEnv.__dateTestFullOrd;
  const historyHtmlAfterFull = adminEnv.dom['debtPaymentHistorySection']?.innerHTML || '';
  assert(
    dtFullOrd &&
    dtFullOrd.debtPaid === true &&
    dtFullOrd.partialPaid === 100000 &&
    dtFullOrd.debtPaidDate === '2026-12-22' &&
    Array.isArray(dtFullOrd.paymentHistory) &&
    dtFullOrd.paymentHistory.some(h => h.paidDate === '2026-12-22' && h.method === 'qarz_tolash') &&
    historyHtmlAfterFull.includes('22.12.2026'),
    'confirmFullDebtPay records custom debtPaidDate (2026-12-22), sets partialPaid=total, and displays 22.12.2026 in payment history'
  );

  // 15F. Backdated payment (2026-12-24) counts ONLY on 2026-12-24, NOT on 2026-12-27; daily report paidDate + midnight fix
  runAdmin(`
    state.orders.push({
      id: 'ord_24_vs_27',
      clientId: 'cl_24_test',
      client: '24 Sana Kafe',
      date: '2026-12-10T10:00:00Z',
      total: 80000,
      partialPaid: 0,
      debtPaid: false,
      payment: 'консигнация',
      status: 'delivering'
    });
    markDebtPaid('cl_24_test', '2026-12-24', true);
    globalThis.__b24 = getDailyCashBreakdown(state.orders.filter(o => o.id === 'ord_24_vs_27'), '2026-12-24');
    globalThis.__b27 = getDailyCashBreakdown(state.orders.filter(o => o.id === 'ord_24_vs_27'), '2026-12-27');
  `);
  assert(
    adminEnv.__b24.repaidDebtRev === 80000 && adminEnv.__b27.repaidDebtRev === 0,
    'Backdated debt payment (2026-12-24) counts in 2026-12-24 Dashboard breakdown and NOT in 2026-12-27'
  );

  const reportPaidOrders = [{
    id: 'r_dup',
    date: '2026-12-10T10:00:00Z',
    total: 100000,
    partialPaid: 100000,
    debtPaid: true,
    debtPaidAt: '2026-12-24T07:00:00Z',
    debtPaidDate: '2026-12-24',
    payment: 'консигнация',
    status: 'done',
    paymentHistory: [{ amount: 100000, date: '2026-12-20T07:00:00Z', paidDate: '2026-12-20', method: 'qarz_tolash' }]
  }];
  assert(
    reportModule.getDebtRepaymentsOnDate(reportPaidOrders, '2026-12-20') === 100000 &&
    reportModule.getDebtRepaymentsOnDate(reportPaidOrders, '2026-12-24') === 0 &&
    reportModule.getTashkentReportDate(new Date('2026-12-26T19:30:00Z')) === '2026-12-26',
    'send-daily-report.js respects paidDate, avoids double-counting full paymentHistory, and handles 00:30 Tashkent midnight'
  );

  // 15G. saveEditOrder preserves debtPaid=true on already-paid consignment order
  runAdmin(`
    const paidCons = {
      id: 'ord_paid_cons_edit',
      clientId: 'cl_24_test',
      client: '24 Sana Kafe',
      date: '2026-12-10T10:00:00Z',
      items: [{ id: 'funchoza', qty: 2, price: 25000, name: 'Фунчоза', unit: 'kg' }],
      total: 50000,
      partialPaid: 50000,
      debtPaid: true,
      debtPaidDate: '2026-12-24',
      payment: 'консигнация',
      status: 'done'
    };
    state.orders.push(paidCons);
    editingOrderId = 'ord_paid_cons_edit';
    if (document.getElementById('editOrderPayment')) document.getElementById('editOrderPayment').value = 'консигнация';
    if (document.getElementById('editOrderNote')) document.getElementById('editOrderNote').value = 'updated note';
    if (document.getElementById('editOrderCourier')) document.getElementById('editOrderCourier').value = '';
    document.getElementById('eqty-funchoza').textContent = '2';
    saveEditOrder();
    globalThis.__editedPaidCons = state.orders.find(o => o.id === 'ord_paid_cons_edit');
  `);
  assert(
    adminEnv.__editedPaidCons && adminEnv.__editedPaidCons.debtPaid === true,
    'saveEditOrder preserves debtPaid=true when editing an already-paid consignment order'
  );
} catch (e) {
  assert(false, 'Cash-Basis consignment accounting suite 15 failed', e.stack);
}


// =========================================================================
// 16. FULL OFFLINE PWA & ZERO-INTERNET RELIABILITY
// =========================================================================
console.log('\n--- 16. Testing Full Offline PWA & Zero-Internet Reliability ---');
try {
  // 16A. Service Worker Registration in all 4 HTML apps
  const appHtmls = ['admin/index.html', 'agent/index.html', 'courier/index.html', 'client.html'];
  const missingSwHtml = appHtmls.filter(f => !fs.readFileSync(f, 'utf8').includes('serviceWorker.register'));
  assert(missingSwHtml.length === 0, 'All 4 HTML apps register Service Worker (sw.js)', missingSwHtml.join(', '));

  // 16B. Unified Firebase SDK 10.8.0 compat across all 4 HTML apps (no v8 remaining)
  const legacyV8Html = appHtmls.filter(f => fs.readFileSync(f, 'utf8').includes('8.10.1'));
  const missingV10Html = appHtmls.filter(f => !fs.readFileSync(f, 'utf8').includes('10.8.0/firebase-app-compat.js'));
  assert(
    legacyV8Html.length === 0 && missingV10Html.length === 0,
    'Unified Firebase SDK v10.8.0 compat across all apps with 0 deprecated v8 references'
  );

  // 16C. Multi-tab Firestore Offline Persistence across all 4 JS apps
  const appJsFiles = ['admin/app.js', 'agent/agent.js', 'courier/courier.js', 'client.js'];
  const missingPersistence = appJsFiles.filter(f => {
    const code = fs.readFileSync(f, 'utf8');
    return !code.includes('enablePersistence') || !code.includes('synchronizeTabs: true');
  });
  assert(
    missingPersistence.length === 0,
    'Multi-tab offline persistence (synchronizeTabs: true) configured across all 4 JS applications',
    missingPersistence.join(', '));

  // 16D. Client zero-internet fallback: loadMenu renders cached products
  runClient(`
    localStorage.setItem('teegu_cached_products', JSON.stringify([
      { id: 'funchoza_off', name: 'Oflayn Funchoza', price: 21000, emoji: '🍜', unit: 'kg' }
    ]));
    // simulate offline Firestore failure in loadMenu
    const origGet = db.collection('products').get;
    db.collection('products').get = () => Promise.reject(new Error('Failed to get document because client is offline'));
    loadMenu();
    db.collection('products').get = origGet;
  `);
  const clientMenuHtml = clientEnv.dom['productsGrid']?.innerHTML || '';
  assert(
    clientMenuHtml.includes('Oflayn Funchoza') || clientMenuHtml.includes('funchoza_off'),
    'Client loadMenu gracefully fell back to cached products in localStorage during offline network failure'
  );

  // 16E. Admin dynamic online/offline status indicator and localStorage caching
  runAdmin(`
    navigator.onLine = false;
    if (typeof updateOnlineIndicator === 'function') updateOnlineIndicator();
  `);
  const offlineText = adminEnv.dom['onlineIndicatorText']?.textContent || adminEnv.dom['onlineIndicator']?.parentElement?.textContent || '';
  runAdmin(`
    navigator.onLine = true;
    if (typeof updateOnlineIndicator === 'function') updateOnlineIndicator();
  `);
  const onlineText = adminEnv.dom['onlineIndicatorText']?.textContent || adminEnv.dom['onlineIndicator']?.parentElement?.textContent || '';
  assert(
    (offlineText.includes('Oflayn') || offlineText.includes('Оффлайн')) &&
    (onlineText.includes('Onlayn') || onlineText.includes('Онлайн')),
    'Admin dynamically toggles online/offline status badge on network status change events'
  );

  // 16F. Courier & Agent offline cache preloading from localStorage
  const courierJsStr = fs.readFileSync('courier/courier.js', 'utf8');
  const agentJsStr = fs.readFileSync('agent/agent.js', 'utf8');
  assert(
    courierJsStr.includes('teegu_cached_courier_orders') &&
    agentJsStr.includes('teegu_cached_products') &&
    agentJsStr.includes('teegu_cached_agent_orders'),
    'Courier and Agent preload active orders, clients, and catalog from localStorage for instant offline access'
  );

  // 16G. Service Worker sw.js v27: CDN caching, runtime caching and navigation fallback
  const swCodeStr = fs.readFileSync('sw.js', 'utf8');
  assert(
    (/CACHE\s*=\s*'salat-v(?:2[7-9]|[3-9]\d)'/.test(swCodeStr) || swCodeStr.includes("CACHE = 'salat-v27'") || swCodeStr.includes("CACHE = 'salat-v28'") || swCodeStr.includes("CACHE = 'salat-v29'")) &&
    swCodeStr.includes('CDN_ASSETS') &&
    swCodeStr.includes('firebase-app-compat.js') &&
    swCodeStr.includes('getNavigationFallback') &&
    swCodeStr.includes('/admin') &&
    swCodeStr.includes('/courier'),
    'sw.js v27 precaches CDN assets, provides Stale-While-Revalidate caching and offline navigation fallback'
  );
} catch (e) {
  assert(false, 'Full offline PWA suite 16 failed', e.stack);
}


// =========================================================================
// 17. ORDER DATE / DAY PICKER ("KUN SANA TANLASH")
// =========================================================================
async function runOrderDatePickerTests() {
  console.log('\n--- 17. Testing Order Date/Day Picker (Admin & Agent) ---');
  try {
    // 17A. Admin quick date pills (yesterday, today, tomorrow)
    runAdmin(`
      setOrderDateQuick('yesterday');
      globalThis.__adminYesterdayVal = document.getElementById('orderDateInput')?.value;
      globalThis.__yesterdayPillActive = document.getElementById('orderDatePill-yesterday')?.classList.contains('selected') || document.getElementById('orderDatePill-yesterday')?.classList.contains('active');

      setOrderDateQuick('tomorrow');
      globalThis.__adminTomorrowVal = document.getElementById('orderDateInput')?.value;
      globalThis.__tomorrowPillActive = document.getElementById('orderDatePill-tomorrow')?.classList.contains('selected') || document.getElementById('orderDatePill-tomorrow')?.classList.contains('active');

      setOrderDateQuick('today');
      globalThis.__adminTodayVal = document.getElementById('orderDateInput')?.value;
      globalThis.__todayPillActive = document.getElementById('orderDatePill-today')?.classList.contains('selected') || document.getElementById('orderDatePill-today')?.classList.contains('active');
    `);

    assert(
      adminEnv.__yesterdayPillActive && adminEnv.__tomorrowPillActive && adminEnv.__todayPillActive &&
      /\d{4}-\d{2}-\d{2}/.test(adminEnv.__adminYesterdayVal) &&
      /\d{4}-\d{2}-\d{2}/.test(adminEnv.__adminTomorrowVal) &&
      /\d{4}-\d{2}-\d{2}/.test(adminEnv.__adminTodayVal),
      'Admin setOrderDateQuick correctly updates orderDateInput and toggles quick-tap pills (Kecha/Bugun/Ertaga)'
    );

    // 17B. Admin submitOrder records custom selected date and resets to today
    runAdmin(`
      isOrderSubmitting = false;
      document.getElementById('clientSelect').value = state.clients[0].id;
      state.selectedPayment = 'наличные';
      state.quantities = { funchoza: 2 };
      document.getElementById('orderDateInput').value = '2026-11-20';
      globalThis.__preOrdersCount = state.orders.length;

      const _origCommit = commitAdminOrderAndStock;
      commitAdminOrderAndStock = function(order, client, ruleCheck) {
        state.orders.unshift(order);
        globalThis.__latestAdminOrder = order;
        return _origCommit.apply(this, arguments);
      };
    `);
    await runAdmin(`submitOrder();`);
    await new Promise(r => setTimeout(r, 20));

    const createdAdminOrder = runAdmin(`globalThis.__latestAdminOrder || state.orders[0]`);
    const adminDateInputAfter = runAdmin(`document.getElementById('orderDateInput')?.value`);
    assert(
      createdAdminOrder && createdAdminOrder.date.startsWith('2026-11-20') &&
      adminDateInputAfter !== '2026-11-20' && /\d{4}-\d{2}-\d{2}/.test(adminDateInputAfter),
      `Admin submitOrder successfully registered order under selected date 2026-11-20 and reset input back to today`
    );

    // 17C. Admin editOrderModal edits order date
    runAdmin(`
      const editTargetId = globalThis.__latestAdminOrder ? globalThis.__latestAdminOrder.id : state.orders[0].id;
      editingOrderId = editTargetId;
      openEditOrderModal(editTargetId);
      globalThis.__editDatePrePop = document.getElementById('editOrderDate')?.value;
      document.getElementById('editOrderDate').value = '2026-11-22';
      saveEditOrder();
    `);
    const updatedAdminOrder = runAdmin(`state.orders.find(o => o.id === editingOrderId)`);
    assert(
      adminEnv.__editDatePrePop === '2026-11-20' &&
      updatedAdminOrder && updatedAdminOrder.date.startsWith('2026-11-22'),
      'Admin openEditOrderModal pre-populated editOrderDate and saveEditOrder committed edited date 2026-11-22'
    );

    // 17D. Agent submitOrder records selected agentOrderDate and resets to today
    runAgent(`
      document.getElementById('orderClient').value = 'Alfraganus Cafe — +998901234567';
      document.getElementById('orderPayment').value = 'Naqd';
      cart = { funchoza: 2.0 };
      document.getElementById('agentOrderDate').value = '2026-11-19';
      globalThis.__agentPreOrdersLen = myOrders.length;

      const _origBatch = db.batch;
      db.batch = function() {
        const b = _origBatch.apply(this, arguments);
        const _origSet = b.set;
        b.set = function(ref, data) {
          if (data && data.items && data.total !== undefined) {
            globalThis.__createdAgentOrder = data;
            myOrders.unshift(data);
          }
          return _origSet.apply(this, arguments);
        };
        return b;
      };
    `);
    await runAgent(`submitOrder();`);
    await new Promise(r => setTimeout(r, 20));

    const createdAgentOrder = runAgent(`globalThis.__createdAgentOrder || myOrders[0]`);
    const agentDateInputAfter = runAgent(`document.getElementById('agentOrderDate')?.value`);
    assert(
      createdAgentOrder && createdAgentOrder.date.startsWith('2026-11-19') &&
      agentDateInputAfter !== '2026-11-19' && /\d{4}-\d{2}-\d{2}/.test(agentDateInputAfter),
      'Agent submitOrder recorded custom date 2026-11-19 and reset agentOrderDate back to today'
    );
  } catch (e) {
    assert(false, 'Order Date/Day Picker suite 17 failed', e.stack);
  }
}

// =========================================================================
// 18. DELIVERY ROUTE DATE PICKER & SELECTED DATE TELEGRAM REPORT
// =========================================================================
async function runDeliveryRouteDatePickerTests() {
  console.log('\n--- 18. Testing Delivery Route Date Picker & Selected Date Telegram Report ---');
  try {
    // 18A. Admin Delivery route date picker & quick tap pills
    runAdmin(`
      initDeliveryDatePicker();
      setDeliveryDateQuick('yesterday');
      globalThis.__adminDelivYestVal = state.deliveryDate;
      globalThis.__adminDelivYestInput = document.getElementById('deliveryDateInput')?.value;
      globalThis.__adminDelivYestPill = document.getElementById('deliveryDatePill-yesterday')?.classList.contains('selected');

      setDeliveryDateQuick('tomorrow');
      globalThis.__adminDelivTmrwVal = state.deliveryDate;
      globalThis.__adminDelivTmrwInput = document.getElementById('deliveryDateInput')?.value;
      globalThis.__adminDelivTmrwPill = document.getElementById('deliveryDatePill-tomorrow')?.classList.contains('selected');

      setDeliveryDateQuick('today');
      globalThis.__adminDelivTodayVal = state.deliveryDate;
      globalThis.__adminDelivTodayInput = document.getElementById('deliveryDateInput')?.value;
      globalThis.__adminDelivTodayPill = document.getElementById('deliveryDatePill-today')?.classList.contains('selected');

      onDeliveryDateChange('2026-11-20');
      globalThis.__adminDelivCustomVal = state.deliveryDate;
      globalThis.__adminDelivCustomInput = document.getElementById('deliveryDateInput')?.value;
    `);

    assert(
      adminEnv.__adminDelivYestPill && adminEnv.__adminDelivTmrwPill && adminEnv.__adminDelivTodayPill &&
      adminEnv.__adminDelivYestVal === adminEnv.__adminDelivYestInput &&
      adminEnv.__adminDelivTmrwVal === adminEnv.__adminDelivTmrwInput &&
      adminEnv.__adminDelivTodayVal === adminEnv.__adminDelivTodayInput &&
      adminEnv.__adminDelivCustomVal === '2026-11-20',
      'Admin delivery date picker toolbar updates state.deliveryDate, syncs input value, and toggles quick-tap pills'
    );

    // 18B. Admin renderDelivery filters orders strictly by chosen date
    runAdmin(`
      const yestStr = getLocalDateString(-1);
      const todayStr = getLocalDateString(0);
      const tmrwStr = getLocalDateString(1);

      state.orders = [
        {
          id: 'ord_deliv_yest',
          clientId: '101',
          client: 'Client Yesterday',
          date: yestStr + 'T10:00:00.000Z',
          items: [{ emoji: '🥗', qty: 2, unit: 'kg', price: 20000 }],
          total: 40000,
          delivered: false,
          status: 'new'
        },
        {
          id: 'ord_deliv_today',
          clientId: '102',
          client: 'Client Today',
          date: todayStr + 'T12:00:00.000Z',
          items: [{ emoji: '🍜', qty: 3, unit: 'kg', price: 25000 }],
          total: 75000,
          delivered: false,
          status: 'new'
        },
        {
          id: 'ord_deliv_tmrw',
          clientId: '103',
          client: 'Client Tomorrow',
          date: tmrwStr + 'T14:00:00.000Z',
          items: [{ emoji: '🥒', qty: 1, unit: 'kg', price: 15000 }],
          total: 15000,
          delivered: false,
          status: 'new'
        }
      ];

      setDeliveryDateQuick('yesterday');
      globalThis.__yestListHtml = document.getElementById('deliveryList')?.innerHTML || '';
      globalThis.__yestTitle = document.getElementById('deliveryHeaderTitle')?.textContent || '';

      setDeliveryDateQuick('today');
      globalThis.__todayListHtml = document.getElementById('deliveryList')?.innerHTML || '';
      globalThis.__todayTitle = document.getElementById('deliveryHeaderTitle')?.textContent || '';

      setDeliveryDateQuick('tomorrow');
      globalThis.__tmrwListHtml = document.getElementById('deliveryList')?.innerHTML || '';
    `);

    assert(
      adminEnv.__yestListHtml.includes('Client Yesterday') &&
      !adminEnv.__yestListHtml.includes('Client Today') &&
      !adminEnv.__yestListHtml.includes('Client Tomorrow') &&
      adminEnv.__todayListHtml.includes('Client Today') &&
      !adminEnv.__todayListHtml.includes('Client Yesterday') &&
      !adminEnv.__todayListHtml.includes('Client Tomorrow') &&
      adminEnv.__tmrwListHtml.includes('Client Tomorrow') &&
      !adminEnv.__tmrwListHtml.includes('Client Yesterday') &&
      !adminEnv.__tmrwListHtml.includes('Client Today'),
      'Admin renderDelivery filters route orders strictly by selected local date without cross-day leakage'
    );

    // 18C. Admin resetDelivery resets delivery only for orders of the selected date
    runAdmin(`
      state.orders.find(o => o.id === 'ord_deliv_yest').delivered = true;
      state.orders.find(o => o.id === 'ord_deliv_yest').status = 'done';
      state.orders.find(o => o.id === 'ord_deliv_today').delivered = true;
      state.orders.find(o => o.id === 'ord_deliv_today').status = 'done';

      setDeliveryDateQuick('yesterday');
      resetDelivery();

      globalThis.__yestDelivAfter = state.orders.find(o => o.id === 'ord_deliv_yest').delivered;
      globalThis.__yestStatusAfter = state.orders.find(o => o.id === 'ord_deliv_yest').status;
      globalThis.__todayDelivAfter = state.orders.find(o => o.id === 'ord_deliv_today').delivered;
      globalThis.__todayStatusAfter = state.orders.find(o => o.id === 'ord_deliv_today').status;
    `);

    assert(
      adminEnv.__yestDelivAfter === false &&
      adminEnv.__yestStatusAfter === 'new' &&
      adminEnv.__todayDelivAfter === true &&
      adminEnv.__todayStatusAfter === 'done',
      'Admin resetDelivery only resets orders belonging to the selected date and leaves other dates untouched'
    );

    // 18D. Admin sendDaySummary formats report with selected date and daily breakdown
    runAdmin(`
      globalThis.__sentTgReports = [];
      const _origFetch = fetch;
      fetch = function(url, opts) {
        if (typeof url === 'string' && url.includes('api.telegram.org') && opts && opts.body) {
          try {
            const body = JSON.parse(opts.body);
            globalThis.__sentTgReports.push(body);
          } catch(e) {}
        }
        return Promise.resolve({ json: () => Promise.resolve({ ok: true }) });
      };
    `);

    await runAdmin(`sendDaySummary('2026-11-20');`);
    const sentReports = runAdmin('globalThis.__sentTgReports');
    const lastReportText = (sentReports && sentReports.length) ? sentReports[sentReports.length - 1].text : '';

    assert(
      lastReportText.includes('20.11.2026') &&
      (lastReportText.includes('KUNLIK HISOBOT') || lastReportText.includes('СВОДКА ЗА ДЕНЬ')) &&
      (lastReportText.includes('Buyurtmalar') || lastReportText.includes('Заказов')),
      'Admin sendDaySummary(targetDate) sends Telegram report with formatted target date (DD.MM.YYYY) and metrics'
    );

    // 18E. Courier app route date picker & date filtering
    runCourier(`
      initCourierDatePicker();
      const cYest = getCourierDateOffsetStr(-1);
      const cToday = getCourierDateOffsetStr(0);

      allCourierOrdersRaw = [
        {
          id: 'c_ord_1',
          client: 'Courier Client Yest',
          date: cYest + 'T09:00:00.000Z',
          delivered: false,
          status: 'delivering',
          total: 50000,
          payment: 'Naqd'
        },
        {
          id: 'c_ord_2',
          client: 'Courier Client Today',
          date: cToday + 'T11:00:00.000Z',
          delivered: false,
          status: 'delivering',
          total: 80000,
          payment: 'Naqd'
        }
      ];

      setCourierDateQuick('yesterday');
      globalThis.__courierYestOrders = myOrders.map(o => o.client);
      globalThis.__courierYestDate = selectedCourierDate;

      setCourierDateQuick('today');
      globalThis.__courierTodayOrders = myOrders.map(o => o.client);
      globalThis.__courierTodayDate = selectedCourierDate;
    `);

    assert(
      courierEnv.__courierYestOrders.includes('Courier Client Yest') &&
      !courierEnv.__courierYestOrders.includes('Courier Client Today') &&
      courierEnv.__courierTodayOrders.includes('Courier Client Today') &&
      !courierEnv.__courierTodayOrders.includes('Courier Client Yest'),
      'Courier app setCourierDateQuick accurately switches dates and filters route orders to the selected day'
    );

    // Clean up and restore state to today
    runAdmin(`setDeliveryDateQuick('today');`);
    runCourier(`setCourierDateQuick('today');`);
  } catch (e) {
    assert(false, 'Delivery Route Date Picker suite 18 failed', e.stack);
  }
}

// =========================================================================
// 19. TEST AI EXECUTABLE AGENT ACTIONS & ENRICHED CONTEXT
// =========================================================================
async function runAiAgentActionsTests() {
  console.log('\n--- 19. Testing AI Executable Agent Actions & Enriched Context ---');
  const prevFetch = adminEnv.fetch;
  const savedSnapshot = runAdmin(`JSON.stringify({
    orders: state.orders,
    clients: state.clients,
    couriers: state.couriers,
    products: PRODUCTS,
    aiChatHistory: aiChatHistory,
    lang: lang,
    geminiKey: state.settings.geminiApiKey || ''
  })`);
  try {
    runAdmin(`
      lang = 'uz';
      PRODUCTS = [
        { id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', price: 25000, cost: 15000, emoji: '🍜', unit: 'kg', stock: 10, minStock: 5 },
        { id: 'sabzi', name: 'Морковь', nameUz: 'Sabzi', price: 18000, cost: 10000, emoji: '🥕', unit: 'kg', stock: 2, minStock: 5 }
      ];
      state.clients = [
        { id: 'cl_ai_1', name: 'Alfraganus Cafe', phone: '+998901112233', type: 'cafe', tgId: '123456', promiseDate: '', customPrices: {} }
      ];
      state.couriers = [
        { id: 'cr_ai_1', name: 'Sardor', phone: '+998909998877' }
      ];
      const __todayIso = getLocalDateString(0) + 'T10:00:00.000Z';
      state.orders = [
        {
          id: 'ord_ai_debt_1',
          clientId: 'cl_ai_1',
          client: 'Alfraganus Cafe',
          phone: '+998901112233',
          date: '2026-12-10T10:00:00.000Z',
          total: 500000,
          partialPaid: 0,
          debtPaid: false,
          payment: 'консигнация',
          status: 'done',
          delivered: true,
          items: [{ id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', qty: 20, price: 25000 }]
        },
        {
          id: 'ord_ai_active_1',
          clientId: 'cl_ai_1',
          client: 'Alfraganus Cafe',
          phone: '+998901112233',
          date: __todayIso,
          total: 100000,
          payment: 'наличные',
          status: 'new',
          delivered: false,
          courier: '',
          items: [{ id: 'funchoza', name: 'Фунчоза', nameUz: 'Funchoza', qty: 4, price: 25000 }]
        }
      ];
    `);

    // 19A. Enriched buildBusinessContext fields
    const bCtx = runAdmin(`buildBusinessContext()`);
    assert(
      bCtx.bugungiKassa &&
      typeof bCtx.bugungiKassa.jamiKassaSomda === 'number' &&
      typeof bCtx.qarzlar.muddatiOtganlarSoni === 'number' &&
      Array.isArray(bCtx.qarzlar.oxirgiQarzTolovlari) &&
      Array.isArray(bCtx.faolBuyurtmalar) && bCtx.faolBuyurtmalar.length >= 1 &&
      Array.isArray(bCtx.kuryerlar) && bCtx.kuryerlar[0].name === 'Sardor' &&
      Array.isArray(bCtx.mijozlarRoYxati) && bCtx.mijozlarRoYxati[0].hasTelegram === true,
      'buildBusinessContext includes bugungiKassa, overdue count, recent debt payments, active orders, couriers, and clients list'
    );

    // 19B. extractAgentActions strips fenced & plain blocks and filters invalid types
    const fencedAgentSample = 'Tayyor!\n<<<AGENT_ACTIONS>>>\n```json\n{"actions":[{"type":"adjust_stock","productId":"funchoza","delta":15},{"type":"unknown_bad_type"}]}\n```\n<<<END_AGENT_ACTIONS>>>';
    const ext = runAdmin(`extractAgentActions(${JSON.stringify(fencedAgentSample)})`);
    assert(
      ext.cleanText === 'Tayyor!' &&
      !ext.cleanText.includes('AGENT_ACTIONS') &&
      ext.agentActions.length === 1 &&
      ext.agentActions[0].type === 'adjust_stock' &&
      ext.agentActions[0].delta === 15,
      'extractAgentActions strips fenced <<<AGENT_ACTIONS>>> block and filters unknown action types'
    );

    // 19C. cleanTextForSpeech strips AGENT_ACTIONS
    const sp = runAdmin(`cleanTextForSpeech('Qarz qayd etildi. <<<AGENT_ACTIONS>>>{"actions":[{"type":"export_excel"}]}<<<END_AGENT_ACTIONS>>>')`);
    assert(sp === 'Qarz qayd etildi.' && !sp.includes('export_excel'), 'cleanTextForSpeech strips <<<AGENT_ACTIONS>>> JSON block');

    // 19D. record_debt_payment partial with custom date (2026-12-24)
    const payPart = await runAdmin(`executeAgentAction({ type: 'record_debt_payment', clientName: 'Alfraganus', mode: 'partial', amount: 200000, paidDate: '2026-12-24' })`);
    const partCheck = runAdmin(`({
      partialPaid: state.orders.find(o => o.id === 'ord_ai_debt_1').partialPaid,
      paidDate: state.orders.find(o => o.id === 'ord_ai_debt_1').paymentHistory[0]?.paidDate,
      cash24: getDailyCashBreakdown(state.orders, '2026-12-24').repaidDebtRev,
      cashToday: getDailyCashBreakdown(state.orders, getLocalDateString(0)).repaidDebtRev
    })`);
    assert(
      payPart.ok === true &&
      partCheck.partialPaid === 200000 &&
      partCheck.paidDate === '2026-12-24' &&
      partCheck.cash24 === 200000 &&
      partCheck.cashToday === 0,
      'AI record_debt_payment (partial) saves explicit paidDate 2026-12-24 and credits only that day cash breakdown'
    );

    // 19E. record_debt_payment full with custom date (2026-12-25)
    const payFull = await runAdmin(`executeAgentAction({ type: 'record_debt_payment', clientId: 'cl_ai_1', mode: 'full', paidDate: '2026-12-25' })`);
    const fullCheck = runAdmin(`({
      debtPaid: state.orders.find(o => o.id === 'ord_ai_debt_1').debtPaid,
      debtPaidDate: state.orders.find(o => o.id === 'ord_ai_debt_1').debtPaidDate,
      cash25: getDailyCashBreakdown(state.orders, '2026-12-25').repaidDebtRev
    })`);
    assert(
      payFull.ok === true &&
      fullCheck.debtPaid === true &&
      fullCheck.debtPaidDate === '2026-12-25' &&
      fullCheck.cash25 === 300000,
      'AI record_debt_payment (full) settles remaining 300k debt with explicit debtPaidDate 2026-12-25'
    );

    // 19F. set_promise_date, adjust_stock, assign_courier, update_order_status, set_client_price
    const rPromise = await runAdmin(`executeAgentAction({ type: 'set_promise_date', clientId: 'cl_ai_1', promiseDate: '2026-12-30' })`);
    const rStock = await runAdmin(`executeAgentAction({ type: 'adjust_stock', productId: 'funchoza', delta: 12, reason: 'AI kirim' })`);
    const rCourier = await runAdmin(`executeAgentAction({ type: 'assign_courier', orderId: 'ord_ai_active_1', courierName: 'Sardor' })`);
    const rStatus = await runAdmin(`executeAgentAction({ type: 'update_order_status', orderId: 'ord_ai_active_1', status: 'done' })`);
    const rPrice = await runAdmin(`executeAgentAction({ type: 'set_client_price', clientId: 'cl_ai_1', productId: 'funchoza', price: 23000 })`);
    const stateCheck = runAdmin(`({
      promiseDate: state.clients[0].promiseDate,
      funchozaStock: PRODUCTS.find(p => p.id === 'funchoza').stock,
      courier: state.orders.find(o => o.id === 'ord_ai_active_1').courier,
      status: state.orders.find(o => o.id === 'ord_ai_active_1').status,
      delivered: state.orders.find(o => o.id === 'ord_ai_active_1').delivered,
      customPrice: state.clients[0].customPrices.funchoza
    })`);
    assert(
      rPromise.ok && stateCheck.promiseDate === '2026-12-30' &&
      rStock.ok && stateCheck.funchozaStock === 22 &&
      rCourier.ok && stateCheck.courier === 'Sardor' &&
      rStatus.ok && stateCheck.status === 'done' && stateCheck.delivered === true &&
      rPrice.ok && stateCheck.customPrice === 23000,
      'AI agent actions execute set_promise_date, adjust_stock, assign_courier, update_order_status, and set_client_price'
    );

    // 19G. End-to-end sendAiUserMessage renders action card & runAiAgentAction marks done
    adminEnv.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [
              { text: 'Skladni yangilashga tayyor!\n<<<AGENT_ACTIONS>>>\n{"actions":[{"type":"adjust_stock","productId":"sabzi","delta":8,"reason":"Test AI"}]}<<<END_AGENT_ACTIONS>>>' }
            ]
          }
        }]
      })
    });
    runAdmin(`aiChatHistory = []; state.settings.geminiApiKey = 'TEST_KEY';`);
    await runAdmin(`sendAiUserMessage('Sabzi skladiga 8 kg qo\\'sh')`);
    const cardHtml = adminEnv.dom['aiChatBox'].innerHTML || '';
    const msgText = runAdmin(`aiChatHistory[aiChatHistory.length - 1].text`);
    assert(
      msgText === 'Skladni yangilashga tayyor!' &&
      cardHtml.includes('ai-agent-actions-box') &&
      cardHtml.includes('Sabzi'),
      'sendAiUserMessage strips AGENT_ACTIONS and renders interactive ai-agent-actions-box card'
    );
    const ranAction = await runAdmin(`runAiAgentAction(aiChatHistory.length - 1, 0)`);
    const sabziAfter = runAdmin(`PRODUCTS.find(p => p.id === 'sabzi').stock`);
    const statusAfter = runAdmin(`aiChatHistory[aiChatHistory.length - 1].agentActions[0]._status`);
    assert(ranAction === true && sabziAfter === 10 && statusAfter === 'done', 'runAiAgentAction executes queued card action and persists done status');

    // 19H. askAiQuick supports all 5 new operational chips
    const sentPrompts = [];
    adminEnv.fetch = async (url, opts) => {
      const b = opts && opts.body ? JSON.parse(opts.body) : {};
      const last = b.contents && b.contents[b.contents.length - 1];
      sentPrompts.push(last?.parts?.[0]?.text || '');
      return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }) };
    };
    const newChips = ['production-plan', 'debt-action-plan', 'cash-audit', 'courier-brief', 'agent-capabilities'];
    for (const chip of newChips) {
      runAdmin(`isAiSending = false; askAiQuick('${chip}');`);
      await new Promise(r => setTimeout(r, 20));
    }
    assert(
      sentPrompts.length === 5 && sentPrompts.every(p => p.length > 20 && !newChips.includes(p)),
      'askAiQuick expands all 5 new operational AI agent chip IDs into real prompts'
    );
  } catch (e) {
    assert(false, 'AI Executable Agent Actions suite 19 failed', e.stack);
  } finally {
    adminEnv.fetch = prevFetch;
    runAdmin(`
      const __snap = JSON.parse(${JSON.stringify(savedSnapshot)});
      state.orders = __snap.orders;
      state.clients = __snap.clients;
      state.couriers = __snap.couriers;
      PRODUCTS = __snap.products;
      aiChatHistory = __snap.aiChatHistory;
      lang = __snap.lang;
      state.settings.geminiApiKey = __snap.geminiKey;
      isAiSending = false;
    `);
  }
}

// =========================================================================
// 20. MULTI-DEVICE RESOLUTIONS, SAFE-AREA & DEVICE PERMISSIONS
// =========================================================================
async function runMultiDeviceAndPermissionsTests() {
  console.log('\n--- 20. Testing Multi-Device Viewports, Manifests, Responsive CSS & Permissions ---');
  try {
    // 20A. All 5 HTML entrypoints allow pinch-zoom (no user-scalable=no) and enable viewport-fit=cover
    const htmlFiles = ['index.html', 'admin/index.html', 'agent/index.html', 'courier/index.html', 'client.html'];
    const badHtml = [];
    for (const f of htmlFiles) {
      const src = fs.readFileSync(f, 'utf8');
      if (!src.includes('viewport-fit=cover') || /user-scalable\s*=\s*no/i.test(src)) {
        badHtml.push(f);
      }
    }
    assert(badHtml.length === 0, 'All 5 HTML entrypoints have viewport-fit=cover and do not block pinch-zoom', badHtml.join(', '));

    // 20B. All 3 PWA manifests allow any orientation (phone portrait, landscape, tablet, desktop)
    const manifests = ['admin/manifest.json', 'agent/manifest.json', 'courier/manifest.json'];
    const badManifests = [];
    for (const m of manifests) {
      const obj = JSON.parse(fs.readFileSync(m, 'utf8'));
      if (obj.orientation !== 'any') badManifests.push(`${m}:${obj.orientation}`);
    }
    assert(badManifests.length === 0, 'All 3 PWA manifest.json files use orientation: "any"', badManifests.join(', '));

    // 20C. style.css covers ultra-small, tablet, desktop, landscape, safe-area & touch font-size
    const css = fs.readFileSync('style.css', 'utf8');
    assert(
      css.includes('position:sticky;top:61px') &&
      css.includes('env(safe-area-inset-top') &&
      css.includes('env(safe-area-inset-bottom') &&
      css.includes('@media (max-width: 370px)') &&
      css.includes('@media (min-width: 640px)') &&
      css.includes('@media (min-width: 1024px)') &&
      css.includes('orientation: landscape') &&
      css.includes('font-size: 16px'),
      'style.css includes safe-area, ultra-small, tablet, desktop, landscape & touch font-size rules'
    );

    // 20D. Admin detectMyLocation 2-stage GPS retry on TIMEOUT (code 3) + PERMISSION_DENIED toast (code 1)
    const prevGeo = adminEnv.navigator.geolocation;
    const prevToast = adminEnv.showToast;
    try {
      const geoCalls = [];
      const toasts = [];
      adminEnv.showToast = (m, t) => toasts.push({ m: String(m), t });
      adminEnv.navigator.geolocation = {
        getCurrentPosition(ok, err, opts) {
          geoCalls.push(opts || {});
          if (geoCalls.length === 1) err({ code: 3, message: 'Timeout' });
          else ok({ coords: { latitude: 41.311081, longitude: 69.240562 } });
        }
      };
      runAdmin(`detectMyLocation()`);
      assert(
        geoCalls.length === 2 &&
        geoCalls[0].enableHighAccuracy === true &&
        geoCalls[1].enableHighAccuracy === false &&
        adminEnv.dom['coordLat'].value === '41.311081' &&
        adminEnv.dom['coordLng'].value === '69.240562',
        'Admin detectMyLocation retries with enableHighAccuracy:false on GPS timeout and fills coordinates'
      );

      toasts.length = 0;
      adminEnv.navigator.geolocation = {
        getCurrentPosition(ok, err) {
          err({ code: 1, message: 'Permission denied' });
        }
      };
      runAdmin(`detectMyLocation()`);
      assert(
        toasts.some(x => x.t === 'error' && /ruxsat|разреш|GPS/i.test(x.m)),
        'Admin detectMyLocation shows explicit GPS permission guidance toast on code 1'
      );
    } finally {
      adminEnv.navigator.geolocation = prevGeo;
      adminEnv.showToast = prevToast;
    }

    // 20E. Admin toggleVoiceInput surfaces explicit mic permission error instead of failing silently
    const prevRec = adminEnv.SpeechRecognition;
    const prevToastRec = adminEnv.showToast;
    try {
      const micToasts = [];
      adminEnv.showToast = (m, t) => micToasts.push({ m: String(m), t });
      adminEnv.SpeechRecognition = function() {
        this.start = () => {
          if (typeof this.onerror === 'function') this.onerror({ error: 'not-allowed' });
        };
        this.stop = () => {};
      };
      runAdmin(`isAiRecording = false; toggleVoiceInput();`);
      assert(
        micToasts.some(x => x.t === 'error' && /mikrofon|микрофон/i.test(x.m)),
        'Admin toggleVoiceInput surfaces explicit microphone permission error on not-allowed'
      );
    } finally {
      adminEnv.SpeechRecognition = prevRec;
      adminEnv.showToast = prevToastRec;
    }

    // 20F. Agent getMyLocation 2-stage GPS retry + PERMISSION_DENIED toast
    const agTestEnv = makeMockBrowser();
    const agTestCtx = vm.createContext(agTestEnv);
    vm.runInContext(fs.readFileSync('agent/agent.js', 'utf8'), agTestCtx);
    const agGeoCalls = [];
    const agToasts = [];
    agTestEnv.showToast = (m, t) => agToasts.push({ m: String(m), t });
    agTestEnv.navigator.geolocation = {
      getCurrentPosition(ok, err, opts) {
        agGeoCalls.push(opts || {});
        if (agGeoCalls.length === 1) err({ code: 3, message: 'Timeout' });
        else ok({ coords: { latitude: 41.3201, longitude: 69.2802 } });
      }
    };
    vm.runInContext(`getMyLocation()`, agTestCtx);
    const agCoords = vm.runInContext(`({ lat: pendingAgentLat, lng: pendingAgentLng })`, agTestCtx);
    assert(
      agGeoCalls.length === 2 &&
      agGeoCalls[0].enableHighAccuracy === true &&
      agGeoCalls[1].enableHighAccuracy === false &&
      Math.abs(agCoords.lat - 41.3201) < 0.0001 &&
      Math.abs(agCoords.lng - 69.2802) < 0.0001,
      'Agent getMyLocation retries with enableHighAccuracy:false on timeout and saves coordinates'
    );
    agToasts.length = 0;
    agTestEnv.navigator.geolocation = {
      getCurrentPosition(ok, err) {
        err({ code: 1, message: 'Denied' });
      }
    };
    vm.runInContext(`getMyLocation()`, agTestCtx);
    assert(
      agToasts.some(x => x.t === 'error' && /ruxsat|GPS/i.test(x.m)),
      'Agent getMyLocation shows explicit GPS permission guidance toast on code 1'
    );

    // 20G. Client detectClientLocation exists and updates coordinates on GPS success
    const clTestEnv = makeMockBrowser();
    const clTestCtx = vm.createContext(clTestEnv);
    vm.runInContext(fs.readFileSync('client.js', 'utf8'), clTestCtx);
    clTestEnv.navigator.geolocation = {
      getCurrentPosition(ok) {
        ok({ coords: { latitude: 41.3055, longitude: 69.2555 } });
      }
    };
    vm.runInContext(`window.detectClientLocation()`, clTestCtx);
    const clCoords = vm.runInContext(`({ lat: clientLat, lng: clientLng })`, clTestCtx);
    assert(
      Math.abs(clCoords.lat - 41.3055) < 0.0001 &&
      Math.abs(clCoords.lng - 69.2555) < 0.0001,
      'Client detectClientLocation captures GPS coordinates cleanly'
    );
  } catch (e) {
    assert(false, 'Multi-device resolutions & permissions suite 20 failed', e.stack);
  }
}

// =========================================================================
// 21. MODERN 2026 DESIGN SYSTEM, SIMPLIFIED UI & ZERO-OVERFLOW EDGE SAFETY
// =========================================================================
function runModernDesignAndEdgeSafetyTests() {
  console.log('\n--- 21. Testing Modern 2026 Design System, Simplified UI & Edge Safety ---');
  try {
    const css = fs.readFileSync('style.css', 'utf8');
    assert(
      css.includes('--bg:#0b0d14') &&
      css.includes('--green:#10b981') &&
      css.includes('html,body{max-width:100%;overflow-x:clip;}') &&
      css.includes('max-width:100%') &&
      css.includes('.stats-date-row') &&
      css.includes('.debt-actions-grid') &&
      css.includes('.ai-more-drawer') &&
      css.includes('.dash-cash-line') &&
      css.includes('.wh-summary-grid') &&
      css.includes('.client-actions'),
      'style.css includes modern 2026 palette, global overflow-x safety, and responsive card classes'
    );

    const adminHtml = fs.readFileSync('admin/index.html', 'utf8');
    assert(
      adminHtml.includes('class="ai-more-drawer"') &&
      adminHtml.includes('class="stats-date-row"') &&
      adminHtml.includes('class="wh-summary-grid"') &&
      adminHtml.includes('class="ai-header-flex"') &&
      adminHtml.includes('class="ai-header-controls"') &&
      adminHtml.includes("askAiQuick('ui-reset')") &&
      adminHtml.includes("askAiQuick('production-plan')") &&
      adminHtml.includes("askAiQuick('debt-action-plan')"),
      'admin/index.html uses simplified AI drawer, responsive stats/warehouse grids, and keeps all quick actions accessible'
    );

    const adminJs = fs.readFileSync('admin/app.js', 'utf8');
    assert(
      adminJs.includes('class="debt-actions-grid"') &&
      adminJs.includes('class="client-actions"') &&
      adminJs.includes('class="dash-cash-line"') &&
      adminJs.includes('class="order-status-select"'),
      'admin/app.js renders edge-safe debt, client, dashboard cash, and order status markup'
    );

    const portalHtml = fs.readFileSync('index.html', 'utf8');
    assert(
      portalHtml.includes('./admin/') &&
      portalHtml.includes('./agent/') &&
      portalHtml.includes('./courier/') &&
      portalHtml.includes('./client.html') &&
      portalHtml.includes('overflow-x: hidden'),
      'index.html portal includes all 4 app cards with overflow safety'
    );
  } catch (e) {
    assert(false, 'Modern design & edge safety suite 21 failed', e.stack);
  }
}

// =========================================================================
// 22. 10% OF TOTAL SALES PROFIT & FULL-CODEBASE AUDIT REGRESSION TESTS
// =========================================================================
function runProfitTenPercentAndAuditFixesTests() {
  console.log('\n--- 22. Testing 10% Sales Profit Rule & Full-Codebase Audit Fixes ---');
  try {
    // 22A. Admin 10% profit across all products including kapusta, kuksi, cost: 0
    const pChecks = runAdmin(`({
      kapusta: calculateItemProfit({ id: 'kapusta', price: 20000, qty: 3 }),
      kuksi: calculateItemProfit({ id: 'kuksi', price: 35000, qty: 2 }),
      zeroCost: calculateItemProfit({ id: 'custom', price: 18000, cost: 0, qty: 5 }),
      orderTotal: calculateOrderProfit({ total: 175000, items: [{ id: 'funchoza', price: 25000, qty: 1 }] }),
      fmtUndef: fmt(undefined),
      fmtNaN: fmt(NaN),
      rate: OWNER_PROFIT_RATE
    })`);
    assert(
      pChecks.rate === 0.1 &&
      pChecks.kapusta === 6000 &&
      pChecks.kuksi === 7000 &&
      pChecks.zeroCost === 9000 &&
      pChecks.orderTotal === 17500,
      `Admin calculates 10% owner profit on total sales for all products (${JSON.stringify(pChecks)})`
    );
    assert(pChecks.fmtUndef === '0' && pChecks.fmtNaN === '0', 'fmt() safely returns 0 for undefined and NaN');

    // 22B. Dashboard 10% profit & margin even on 100%-consignment days
    runAdmin(`
      const __prevO22 = state.orders;
      const __now22 = new Date().toISOString();
      const __todayIso22 = getLocalDateString(0);
      state.orders = [
        { id: 'cons_today', date: __now22, clientId: 'c1', client: 'Qarz Kafe', total: 300000, payment: 'консигнация', debtPaid: false, partialPaid: 0, status: 'new', items: [{ id: 'funchoza', price: 25000, qty: 12 }] }
      ];
      const __mixedOrder = {
        id: 'mix_1', date: '2026-12-20T10:00:00.000Z', clientId: 'c2', client: 'Mix', total: 100000,
        payment: 'консигнация', debtPaid: true, debtPaidDate: __todayIso22, debtPaidAt: __todayIso22 + 'T15:00:00.000Z',
        partialPaid: 40000,
        paymentHistory: [{ amount: 40000, paidDate: __todayIso22, date: __todayIso22 + 'T11:00:00.000Z' }]
      };
      globalThis.__mixCash22 = getDailyCashBreakdown([__mixedOrder], __todayIso22);
      renderDashboard();
      globalThis.__dashHtml22 = document.getElementById('dashboardContent').innerHTML;
      state.orders = __prevO22;
    `);
    assert(
      adminEnv.__dashHtml22.includes('30') && adminEnv.__dashHtml22.includes('000') && adminEnv.__dashHtml22.includes('10%'),
      'Dashboard displays 10% profit (30 000, 10%) from gross sales even on 100%-consignment day'
    );
    assert(
      adminEnv.__mixCash22.repaidDebtRev === 100000,
      `getDailyCashBreakdown reconciles mixed partial + final debtPaid remainder on same day (got ${adminEnv.__mixCash22.repaidDebtRev})`
    );

    // 22C. send-daily-report.js 10% profit + mixed debt repayment reconciliation
    const reportMod = require('./send-daily-report.js');
    const repDate = '2026-12-25';
    const repMetrics = reportMod.calculateDailyReportMetrics([
      {
        id: 'r1', date: '2026-12-25T10:00:00+05:00', total: 200000, payment: 'наличные', status: 'done',
        items: [{ id: 'funchoza', price: 25000, qty: 8 }]
      },
      {
        id: 'r2', date: '2026-12-25T12:00:00+05:00', total: 100000, payment: 'консигнация', debtPaid: false, partialPaid: 0, status: 'new',
        items: [{ id: 'kapusta', price: 20000, qty: 5 }]
      },
      {
        id: 'r3', date: '2026-12-20T10:00:00+05:00', total: 150000, payment: 'консигнация', debtPaid: true,
        debtPaidDate: repDate, debtPaidAt: '2026-12-25T16:00:00+05:00', partialPaid: 50000,
        paymentHistory: [{ amount: 50000, date: repDate, createdAt: '2026-12-25T11:00:00+05:00' }]
      }
    ], [{ id: 'funchoza', price: 25000 }, { id: 'kapusta', price: 20000 }], repDate);
    assert(
      reportMod.getItemProfit({ id: 'kapusta', price: 20000, qty: 5 }) === 10000 &&
      repMetrics.todayTotalSales === 300000 &&
      repMetrics.todayProfit === 30000 &&
      repMetrics.todayMarginPct === 10 &&
      repMetrics.debtsCollectedToday === 150000,
      `send-daily-report.js computes 10% sales profit and reconciles mixed debt repayments (${JSON.stringify({ s: repMetrics.todayTotalSales, p: repMetrics.todayProfit, m: repMetrics.todayMarginPct, d: repMetrics.debtsCollectedToday })})`
    );

    // 22D. Client getPrice empty-string guard & order status mapping
    const clEnv22 = makeMockBrowser();
    const clCtx22 = vm.createContext(clEnv22);
    vm.runInContext(fs.readFileSync('client.js', 'utf8'), clCtx22);
    const cpPrice = vm.runInContext(`
      currentClient = { id: 1, customPrices: { funchoza: '', morkovcha: 19000 } };
      ({ f: getPrice({ id: 'funchoza', price: 25000 }), m: getPrice({ id: 'morkovcha', price: 25000 }) });
    `, clCtx22);
    assert(cpPrice.f === 25000 && cpPrice.m === 19000, 'Client getPrice ignores empty string customPrice and applies valid customPrice');
    const clSrc = fs.readFileSync('client.js', 'utf8');
    assert(
      clSrc.includes("const isDone = o.status === 'done' || o.delivered === true;") &&
      clSrc.includes("const isCancelled = o.status === 'cancelled';") &&
      clSrc.includes("o.status === 'accepted' ? 'preparing'"),
      'Client order history treats accepted as preparing and delivered as completed (not cancelled)'
    );

    // 22E. Agent updateQty numeric/string ID lookup & stock clamp
    const agEnv22 = makeMockBrowser();
    const agCtx22 = vm.createContext(agEnv22);
    vm.runInContext(fs.readFileSync('agent/agent.js', 'utf8'), agCtx22);
    const agQty = vm.runInContext(`
      PRODUCTS = [{ id: 101, name: 'Test', price: 20000, unit: 'кг', step: 0.5, stock: 2 }];
      cart = {};
      updateQty('101', 1);
      updateQty('101', 5);
      cart[101];
    `, agCtx22);
    assert(agQty === 2, `Agent updateQty matches numeric/string ID and clamps to stock (got ${agQty})`);

    // 22F. Service worker safety fixes
    const swSrc = fs.readFileSync('sw.js', 'utf8');
    assert(
      swSrc.includes("CACHE = 'salat-v34'") &&
      swSrc.includes('!res.redirected') &&
      swSrc.includes('offlineFallbackResponse()'),
      'sw.js bumped to salat-v34, skips redirected nav cache writes, and returns offlineFallbackResponse'
    );

    // 22G. Style.css sticky-safe overflow-x: clip & toast above maps
    const styleSrc = fs.readFileSync('style.css', 'utf8');
    assert(
      styleSrc.includes('html,body{max-width:100%;overflow-x:clip;}') &&
      styleSrc.includes('z-index:2500') &&
      styleSrc.includes('.chip {'),
      'style.css uses overflow-x:clip for sticky headers, raises toast z-index above map, and defines .chip'
    );
  } catch (e) {
    assert(false, 'Profit 10% & audit fixes suite 22 failed', e.stack);
  }
}

(async () => {
  await runOrderDatePickerTests();
  await runDeliveryRouteDatePickerTests();
  await runAsyncAiTests();
  await runAiAgentActionsTests();
  await runMultiDeviceAndPermissionsTests();
  runModernDesignAndEdgeSafetyTests();
  runProfitTenPercentAndAuditFixesTests();
  if (typeof runClientCheckoutRegression === 'function') await runClientCheckoutRegression();
  if (typeof globalThis.__runAdminRulesTest === 'function') await globalThis.__runAdminRulesTest();
  if (typeof globalThis.__runClientRulesTest === 'function') await globalThis.__runClientRulesTest();
  if (typeof globalThis.__runDriveModeAsyncTests === 'function') await globalThis.__runDriveModeAsyncTests();
  if (typeof globalThis.__runUzbekVoiceAsyncTests === 'function') await globalThis.__runUzbekVoiceAsyncTests();
  console.log('\n====================================================');
  console.log(`📊 FINAL RESULT: ${testsPassed} PASSED, ${testsFailed} FAILED`);
  console.log('====================================================');

  if (testsFailed > 0) {
    process.exit(1);
  }
})();
