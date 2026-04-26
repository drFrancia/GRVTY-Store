const state = {
  products: [],
  filteredProducts: [],
  cart: loadCart(),
  filters: {
    search: "",
    category: "all",
    maxPrice: 0,
  },
};

const dom = {
  loader: document.getElementById("initial-loader"),
  featuredGrid: document.getElementById("featured-grid"),
  productsGrid: document.getElementById("products-grid"),
  searchInput: document.getElementById("search-input"),
  categorySelect: document.getElementById("category-select"),
  priceRange: document.getElementById("price-range"),
  priceRangeValue: document.getElementById("price-range-value"),
  cartCount: document.getElementById("cart-count"),
  openCartBtn: document.getElementById("open-cart-btn"),
  closeCartBtn: document.getElementById("close-cart-btn"),
  cartSidebar: document.getElementById("cart-sidebar"),
  cartOverlay: document.getElementById("cart-overlay"),
  cartItems: document.getElementById("cart-items"),
  cartTotal: document.getElementById("cart-total"),
  clearCartBtn: document.getElementById("clear-cart-btn"),
  productModal: document.getElementById("product-modal"),
  modalBody: document.getElementById("modal-body"),
  closeModalBtn: document.getElementById("close-modal-btn"),
  toast: document.getElementById("toast"),
  skeletonTemplate: document.getElementById("skeleton-template"),
};

const currency = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

async function initStore() {
  bindEvents();
  renderSkeletonCards(8);
  renderCart();
  updateCartCount();

  try {
    const products = await fetchProducts();
    state.products = products;

    setupDynamicFilters(products);
    applyFilters();
    renderFeaturedProducts(products.slice(0, 4));

    hideInitialLoader();
  } catch (error) {
    dom.productsGrid.innerHTML = '<p class="empty-state">No se pudieron cargar los productos.</p>';
    dom.featuredGrid.innerHTML = '<p class="empty-state">No hay destacados disponibles.</p>';
    hideInitialLoader();
    console.error("Error al cargar productos:", error);
  }
}

async function fetchProducts() {
  const response = await fetch("data.json");
  if (!response.ok) {
    throw new Error("No se pudo leer data.json");
  }

  // Simula una carga breve para mostrar el loader de inicio.
  await new Promise((resolve) => setTimeout(resolve, 900));

  return response.json();
}

function bindEvents() {
  dom.searchInput.addEventListener("input", (event) => {
    state.filters.search = event.target.value.trim().toLowerCase();
    applyFilters();
  });

  dom.categorySelect.addEventListener("change", (event) => {
    state.filters.category = event.target.value;
    applyFilters();
  });

  dom.priceRange.addEventListener("input", (event) => {
    state.filters.maxPrice = Number(event.target.value);
    dom.priceRangeValue.textContent = currency.format(state.filters.maxPrice);
    applyFilters();
  });

  dom.openCartBtn.addEventListener("click", openCart);
  dom.closeCartBtn.addEventListener("click", closeCart);
  dom.cartOverlay.addEventListener("click", () => {
    closeCart();
    closeModal();
  });

  dom.clearCartBtn.addEventListener("click", () => {
    state.cart = [];
    persistCart();
    renderCart();
    updateCartCount();
    showToast("Carrito vaciado");
  });

  dom.closeModalBtn.addEventListener("click", closeModal);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeModal();
      closeCart();
    }
  });
}

function setupDynamicFilters(products) {
  const categories = [...new Set(products.map((product) => product.categoria))].sort();

  dom.categorySelect.innerHTML = '<option value="all">Todas</option>';
  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = capitalize(category);
    dom.categorySelect.appendChild(option);
  });

  const maxPrice = Math.max(...products.map((product) => product.precio), 0);
  state.filters.maxPrice = maxPrice;

  dom.priceRange.max = String(maxPrice);
  dom.priceRange.value = String(maxPrice);
  dom.priceRangeValue.textContent = currency.format(maxPrice);
}

function applyFilters() {
  state.filteredProducts = state.products.filter((product) => {
    const bySearch = product.nombre.toLowerCase().includes(state.filters.search);
    const byCategory = state.filters.category === "all" || product.categoria === state.filters.category;
    const byPrice = product.precio <= state.filters.maxPrice;

    return bySearch && byCategory && byPrice;
  });

  renderProducts(state.filteredProducts);
}

function renderFeaturedProducts(products) {
  if (!products.length) {
    dom.featuredGrid.innerHTML = '<p class="empty-state">No hay productos destacados.</p>';
    return;
  }

  dom.featuredGrid.innerHTML = "";
  const fragment = document.createDocumentFragment();

  products.forEach((product) => {
    fragment.appendChild(createProductCard(product, true));
  });

  dom.featuredGrid.appendChild(fragment);
}

function renderProducts(products) {
  if (!products.length) {
    dom.productsGrid.innerHTML = '<p class="empty-state">No encontramos productos con esos filtros.</p>';
    return;
  }

  dom.productsGrid.innerHTML = "";
  const fragment = document.createDocumentFragment();

  products.forEach((product) => {
    fragment.appendChild(createProductCard(product));
  });

  dom.productsGrid.appendChild(fragment);
}

