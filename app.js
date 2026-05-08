const STORAGE_KEY = "ggcuentas.local.v1";

const state = loadState();
let currentView = "principal";
let editingProductId = null;

const productForm = document.getElementById("productForm");
const entryForm = document.getElementById("entryForm");
const viewButtons = document.querySelectorAll(".module-btn");
const viewPanels = document.querySelectorAll(".view-panel");
const productIdInput = document.getElementById("productId");
const productSubmitBtn = document.getElementById("productSubmitBtn");
const cancelProductEditBtn = document.getElementById("cancelProductEditBtn");
const productTableBody = document.getElementById("productTableBody");
const productSelect = document.getElementById("entryProduct");
const entryDateInput = document.getElementById("entryDate");
const entryTableBody = document.getElementById("entryTableBody");
const kpiGrid = document.getElementById("kpiGrid");
const periodCards = document.getElementById("periodCards");
const weeklyList = document.getElementById("weeklyList");
const monthlyList = document.getElementById("monthlyList");
const yearlyList = document.getElementById("yearlyList");
const clearAllBtn = document.getElementById("clearAllBtn");

entryDateInput.value = todayAsInputValue();

productForm.addEventListener("submit", onProductSubmit);
entryForm.addEventListener("submit", onEntrySubmit);
clearAllBtn.addEventListener("click", onClearAll);
cancelProductEditBtn.addEventListener("click", cancelProductEdit);
viewButtons.forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));

renderAll();

function setView(viewName) {
  currentView = viewName;

  for (const button of viewButtons) {
    button.classList.toggle("is-active", button.dataset.view === viewName);
  }

  for (const panel of viewPanels) {
    panel.hidden = panel.dataset.view !== viewName;
  }
}

function onProductSubmit(event) {
  event.preventDefault();

  const formData = new FormData(productForm);
  const productId = String(formData.get("productId") || "").trim();
  const name = String(formData.get("productName") || "").trim();
  const note = String(formData.get("productNote") || "").trim();
  const link = normalizeUrl(String(formData.get("productLink") || "").trim());

  if (!name) return;

  const duplicated = state.products.some((p) => {
    if (productId && p.id === productId) return false;
    return p.name.toLowerCase() === name.toLowerCase();
  });
  if (duplicated) {
    alert("Ese producto ya existe.");
    return;
  }

  if (productId) {
    const product = state.products.find((item) => item.id === productId);
    if (!product) {
      alert("Producto invalido.");
      cancelProductEdit();
      return;
    }

    product.name = name;
    product.note = note;
    product.link = link;

    for (const entry of state.entries.filter((item) => item.productId === productId)) {
      entry.productName = name;
      entry.productLink = link;
    }
  } else {
    state.products.push({
      id: crypto.randomUUID(),
      name,
      note,
      link,
      createdAt: new Date().toISOString(),
    });
  }

  saveState();
  cancelProductEdit();
  renderAll();
}

function beginProductEdit(productId) {
  const product = state.products.find((item) => item.id === productId);
  if (!product) return;

  editingProductId = product.id;
  productIdInput.value = product.id;
  productForm.productName.value = product.name;
  productForm.productNote.value = product.note || "";
  productForm.productLink.value = product.link || "";
  productSubmitBtn.textContent = "Actualizar producto";
  cancelProductEditBtn.hidden = false;
  setView("principal");
  productForm.productName.focus();
}

function cancelProductEdit() {
  editingProductId = null;
  productForm.reset();
  productIdInput.value = "";
  productSubmitBtn.textContent = "Guardar producto";
  cancelProductEditBtn.hidden = true;
}

function deleteProduct(productId) {
  const product = state.products.find((item) => item.id === productId);
  if (!product) return;

  const linkedEntries = state.entries.filter((entry) => entry.productId === productId).length;
  const message = linkedEntries > 0
    ? `Eliminaras el producto y ${linkedEntries} movimiento(s) relacionados. Quieres continuar?`
    : "Eliminaras este producto. Quieres continuar?";

  if (!confirm(message)) return;

  state.products = state.products.filter((item) => item.id !== productId);
  state.entries = state.entries.filter((entry) => entry.productId !== productId);

  if (editingProductId === productId) {
    cancelProductEdit();
  }

  saveState();
  renderAll();
}

function onEntrySubmit(event) {
  event.preventDefault();

  if (state.products.length === 0) {
    alert("Primero agrega al menos un producto.");
    return;
  }

  const formData = new FormData(entryForm);
  const productId = String(formData.get("entryProduct") || "");
  const date = String(formData.get("entryDate") || "");
  const buyPrice = Number(formData.get("buyPrice"));
  const sellPrice = Number(formData.get("sellPrice"));
  const quantity = Number(formData.get("quantity"));

  if (!productId || !date || !Number.isFinite(buyPrice) || !Number.isFinite(sellPrice)) {
    alert("Revisa los datos del movimiento.");
    return;
  }
  if (quantity <= 0) {
    alert("La cantidad debe ser mayor a 0.");
    return;
  }

  const product = state.products.find((p) => p.id === productId);
  if (!product) {
    alert("Producto invalido.");
    return;
  }

  state.entries.push({
    id: crypto.randomUUID(),
    productId,
    productName: product.name,
    productLink: product.link || "",
    date,
    buyPrice,
    sellPrice,
    quantity,
    createdAt: new Date().toISOString(),
  });

  saveState();
  entryForm.reset();
  entryDateInput.value = todayAsInputValue();
  renderAll();
}

