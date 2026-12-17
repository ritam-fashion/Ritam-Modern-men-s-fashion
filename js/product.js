// ============================================================================
// RITAM MENSWEAR — PRODUCT DETAIL PAGE ENGINE (js/product.js)
// ============================================================================

(function () {
  const CFG = window.RITAM_CONFIG || {};
  const BRAND = CFG.BRAND || {};
  const UI = window.RitamUI;
  const API = window.RitamAPI;
  const State = window.RitamState;
  const Pin = window.RitamPincode;

  let currentProduct = null;
  let allProducts = [];
  let selectedSize = '';
  let addedToBag = false;
  let galleryImages = [];
  let lightboxIndex = 0;

  // --------------------------------------------------------------------------
  // 1. DYNAMIC SEO & PRODUCT JSON-LD SCHEMA
  // --------------------------------------------------------------------------

  function injectProductSEO(p) {
    document.title = `${p.name} (${p.sku}) — ${p.brand || 'RITAM'} Menswear`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        `Buy ${p.name} at ${UI.formatPrice(p.price)}. ${p.fit ? p.fit + ', ' : ''}${p.fabric || 'Premium menswear'} from RITAM Kaithal with All-India delivery.`
      );
    }

    const oldLd = document.getElementById('ritam-product-jsonld');
    if (oldLd) oldLd.remove();

    const ld = document.createElement('script');
    ld.id = 'ritam-product-jsonld';
    ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      sku: p.sku,
      brand: { '@type': 'Brand', name: p.brand || 'RITAM' },
      category: p.category,
      description: p.description || `${p.name} — ${p.fit || ''} ${p.fabric || ''}`.trim(),
      image: p.images && p.images.length ? p.images : undefined,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: Number(p.price) || 0,
        availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: window.location.href
      }
    });
    document.head.appendChild(ld);
  }

  // --------------------------------------------------------------------------
  // 2. BREADCRUMB, GALLERY & FULL-SCREEN LIGHTBOX
  // --------------------------------------------------------------------------

  function renderBreadcrumb(p) {
    const el = document.getElementById('pdp-breadcrumb');
    if (!el) return;
    el.innerHTML = `
      <a href="index.html">Home</a>
      <span class="breadcrumb-sep">/</span>
      <a href="shop.html?category=${encodeURIComponent(p.category)}">${UI.escapeHtml(p.category)}</a>
      ${p.subCategory ? `<span class="breadcrumb-sep">/</span><a href="shop.html?q=${encodeURIComponent(p.subCategory)}">${UI.escapeHtml(p.subCategory)}</a>` : ''}
      <span class="breadcrumb-sep">/</span>
      <span class="breadcrumb-current">${UI.escapeHtml(p.name)}</span>`;
  }

  function buildGalleryHtml(p) {
    galleryImages = (p.images && p.images.length)
      ? p.images
      : ((p.thumbs && p.thumbs.length) ? p.thumbs : [UI.getPlaceholderImage(p.brand)]);
    const single = galleryImages.length === 1;

    return `
      <div class="pdp-gallery-wrap">
        <div id="pdp-gallery-track" class="pdp-gallery-track no-scrollbar ${single ? 'single-photo' : ''}">
          ${galleryImages.map((src, i) => `
            <div class="pdp-gallery-item" data-lightbox-idx="${i}">
              <img src="${UI.escapeHtml(src)}" alt="${UI.escapeHtml(p.name)} - View ${i + 1}" loading="${i < 2 ? 'eager' : 'lazy'}">
            </div>`).join('')}
        </div>
        ${!single ? `
          <span id="pdp-photo-count" class="pdp-photo-count">1 / ${galleryImages.length}</span>
          <div id="pdp-gallery-dots" class="pdp-gallery-dots">
            ${galleryImages.map((_, i) => `<span class="pdp-gallery-dot ${i === 0 ? 'active' : ''}"></span>`).join('')}
          </div>` : ''}
        ${p.videoUrl ? `
          <a href="${UI.escapeHtml(p.videoUrl)}" target="_blank" rel="noopener noreferrer" class="pdp-reel-btn">
            <span>&#9654;</span> Watch Reel
          </a>` : ''}
      </div>`;
  }

  function wireGalleryScroll() {
    const track = document.getElementById('pdp-gallery-track');
    const dots = document.querySelectorAll('#pdp-gallery-dots .pdp-gallery-dot');
    const countEl = document.getElementById('pdp-photo-count');
    if (!track || galleryImages.length <= 1) return;

    track.addEventListener('scroll', () => {
      if (window.innerWidth >= 1024) return;
      const idx = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      dots.forEach((d, i) => d.classList.toggle('active', i === idx));
      if (countEl) countEl.textContent = `${Math.min(galleryImages.length, idx + 1)} / ${galleryImages.length}`;
    }, { passive: true });
  }

  function openLightbox(index) {
    const overlay = document.getElementById('pdp-lightbox');
    if (!overlay || !galleryImages.length) return;
    lightboxIndex = (index + galleryImages.length) % galleryImages.length;
    document.getElementById('lightbox-img').src = galleryImages[lightboxIndex];
    document.getElementById('lightbox-counter').textContent = `${lightboxIndex + 1} / ${galleryImages.length}`;
    overlay.classList.add('open');
    document.body.classList.add('body-lock');
  }

  function closeLightbox() {
    document.getElementById('pdp-lightbox')?.classList.remove('open');
    document.body.classList.remove('body-lock');
  }

  // --------------------------------------------------------------------------
  // 3. LIVE PINCODE ETA & WEIGHT SHIPPING CHECKER
  // --------------------------------------------------------------------------

  function renderPincodeOutcome(info) {
    const box = document.getElementById('pdp-pincode-result');
    if (!box || !currentProduct) return;

    if (!info || !info.valid) {
      box.innerHTML = `<div class="form-error">${UI.escapeHtml(info?.error || 'Invalid pincode.')}</div>`;
      return;
    }

    const calc = Pin.calculateShipping({
      pincodeInfo: info,
      orderType: 'Home Delivery',
      paymentMode: 'Prepaid UPI',
      subtotal: currentProduct.price,
      totalWeightGrams: currentProduct.weightGrams
    });

    const freeThreshold = CFG.DELIVERY?.freePrepaidThreshold || 1999;
    const shipText = calc.isFreeDelivery
      ? `<strong class="text-success">FREE Prepaid Delivery</strong> (Saved ${UI.formatPrice(calc.savedDelivery)})`
      : `Est. Prepaid Delivery: <strong>${UI.formatPrice(calc.deliveryCharge)}</strong> <span class="text-muted">(Free on prepaid orders ${UI.formatPrice(freeThreshold)}+)</span>`;

    const codLine = calc.codEligible
      ? `Cash on Delivery available (+${UI.formatPrice(CFG.DELIVERY?.codFee || 50)} COD fee)`
      : `Prepaid UPI only for orders above ${UI.formatPrice(CFG.DELIVERY?.maxCodAmount || 5000)}`;

    box.innerHTML = `
      <div class="pincode-result-line">
        <span class="text-success fw-bold">&#10003;</span>
        <div>Delivering to <strong>${UI.escapeHtml(info.cityState)} (${UI.escapeHtml(info.pincode)})</strong></div>
      </div>
      <div class="pincode-result-line">
        <span>&#128666;</span>
        <div>Get it by <strong>${UI.escapeHtml(info.maxDateText)}</strong> (${info.minDays}–${info.maxDays} days • ${UI.escapeHtml(info.zoneLabel)})</div>
      </div>
      <div class="pincode-result-line">
        <span>&#8377;</span>
        <div>${shipText}</div>
      </div>
      <div class="pincode-result-line">
        <span>&#128179;</span>
        <div>${codLine}</div>
      </div>
      ${info.isLocalStoreZone ? `
      <div class="pincode-result-line text-success fw-semibold">
        <span>&#127978;</span>
        <div>Kaithal Local Zone: Same/Next-Day delivery &amp; FREE In-Store Try &amp; Pickup available!</div>
      </div>` : ''}`;
  }

  async function handlePincodeCheck(rawVal) {
    const box = document.getElementById('pdp-pincode-result');
    const btn = document.getElementById('pdp-pin-btn');
    if (!box) return;

    const clean = String(rawVal || '').replace(/\D/g, '').slice(0, 6);
    if (!Pin.isValidFormat(clean)) {
      renderPincodeOutcome({ valid: false, error: 'Please enter a valid 6-digit Indian pincode.' });
      return;
    }

    if (btn) btn.textContent = '...';
    box.innerHTML = '<div class="text-muted">Checking serviceability &amp; delivery date...</div>';

    const info = await Pin.lookupPincode(clean);
    if (btn) btn.textContent = 'CHECK';
    if (info.valid) State.savePincode(info);
    renderPincodeOutcome(info);
  }

  // --------------------------------------------------------------------------
  // 4. SPECS TABLE, SIZE CHART & PRODUCT RENDER
  // --------------------------------------------------------------------------

  function buildSpecsHtml(p) {
    const rows = [
      ['Category', p.category],
      ['Sub-Category', p.subCategory],
      ['Fit Type', p.fit],
      ['Fabric / Material', p.fabric],
      ['Color', p.color],
      ['Pattern / Print', p.pattern],
      ['Sleeve / Length', p.sleeveLength],
      ['Collar / Neck / Rise', p.collarNeck],
      ['Occasion', (p.occasions || []).join(', ')],
      ['Wash Care', p.washCare],
      ['Approx Parcel Weight', p.weightGrams ? `${p.weightGrams} g` : ''],
      ['Article Code (SKU)', p.sku]
    ].filter(([, val]) => Boolean(val));

    return rows.map(([label, val]) => `
      <div class="spec-cell">
        <div class="spec-label">${UI.escapeHtml(label)}</div>
        <div class="spec-value">${UI.escapeHtml(val)}</div>
      </div>`).join('');
  }

  function renderSizeChart(p) {
    const body = document.getElementById('size-chart-body');
    if (!body) return;
    const isBottom = /jean|denim|trouser|cargo|pant|bottom/i.test(p.category || '')
      || (p.sizes || []).some((s) => /^(28|30|32|34|36|38)$/.test(s));

    if (isBottom) {
      body.innerHTML = `
        <p style="font-size:13px;color:var(--color-text-secondary);margin-bottom:12px;">
          Standard Men's Bottomwear measurements (in inches). Relaxed/Baggy fits offer extra thigh room.
        </p>
        <table class="size-table">
          <thead><tr><th>Size</th><th>Waist (in)</th><th>Hip (in)</th><th>Length (in)</th></tr></thead>
          <tbody>
            <tr><td><strong>28</strong></td><td>28–29</td><td>36</td><td>40</td></tr>
            <tr><td><strong>30</strong></td><td>30–31</td><td>38</td><td>40.5</td></tr>
            <tr><td><strong>32</strong></td><td>32–33</td><td>40</td><td>41</td></tr>
            <tr><td><strong>34</strong></td><td>34–35</td><td>42</td><td>41.5</td></tr>
            <tr><td><strong>36</strong></td><td>36–37</td><td>44</td><td>42</td></tr>
            <tr><td><strong>38</strong></td><td>38–39</td><td>46</td><td>42</td></tr>
          </tbody>
        </table>`;
    } else {
      body.innerHTML = `
        <p style="font-size:13px;color:var(--color-text-secondary);margin-bottom:12px;">
          Standard Men's Topwear garment measurements (in inches). For Boxy/Oversized styles, pick your regular size for the intended relaxed drop.
        </p>
        <table class="size-table">
          <thead><tr><th>Size</th><th>Chest (in)</th><th>Shoulder (in)</th><th>Length (in)</th></tr></thead>
          <tbody>
            <tr><td><strong>S</strong></td><td>38–40</td><td>17.5</td><td>27</td></tr>
            <tr><td><strong>M</strong></td><td>40–42</td><td>18.5</td><td>28</td></tr>
            <tr><td><strong>L</strong></td><td>42–44</td><td>19.5</td><td>29</td></tr>
            <tr><td><strong>XL</strong></td><td>44–46</td><td>20.5</td><td>30</td></tr>
            <tr><td><strong>XXL</strong></td><td>46–48</td><td>21.5</td><td>31</td></tr>
          </tbody>
        </table>`;
    }
  }

  function updateWishlistUI() {
    if (!currentProduct) return;
    const wished = State.isWishlisted(currentProduct.sku);
    const deskBtn = document.getElementById('pdp-wish-btn');
    const mobBtn = document.getElementById('mobile-wish-btn');

    if (deskBtn) {
      deskBtn.className = `btn btn-lg ${wished ? 'btn-outline-accent' : 'btn-outline'}`;
      deskBtn.innerHTML = `${wished ? UI.ICONS.heartFill : UI.ICONS.heart} <span>${wished ? 'Wishlisted' : 'Wishlist'}</span>`;
    }
    if (mobBtn) {
      mobBtn.className = `btn ${wished ? 'btn-outline-accent' : 'btn-outline'}`;
      mobBtn.innerHTML = `${wished ? UI.ICONS.heartFill : UI.ICONS.heart} <span>${wished ? 'Saved' : 'Wishlist'}</span>`;
    }
  }

  function updateBagButtonUI() {
    const isOut = currentProduct?.inStock === false;
    const label = isOut ? 'Out of Stock' : (addedToBag ? 'Go to Bag →' : 'Add to Bag');
    ['pdp-bag-btn', 'mobile-bag-btn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.disabled = isOut;
      btn.textContent = label;
    });
  }

  function handleAddToBag() {
    if (!currentProduct || currentProduct.inStock === false) return;

    if (addedToBag) {
      window.location.href = 'bag.html';
      return;
    }

    const sizes = currentProduct.sizes || [];
    if (sizes.length && !selectedSize) {
      const errEl = document.getElementById('pdp-size-error');
      const wrap = document.getElementById('pdp-size-wrap');
      if (errEl) errEl.classList.remove('hidden');
      if (wrap) {
        wrap.classList.remove('shake-error');
        void wrap.offsetWidth;
        wrap.classList.add('shake-error');
        wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      UI.showToast('Please select a size first', 'error');
      return;
    }

    State.addToBag(currentProduct, selectedSize || 'Free Size', 1);
    addedToBag = true;
    updateBagButtonUI();
    UI.showToast(`Added (${selectedSize || 'Free Size'}) to Bag`, 'success');
  }

  function renderProduct(p) {
    currentProduct = p;
    selectedSize = (p.sizes && p.sizes.length === 1) ? p.sizes[0] : '';
    addedToBag = false;

    injectProductSEO(p);
    renderBreadcrumb(p);
    renderSizeChart(p);
    State.addRecentlyViewed(p.sku);

    const isOut = p.inStock === false;
    const isLow = !isOut && String(p.stock || '').toLowerCase().includes('low');
    const savedPin = State.getSavedPincode();

    const mount = document.getElementById('pdp-content');
    if (!mount) return;

    mount.innerHTML = `
      <div class="pdp-layout">
        ${buildGalleryHtml(p)}

        <div class="pdp-details">
          <div class="pdp-brand-row">
            <div class="pdp-brand">${UI.escapeHtml(p.brand || 'RITAM')}</div>
            <button type="button" id="pdp-share-btn" class="pdp-share-btn">&#128279; Share</button>
          </div>
          <h1 class="pdp-name">${UI.escapeHtml(p.name)}</h1>

          <div class="pdp-meta-tags">
            <span class="badge ${isOut ? 'badge-dark' : (isLow ? 'badge-warning' : 'badge-success')}">
              ${isOut ? 'Out of Stock' : (isLow ? 'Few Left in Store' : 'In Stock • Live')}
            </span>
            ${p.fit ? `<span class="badge badge-soft">${UI.escapeHtml(p.fit)}</span>` : ''}
            ${(p.tags || []).slice(0, 2).map((t) => `<span class="badge badge-dark">${UI.escapeHtml(t)}</span>`).join('')}
          </div>

          <hr class="pdp-divider">

          <div class="pdp-price-block">
            <span class="pdp-price-selling">${UI.formatPrice(p.price)}</span>
            ${p.mrp > p.price ? `<span class="pdp-price-mrp-label">MRP <span class="pdp-price-mrp">${UI.formatPrice(p.mrp)}</span></span>` : ''}
            ${p.discountPercent > 0 ? `<span class="pdp-price-off">(${p.discountPercent}% OFF)</span>` : ''}
          </div>
          <div class="pdp-tax-note">inclusive of all taxes</div>

          <hr class="pdp-divider">

          <!-- Circular Size Selector -->
          <div id="pdp-size-wrap">
            <div class="size-header">
              <span class="size-heading">Select Size</span>
              <button type="button" id="pdp-size-chart-btn" class="size-chart-trigger">Size Chart &rsaquo;</button>
            </div>
            <div id="pdp-size-circles" class="size-circles-wrap">
              ${(p.sizes && p.sizes.length ? p.sizes : ['Free Size']).map((sz) => `
                <button type="button" class="size-circle-btn ${selectedSize === sz ? 'active' : ''}" data-size-val="${UI.escapeHtml(sz)}" ${isOut ? 'disabled' : ''}>
                  ${UI.escapeHtml(sz)}
                </button>`).join('')}
            </div>
            <div id="pdp-size-error" class="size-error-msg hidden">Please select a size to add to bag.</div>
            ${p.sizeFitNote ? `<div class="pdp-fit-note"><strong>Fit Note:</strong> ${UI.escapeHtml(p.sizeFitNote)}</div>` : ''}
          </div>

          <!-- Desktop CTAs -->
          <div class="pdp-cta-row">
            <button type="button" id="pdp-bag-btn" class="btn btn-primary btn-lg">Add to Bag</button>
            <button type="button" id="pdp-wish-btn" class="btn btn-outline btn-lg">Wishlist</button>
          </div>
          <button type="button" id="pdp-wa-ask" class="btn btn-outline btn-block pdp-whatsapp-btn">
            Ask About Size / Fabric on WhatsApp
          </button>

          <hr class="pdp-divider">

          <!-- Live Pincode Delivery & Weight Estimator -->
          <div class="delivery-box">
            <div class="delivery-box-title">&#128666; Delivery Options &amp; ETA</div>
            <form id="pdp-pin-form" class="pincode-input-row">
              <input type="text" id="pdp-pin-input" inputmode="numeric" maxlength="6"
                placeholder="Enter 6-digit pincode" value="${UI.escapeHtml(savedPin?.pincode || '')}" aria-label="Delivery pincode">
              <button type="submit" id="pdp-pin-btn">Check</button>
            </form>
            <div id="pdp-pincode-result" class="pincode-result">
              <span class="form-hint">Enter pincode to check exact delivery date, zone &amp; approx shipping charge.</span>
            </div>
            <div class="pincode-promises">
              <div>&#10003; 100% Original Live Store Inventory (Kaithal, HR)</div>
              <div>&#10003; Free Store Reserve &amp; Try at RITAM Kaithal</div>
              <div>&#10003; Free All-India Delivery on Prepaid UPI orders ₹${CFG.DELIVERY?.freePrepaidThreshold || 1999}+</div>
            </div>
          </div>

          <hr class="pdp-divider">

          <!-- Product Details & Dynamic Myntra Specifications Table -->
          <div>
            <h2 class="pdp-section-heading">Product Details</h2>
            ${p.description ? `<p class="pdp-description">${UI.escapeHtml(p.description)}</p>` : ''}
            <h3 class="pdp-section-heading" style="font-size:13px;">Specifications</h3>
            <div class="specs-grid">${buildSpecsHtml(p)}</div>
          </div>
        </div>
      </div>`;

    document.getElementById('pdp-loading')?.classList.add('hidden');
    document.getElementById('pdp-not-found')?.classList.add('hidden');
    mount.classList.remove('hidden');
    document.getElementById('pdp-mobile-bar')?.classList.remove('hidden');

    updateWishlistUI();
    updateBagButtonUI();
    wireGalleryScroll();
    wireProductInteractions();

    if (savedPin && savedPin.valid) {
      renderPincodeOutcome(savedPin);
    }

    renderSimilarProducts(p);
  }

  function renderSimilarProducts(p) {
    const section = document.getElementById('pdp-similar-section');
    const grid = document.getElementById('pdp-similar-grid');
    if (!section || !grid) return;

    const others = allProducts.filter((x) => x.sku !== p.sku);
    const scored = others.map((x) => {
      let score = 0;
      if (x.category === p.category) score += 3;
      if (p.subCategory && x.subCategory && x.subCategory.toLowerCase() === p.subCategory.toLowerCase()) score += 4;
      if (p.fit && x.fit === p.fit) score += 1;
      if (x.inStock) score += 1;
      return { item: x, score };
    }).filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);

    const list = scored.length ? scored.map((s) => s.item) : others.slice(0, 4);
    if (!list.length) {
      section.classList.add('hidden');
      return;
    }

    grid.innerHTML = list.map((item) => UI.renderProductCard(item)).join('');
    section.classList.remove('hidden');
  }