function createProductCard(product, isFeatured = false) {
  const card = document.createElement("article");
  card.className = "product-card reveal";
  card.innerHTML = `
    <div class="product-media">
      <img src="${product.imagen}" alt="${product.nombre}" loading="lazy" />
    </div>
    <span class="product-category">${product.categoria}</span>
    <h3 class="product-name">${product.nombre}</h3>
    <p class="product-price">${currency.format(product.precio)}</p>
    <div class="card-actions">
      <button class="btn-secondary" type="button" data-action="quick-view" data-id="${product.id}">Ver</button>
      <button class="btn-primary" type="button" data-action="add-cart" data-id="${product.id}">Agregar</button>
    </div>
  `;

  card.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }

    const action = target.dataset.action;
    const id = Number(target.dataset.id);

    if (action === "quick-view") {
      openProductModal(id);
      return;
    }

    if (action === "add-cart") {
      addToCart(id);
      animateAddFeedback(target, isFeatured);
    }
  });

  return card;
}

function renderSkeletonCards(count = 6) {
  dom.productsGrid.innerHTML = "";

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const clone = dom.skeletonTemplate.content.cloneNode(true);
    fragment.appendChild(clone);
  }

  dom.productsGrid.appendChild(fragment);
}

function openProductModal(productId) {
  const product = state.products.find((item) => item.id === productId);
  if (!product) {
    return;
  }

  dom.modalBody.innerHTML = `
    <img src="${product.imagen}" alt="${product.nombre}" loading="lazy" />
    <div>
      <p class="product-category">${product.categoria}</p>
      <h3>${product.nombre}</h3>
      <p class="product-price">${currency.format(product.precio)}</p>
      <p>${product.descripcion}</p>
      <button class="btn-primary" id="modal-add-btn" type="button">Agregar al carrito</button>
    </div>
  `;

  const addButton = document.getElementById("modal-add-btn");
  addButton.addEventListener("click", () => {
    addToCart(product.id);
    animateAddFeedback(addButton, false);
  });

  dom.productModal.classList.add("open");
  dom.productModal.setAttribute("aria-hidden", "false");
  dom.cartOverlay.hidden = false;
}

function closeModal() {
  dom.productModal.classList.remove("open");
  dom.productModal.setAttribute("aria-hidden", "true");
  hideOverlayIfNothingOpen();
}

function addToCart(productId) {
  const product = state.products.find((item) => item.id === productId);
  if (!product) {
    return;
  }

  const existing = state.cart.find((item) => item.id === productId);
  if (existing) {
    existing.cantidad += 1;
  } else {
    state.cart.push({
      id: product.id,
      nombre: product.nombre,
      precio: product.precio,
      imagen: product.imagen,
      cantidad: 1,
    });
  }

  persistCart();
  renderCart();
  updateCartCount();
  showToast("Producto agregado al carrito");
}

function removeFromCart(productId) {
  state.cart = state.cart.filter((item) => item.id !== productId);
  persistCart();
  renderCart();
  updateCartCount();
}

function renderCart() {
  if (!state.cart.length) {
    dom.cartItems.innerHTML = '<p class="empty-state">Tu carrito esta vacio.</p>';
    dom.cartTotal.textContent = currency.format(0);
    return;
  }

  dom.cartItems.innerHTML = "";
  const fragment = document.createDocumentFragment();

  state.cart.forEach((item) => {
    const row = document.createElement("article");
    row.className = "cart-item";
    row.innerHTML = `
      <img src="${item.imagen}" alt="${item.nombre}" loading="lazy" />
      <div>
        <p><strong>${item.nombre}</strong></p>
        <p>${currency.format(item.precio)} x ${item.cantidad}</p>
      </div>
      <button class="item-remove" type="button" data-remove-id="${item.id}">Quitar</button>
    `;

    const removeButton = row.querySelector("[data-remove-id]");
    removeButton.addEventListener("click", () => removeFromCart(item.id));

    fragment.appendChild(row);
  });

  dom.cartItems.appendChild(fragment);

  const total = state.cart.reduce((sum, item) => sum + item.precio * item.cantidad, 0);
  dom.cartTotal.textContent = currency.format(total);
}

function updateCartCount() {
  const totalItems = state.cart.reduce((sum, item) => sum + item.cantidad, 0);
  dom.cartCount.textContent = String(totalItems);
}

function openCart() {
  dom.cartSidebar.classList.add("open");
  dom.cartSidebar.setAttribute("aria-hidden", "false");
  dom.cartOverlay.hidden = false;
}

function closeCart() {
  dom.cartSidebar.classList.remove("open");
  dom.cartSidebar.setAttribute("aria-hidden", "true");
  hideOverlayIfNothingOpen();
}

function hideOverlayIfNothingOpen() {
  const cartOpen = dom.cartSidebar.classList.contains("open");
  const modalOpen = dom.productModal.classList.contains("open");
  dom.cartOverlay.hidden = cartOpen || modalOpen;
}

function loadCart() {
  try {
    const raw = localStorage.getItem("insfrancia-cart");
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.warn("No se pudo leer el carrito desde localStorage:", error);
    return [];
  }
}

function persistCart() {
  localStorage.setItem("insfrancia-cart", JSON.stringify(state.cart));
}

function animateAddFeedback(button, isFeatured) {
  button.style.transform = "scale(0.96)";
  setTimeout(() => {
    button.style.transform = "scale(1)";
  }, 140);

  if (isFeatured) {
    showToast("Agregado desde destacados");
  }
}

function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.add("show");

  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    dom.toast.classList.remove("show");
  }, 1800);
}

function hideInitialLoader() {
  dom.loader.classList.add("hidden");
}

function capitalize(text) {
  if (!text) {
    return "";
  }
  return text.charAt(0).toUpperCase() + text.slice(1);
}

initStore();