function onClearAll() {
  if (!confirm("Esto borrara productos y movimientos. Quieres continuar?")) {
    return;
  }
  state.products = [];
  state.entries = [];
  saveState();
  renderAll();
}

function deleteEntry(id) {
  state.entries = state.entries.filter((e) => e.id !== id);
  saveState();
  renderAll();
}

function renderAll() {
  renderProductSelect();
  renderProductTable();
  renderEntryTable();
  renderKpis();
  renderPeriods();
  renderGroupedHistory();
}

function renderProductTable() {
  productTableBody.innerHTML = "";

  const sorted = [...state.products].sort((a, b) => a.name.localeCompare(b.name));

  if (sorted.length === 0) {
    const row = document.createElement("tr");
    row.innerHTML = '<td colspan="4" class="empty">Sin productos aun</td>';
    productTableBody.appendChild(row);
    return;
  }

  for (const product of sorted) {
    const row = document.createElement("tr");
    const linkedCount = state.entries.filter((entry) => entry.productId === product.id).length;
    const link = normalizeUrl(product.link || "");

    row.innerHTML = `
      <td>${escapeHtml(product.name)}</td>
      <td>${product.note ? escapeHtml(product.note) : '<span class="muted">Sin nota</span>'}</td>
      <td>${link ? `<a href="${escapeAttribute(link)}" target="_blank" rel="noopener noreferrer">Abrir</a>` : '<span class="muted">Sin link</span>'}<div class="cell-meta">${linkedCount} movimiento(s)</div></td>
      <td>
        <div class="table-actions">
          <button type="button" class="btn small ghost edit-product-btn" data-product-id="${product.id}">Editar</button>
          <button type="button" class="delete-btn small" data-delete-product-id="${product.id}">Borrar</button>
        </div>
      </td>
    `;
    productTableBody.appendChild(row);
  }

  productTableBody.querySelectorAll(".edit-product-btn").forEach((btn) => {
    btn.addEventListener("click", () => beginProductEdit(btn.dataset.productId));
  });

  productTableBody.querySelectorAll("[data-delete-product-id]").forEach((btn) => {
    btn.addEventListener("click", () => deleteProduct(btn.dataset.deleteProductId));
  });
}

function renderProductSelect() {
  productSelect.innerHTML = "";

  if (state.products.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Sin productos";
    productSelect.appendChild(option);
    productSelect.disabled = true;
    return;
  }

  productSelect.disabled = false;
  for (const product of state.products) {
    const option = document.createElement("option");
    option.value = product.id;
    option.textContent = product.note
      ? `${product.name} - ${product.note}`
      : product.name;
    productSelect.appendChild(option);
  }
}

function renderEntryTable() {
  entryTableBody.innerHTML = "";

  const sorted = [...state.entries].sort((a, b) => b.date.localeCompare(a.date));

  if (sorted.length === 0) {
    const row = document.createElement("tr");
    row.innerHTML = '<td colspan="7" class="empty">Sin movimientos aun</td>';
    entryTableBody.appendChild(row);
    return;
  }

  for (const entry of sorted) {
    const tr = document.createElement("tr");
    const profit = calcEntryProfit(entry);
    const productLink = normalizeUrl(entry.productLink || "");
    const productCell = escapeHtml(entry.productName);
    const linkCell = productLink
      ? `<a href="${escapeAttribute(productLink)}" target="_blank" rel="noopener noreferrer">Abrir</a>`
      : '<span class="muted">Sin link</span>';

    tr.innerHTML = `
      <td>${formatDate(entry.date)}</td>
      <td>${productCell}</td>
      <td>${linkCell}</td>
      <td>${formatMoney(entry.buyPrice)}</td>
      <td>${formatMoney(entry.sellPrice)}</td>
      <td>${entry.quantity}</td>
      <td class="${profit >= 0 ? "positive" : "negative"}">${formatMoney(profit)}</td>
      <td><button type="button" class="delete-btn" data-entry-id="${entry.id}">Borrar</button></td>
    `;
    entryTableBody.appendChild(tr);
  }

  entryTableBody.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", () => deleteEntry(btn.dataset.entryId));
  });
}

