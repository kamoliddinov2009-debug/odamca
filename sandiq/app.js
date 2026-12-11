"use strict";

const $ = id => document.getElementById(id);

const STORAGE = {
  products: "sandiq_products_v1",
  profile: "sandiq_profile_v1",
  theme: "sandiq_theme_v1",
  customers: "sandiq_customers_v1",
  suppliers: "sandiq_suppliers_v1",
  cash: "sandiq_cash_v1",
  debts: "sandiq_debts_v1",
  plan: "sandiq_plan_v1"
};

function loadData(key, fallback) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return data ?? fallback;
  } catch {
    return fallback;
  }
}

let products = loadData(STORAGE.products, []);
let customers = loadData(STORAGE.customers, []);
let suppliers = loadData(STORAGE.suppliers, []);
let cashEntries = loadData(STORAGE.cash, []);
let debts = loadData(STORAGE.debts, []);

let profile = loadData(STORAGE.profile, {
  name: "Administrator",
  email: "admin@sandiq.uz",
  phone: ""
});

let currentPlan = localStorage.getItem(STORAGE.plan) || "Free";
let editingId = null;
let toastTimer;

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function saveProducts() { saveData(STORAGE.products, products); }
function saveCustomers() { saveData(STORAGE.customers, customers); }
function saveSuppliers() { saveData(STORAGE.suppliers, suppliers); }
function saveCash() { saveData(STORAGE.cash, cashEntries); }
function saveDebts() { saveData(STORAGE.debts, debts); }
function saveProfile() { saveData(STORAGE.profile, profile); }

function money(value) {
  return new Intl.NumberFormat("uz-UZ", {
    maximumFractionDigits: 0
  }).format(Number(value) || 0) + " so‘m";
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function makeId() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function todayKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(date) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("uz-UZ").format(new Date(date));
}

function getStatus(product) {
  if (Number(product.quantity) <= 0) return "out";
  if (Number(product.quantity) <= Number(product.minimum)) return "low";
  return "available";
}

function statusHTML(product) {
  const status = getStatus(product);
  const labels = {
    available: "Mavjud",
    low: "Kam qolgan",
    out: "Tugagan"
  };

  return `<span class="status-badge status-${status}">${labels[status]}</span>`;
}

/* PROFIL */

function updateProfileUI() {
  const initial = (profile.name.trim()[0] || "S").toUpperCase();

  $("topName").textContent = profile.name;
  $("menuName").textContent = profile.name;
  $("menuEmail").textContent = profile.email;
  $("welcomeName").textContent = profile.name;

  $("topAvatar").textContent = initial;
  $("menuAvatar").textContent = initial;
  $("profileAvatar").textContent = initial;
  $("profilePreviewName").textContent = profile.name;

  $("profileName").value = profile.name;
  $("profileEmail").value = profile.email;
  $("profilePhone").value = profile.phone || "";
}

function openModal(id) {
  $(id)?.classList.remove("hidden");
}

function closeModal(id) {
  $(id)?.classList.add("hidden");
}

function openProfile() {
  updateProfileUI();
  $("profileMenu").classList.add("hidden");
  openModal("profileModal");
}

/* SAHIFALAR */

const pages = [
  "dashboard",
  "products",
  "customers",
  "suppliers",
  "cash",
  "debts",
  "reports",
  "plans",
  "settings"
];

const titles = {
  dashboard: "Dashboard",
  products: "Mahsulotlar",
  customers: "Mijozlar",
  suppliers: "Yetkazib beruvchilar",
  cash: "Kunlik kassa",
  debts: "Qarzlar",
  reports: "Hisobotlar",
  plans: "Tariflar",
  settings: "Sozlamalar"
};

