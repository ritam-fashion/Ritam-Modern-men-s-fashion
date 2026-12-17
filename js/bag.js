// ============================================================================
// RITAM MENSWEAR — SHOPPING BAG & PREPAID UPI CHECKOUT ENGINE (js/bag.js)
// ============================================================================

(function () {
  const CFG = window.RITAM_CONFIG || {};
  const BRAND = CFG.BRAND || {};
  const UPI = CFG.UPI || {};
  const DELIV = CFG.DELIVERY || {};
  const UI = window.RitamUI;
  const API = window.RitamAPI;
  const State = window.RitamState;
  const Pin = window.RitamPincode;

  let orderType = 'Home Delivery'; // 'Home Delivery' | 'Store Pickup'
  let paymentMode = 'Prepaid UPI'; // 'Prepaid UPI' | 'Cash on Delivery' | 'Pay at Store'
  let pincodeInfo = null;
  let isSubmitting = false;
  let draftOrderId = generateOrderId();

  function generateOrderId() {
    const d = new Date();
    const yy = String(d.getFullYear()).slice(-2);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `RTM-${yy}${mm}${dd}-${rand}`;
  }

  function getShippingCalc() {
    const totals = State.getBagTotals();
    return {
      totals,
      shipping: Pin.calculateShipping({
        pincodeInfo,
        orderType,
        paymentMode,
        subtotal: totals.subtotal,
        totalWeightGrams: totals.totalWeightGrams
      })
    };
  }

  // --------------------------------------------------------------------------
  // 1. RENDER BAG ITEMS, FREE DELIVERY BAR & PINCODE STRIP
  // --------------------------------------------------------------------------

  function renderFreeDeliveryBanner(totals) {
    const banner = document.getElementById('free-ship-banner');
    if (!banner) return;

    const threshold = Number(DELIV.freePrepaidThreshold) || 1999;
    if (orderType === 'Store Pickup') {
      banner.innerHTML = `
        <div><strong>FREE Store Pickup selected!</strong> Reserve online &amp; try your articles at RITAM Kaithal with ₹0 extra charges.</div>
        <div class="free-ship-bar-track"><div class="free-ship-bar-fill" style="width:100%;"></div></div>`;
      return;
    }

    const pct = Math.min(100, Math.round((totals.subtotal / threshold) * 100));
    const gap = Math.max(0, threshold - totals.subtotal);

    banner.innerHTML = gap === 0
      ? `<div>&#127881; Yay! Your order qualifies for <strong>FREE All-India Express Delivery</strong> on Prepaid UPI.</div>
         <div class="free-ship-bar-track"><div class="free-ship-bar-fill" style="width:100%;"></div></div>`
      : `<div>Add <strong>${UI.formatPrice(gap)}</strong> more to unlock <strong>FREE All-India Prepaid Delivery</strong> (orders ${UI.formatPrice(threshold)}+).</div>
         <div class="free-ship-bar-track"><div class="free-ship-bar-fill" style="width:${pct}%;"></div></div>`;
  }

  function renderPincodeStrip() {
    const strip = document.getElementById('bag-pincode-strip');
    const statusEl = document.getElementById('bag-pin-status');
    const pinInput = document.getElementById('bag-pin-input');
    if (!strip || !statusEl) return;

    strip.classList.toggle('hidden', orderType === 'Store Pickup');
    if (orderType === 'Store Pickup') return;

    if (pincodeInfo && pincodeInfo.valid) {
      if (pinInput && pinInput.value !== pincodeInfo.pincode) pinInput.value = pincodeInfo.pincode;
      statusEl.innerHTML = `
        <div style="font-size:13px;font-weight:700;color:var(--color-text-primary);">
          Deliver to: ${UI.escapeHtml(pincodeInfo.cityState)} — ${UI.escapeHtml(pincodeInfo.pincode)}
        </div>
        <div style="font-size:12px;color:var(--color-success);font-weight:600;">
          Est. Delivery by ${UI.escapeHtml(pincodeInfo.maxDateText)} (${UI.escapeHtml(pincodeInfo.zoneLabel)})
        </div>`;
    } else {
      statusEl.innerHTML = `
        <div style="font-size:13px;font-weight:700;color:var(--color-text-primary);">Check Delivery Time &amp; Shipping</div>
        <div style="font-size:12px;color:var(--color-text-secondary);">Enter your 6-digit pincode to calculate exact courier charges</div>`;
    }
  }

  function renderBagItems() {
    const bag = State.getBag();
    const emptyEl = document.getElementById('bag-empty-state');
    const gridEl = document.getElementById('bag-checkout-grid');
    const mobileBar = document.getElementById('bag-mobile-bar');
    const listEl = document.getElementById('bag-items-list');
    const countEl = document.getElementById('bag-items-count');

    if (!bag.length) {
      emptyEl?.classList.remove('hidden');
      gridEl?.classList.add('hidden');
      mobileBar?.classList.add('hidden');
      return;
    }

    emptyEl?.classList.add('hidden');
    gridEl?.classList.remove('hidden');
    mobileBar?.classList.remove('hidden');

    const { totals } = getShippingCalc();
    if (countEl) countEl.textContent = `${totals.itemCount} ${totals.itemCount === 1 ? 'Item' : 'Items'} Selected`;

    if (listEl) {
      listEl.innerHTML = bag.map((item) => {
        const linePrice = (Number(item.price) || 0) * (Number(item.qty) || 1);
        const lineMrp = (Number(item.mrp) || Number(item.price) || 0) * (Number(item.qty) || 1);
        const img = item.image || UI.getPlaceholderImage(item.brand);
        const sizes = Array.isArray(item.sizes) && item.sizes.length ? item.sizes : [item.size];

        return `
          <article class="bag-item" data-item-key="${UI.escapeHtml(item.key)}">
            <a href="product.html?sku=${encodeURIComponent(item.sku)}">
              <img class="bag-item-thumb" src="${UI.escapeHtml(img)}" alt="${UI.escapeHtml(item.name)}" loading="lazy">
            </a>
            <div class="bag-item-body">
              <div class="bag-item-top">
                <div style="min-width:0;">
                  <div class="bag-item-brand">${UI.escapeHtml(item.brand || 'RITAM')}</div>
                  <a href="product.html?sku=${encodeURIComponent(item.sku)}" class="bag-item-name line-clamp-1">${UI.escapeHtml(item.name)}</a>
                </div>
                <button type="button" class="bag-item-remove-x" data-remove-key="${UI.escapeHtml(item.key)}" aria-label="Remove item">&times;</button>
              </div>

              ${item.inStock === false ? '<div style="margin-top:4px;"><span class="badge badge-dark">Out of Stock — Please Remove</span></div>' : ''}

              <div class="bag-item-controls">
                <label class="bag-pill-select">
                  <span>Size:</span>
                  <select data-size-key="${UI.escapeHtml(item.key)}" aria-label="Change size">
                    ${sizes.map((sz) => `<option value="${UI.escapeHtml(sz)}" ${sz === item.size ? 'selected' : ''}>${UI.escapeHtml(sz)}</option>`).join('')}
                  </select>
                </label>

                <label class="bag-pill-select">
                  <span>Qty:</span>
                  <select data-qty-key="${UI.escapeHtml(item.key)}" aria-label="Change quantity">
                    ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<option value="${n}" ${Number(item.qty) === n ? 'selected' : ''}>${n}</option>`).join('')}
                  </select>
                </label>
              </div>

              <div class="bag-item-price-row">
                <span class="price-selling">${UI.formatPrice(linePrice)}</span>
                ${lineMrp > linePrice ? `<span class="price-mrp">${UI.formatPrice(lineMrp)}</span>` : ''}
                ${item.discountPercent > 0 ? `<span class="price-discount">(${item.discountPercent}% OFF)</span>` : ''}
              </div>

              <div class="bag-item-actions">
                <button type="button" class="bag-text-action" data-move-wish="${UI.escapeHtml(item.key)}">Move to Wishlist</button>
                <button type="button" class="bag-text-action" data-remove-key="${UI.escapeHtml(item.key)}">Remove</button>
              </div>
            </div>
          </article>`;
      }).join('');
    }

    syncFulfillmentAndPaymentUI();
    renderSummaryAndUPI();
  }

  // --------------------------------------------------------------------------
  // 2. FULFILLMENT, PAYMENT MODE & DYNAMIC UPI QR ENGINE
  // --------------------------------------------------------------------------

  function syncFulfillmentAndPaymentUI() {
    const { totals } = getShippingCalc();
    const maxCod = Number(DELIV.maxCodAmount) || 5000;
    const codAllowed = DELIV.codEnabled !== false && totals.subtotal <= maxCod;

    // Auto-switch invalid payment combinations
    if (orderType === 'Store Pickup' && paymentMode === 'Cash on Delivery') {
      paymentMode = 'Pay at Store';
    } else if (orderType === 'Home Delivery' && paymentMode === 'Pay at Store') {
      paymentMode = 'Prepaid UPI';
    } else if (orderType === 'Home Delivery' && paymentMode === 'Cash on Delivery' && !codAllowed) {
      paymentMode = 'Prepaid UPI';
    }

    // Highlight Fulfillment Cards
    document.querySelectorAll('[data-order-type-card]').forEach((card) => {
      const val = card.dataset.orderTypeCard;
      const active = val === orderType;
      card.classList.toggle('active', active);
      const radio = card.querySelector('input[type="radio"]');
      if (radio) radio.checked = active;
    });

    // Toggle Address vs Store Pickup box
    document.getElementById('delivery-address-fields')?.classList.toggle('hidden', orderType === 'Store Pickup');
    document.getElementById('store-pickup-info')?.classList.toggle('hidden', orderType !== 'Store Pickup');

    // Toggle COD vs Pay at Store card
    const codCard = document.getElementById('cod-choice-card');
    const storePayCard = document.getElementById('store-pay-card');
    const codDesc = document.getElementById('cod-choice-desc');

    if (codCard) {
      codCard.classList.toggle('hidden', orderType === 'Store Pickup');
      codCard.classList.toggle('disabled', !codAllowed);
      const radio = codCard.querySelector('input');
      if (radio) radio.disabled = !codAllowed;
    }
    if (codDesc) {
      codDesc.textContent = codAllowed
        ? `Pay cash at doorstep (+${UI.formatPrice(DELIV.codFee || 50)} COD handling fee)`
        : `Unavailable on orders above ${UI.formatPrice(maxCod)} — use Prepaid UPI`;
    }
    if (storePayCard) {
      storePayCard.classList.toggle('hidden', orderType !== 'Store Pickup');
    }

    // Highlight active Payment Card
    document.querySelectorAll('[data-payment-card]').forEach((card) => {
      const val = card.dataset.paymentCard;
      const active = val === paymentMode;
      card.classList.toggle('active', active);
      const radio = card.querySelector('input[type="radio"]');
      if (radio) radio.checked = active;
    });

    // Show/Hide Prepaid UPI QR Panel
    const upiPanel = document.getElementById('upi-payment-panel');
    if (upiPanel) upiPanel.classList.toggle('hidden', paymentMode !== 'Prepaid UPI');

    renderPincodeStrip();
  }

  function updateUpiPanel(grandTotal) {
    if (paymentMode !== 'Prepaid UPI') return;

    const upiId = String(UPI.upiId || '').trim();
    const merchant = String(UPI.merchantName || BRAND.name || 'RITAM Menswear').trim();
    const amount = Math.max(1, Math.round(grandTotal));
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(merchant)}&am=${amount}&cu=INR&tn=${encodeURIComponent('RITAM Order ' + draftOrderId)}`;

    const amtEl = document.getElementById('upi-amount-display');
    const idEl = document.getElementById('upi-id-display');
    const payLink = document.getElementById('upi-pay-link');
    const qrImg = document.getElementById('upi-qr-img');

    if (amtEl) amtEl.textContent = UI.formatPrice(amount);
    if (idEl) idEl.textContent = upiId || 'Merchant UPI Not Configured';
    if (payLink) payLink.href = upiUri;

    if (qrImg && upiId) {
      const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=${encodeURIComponent(upiUri)}`;
      if (qrImg.dataset.lastSrc !== qrSrc) {
        qrImg.dataset.lastSrc = qrSrc;
        qrImg.src = qrSrc;
      }
    }
  }

  function renderSummaryAndUPI() {
    const { totals, shipping } = getShippingCalc();
    renderFreeDeliveryBanner(totals);

    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    set('summary-item-count', `(${totals.itemCount} ${totals.itemCount === 1 ? 'Item' : 'Items'})`);
    set('summary-mrp', UI.formatPrice(totals.totalMrp));
    set('summary-discount', totals.totalDiscount > 0 ? `− ${UI.formatPrice(totals.totalDiscount)}` : '₹0');
    set('summary-weight', `${(shipping.totalWeightGrams / 1000).toFixed(2)} kg (${shipping.slabs} slab${shipping.slabs > 1 ? 's' : ''})`);

    const delivEl = document.getElementById('summary-delivery');
    if (delivEl) {
      if (orderType === 'Store Pickup') {
        delivEl.innerHTML = '<span class="text-success fw-bold">FREE</span>';
      } else if (!pincodeInfo || !pincodeInfo.valid) {
        delivEl.innerHTML = '<span class="text-muted">Enter Pincode</span>';
      } else if (shipping.isFreeDelivery) {
        delivEl.innerHTML = `<span style="text-decoration:line-through;color:var(--color-text-muted);margin-right:6px;">${UI.formatPrice(shipping.rawDeliveryCharge)}</span><span class="text-success fw-bold">FREE</span>`;
      } else {
        delivEl.textContent = UI.formatPrice(shipping.deliveryCharge);
      }
    }

    const codRow = document.getElementById('summary-cod-row');
    if (codRow) codRow.classList.toggle('hidden', shipping.codFee <= 0);
    set('summary-cod', UI.formatPrice(shipping.codFee));

    set('summary-total', UI.formatPrice(shipping.grandTotal));
    set('mobile-total-val', UI.formatPrice(shipping.grandTotal));

    const totalSaved = totals.totalDiscount + shipping.savedDelivery;
    const saveStrip = document.getElementById('summary-savings-strip');
    if (saveStrip) {
      saveStrip.classList.toggle('hidden', totalSaved <= 0);
      saveStrip.textContent = `You save ${UI.formatPrice(totalSaved)} on this order!`;
    }
    set('mobile-total-sub', totalSaved > 0 ? `Saving ${UI.formatPrice(totalSaved)}` : 'Inclusive of taxes');

    const etaEl = document.getElementById('summary-eta-pill');
    if (etaEl) etaEl.textContent = shipping.etaSummary;

    const btnLabel = paymentMode === 'Prepaid UPI'
      ? `Confirm Paid Order • ${UI.formatPrice(shipping.grandTotal)}`
      : (orderType === 'Store Pickup' ? 'Reserve for Store Pickup' : `Place COD Order • ${UI.formatPrice(shipping.grandTotal)}`);
    set('place-order-btn', btnLabel);
    set('mobile-place-order-btn', paymentMode === 'Prepaid UPI' ? 'Confirm Order' : 'Place Order');

    updateUpiPanel(shipping.grandTotal);
  }

  // --------------------------------------------------------------------------
  // 3. PINCODE VERIFICATION SYNC (TOP STRIP + ADDRESS FIELD)
  // --------------------------------------------------------------------------

  async function verifyAndApplyPincode(rawPin) {
    const clean = String(rawPin || '').replace(/\D/g, '').slice(0, 6);
    if (!Pin.isValidFormat(clean)) {
      UI.showToast('Please enter a valid 6-digit Indian pincode', 'error');
      return null;
    }

    const btn = document.getElementById('bag-pin-btn');
    if (btn) btn.textContent = '...';

    const info = await Pin.lookupPincode(clean);
    if (btn) btn.textContent = 'Check';

    if (!info.valid) {
      UI.showToast(info.error || 'Invalid pincode', 'error');
      return null;
    }

    pincodeInfo = info;
    State.savePincode(info);

    const addrPin = document.getElementById('cust-pincode');
    const addrCity = document.getElementById('cust-city');
    const addrState = document.getElementById('cust-state');
    if (addrPin) addrPin.value = info.pincode;
    if (addrCity && info.city) addrCity.value = info.city;
    if (addrState && info.state) addrState.value = info.state;

    renderPincodeStrip();
    renderSummaryAndUPI();
    UI.showToast(`Delivery available to ${info.cityState}`, 'success');
    return info;
  }

  // --------------------------------------------------------------------------
  // 4. ORDER VALIDATION, GOOGLE SHEET POST & WHATSAPP RECEIPT
  // --------------------------------------------------------------------------

  function buildWhatsAppOrderText(payload) {
    const itemLines = payload.items.map((it, idx) =>
      `${idx + 1}. ${it.name} (${it.sku}) | Size: ${it.size} | Qty: ${it.qty} | ${UI.formatPrice(it.price * it.qty)}`
    ).join('\n');

    const lines = [
      `*NEW RITAM ORDER — ${payload.orderId}*`,
      `Name: ${payload.customerName}`,
      `Phone: ${payload.phone}`,
      `Fulfillment: ${payload.orderType}`,
      `Payment: ${payload.paymentMode}`
    ];

    if (payload.utr) lines.push(`UPI UTR Ref: *${payload.utr}*`);
    if (payload.orderType === 'Home Delivery') {
      lines.push(`Address: ${payload.address}, ${payload.city}, ${payload.state} - ${payload.pincode}`);
      lines.push(`Est. Delivery: ${payload.eta}`);
    } else {
      lines.push(`Pickup Location: ${BRAND.address || 'RITAM Kaithal'}`);
    }

    lines.push('', '*Articles:*', itemLines, '');
    lines.push(`Subtotal: ${UI.formatPrice(payload.subtotal)}`);
    if (payload.deliveryCharge > 0) lines.push(`Delivery: ${UI.formatPrice(payload.deliveryCharge)}`);
    if (payload.codFee > 0) lines.push(`COD Fee: ${UI.formatPrice(payload.codFee)}`);
    lines.push(`*Total Payable: ${UI.formatPrice(payload.grandTotal)}*`);
    if (payload.notes) lines.push(`Note: ${payload.notes}`);

    return lines.join('\n');
  }

  function renderSuccessScreen(payload) {
    document.getElementById('bag-checkout-grid')?.classList.add('hidden');
    document.getElementById('bag-mobile-bar')?.classList.add('hidden');
    document.getElementById('bag-empty-state')?.classList.add('hidden');

    const stepEls = document.querySelectorAll('.checkout-step');
    stepEls.forEach((el) => el.classList.add('active'));

    const waUrl = `https://wa.me/${BRAND.whatsappNumber || ''}?text=${encodeURIComponent(buildWhatsAppOrderText(payload))}`;
    const view = document.getElementById('bag-success-view');
    if (!view) return;

    view.innerHTML = `
      <div class="order-success-card">
        <div class="order-success-badge">&#10003;</div>
        <h1 style="font-size:22px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;">Order Placed Successfully!</h1>
        <p style="font-size:14px;color:var(--color-text-secondary);margin-top:8px;">
          Thank you, <strong>${UI.escapeHtml(payload.customerName)}</strong>. Your order has been logged in our live RITAM store system.
          ${payload.utr ? 'We will verify your UPI UTR shortly and confirm dispatch.' : ''}
        </p>

        <div class="order-receipt-grid">
          <div><div class="spec-label">Order ID</div><div class="spec-value">${UI.escapeHtml(payload.orderId)}</div></div>
          <div><div class="spec-label">Total Amount</div><div class="spec-value">${UI.formatPrice(payload.grandTotal)}</div></div>
          <div><div class="spec-label">Fulfillment</div><div class="spec-value">${UI.escapeHtml(payload.orderType)}</div></div>
          <div><div class="spec-label">Payment Mode</div><div class="spec-value">${UI.escapeHtml(payload.paymentMode)}</div></div>
          ${payload.utr ? `<div><div class="spec-label">UPI UTR Number</div><div class="spec-value">${UI.escapeHtml(payload.utr)}</div></div>` : ''}
          <div><div class="spec-label">Estimated Timeline</div><div class="spec-value">${UI.escapeHtml(payload.eta)}</div></div>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px;max-width:360px;margin:0 auto;">
          <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-lg btn-block">
            Send Order Receipt on WhatsApp
          </a>
          <a href="store.html#track-order" class="btn btn-outline btn-block">Track Order Status</a>
          <a href="shop.html" class="btn btn-ghost btn-block">Continue Shopping &rarr;</a>
        </div>
      </div>`;

    view.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handlePlaceOrder() {
    if (isSubmitting) return;
    const bag = State.getBag();
    if (!bag.length) return;

    if (bag.some((i) => i.inStock === false)) {
      UI.showToast('Please remove out-of-stock items before placing order', 'error');
      return;
    }

    const name = (document.getElementById('cust-name')?.value || '').trim();
    const phone = (document.getElementById('cust-phone')?.value || '').replace(/\D/g, '').slice(-10);
    const email = (document.getElementById('cust-email')?.value || '').trim();
    const address = (document.getElementById('cust-address')?.value || '').trim();
    const city = (document.getElementById('cust-city')?.value || '').trim();
    const stateName = (document.getElementById('cust-state')?.value || '').trim();
    const rawPin = (document.getElementById('cust-pincode')?.value || '').replace(/\D/g, '').slice(0, 6);
    const notes = (document.getElementById('cust-notes')?.value || '').trim();
    const utr = (document.getElementById('cust-utr')?.value || '').replace(/\D/g, '');

    if (name.length < 2) {
      document.getElementById('cust-name')?.focus();
      UI.showToast('Please enter your full name', 'error');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      document.getElementById('cust-phone')?.focus();
      UI.showToast('Please enter a valid 10-digit mobile number', 'error');
      return;
    }

    if (orderType === 'Home Delivery') {
      if (!pincodeInfo || pincodeInfo.pincode !== rawPin) {
        const verified = await verifyAndApplyPincode(rawPin);
        if (!verified) {
          document.getElementById('cust-pincode')?.focus();
          return;
        }
      }
      if (address.length < 8) {
        document.getElementById('cust-address')?.focus();
        UI.showToast('Please enter your complete house/street address', 'error');
        return;
      }
    }

    const utrErrorEl = document.getElementById('utr-error');
    const reqDigits = Number(UPI.requireUtrDigits) || 12;
    if (paymentMode === 'Prepaid UPI') {
      if (utr.length !== reqDigits) {
        if (utrErrorEl) {
          utrErrorEl.textContent = `Please enter the exact ${reqDigits}-digit UPI UTR / Reference number after payment.`;
          utrErrorEl.classList.remove('hidden');
        }
        document.getElementById('cust-utr')?.focus();
        UI.showToast(`Enter valid ${reqDigits}-digit UTR number`, 'error');
        return;
      }
    }
    utrErrorEl?.classList.add('hidden');

    const { totals, shipping } = getShippingCalc();
    const categories = Array.from(new Set(bag.map((i) => i.category).filter(Boolean)));
    const itemsSummary = bag.map((i) => `${i.name} [${i.sku}] (${i.size} x ${i.qty})`).join(' | ');

    const payload = {
      orderId: draftOrderId,
      customerName: name,
      phone,
      email,
      orderType,
      paymentMode,
      utr: paymentMode === 'Prepaid UPI' ? utr : '',
      pincode: orderType === 'Home Delivery' ? (pincodeInfo?.pincode || rawPin) : (BRAND.dispatchPincode || '136027'),
      city: orderType === 'Home Delivery' ? (city || pincodeInfo?.city || '') : 'Kaithal',
      state: orderType === 'Home Delivery' ? (stateName || pincodeInfo?.state || '') : 'Haryana',
      address: orderType === 'Home Delivery' ? address : 'In-Store Pickup — RITAM Kaithal',
      zone: orderType === 'Home Delivery' ? `Zone ${pincodeInfo?.zone || ''}` : 'Store Pickup',
      eta: shipping.etaSummary,
      items: bag.map((i) => ({
        sku: i.sku,
        name: i.name,
        category: i.category,
        size: i.size,
        qty: i.qty,
        price: i.price,
        weightGrams: i.weightGrams
      })),
      itemsSummary,
      categories: categories.join(', '),
      subtotal: totals.subtotal,
      mrpTotal: totals.totalMrp,
      discount: totals.totalDiscount,
      deliveryCharge: shipping.deliveryCharge,
      codFee: shipping.codFee,
      grandTotal: shipping.grandTotal,
      totalWeightGrams: shipping.totalWeightGrams,
      notes
    };

    isSubmitting = true;
    const deskBtn = document.getElementById('place-order-btn');
    const mobBtn = document.getElementById('mobile-place-order-btn');
    if (deskBtn) { deskBtn.disabled = true; deskBtn.textContent = 'Placing Order...'; }
    if (mobBtn) { mobBtn.disabled = true; mobBtn.textContent = 'Submitting...'; }

    try {
      await API.submitOrder(payload);
      State.clearBag();
      renderSuccessScreen(payload);
      UI.showToast('Order placed successfully!', 'success');
    } catch (err) {
      console.error(err);
      UI.showToast('Order submission failed. Please retry or order via WhatsApp.', 'error');
      if (deskBtn) deskBtn.disabled = false;
      if (mobBtn) mobBtn.disabled = false;
      renderSummaryAndUPI();
    } finally {
      isSubmitting = false;
    }
  }

// --------------------------------------------------------------------------
  // 5. EVENT WIRING & BOOTSTRAP
  // --------------------------------------------------------------------------

  function wireEvents() {
    const itemsList = document.getElementById('bag-items-list');

    itemsList?.addEventListener('change', (e) => {
      if (e.target.dataset.sizeKey) {
        State.changeBagSize(e.target.dataset.sizeKey, e.target.value);
        UI.showToast(`Size updated to ${e.target.value}`, 'info');
        renderBagItems();
      } else if (e.target.dataset.qtyKey) {
        State.updateBagQty(e.target.dataset.qtyKey, Number(e.target.value), true);
        renderBagItems();
      }
    });

    itemsList?.addEventListener('click', (e) => {
      const remBtn = e.target.closest('[data-remove-key]');
      if (remBtn) {
        State.removeFromBag(remBtn.dataset.removeKey);
        UI.showToast('Item removed from Bag', 'info');
        renderBagItems();
        return;
      }
      const wishBtn = e.target.closest('[data-move-wish]');
      if (wishBtn) {
        State.moveBagToWishlist(wishBtn.dataset.moveWish);
        UI.showToast('Moved item to Wishlist', 'success');
        renderBagItems();
      }
    });

    document.getElementById('bag-pin-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      verifyAndApplyPincode(document.getElementById('bag-pin-input')?.value);
    });

    document.getElementById('cust-pincode')?.addEventListener('input', (e) => {
      const val = e.target.value.replace(/\D/g, '').slice(0, 6);
      e.target.value = val;
      if (val.length === 6) verifyAndApplyPincode(val);
    });

    document.querySelectorAll('[data-order-type-card]').forEach((card) => {
      card.addEventListener('click', () => {
        orderType = card.dataset.orderTypeCard;
        syncFulfillmentAndPaymentUI();
        renderSummaryAndUPI();
      });
    });

    document.querySelectorAll('[data-payment-card]').forEach((card) => {
      card.addEventListener('click', () => {
        if (card.classList.contains('disabled')) return;
        paymentMode = card.dataset.paymentCard;
        syncFulfillmentAndPaymentUI();
        renderSummaryAndUPI();
      });
    });

    document.getElementById('upi-copy-btn')?.addEventListener('click', async () => {
      const upiId = String(UPI.upiId || '').trim();
      if (!upiId) return;
      try {
        await navigator.clipboard.writeText(upiId);
        UI.showToast('UPI ID copied to clipboard!', 'success');
      } catch (e) {
        UI.showToast('Copy failed — please select and copy UPI ID manually', 'info');
      }
    });

    document.getElementById('cust-utr')?.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 12);
      if (e.target.value.length === 12) {
        document.getElementById('utr-error')?.classList.add('hidden');
      }
    });

    document.getElementById('place-order-btn')?.addEventListener('click', handlePlaceOrder);
    document.getElementById('mobile-place-order-btn')?.addEventListener('click', handlePlaceOrder);
  }

  async function init() {
    UI.initShell({ minimalHeader: true });
    wireEvents();

    // Hydrate saved pincode if user checked on Product page
    const savedPin = State.getSavedPincode();
    if (savedPin && savedPin.valid) {
      pincodeInfo = savedPin;
      const addrPin = document.getElementById('cust-pincode');
      const addrCity = document.getElementById('cust-city');
      const addrState = document.getElementById('cust-state');
      if (addrPin) addrPin.value = savedPin.pincode;
      if (addrCity && savedPin.city) addrCity.value = savedPin.city;
      if (addrState && savedPin.state) addrState.value = savedPin.state;
    }

    const pickupAddrEl = document.getElementById('store-pickup-address');
    if (pickupAddrEl) {
      pickupAddrEl.innerHTML = `<strong>${UI.escapeHtml(BRAND.address || 'RITAM Kaithal')}</strong><br>${UI.escapeHtml(BRAND.hours || 'Open Daily: 10:00 AM – 9:00 PM')}`;
    }

    renderBagItems();

    // Silently sync latest live prices & stock from Google Sheet
    try {
      const catalog = await API.getCatalog();
      UI.registerProducts(catalog.products, API.getTopCategories(catalog));
      renderBagItems();
    } catch (e) {}
  }

  document.addEventListener('DOMContentLoaded', init);
})();