function renderKpis() {
  const totals = aggregate(state.entries);

  const items = [
    ["Invertido", formatMoney(totals.invested)],
    ["Ingresos", formatMoney(totals.revenue)],
    ["Ganancia", formatMoney(totals.profit), totals.profit >= 0],
    ["Margen", `${totals.margin.toFixed(2)}%`],
  ];

  kpiGrid.innerHTML = "";
  for (const [label, value, isProfit] of items) {
    const div = document.createElement("div");
    div.className = "kpi";
    div.innerHTML = `
      <div class="kpi-label">${label}</div>
      <div class="kpi-value ${isProfit === false ? "negative" : isProfit ? "positive" : ""}">${value}</div>
    `;
    kpiGrid.appendChild(div);
  }
}

function renderPeriods() {
  const now = new Date();
  const entries = state.entries;

  const currentWeek = entries.filter((e) => isSameWeek(new Date(e.date), now));
  const currentMonth = entries.filter((e) => isSameMonth(new Date(e.date), now));
  const currentYear = entries.filter((e) => isSameYear(new Date(e.date), now));

  const periodInfo = [
    ["Semana actual", aggregate(currentWeek)],
    ["Mes actual", aggregate(currentMonth)],
    ["Anio actual", aggregate(currentYear)],
  ];

  periodCards.innerHTML = "";

  for (const [label, data] of periodInfo) {
    const card = document.createElement("article");
    card.className = "period-card";
    card.innerHTML = `
      <div class="period-label">${label}</div>
      <div class="period-value ${data.profit >= 0 ? "positive" : "negative"}">${formatMoney(data.profit)}</div>
      <small>Inv: ${formatMoney(data.invested)} | Ing: ${formatMoney(data.revenue)}</small>
    `;
    periodCards.appendChild(card);
  }
}

function renderGroupedHistory() {
  renderHistoryList(weeklyList, groupEntriesBy(state.entries, "week"));
  renderHistoryList(monthlyList, groupEntriesBy(state.entries, "month"));
  renderHistoryList(yearlyList, groupEntriesBy(state.entries, "year"));
}

function renderHistoryList(container, groups) {
  container.innerHTML = "";

  const entries = Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 8);

  if (entries.length === 0) {
    container.innerHTML = '<li class="empty">Sin datos aun</li>';
    return;
  }

  for (const [label, rows] of entries) {
    const totals = aggregate(rows);
    const li = document.createElement("li");
    li.className = "history-item";
    li.innerHTML = `
      <strong>${label}</strong>
      <span>Ganancia: <b class="${totals.profit >= 0 ? "positive" : "negative"}">${formatMoney(totals.profit)}</b></span><br />
      <span>Inv: ${formatMoney(totals.invested)} | Ing: ${formatMoney(totals.revenue)}</span>
    `;
    container.appendChild(li);
  }
}

function groupEntriesBy(entries, period) {
  const groups = {};

  for (const entry of entries) {
    const d = new Date(entry.date + "T00:00:00");
    let key = "";

    if (period === "week") {
      const { year, week } = getIsoWeekInfo(d);
      key = `${year}-W${String(week).padStart(2, "0")}`;
    }
    if (period === "month") {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    }
    if (period === "year") {
      key = `${d.getFullYear()}`;
    }

    if (!groups[key]) groups[key] = [];
    groups[key].push(entry);
  }

  return groups;
}

function aggregate(entries) {
  let invested = 0;
  let revenue = 0;

  for (const entry of entries) {
    invested += entry.buyPrice * entry.quantity;
    revenue += entry.sellPrice * entry.quantity;
  }

  const profit = revenue - invested;
  const margin = invested > 0 ? (profit / invested) * 100 : 0;

  return { invested, revenue, profit, margin };
}

function calcEntryProfit(entry) {
  return (entry.sellPrice - entry.buyPrice) * entry.quantity;
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { products: [], entries: [] };

  try {
    const parsed = JSON.parse(raw);
    const products = Array.isArray(parsed.products)
      ? parsed.products.map((product) => ({
          ...product,
          link: typeof product.link === "string" ? product.link : "",
        }))
      : [];
    const entries = Array.isArray(parsed.entries)
      ? parsed.entries.map((entry) => {
          const product = products.find((item) => item.id === entry.productId);
          return {
            ...entry,
            productName: typeof entry.productName === "string" ? entry.productName : product?.name || "",
            productLink: typeof entry.productLink === "string" ? entry.productLink : product?.link || "",
          };
        })
      : [];

    return {
      products,
      entries,
    };
  } catch {
    return { products: [], entries: [] };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function todayAsInputValue() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatMoney(value) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(dateString) {
  const d = new Date(dateString + "T00:00:00");
  return d.toLocaleDateString("es-CO", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function isSameMonth(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

function isSameYear(a, b) {
  return a.getFullYear() === b.getFullYear();
}

function isSameWeek(a, b) {
  const wa = getIsoWeekInfo(a);
  const wb = getIsoWeekInfo(b);
  return wa.week === wb.week && wa.year === wb.year;
}

function getIsoWeekInfo(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return { year: d.getUTCFullYear(), week };
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function normalizeUrl(raw) {
  if (!raw) return "";

  try {
    const candidate = raw.includes("://") ? raw : `https://${raw}`;
    const url = new URL(candidate, window.location.href);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}