function showPage(page) {
  if (!pages.includes(page)) return;

  pages.forEach(name => {
    $(`${name}Page`).classList.toggle("hidden", name !== page);
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  $("pageTitle").textContent = titles[page];
  $("breadcrumb").textContent = titles[page];
  $("sidebar").classList.remove("open");

  if (page === "dashboard") renderDashboard();
  if (page === "products") renderProducts();
  if (page === "customers") renderCustomers();
  if (page === "suppliers") renderSuppliers();
  if (page === "cash") renderCash();
  if (page === "debts") renderDebts();
  if (page === "reports") renderReports();
}

/* MAHSULOTLAR */

function productMatches(product, query) {
  const q = query.toLocaleLowerCase("uz");

  return [
    product.name,
    product.sku,
    product.barcode,
    product.category,
    product.brand
  ].some(value =>
    String(value || "").toLocaleLowerCase("uz").includes(q)
  );
}

function renderProducts() {
  const query = $("productSearch").value.trim();
  const category = $("categoryFilter").value;
  const stock = $("stockFilter").value;

  const filtered = products.filter(product => {
    const matchesQuery = !query || productMatches(product, query);
    const matchesCategory = !category || product.category === category;
    const matchesStock = !stock || getStatus(product) === stock;

    return matchesQuery && matchesCategory && matchesStock;
  });

  $("productCount").textContent =
    `${filtered.length} ta mahsulot / jami ${products.length} ta`;

  if (!filtered.length) {
    $("productTable").innerHTML =
      `<tr><td colspan="8" class="empty">Mahsulot topilmadi.</td></tr>`;
    return;
  }

  $("productTable").innerHTML = filtered.map(product => `
    <tr>
      <td>
        <span class="product-name">${safeText(product.name)}</span>
        <span class="product-sub">${safeText(product.brand || "Brend ko‘rsatilmagan")}</span>
      </td>
      <td>${safeText(product.sku || "—")}</td>
      <td>${safeText(product.barcode || "—")}</td>
      <td>${safeText(product.category || "—")}</td>
      <td>${Number(product.quantity)} ${safeText(product.unit)}</td>
      <td>${money(product.price)}</td>
      <td>${statusHTML(product)}</td>
      <td>
        <div class="row-actions">
          <button class="small-action" data-view="${product.id}">Ko‘rish</button>
          <button class="small-action" data-edit="${product.id}">Tahrir</button>
          <button class="small-action delete" data-delete="${product.id}">O‘chirish</button>
        </div>
      </td>
    </tr>
  `).join("");
}

function renderDashboard() {
  const totalValue = products.reduce(
    (sum, product) =>
      sum + Number(product.quantity) * Number(product.cost), 0
  );

  const low = products.filter(p => getStatus(p) === "low").length;
  const out = products.filter(p => getStatus(p) === "out").length;
  const available = products.length - low - out;

  const percentage = products.length
    ? Math.round(available / products.length * 100)
    : 0;

  const todaySales = cashEntries
    .filter(item => item.date === todayKey() && item.type === "sale")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  $("statProducts").textContent = products.length;
  $("statWarehouses").textContent = "1";
  $("statValue").textContent = money(totalValue);
  $("statSales").textContent = money(todaySales);

  $("availableCount").textContent = available;
  $("lowCount").textContent = low;
  $("outCount").textContent = out;
  $("stockProgress").style.width = percentage + "%";

  const recent = [...products].reverse().slice(0, 5);

  $("recentProducts").innerHTML = recent.length
    ? recent.map(product => `
      <tr>
        <td><span class="product-name">${safeText(product.name)}</span></td>
        <td>${safeText(product.sku || "—")}</td>
        <td>${safeText(product.category || "—")}</td>
        <td>${Number(product.quantity)} ${safeText(product.unit)}</td>
        <td>${money(product.price)}</td>
        <td>${statusHTML(product)}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="6" class="empty">Hozircha mahsulot yo‘q. Yangi mahsulot qo‘shing.</td></tr>`;

  updateCategoryOptions();
}

function renderReports() {
  $("reportProducts").textContent = products.length;
  $("reportStock").textContent = products.reduce(
    (sum, p) => sum + Number(p.quantity), 0
  );

  $("reportValue").textContent = money(
    products.reduce(
      (sum, p) => sum + Number(p.quantity) * Number(p.cost), 0
    )
  );

  $("reportLow").textContent = products.filter(p =>
    getStatus(p) === "low" || getStatus(p) === "out"
  ).length;
}

function updateCategoryOptions() {
  const categories = [...new Set(
    products.map(p => p.category).filter(Boolean)
  )].sort();

  const selected = $("categoryFilter").value;

  $("categoryFilter").innerHTML =
    `<option value="">Barcha kategoriyalar</option>` +
    categories.map(category =>
      `<option value="${safeText(category)}">${safeText(category)}</option>`
    ).join("");

  $("categoryFilter").value =
    categories.includes(selected) ? selected : "";

  $("categoryOptions").innerHTML = categories.map(category =>
    `<option value="${safeText(category)}"></option>`
  ).join("");
}

function resetProductForm() {
  $("productForm").reset();
  $("editProductId").value = "";
  $("productModalTitle").textContent = "Mahsulot qo‘shish";
  $("productQuantity").value = 0;
  $("productMinimum").value = 5;
  editingId = null;
}

function openAddProduct() {
  resetProductForm();
  openModal("productModal");
}

function editProduct(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;

  editingId = id;
  $("productModalTitle").textContent = "Mahsulotni tahrirlash";
  $("editProductId").value = id;

  const fields = {
    productName: "name",
    productSku: "sku",
    productBarcode: "barcode",
    productCategory: "category",
    productBrand: "brand",
    productUnit: "unit",
    productQuantity: "quantity",
    productMinimum: "minimum",
    productCost: "cost",
    productPrice: "price",
    productBatch: "batch",
    productExpiry: "expiry",
    productDescription: "description"
  };

  Object.entries(fields).forEach(([elementId, key]) => {
    $(elementId).value = product[key] ?? "";
  });

  openModal("productModal");
}

function viewProduct(id) {
  const p = products.find(item => item.id === id);
  if (!p) return;

  alert(
    `Mahsulot: ${p.name}\n` +
    `SKU: ${p.sku || "—"}\n` +
    `Shtrix-kod: ${p.barcode || "—"}\n` +
    `Kategoriya: ${p.category || "—"}\n` +
    `Brend: ${p.brand || "—"}\n` +
    `Miqdor: ${p.quantity} ${p.unit}\n` +
    `Tannarxi: ${money(p.cost)}\n` +
    `Sotuv narxi: ${money(p.price)}\n` +
    `Partiya: ${p.batch || "—"}\n` +
    `Yaroqlilik muddati: ${p.expiry || "—"}\n` +
    `Tavsif: ${p.description || "—"}`
  );
}

function deleteProduct(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;

  if (!confirm(`"${product.name}" mahsulotini o‘chirmoqchimisiz?`)) {
    return;
  }

  products = products.filter(p => p.id !== id);
  saveProducts();
  renderAll();
  showToast("Mahsulot o‘chirildi.");
}

function handleProductSubmit(event) {
  event.preventDefault();

  const oldProduct = products.find(p => p.id === editingId);
  const imageFile = $("productImage").files[0];

  const product = {
    id: editingId || makeId(),
    name: $("productName").value.trim(),
    sku: $("productSku").value.trim(),
    barcode: $("productBarcode").value.trim(),
    category: $("productCategory").value.trim(),
    brand: $("productBrand").value.trim(),
    unit: $("productUnit").value,
    quantity: Number($("productQuantity").value),
    minimum: Number($("productMinimum").value),
    cost: Number($("productCost").value),
    price: Number($("productPrice").value),
    batch: $("productBatch").value.trim(),
    expiry: $("productExpiry").value,
    description: $("productDescription").value.trim(),
    image: oldProduct?.image || "",
    createdAt: oldProduct?.createdAt || new Date().toISOString()
  };

  if (!product.name) {
    showToast("Mahsulot nomini kiriting.");
    return;
  }

  if (products.some(p =>
    p.id !== product.id && product.sku && p.sku === product.sku
  )) {
    showToast("Bu SKU kodi oldin ishlatilgan.");
    return;
  }

  if (products.some(p =>
    p.id !== product.id && product.barcode && p.barcode === product.barcode
  )) {
    showToast("Bu shtrix-kod oldin ishlatilgan.");
    return;
  }

  const save = () => {
    if (editingId) {
      products = products.map(p => p.id === editingId ? product : p);
      showToast("Mahsulot yangilandi.");
    } else {
      products.push(product);
      showToast("Yangi mahsulot qo‘shildi.");
    }

    saveProducts();
    closeModal("productModal");
    resetProductForm();
    renderAll();
  };

  if (imageFile) {
    if (imageFile.size > 500000) {
      showToast("Rasm hajmi 500 KB dan oshmasin.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      product.image = reader.result;
      save();
    };

    reader.readAsDataURL(imageFile);
  } else {
    save();
  }
}

/* MIJOZLAR */

function customerDebtTotal(customerId) {
  return debts
    .filter(debt => debt.customerId === customerId)
    .reduce((sum, debt) =>
      sum + Math.max(0, Number(debt.amount) - Number(debt.paid)), 0
    );
}

function renderCustomers() {
  $("customerTable").innerHTML = customers.length
    ? customers.map(customer => `
      <tr>
        <td>${safeText(customer.name)}</td>
        <td>${safeText(customer.phone || "—")}</td>
        <td>${money(customerDebtTotal(customer.id))}</td>
        <td>${safeText(customer.note || "—")}</td>
        <td><button class="small-action delete" data-delete-customer="${customer.id}">O‘chirish</button></td>
      </tr>
    `).join("")
    : `<tr><td colspan="5" class="empty">Hozircha mijoz yo‘q.</td></tr>`;

  updateCustomerSelects();
}

function handleCustomerSubmit(event) {
  event.preventDefault();

  const name = $("customerName").value.trim();
  if (!name) return;

  customers.push({
    id: makeId(),
    name,
    phone: $("customerPhone").value.trim(),
    note: $("customerNote").value.trim(),
    createdAt: new Date().toISOString()
  });

  saveCustomers();
  $("customerForm").reset();
  renderCustomers();
  showToast("Mijoz qo‘shildi.");
}

function deleteCustomer(id) {
  const hasDebt = debts.some(d =>
    d.customerId === id && Number(d.amount) > Number(d.paid)
  );

  if (hasDebt) {
    showToast("Bu mijozda ochiq qarz bor. Avval qarzni yoping.");
    return;
  }

  if (!confirm("Mijozni o‘chirmoqchimisiz?")) return;

  customers = customers.filter(c => c.id !== id);
  saveCustomers();
  renderCustomers();
  showToast("Mijoz o‘chirildi.");
}

function updateCustomerSelects() {
  const options = customers.map(c =>
    `<option value="${c.id}">${safeText(c.name)}</option>`
  ).join("");

  $("debtCustomer").innerHTML =
    `<option value="">Mijozni tanlang</option>${options}`;
}

/* YETKAZIB BERUVCHILAR */

function renderSuppliers() {
  $("supplierTable").innerHTML = suppliers.length
    ? suppliers.map(supplier => `
      <tr>
        <td>${safeText(supplier.name)}</td>
        <td>${safeText(supplier.phone || "—")}</td>
        <td>${safeText(supplier.note || "—")}</td>
        <td><button class="small-action delete" data-delete-supplier="${supplier.id}">O‘chirish</button></td>
      </tr>
    `).join("")
    : `<tr><td colspan="4" class="empty">Yetkazib beruvchi yo‘q.</td></tr>`;
}

function handleSupplierSubmit(event) {
  event.preventDefault();

  const name = $("supplierName").value.trim();
  if (!name) return;

  suppliers.push({
    id: makeId(),
    name,
    phone: $("supplierPhone").value.trim(),
    note: $("supplierNote").value.trim()
  });

  saveSuppliers();
  $("supplierForm").reset();
  renderSuppliers();
  showToast("Yetkazib beruvchi qo‘shildi.");
}

function deleteSupplier(id) {
  if (!confirm("Yetkazib beruvchini o‘chirmoqchimisiz?")) return;

  suppliers = suppliers.filter(s => s.id !== id);
  saveSuppliers();
  renderSuppliers();
  showToast("Yetkazib beruvchi o‘chirildi.");
}

/* KUNLIK KASSA */

function renderCash() {
  const todayEntries = cashEntries.filter(
    item => item.date === todayKey()
  );

  const total = type => todayEntries
    .filter(item => item.type === type)
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const income = total("sale");
  const purchases = total("purchase");
  const expenses = total("expense");

  $("cashIncome").textContent = money(income);
  $("cashPurchases").textContent = money(purchases);
  $("cashExpenses").textContent = money(expenses);
  $("cashBalance").textContent = money(income - purchases - expenses);

  const sorted = [...cashEntries].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  $("cashTable").innerHTML = sorted.length
    ? sorted.map(item => `
      <tr>
        <td>${new Date(item.createdAt).toLocaleString("uz-UZ")}</td>
        <td>${cashTypeLabel(item.type)}</td>
        <td>${safeText(item.description || "—")}</td>
        <td>${safeText(item.method)}</td>
        <td>${money(item.amount)}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="5" class="empty">Kassa amallari hali yo‘q.</td></tr>`;
}

function cashTypeLabel(type) {
  return {
    sale: "Savdo tushumi",
    purchase: "Mahsulot xaridi",
    expense: "Boshqa xarajat"
  }[type] || type;
}

function handleCashSubmit(event) {
  event.preventDefault();

  const amount = Number($("cashAmount").value);
  const type = $("cashType").value;

  if (!Number.isFinite(amount) || amount <= 0) {
    showToast("To‘g‘ri summa kiriting.");
    return;
  }

  cashEntries.push({
    id: makeId(),
    type,
    amount,
    method: $("cashMethod").value,
    description: $("cashDescription").value.trim(),
    date: todayKey(),
    createdAt: new Date().toISOString()
  });

  saveCash();
  $("cashForm").reset();
  renderCash();
  renderDashboard();
  showToast("Kassa amali saqlandi.");
}

/* QARZLAR VA TO‘LOVLAR */

function debtRemaining(debt) {
  return Math.max(0, Number(debt.amount) - Number(debt.paid));
}

function debtCustomerName(debt) {
  return customers.find(c => c.id === debt.customerId)?.name || "Noma’lum mijoz";
}

function isOverdue(debt) {
  return debtRemaining(debt) > 0 && debt.dueDate < todayKey();
}

function updateDebtSelects() {
  const openDebts = debts.filter(d => debtRemaining(d) > 0);

  const options = openDebts.map(debt => `
    <option value="${debt.id}">
      ${safeText(debtCustomerName(debt))} — ${money(debtRemaining(debt))}
    </option>
  `).join("");

  $("paymentDebt").innerHTML =
    `<option value="">Qarzni tanlang</option>${options}`;

  $("smsDebt").innerHTML =
    `<option value="">Qarzdorni tanlang</option>${options}`;
}

function renderDebts() {
  const openDebts = debts.filter(d => debtRemaining(d) > 0);

  const total = openDebts.reduce(
    (sum, debt) => sum + debtRemaining(debt), 0
  );

  const overdue = openDebts.filter(isOverdue).reduce(
    (sum, debt) => sum + debtRemaining(debt), 0
  );

  const paid = debts.reduce(
    (sum, debt) => sum + Number(debt.paid), 0
  );

  $("debtTotal").textContent = money(total);
  $("debtOverdue").textContent = money(overdue);
  $("debtCount").textContent = openDebts.length;
  $("debtPaid").textContent = money(paid);

  $("debtTable").innerHTML = debts.length
    ? [...debts].reverse().map(debt => {
      const remaining = debtRemaining(debt);
      const status = remaining <= 0
        ? "Yopilgan"
        : isOverdue(debt) ? "Muddati o‘tgan" : "Ochiq";

      return `
        <tr>
          <td>${safeText(debtCustomerName(debt))}</td>
          <td>${money(debt.amount)}</td>
          <td>${money(debt.paid)}</td>
          <td>${money(remaining)}</td>
          <td>${formatDate(debt.dueDate)}</td>
          <td>${safeText(status)}</td>
          <td>
            <button class="small-action" data-debt-history="${debt.id}">Tarix</button>
            <button class="small-action delete" data-delete-debt="${debt.id}">O‘chirish</button>
          </td>
        </tr>
      `;
    }).join("")
    : `<tr><td colspan="7" class="empty">Hozircha qarzlar yo‘q.</td></tr>`;

  updateDebtSelects();
}

function handleDebtSubmit(event) {
  event.preventDefault();

  const customerId = $("debtCustomer").value;
  const amount = Number($("debtAmount").value);
  const dueDate = $("debtDue").value;

  if (!customerId || amount <= 0 || !dueDate) {
    showToast("Barcha kerakli maydonlarni to‘ldiring.");
    return;
  }

  debts.push({
    id: makeId(),
    customerId,
    amount,
    paid: 0,
    dueDate,
    note: $("debtNote").value.trim(),
    payments: [],
    createdAt: new Date().toISOString()
  });

  saveDebts();
  $("debtForm").reset();
  renderDebts();
  renderCustomers();
  showToast("Qarz yozuvi saqlandi.");
}

function handlePaymentSubmit(event) {
  event.preventDefault();

  const debt = debts.find(d => d.id === $("paymentDebt").value);
  const amount = Number($("paymentAmount").value);

  if (!debt || amount <= 0) {
    showToast("Qarzni va to‘lov summasini tanlang.");
    return;
  }

  if (amount > debtRemaining(debt)) {
    showToast("To‘lov qarz qoldig‘idan ko‘p bo‘lishi mumkin emas.");
    return;
  }

  const method = $("paymentMethod").value;

  debt.paid = Number(debt.paid) + amount;
  debt.payments.push({
    id: makeId(),
    amount,
    method,
    date: new Date().toISOString()
  });

  cashEntries.push({
    id: makeId(),
    type: "sale",
    amount,
    method,
    description: `Qarz to‘lovi: ${debtCustomerName(debt)}`,
    date: todayKey(),
    createdAt: new Date().toISOString()
  });

  saveDebts();
  saveCash();

  $("paymentForm").reset();
  renderDebts();
  renderCash();
  renderDashboard();
  renderCustomers();

  showToast("Qarz to‘lovi saqlandi.");
}

function showDebtHistory(id) {
  const debt = debts.find(d => d.id === id);
  if (!debt) return;

  const history = (debt.payments || []).map(p =>
    `${formatDate(p.date)} — ${money(p.amount)} (${p.method})`
  ).join("\n");

  alert(
    `Mijoz: ${debtCustomerName(debt)}\n` +
    `Jami qarz: ${money(debt.amount)}\n` +
    `To‘langan: ${money(debt.paid)}\n` +
    `Qoldiq: ${money(debtRemaining(debt))}\n\n` +
    `To‘lovlar tarixi:\n${history || "Hali to‘lov yo‘q."}`
  );
}

function deleteDebt(id) {
  const debt = debts.find(d => d.id === id);
  if (!debt) return;

  if (!confirm("Qarz yozuvini o‘chirmoqchimisiz?")) return;

  debts = debts.filter(d => d.id !== id);
  saveDebts();
  renderDebts();
  renderCustomers();
  showToast("Qarz yozuvi o‘chirildi.");
}

/* SMS ESLATMA */

function handleSmsSubmit(event) {
  event.preventDefault();

  const debt = debts.find(d => d.id === $("smsDebt").value);
  if (!debt) {
    showToast("Qarzdorni tanlang.");
    return;
  }

  const customer = customers.find(c => c.id === debt.customerId);

  if (!customer?.phone) {
    showToast("Mijozning telefon raqami kiritilmagan.");
    return;
  }

  const message =
    `Assalomu alaykum, ${customer.name}. ` +
    `Sandiq.uz eslatmasi: sizning qarzingiz ${money(debtRemaining(debt))}. ` +
    `To‘lov muddati: ${formatDate(debt.dueDate)}. Rahmat.`;

  const phone = customer.phone.replace(/[^\d+]/g, "");
  const smsUrl = `sms:${phone}?body=${encodeURIComponent(message)}`;

  window.location.href = smsUrl;
}

/* TARIFLAR */

function renderPlan() {
  $("currentPlan").textContent = currentPlan;

  document.querySelectorAll("[data-plan]").forEach(button => {
    button.textContent =
      button.dataset.plan === currentPlan
        ? "Tanlangan tarif"
        : `${button.dataset.plan} tanlash`;
  });
}

function choosePlan(plan) {
  const prices = {
    Free: 0,
    Start: 50000,
    Business: 99000,
    Premium: 200000
  };

  if (!(plan in prices)) return;

  if (plan !== "Free") {
    const confirmed = confirm(
      `${plan} tarifi oyiga ${money(prices[plan])} turadi. ` +
      `Demo rejimida tarifni tanlaysizmi?`
    );

    if (!confirmed) return;
  }

  currentPlan = plan;
  localStorage.setItem(STORAGE.plan, plan);
  renderPlan();

  showToast(`${plan} tarifi tanlandi. Bu hozircha demo rejimi.`);
}

/* UMUMIY FUNKSIYALAR */

function renderAll() {
  renderDashboard();
  renderProducts();
  renderCustomers();
  renderSuppliers();
  renderCash();
  renderDebts();
  renderReports();
  renderPlan();
}

function exportCSV() {
  const headers = [
    "Mahsulot", "SKU", "Shtrix-kod", "Kategoriya",
    "Miqdor", "Birlik", "Tannarx", "Sotuv narxi"
  ];

  const rows = products.map(p => [
    p.name, p.sku, p.barcode, p.category,
    p.quantity, p.unit, p.cost, p.price
  ]);

  const csv = [headers, ...rows].map(row =>
    row.map(value =>
      `"${String(value ?? "").replace(/"/g, '""')}"`
    ).join(";")
  ).join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = "sandiq-mahsulotlar.csv";
  a.click();

  URL.revokeObjectURL(url);
}

function backupData() {
  const data = {
    products,
    profile,
    customers,
    suppliers,
    cashEntries,
    debts,
    currentPlan,
    createdAt: new Date().toISOString()
  };

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = "sandiq-backup.json";
  a.click();

  URL.revokeObjectURL(url);
  showToast("Zaxira fayli tayyorlandi.");
}

function toggleTheme() {
  document.body.classList.toggle("light");

  const theme = document.body.classList.contains("light")
    ? "light"
    : "dark";

  localStorage.setItem(STORAGE.theme, theme);
}

/* KUNLIK HISOBOT */

function closeDayReport() {
  const todayEntries = cashEntries.filter(
    item => item.date === todayKey()
  );

  const total = type => todayEntries
    .filter(item => item.type === type)
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const report = [
    "SANDIQ.UZ — KUNLIK HISOBOT",
    `Sana: ${formatDate(todayKey())}`,
    `Savdo tushumi: ${money(total("sale"))}`,
    `Xaridlar: ${money(total("purchase"))}`,
    `Xarajatlar: ${money(total("expense"))}`,
    `Sof pul farqi: ${money(total("sale") - total("purchase") - total("expense"))}`,
    `Kassa amallari soni: ${todayEntries.length}`
  ].join("\n");

  const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = `sandiq-kunlik-hisobot-${todayKey()}.txt`;
  a.click();

  URL.revokeObjectURL(url);
}

/* ISHGA TUSHIRISH */

function initialize() {
  const savedTheme = localStorage.getItem(STORAGE.theme);

  if (savedTheme === "light") {
    document.body.classList.add("light");
  }

  $("todayDate").textContent = new Intl.DateTimeFormat("uz-UZ", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date());

  updateProfileUI();
  renderAll();
}

/* NAVIGATSIYA */

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.go);
  });
});