// --------------------------------------------------------------------------
  // 5. INTERACTIONS & BOOTSTRAP
  // --------------------------------------------------------------------------

  function wireProductInteractions() {
    document.getElementById('pdp-gallery-track')?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-lightbox-idx]');
      if (card) openLightbox(Number(card.dataset.lightboxIdx));
    });

    document.getElementById('pdp-size-circles')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-size-val]');
      if (!btn || btn.disabled) return;
      selectedSize = btn.dataset.sizeVal;
      addedToBag = false;
      document.querySelectorAll('.size-circle-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.getElementById('pdp-size-error')?.classList.add('hidden');
      updateBagButtonUI();
    });

    document.getElementById('pdp-bag-btn')?.addEventListener('click', handleAddToBag);

    const handleWish = () => {
      if (!currentProduct) return;
      const res = State.toggleWishlist(currentProduct);
      updateWishlistUI();
      UI.showToast(res.added ? 'Saved to Wishlist' : 'Removed from Wishlist', res.added ? 'success' : 'info');
    };
    document.getElementById('pdp-wish-btn')?.addEventListener('click', handleWish);

    document.getElementById('pdp-size-chart-btn')?.addEventListener('click', () => {
      document.getElementById('size-chart-modal')?.classList.add('open');
      document.body.classList.add('body-lock');
    });

    document.getElementById('pdp-pin-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      handlePincodeCheck(document.getElementById('pdp-pin-input')?.value);
    });

    document.getElementById('pdp-wa-ask')?.addEventListener('click', () => {
      if (!currentProduct) return;
      const msg = `Hi RITAM! I have a quick question about:\n*${currentProduct.name}* (SKU: ${currentProduct.sku})\nPrice: ${UI.formatPrice(currentProduct.price)}${selectedSize ? `\nSize: ${selectedSize}` : ''}\nLink: ${window.location.href}`;
      window.open(`https://wa.me/${BRAND.whatsappNumber || ''}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    });

    document.getElementById('pdp-share-btn')?.addEventListener('click', async () => {
      const shareData = { title: currentProduct.name, text: `${currentProduct.name} at RITAM`, url: window.location.href };
      try {
        if (navigator.share) {
          await navigator.share(shareData);
        } else {
          await navigator.clipboard.writeText(window.location.href);
          UI.showToast('Product link copied!', 'success');
        }
      } catch (e) {}
    });
  }

  function wireGlobalModals() {
    document.getElementById('mobile-bag-btn')?.addEventListener('click', handleAddToBag);
    document.getElementById('mobile-wish-btn')?.addEventListener('click', () => {
      if (!currentProduct) return;
      const res = State.toggleWishlist(currentProduct);
      updateWishlistUI();
      UI.showToast(res.added ? 'Saved to Wishlist' : 'Removed from Wishlist', res.added ? 'success' : 'info');
    });

    const closeSizeModal = () => {
      document.getElementById('size-chart-modal')?.classList.remove('open');
      document.body.classList.remove('body-lock');
    };
    document.getElementById('size-chart-close')?.addEventListener('click', closeSizeModal);
    document.getElementById('size-chart-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'size-chart-modal') closeSizeModal();
    });

    document.getElementById('lightbox-close')?.addEventListener('click', closeLightbox);
    document.getElementById('lightbox-prev')?.addEventListener('click', () => openLightbox(lightboxIndex - 1));
    document.getElementById('lightbox-next')?.addEventListener('click', () => openLightbox(lightboxIndex + 1));
    document.getElementById('pdp-lightbox')?.addEventListener('click', (e) => {
      if (e.target.id === 'pdp-lightbox') closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
      const lbOpen = document.getElementById('pdp-lightbox')?.classList.contains('open');
      if (!lbOpen) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') openLightbox(lightboxIndex - 1);
      if (e.key === 'ArrowRight') openLightbox(lightboxIndex + 1);
    });

    window.addEventListener('ritam:state-changed', updateWishlistUI);
  }

  async function init() {
    UI.initShell();
    wireGlobalModals();

    const sku = UI.getQueryParam('sku').trim();
    if (!sku) {
      document.getElementById('pdp-loading')?.classList.add('hidden');
      document.getElementById('pdp-not-found')?.classList.remove('hidden');
      return;
    }

    try {
      const catalog = await API.getCatalog({
        onFresh: (fresh) => {
          allProducts = fresh.products || [];
          UI.registerProducts(allProducts, API.getTopCategories(fresh));
        }
      });
      allProducts = catalog.products || [];
      UI.registerProducts(allProducts, API.getTopCategories(catalog));

      const product = API.findProductBySku(catalog, sku);
      if (!product) {
        document.getElementById('pdp-loading')?.classList.add('hidden');
        document.getElementById('pdp-not-found')?.classList.remove('hidden');
        return;
      }

      UI.updateCategoryNav(API.getTopCategories(catalog));
      renderProduct(product);
    } catch (err) {
      console.error(err);
      UI.showToast('Unable to load product details right now', 'error');
      document.getElementById('pdp-loading')?.classList.add('hidden');
      document.getElementById('pdp-not-found')?.classList.remove('hidden');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();