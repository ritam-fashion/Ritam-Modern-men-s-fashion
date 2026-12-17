// ============================================================================
// RITAM MENSWEAR — SHARED UI, HEADER, SEARCH, CARDS & FOOTER (js/ui.js)
// ============================================================================

(function () {
  const CFG = window.RITAM_CONFIG || {};
  const BRAND = CFG.BRAND || {};
  let catalogProducts = [];
  let activeCategory = '';

  const ICONS = {
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 9.5 5 4h14l2 5.5M4 10v10h16V10M9 20v-6h6v6"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-4.5-9.2-8.7C1.2 9.1 2.9 5.5 6.4 5.2c2-.2 3.6.9 4.6 2.3 1-1.4 2.6-2.5 4.6-2.3 3.5.3 5.2 3.9 3.6 7.1C19 16.5 12 21 12 21z"/></svg>',
    heartFill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7-4.5-9.2-8.7C1.2 9.1 2.9 5.5 6.4 5.2c2-.2 3.6.9 4.6 2.3 1-1.4 2.6-2.5 4.6-2.3 3.5.3 5.2 3.9 3.6 7.1C19 16.5 12 21 12 21z"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 7h12l1 13H5L6 7z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg>',
    shield: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 4 7v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7l-8-4z"/><path d="m9 12 2 2 4-4"/></svg>',
    truck: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7v-6z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="17.5" cy="17.5" r="1.5"/></svg>'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatPrice(val) {
    const n = Math.round(Number(val) || 0);
    return '₹' + n.toLocaleString('en-IN');
  }

  function getQueryParam(key) {
    return new URLSearchParams(window.location.search).get(key) || '';
  }

  function getPlaceholderImage(label) {
    const text = encodeURIComponent(label || 'RITAM');
    return `data:image/svg+xml;charset=UTF-8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="%23f5f5f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%2394969f" font-family="sans-serif" font-size="18" font-weight="700">${text}</text></svg>`;
  }

  function showToast(message, type = 'info') {
    let wrap = document.getElementById('ritam-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'ritam-toast-wrap';
      wrap.className = 'toast-container';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  // --------------------------------------------------------------------------
  // 1. HEADER & MOBILE DRAWER
  // --------------------------------------------------------------------------

  function buildSearchBoxHtml(idPrefix) {
    return `
      <div class="search-box" data-search-wrap="${idPrefix}">
        <span class="search-icon">${ICONS.search}</span>
        <input type="search" id="${idPrefix}-search-input" class="search-input"
          placeholder="Search shirts, jackets, boxy fit, SKU..." autocomplete="off" aria-label="Search products">
        <button type="button" id="${idPrefix}-search-clear" class="search-clear-btn" aria-label="Clear search">&times;</button>
        <div id="${idPrefix}-search-dropdown" class="search-dropdown"></div>
      </div>`;
  }

  function renderHeader(mountEl, options = {}) {
    const hideCatNav = !!options.minimalHeader;
    mountEl.innerHTML = `
      <div id="ritam-announcement" class="announcement-bar hidden"></div>
      <header class="site-header">
        <div class="container header-main">
          <div class="header-left">
            <button type="button" id="ritam-menu-open" class="menu-toggle-btn" aria-label="Open menu">${ICONS.menu}</button>
            <a href="index.html" class="brand-logo" aria-label="${escapeHtml(BRAND.name || 'RITAM')} Home">
              ${BRAND.logoPath ? `<img src="${escapeHtml(BRAND.logoPath)}" alt="${escapeHtml(BRAND.name || 'RITAM')}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">` : ''}
              <span class="brand-wordmark" style="${BRAND.logoPath ? 'display:none;' : ''}">
                <span class="brand-wordmark-main">${escapeHtml(BRAND.name || 'RITAM')}</span>
                <span class="brand-wordmark-sub">${escapeHtml(BRAND.sanskrit || 'ऋतम्')} • MENSWEAR</span>
              </span>
            </a>
          </div>

          <div class="header-search-wrap">${buildSearchBoxHtml('desktop')}</div>

          <div class="header-actions">
            <a href="store.html" class="header-action-link" aria-label="Store & Track Order">
              ${ICONS.store}
              <span class="header-action-label">Store</span>
            </a>
            <a href="wishlist.html" class="header-action-link" aria-label="Wishlist">
              ${ICONS.heart}
              <span class="action-badge" data-wishlist-badge data-count="0">0</span>
              <span class="header-action-label">Wishlist</span>
            </a>
            <a href="bag.html" class="header-action-link" aria-label="Shopping Bag">
              ${ICONS.bag}
              <span class="action-badge" data-bag-badge data-count="0">0</span>
              <span class="header-action-label">Bag</span>
            </a>
          </div>
        </div>

        <div class="mobile-search-bar">${buildSearchBoxHtml('mobile')}</div>

        ${hideCatNav ? '' : `
        <nav class="category-nav-strip" aria-label="Top Categories">
          <div id="desktop-category-nav" class="category-nav-list no-scrollbar"></div>
        </nav>`}
      </header>

      <div id="ritam-nav-backdrop" class="nav-backdrop"></div>
      <aside id="ritam-mobile-drawer" class="mobile-drawer" aria-label="Mobile Navigation">
        <div class="mobile-drawer-head">
          <div>
            <div style="font-size:18px;font-weight:800;letter-spacing:0.14em;">${escapeHtml(BRAND.name || 'RITAM')}</div>
            <div style="font-size:11px;opacity:0.8;">${escapeHtml(BRAND.tagline || 'Modern Menswear')}</div>
          </div>
          <button type="button" id="ritam-menu-close" class="mobile-drawer-close" aria-label="Close menu">&times;</button>
        </div>
        <div class="mobile-drawer-body">
          <div class="drawer-section-label">Top Categories</div>
          <a href="shop.html" class="drawer-link"><span>All Articles</span><span>&rsaquo;</span></a>
          <div id="mobile-drawer-categories"></div>
          <div class="drawer-section-label">Quick Links</div>
          <a href="shop.html?tag=New+Arrival" class="drawer-link"><span>New Arrivals</span><span>&rsaquo;</span></a>
          <a href="shop.html?tag=Bestseller" class="drawer-link"><span>Bestsellers</span><span>&rsaquo;</span></a>
          <a href="wishlist.html" class="drawer-link"><span>My Wishlist</span><span>&rsaquo;</span></a>
          <a href="bag.html" class="drawer-link"><span>Shopping Bag</span><span>&rsaquo;</span></a>
          <a href="store.html#track-order" class="drawer-link"><span>Track Order</span><span>&rsaquo;</span></a>
          <a href="store.html" class="drawer-link"><span>Store & Contact</span><span>&rsaquo;</span></a>
        </div>
      </aside>`;
  }

  function updateCategoryNav(categories) {
    const list = Array.isArray(categories) && categories.length
      ? categories
      : (window.RitamAPI ? window.RitamAPI.getTopCategories(null) : []);

    const activeLower = String(activeCategory || '').toLowerCase();
    const desktopNav = document.getElementById('desktop-category-nav');
    const mobileNav = document.getElementById('mobile-drawer-categories');

    if (desktopNav) {
      const allActive = !activeLower && window.location.pathname.endsWith('shop.html') && !getQueryParam('tag') && !getQueryParam('fit');
      let html = `<a href="shop.html" class="category-nav-link ${allActive ? 'active' : ''}">All</a>`;
      list.forEach((cat, idx) => {
        const isAct = activeLower && cat.name.toLowerCase() === activeLower;
        const badge = idx === 0 && cat.orderCount > 0 ? '<span class="cat-rank-tag">TOP</span>' : '';
        html += `<a href="shop.html?category=${encodeURIComponent(cat.name)}" class="category-nav-link ${isAct ? 'active' : ''}">${escapeHtml(cat.name)}${badge}</a>`;
      });
      desktopNav.innerHTML = html;
    }

    if (mobileNav) {
      mobileNav.innerHTML = list.map((cat, idx) => `
        <a href="shop.html?category=${encodeURIComponent(cat.name)}" class="drawer-link">
          <span>${escapeHtml(cat.name)} ${idx === 0 && cat.orderCount > 0 ? '<span class="cat-rank-tag">TOP</span>' : ''}</span>
          <span>&rsaquo;</span>
        </a>`).join('');
    }
  }

  function wireDrawer() {
    const openBtn = document.getElementById('ritam-menu-open');
    const closeBtn = document.getElementById('ritam-menu-close');
    const backdrop = document.getElementById('ritam-nav-backdrop');
    const drawer = document.getElementById('ritam-mobile-drawer');
    if (!drawer) return;

    const toggle = (open) => {
      drawer.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
      document.body.classList.toggle('body-lock', open);
    };

    openBtn?.addEventListener('click', () => toggle(true));
    closeBtn?.addEventListener('click', () => toggle(false));
    backdrop?.addEventListener('click', () => toggle(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
  }

  // --------------------------------------------------------------------------
  // 2. LIVE INSTANT SEARCH
  // --------------------------------------------------------------------------

  function wireSearchPair(prefix) {
    const input = document.getElementById(`${prefix}-search-input`);
    const clearBtn = document.getElementById(`${prefix}-search-clear`);
    const dropdown = document.getElementById(`${prefix}-search-dropdown`);
    if (!input || !dropdown) return;

    const existingQ = getQueryParam('q');
    if (existingQ) {
      input.value = existingQ;
      clearBtn?.classList.add('visible');
    }

    const renderMatches = (rawQ) => {
      const q = rawQ.trim().toLowerCase();
      clearBtn?.classList.toggle('visible', q.length > 0);
      if (q.length < 2) {
        dropdown.classList.remove('open');
        return;
      }

      const matches = catalogProducts.filter((p) => {
        const hay = `${p.name} ${p.sku} ${p.category} ${p.subCategory} ${p.fit} ${p.color} ${p.fabric} ${(p.tags || []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      });

      if (!matches.length) {
        dropdown.innerHTML = `<div style="padding:14px;font-size:13px;color:var(--color-text-muted);text-align:center;">No articles found for "${escapeHtml(rawQ.trim())}"</div>`;
      } else {
        dropdown.innerHTML = matches.slice(0, 6).map((p) => `
          <a href="product.html?sku=${encodeURIComponent(p.sku)}" class="search-result-item">
            <img class="search-result-thumb" src="${escapeHtml((p.thumbs && p.thumbs[0]) || getPlaceholderImage(p.brand))}" alt="${escapeHtml(p.name)}" loading="lazy">
            <div class="search-result-meta">
              <div class="search-result-title line-clamp-1">${escapeHtml(p.name)}</div>
              <div class="search-result-sub">${escapeHtml(p.category)}${p.fit ? ' • ' + escapeHtml(p.fit) : ''}</div>
            </div>
            <div class="search-result-price">${formatPrice(p.price)}</div>
          </a>`).join('') +
          `<a href="shop.html?q=${encodeURIComponent(rawQ.trim())}" class="search-dropdown-footer">View all ${matches.length} results &rarr;</a>`;
      }
      dropdown.classList.add('open');
    };

    input.addEventListener('input', () => renderMatches(input.value));
    input.addEventListener('focus', () => { if (input.value.trim().length >= 2) renderMatches(input.value); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && input.value.trim()) {
        window.location.href = `shop.html?q=${encodeURIComponent(input.value.trim())}`;
      }
    });

    clearBtn?.addEventListener('click', () => {
      input.value = '';
      clearBtn.classList.remove('visible');
      dropdown.classList.remove('open');
      input.focus();
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest(`[data-search-wrap="${prefix}"]`)) dropdown.classList.remove('open');
    });
  }

    // --------------------------------------------------------------------------
  // 3. MYNTRA-STYLE MULTI-COLUMN FOOTER (WITH OFFICIAL SOCIAL LOGOS)
  // --------------------------------------------------------------------------

  function getSocialLogoSvg(name) {
    const key = String(name || '').toLowerCase();
    if (key.includes('insta')) {
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <linearGradient id="ritam-ig-grad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#FEDA75"/>
            <stop offset="28%" stop-color="#FA7E1E"/>
            <stop offset="56%" stop-color="#D62976"/>
            <stop offset="82%" stop-color="#962FBF"/>
            <stop offset="100%" stop-color="#4F5BD5"/>
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#ritam-ig-grad)"/>
        <rect x="6" y="6" width="12" height="12" rx="3.2" fill="none" stroke="#FFFFFF" stroke-width="1.7"/>
        <circle cx="12" cy="12" r="2.9" fill="none" stroke="#FFFFFF" stroke-width="1.7"/>
        <circle cx="15.6" cy="8.4" r="0.95" fill="#FFFFFF"/>
      </svg>`;
    }
    if (key.includes('you')) {
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="1.5" y="4.5" width="21" height="15" rx="4.2" fill="#FF0000"/>
        <polygon points="10,8.7 16,12 10,15.3" fill="#FFFFFF"/>
      </svg>`;
    }
    if (key.includes('whats')) {
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#25D366" d="M12 2a9.8 9.8 0 0 0-8.5 14.7L2 22l5.5-1.4A9.8 9.8 0 1 0 12 2z"/>
        <path fill="#FFFFFF" d="M16.7 14.2c-.3-.1-1.5-.8-1.8-.9-.2-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.2.2-.3.2-.6.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.6-1.5-1.8-.1-.3 0-.4.1-.5l.4-.5c.1-.1.2-.3.3-.4.1-.2 0-.3 0-.5-.1-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.3s1 2.7 1.1 2.9c.1.2 2 3 4.8 4.2.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.3-.6-.4z"/>
      </svg>`;
    }
    if (key.includes('pin')) {
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#E60023"/>
        <path fill="#FFFFFF" d="M12.3 6.2c-3.3 0-5 2.3-5 4.3 0 1.2.5 2.2 1.4 2.6.2.1.3 0 .3-.2l.2-.8c0-.1 0-.2-.1-.3-.3-.3-.4-.8-.4-1.3 0-1.6 1.2-3 3.2-3 1.7 0 2.7 1.1 2.7 2.5 0 1.9-.9 3.4-2.1 3.4-.7 0-1.2-.6-1-1.3.2-.8.6-1.7.6-2.3 0-.5-.3-1-.9-1-.7 0-1.2.7-1.2 1.7 0 .6.2 1 .2 1l-.8 3.5c-.2 1-.1 2.3 0 2.4h.2c.1-.2 1-1.3 1.2-2.2l.4-1.6c.3.5 1.1.9 1.9.9 2.5 0 4.2-2.3 4.2-5.3 0-2.3-1.9-4.1-4.8-4.1z"/>
      </svg>`;
    }
    if (key.includes('face')) {
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#1877F2"/>
        <path fill="#FFFFFF" d="M13.4 21.9V13.8h2.7l.4-3.1h-3.1V8.7c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.3H7.5v3.1h2.7v8.1c.6.1 1.2.1 1.8.1s1 0 1.4-.1z"/>
      </svg>`;
    }
    if (key.includes('x') || key.includes('twit')) {
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#111111"/>
        <path fill="#FFFFFF" d="M15.6 7h1.8l-3.9 4.5L18 17h-3.6l-2.8-3.7L8.4 17H6.6l4.2-4.8L6.4 7H10l2.5 3.3L15.6 7zm-.6 9h1L9.5 8H8.4l6.6 8z"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9"/>
      <path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/>
    </svg>`;
  }

  function renderFooter(mountEl) {
    const socials = (CFG.SOCIAL_LINKS || []).filter((s) => s.active && s.url);
    const cats = window.RitamAPI ? window.RitamAPI.getTopCategories(null).slice(0, 6) : [];

    mountEl.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-col-links">
              <div class="footer-heading">Online Shopping</div>
              <div class="footer-links" id="footer-top-cats">
                ${cats.map((c) => `<a href="shop.html?category=${encodeURIComponent(c.name)}">${escapeHtml(c.name)}</a>`).join('')}
              </div>
            </div>

            <div class="footer-col-links">
              <div class="footer-heading">Customer Policies</div>
              <div class="footer-links">
                <a href="store.html#track-order">Track Your Order</a>
                <a href="store.html">Store Address &amp; Timings</a>
                <a href="bag.html">Shopping Bag &amp; Checkout</a>
                <a href="wishlist.html">Saved Wishlist</a>
                <a href="https://wa.me/${escapeHtml(BRAND.whatsappNumber || '')}" target="_blank" rel="noopener noreferrer">WhatsApp Support</a>
              </div>
            </div>

            <div class="footer-col-social">
              <div class="footer-heading">Keep In Touch</div>
              ${socials.length ? `
                <div class="footer-social-list">
                  ${socials.map((s) => `
                    <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="footer-social-icon" aria-label="${escapeHtml(s.name)}" title="${escapeHtml(s.name)}">
                      ${getSocialLogoSvg(s.name)}
                    </a>`).join('')}
                </div>` : ''}
              <p class="footer-brand-desc">
                <strong>${escapeHtml(BRAND.name || 'RITAM')} (${escapeHtml(BRAND.sanskrit || 'ऋतम्')})</strong> — ${escapeHtml(BRAND.tagline || 'The Art of Modern Menswear')}. Curated silhouettes, boxy fits &amp; winter layers from Kaithal, delivered All-India.
              </p>
            </div>

            <div class="footer-col-promise">
              <div class="footer-trust-item">
                <span class="footer-trust-icon">${ICONS.shield}</span>
                <div class="footer-trust-text"><strong>100% LIVE INVENTORY</strong> directly from our Kaithal store</div>
              </div>
              <div class="footer-trust-item">
                <span class="footer-trust-icon">${ICONS.truck}</span>
                <div class="footer-trust-text"><strong>ALL-INDIA DELIVERY</strong> &amp; free Prepaid UPI shipping above ₹${CFG.DELIVERY?.freePrepaidThreshold || 1999}</div>
              </div>
            </div>
          </div>

          <div class="footer-office-strip">
            <div class="footer-office-block">
              <div class="footer-heading">Registered Store Address</div>
              <div>${escapeHtml(BRAND.address || '')}</div>
              <div class="footer-office-hours">${escapeHtml(BRAND.hours || '')}</div>
            </div>
            <div class="footer-office-contact">
              <div>Need Help? <a href="mailto:${escapeHtml(BRAND.email || '')}">${escapeHtml(BRAND.email || '')}</a></div>
              <div>Phone / WhatsApp: <strong>${escapeHtml(BRAND.supportPhoneDisplay || '')}</strong></div>
            </div>
          </div>
        </div>

        <div class="footer-bottom">
          <div class="container footer-bottom-inner">
            <div>&copy; ${new Date().getFullYear()} ${escapeHtml(BRAND.name || 'RITAM')} Menswear. All rights reserved.</div>
            <div>Kaithal, Haryana • Pan-India Express Shipping</div>
          </div>
        </div>
      </footer>`;
  }


  // --------------------------------------------------------------------------
  // 4. MYNTRA PRODUCT CARD & SKELETON RENDERERS
  // --------------------------------------------------------------------------

  function renderProductCard(product) {
    const img = (product.thumbs && product.thumbs[0]) || (product.images && product.images[0]) || getPlaceholderImage(product.brand);
    const wished = window.RitamState ? window.RitamState.isWishlisted(product.sku) : false;
    const isOut = product.inStock === false;
    const isLow = !isOut && String(product.stock || '').toLowerCase().includes('low');
    const primaryTag = (product.tags && product.tags[0]) || '';
    const sizesStr = (product.sizes || []).slice(0, 6).join(', ');
    const pdpUrl = `product.html?sku=${encodeURIComponent(product.sku)}`;

    return `
      <article class="product-card ${isOut ? 'is-out' : ''}">
        <div class="product-media">
          <a href="${pdpUrl}" aria-label="${escapeHtml(product.name)}">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(product.name)}" loading="lazy">
          </a>
          <div class="product-badges">
            ${primaryTag ? `<span class="badge badge-dark">${escapeHtml(primaryTag)}</span>` : ''}
            ${product.discountPercent >= 20 ? `<span class="badge badge-accent">${product.discountPercent}% OFF</span>` : ''}
          </div>
          <button type="button" class="wishlist-icon-btn ${wished ? 'active' : ''}" data-wishlist-sku="${escapeHtml(product.sku)}" aria-label="Toggle Wishlist">
            ${wished ? ICONS.heartFill : ICONS.heart}
          </button>
          ${isLow ? '<span class="product-stock-pill low">Few Left</span>' : ''}
          ${isOut ? '<div class="product-out-overlay"><span>Out of Stock</span></div>' : ''}
          ${!isOut && sizesStr ? `<div class="product-hover-sizes">Sizes: <strong>${escapeHtml(sizesStr)}</strong></div>` : ''}
        </div>
        <a href="${pdpUrl}" class="product-info">
          <div class="product-brand">${escapeHtml(product.brand || 'RITAM')}</div>
          <div class="product-title line-clamp-1">${escapeHtml(product.name)}</div>
          <div class="product-price-row">
            <span class="price-selling">${formatPrice(product.price)}</span>
            ${product.mrp > product.price ? `<span class="price-mrp">${formatPrice(product.mrp)}</span>` : ''}
            ${product.discountPercent > 0 ? `<span class="price-discount">(${product.discountPercent}% OFF)</span>` : ''}
          </div>
        </a>
      </article>`;
  }

  function renderSkeletonCards(count = 8) {
    return Array.from({ length: count }).map(() => `
      <div class="product-card">
        <div class="product-media skeleton"></div>
        <div class="product-info" style="gap:8px;">
          <div class="skeleton" style="height:14px;width:45%;"></div>
          <div class="skeleton" style="height:13px;width:85%;"></div>
          <div class="skeleton" style="height:14px;width:60%;"></div>
        </div>
      </div>`).join('');
  }

  function updateBadges() {
    if (!window.RitamState) return;
    const bagCount = window.RitamState.getBagCount();
    const wishCount = window.RitamState.getWishlistCount();

    document.querySelectorAll('[data-bag-badge]').forEach((el) => {
      el.textContent = bagCount;
      el.setAttribute('data-count', bagCount);
    });
    document.querySelectorAll('[data-wishlist-badge]').forEach((el) => {
      el.textContent = wishCount;
      el.setAttribute('data-count', wishCount);
    });
  }

  function syncWishlistButtons() {
    if (!window.RitamState) return;
    document.querySelectorAll('[data-wishlist-sku]').forEach((btn) => {
      const sku = btn.getAttribute('data-wishlist-sku');
      const active = window.RitamState.isWishlisted(sku);
      btn.classList.toggle('active', active);
      btn.innerHTML = active ? ICONS.heartFill : ICONS.heart;
    });
  }

  function bindGlobalWishlistClicks() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wishlist-sku]');
      if (!btn || !window.RitamState) return;
      e.preventDefault();
      e.stopPropagation();

      const sku = btn.getAttribute('data-wishlist-sku');
      const prod = catalogProducts.find((p) => String(p.sku).toUpperCase() === String(sku).toUpperCase())
        || window.RitamState.getWishlist().find((p) => p.sku === String(sku).toUpperCase());
      if (!prod) return;

      const res = window.RitamState.toggleWishlist(prod);
      syncWishlistButtons();
      showToast(res.added ? 'Saved to Wishlist' : 'Removed from Wishlist', res.added ? 'success' : 'info');
    });
  }

  async function mountAnnouncementBar() {
    const bar = document.getElementById('ritam-announcement');
    if (!bar || !window.RitamAPI) return;
    const hero = await window.RitamAPI.getHeroData();
    const msgs = hero?.announcementBar?.enabled ? (hero.announcementBar.messages || []) : [];
    if (!msgs.length) return;

    let idx = 0;
    bar.innerHTML = `<span>●</span> ${escapeHtml(msgs[0])}`;
    bar.classList.remove('hidden');
    if (msgs.length > 1) {
      setInterval(() => {
        idx = (idx + 1) % msgs.length;
        bar.innerHTML = `<span>●</span> ${escapeHtml(msgs[idx])}`;
      }, 4200);
    }
  }

  function registerProducts(products, topCategories) {
    if (Array.isArray(products)) {
      catalogProducts = products;
      window.RitamState?.syncBagWithCatalog(products);
    }
    if (Array.isArray(topCategories) && topCategories.length) {
      updateCategoryNav(topCategories);
      const footerCats = document.getElementById('footer-top-cats');
      if (footerCats) {
        footerCats.innerHTML = topCategories.slice(0, 6)
          .map((c) => `<a href="shop.html?category=${encodeURIComponent(c.name)}">${escapeHtml(c.name)}</a>`).join('');
      }
    }
  }

  function initShell(options = {}) {
if (!document.querySelector('link[rel="icon"]')) {
  const fav = document.createElement('link');
  fav.rel = 'icon'; fav.type = 'image/svg+xml'; fav.href = 'assets/favicon.svg';
  document.head.appendChild(fav);
}

    activeCategory = options.activeCategory || getQueryParam('category') || '';
    const headerMount = document.getElementById('site-header');
    const footerMount = document.getElementById('site-footer');

    if (headerMount) renderHeader(headerMount, options);
    if (footerMount) renderFooter(footerMount);

    updateCategoryNav(null);
    wireDrawer();
    wireSearchPair('desktop');
    wireSearchPair('mobile');
    bindGlobalWishlistClicks();
    updateBadges();
    mountAnnouncementBar();

    window.addEventListener('ritam:state-changed', () => {
      updateBadges();
      syncWishlistButtons();
    });

    window.addEventListener('ritam:catalog-updated', (e) => {
      if (e.detail) registerProducts(e.detail.products, e.detail.topCategories);
    });
  }

  window.RitamUI = {
    initShell,
    registerProducts,
    updateCategoryNav,
    renderProductCard,
    renderSkeletonCards,
    updateBadges,
    syncWishlistButtons,
    showToast,
    formatPrice,
    escapeHtml,
    getQueryParam,
    getPlaceholderImage,
    ICONS
  };
})();