/* PROFIL */

$("profileButton").addEventListener("click", event => {
  event.stopPropagation();
  $("profileMenu").classList.toggle("hidden");
});

document.addEventListener("click", event => {
  if (!event.target.closest(".profile-wrap")) {
    $("profileMenu").classList.add("hidden");
  }
});

$("openProfile").addEventListener("click", openProfile);

$("profileForm").addEventListener("submit", event => {
  event.preventDefault();

  profile = {
    name: $("profileName").value.trim(),
    email: $("profileEmail").value.trim(),
    phone: $("profilePhone").value.trim()
  };

  if (!profile.name || !profile.email) {
    showToast("Ism va emailni to‘ldiring.");
    return;
  }

  saveProfile();
  updateProfileUI();
  closeModal("profileModal");
  showToast("Profil muvaffaqiyatli saqlandi.");
});

$("logoutButton").addEventListener("click", () => {
  if (confirm("Chiqishni xohlaysizmi?")) {
    showToast("Demo rejimida haqiqiy login hali ulanmagan.");
    $("profileMenu").classList.add("hidden");
  }
});

/* MAHSULOTLAR TUGMALARI */

$("addProductButton").addEventListener("click", openAddProduct);
$("quickAdd").addEventListener("click", openAddProduct);
$("productForm").addEventListener("submit", handleProductSubmit);

$("productSearch").addEventListener("input", renderProducts);
$("categoryFilter").addEventListener("change", renderProducts);
$("stockFilter").addEventListener("change", renderProducts);

$("productTable").addEventListener("click", event => {
  const view = event.target.closest("[data-view]");
  const edit = event.target.closest("[data-edit]");
  const del = event.target.closest("[data-delete]");

  if (view) viewProduct(view.dataset.view);
  if (edit) editProduct(edit.dataset.edit);
  if (del) deleteProduct(del.dataset.delete);
});

/* UMUMIY QIDIRUV */

$("globalSearch").addEventListener("input", event => {
  const query = event.target.value.trim();

  showPage("products");
  $("productSearch").value = query;
  renderProducts();
});

document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    $("globalSearch").focus();
  }

  if (event.key === "Escape") {
    closeModal("productModal");
    closeModal("profileModal");
    $("profileMenu").classList.add("hidden");
  }
});

/* MODALLAR */

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    closeModal(button.dataset.close);
  });
});

document.querySelectorAll(".modal").forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal(modal.id);
  });
});

/* MIJOZLAR TUGMALARI */

$("customerForm").addEventListener("submit", handleCustomerSubmit);

$("customerTable").addEventListener("click", event => {
  const button = event.target.closest("[data-delete-customer]");
  if (button) deleteCustomer(button.dataset.deleteCustomer);
});

/* YETKAZIB BERUVCHILAR TUGMALARI */

$("supplierForm").addEventListener("submit", handleSupplierSubmit);

$("supplierTable").addEventListener("click", event => {
  const button = event.target.closest("[data-delete-supplier]");
  if (button) deleteSupplier(button.dataset.deleteSupplier);
});

/* KASSA TUGMALARI */

$("cashForm").addEventListener("submit", handleCashSubmit);

/* QARZ TUGMALARI */

$("debtForm").addEventListener("submit", handleDebtSubmit);
$("paymentForm").addEventListener("submit", handlePaymentSubmit);
$("smsForm").addEventListener("submit", handleSmsSubmit);

$("debtTable").addEventListener("click", event => {
  const history = event.target.closest("[data-debt-history]");
  const del = event.target.closest("[data-delete-debt]");

  if (history) showDebtHistory(history.dataset.debtHistory);
  if (del) deleteDebt(del.dataset.deleteDebt);
});

/* TARIFLAR */

document.querySelectorAll("[data-plan]").forEach(button => {
  button.addEventListener("click", () => {
    choosePlan(button.dataset.plan);
  });
});

$("premiumBtn").addEventListener("click", () => {
  showPage("plans");
});

/* DIZAYN, HISOBOT, ZAXIRA */

$("themeToggle").addEventListener("click", toggleTheme);
$("settingsTheme").addEventListener("click", toggleTheme);
$("exportButton").addEventListener("click", exportCSV);
$("backupButton").addEventListener("click", backupData);

/* MOBIL MENYU */

$("mobileMenu").addEventListener("click", () => {
  $("sidebar").classList.toggle("open");
});

/* BOSHLASH */

initialize();