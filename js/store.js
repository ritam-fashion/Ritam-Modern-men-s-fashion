// ============================================================================
// RITAM MENSWEAR — STORE INFO & LIVE ORDER TRACKING (js/store.js)
// ============================================================================

(function () {
  const CFG = window.RITAM_CONFIG || {};
  const BRAND = CFG.BRAND || {};
  const DELIV = CFG.DELIVERY || {};
  const UI = window.RitamUI;
  const API = window.RitamAPI;
  const Pin = window.RitamPincode;

  // --------------------------------------------------------------------------
  // 1. LIVE ORDER TRACKING (Google Sheet Backend ?action=track)
  // --------------------------------------------------------------------------

  function getStatusBadgeClass(status) {
    const s = String(status || '').toLowerCase();
    if (s.includes('deliver') || s.includes('complet') || s.includes('confirm')) return 'badge-success';
    if (s.includes('cancel') || s.includes('fail') || s.includes('reject')) return 'badge-dark';
    if (s.includes('ship') || s.includes('dispatch') || s.includes('transit')) return 'badge-accent';
    return 'badge-warning';
  }

  function renderTrackResult(res) {
    const box = document.getElementById('track-result-box');
    if (!box) return;

    if (!res || res.status === 'error' || !res.order) {
      box.innerHTML = `
        <div style="padding:14px;border-radius:var(--radius-sm);background:#fff5f5;border:1px solid #fecaca;color:var(--color-danger);font-size:13px;font-weight:600;">
          ${UI.escapeHtml(res?.message || 'Order not found. Please double-check your Order ID and 10-digit mobile number.')}
        </div>`;
      box.classList.remove('hidden');
      return;
    }

    const o = res.order;
    const statusText = o.status || 'Received';
    const badgeCls = getStatusBadgeClass(statusText);
    const waHelp = `https://wa.me/${BRAND.whatsappNumber || ''}?text=${encodeURIComponent(`Hi RITAM! I need an update on my Order ID: ${o.orderId}`)}`;

    box.innerHTML = `
      <div style="border:1px solid var(--color-border);border-radius:var(--radius-sm);padding:var(--space-5);background:var(--color-bg-muted);">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding-bottom:12px;border-bottom:1px solid var(--color-border);margin-bottom:14px;">
          <div>
            <div style="font-size:11px;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.06em;">Order ID</div>
            <div style="font-size:17px;font-weight:800;color:var(--color-text-primary);">${UI.escapeHtml(o.orderId)}</div>
          </div>
          <span class="badge ${badgeCls}" style="font-size:11px;padding:5px 10px;">${UI.escapeHtml(statusText)}</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;font-size:13px;">
          <div>
            <div style="font-size:11px;color:var(--color-text-muted);text-transform:uppercase;">Customer</div>
            <div style="font-weight:700;margin-top:2px;">${UI.escapeHtml(o.customerName || '—')}</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--color-text-muted);text-transform:uppercase;">Order Date</div>
            <div style="font-weight:700;margin-top:2px;">${UI.escapeHtml(o.date || '—')}</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--color-text-muted);text-transform:uppercase;">Fulfillment</div>
            <div style="font-weight:700;margin-top:2px;">${UI.escapeHtml(o.orderType || '—')}</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--color-text-muted);text-transform:uppercase;">Payment</div>
            <div style="font-weight:700;margin-top:2px;">${UI.escapeHtml(o.paymentMode || '—')}</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--color-text-muted);text-transform:uppercase;">Total Amount</div>
            <div style="font-weight:800;color:var(--color-text-primary);margin-top:2px;">${UI.formatPrice(o.grandTotal)}</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--color-text-muted);text-transform:uppercase;">Est. Timeline</div>
            <div style="font-weight:700;color:var(--color-success);margin-top:2px;">${UI.escapeHtml(o.eta || '—')}</div>
          </div>
        </div>

        ${o.itemsSummary ? `
          <div style="margin-top:14px;padding-top:12px;border-top:1px dashed var(--color-border-strong);font-size:13px;">
            <div style="font-size:11px;color:var(--color-text-muted);text-transform:uppercase;margin-bottom:4px;">Articles Ordered</div>
            <div style="color:var(--color-text-primary);font-weight:600;line-height:1.5;">${UI.escapeHtml(o.itemsSummary)}</div>
          </div>` : ''}

        ${o.trackingNumber ? `
          <div style="margin-top:12px;padding:10px 12px;border-radius:var(--radius-sm);background:var(--color-success-soft);font-size:13px;">
            <strong>Courier Tracking:</strong> ${UI.escapeHtml(o.courierName ? o.courierName + ' — ' : '')}${UI.escapeHtml(o.trackingNumber)}
          </div>` : ''}

        <div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:10px;">
          <a href="${waHelp}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Need Help on WhatsApp</a>
        </div>
      </div>`;
    box.classList.remove('hidden');
  }

  async function handleTrackSubmit(e) {
    e.preventDefault();
    const orderId = (document.getElementById('track-order-id')?.value || '').trim().toUpperCase();
    const phone = (document.getElementById('track-phone')?.value || '').replace(/\D/g, '').slice(-10);
    const btn = document.getElementById('track-submit-btn');

    if (orderId.length < 5) {
      UI.showToast('Please enter a valid Order ID (e.g. RTM-261217-1234)', 'error');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      UI.showToast('Please enter the 10-digit mobile number used during checkout', 'error');
      return;
    }

    if (btn) { btn.disabled = true; btn.textContent = 'Checking...'; }
    try {
      const res = await API.trackOrder(orderId, phone);
      renderTrackResult(res);
    } catch (err) {
      console.error(err);
      renderTrackResult({ status: 'error', message: 'Unable to reach tracking server right now. Please try again or contact us on WhatsApp.' });
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Track Order'; }
    }
  }

  // --------------------------------------------------------------------------
  // 2. HYDRATE STORE DETAILS, DELIVERY ZONES & QUICK PINCODE CHECK
  // --------------------------------------------------------------------------

  function renderStoreDetails() {
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    set('store-address-text', BRAND.address || 'Kaithal, Haryana 136027');
    set('store-hours-text', BRAND.hours || 'Open Daily: 10:00 AM – 9:00 PM');
    set('store-phone-text', BRAND.supportPhoneDisplay || '+91 70560 78054');
    set('store-email-text', BRAND.email || 'ritammenswear@gmail.com');

    const waBtn = document.getElementById('store-wa-cta');
    if (waBtn && BRAND.whatsappNumber) {
      waBtn.href = `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent('Hi RITAM! I have a store/order inquiry.')}`;
    }

    const callBtn = document.getElementById('store-call-cta');
    if (callBtn && BRAND.whatsappNumber) {
      callBtn.href = `tel:+${BRAND.whatsappNumber}`;
    }

    const freeEl = document.getElementById('store-free-threshold');
    if (freeEl) freeEl.textContent = UI.formatPrice(DELIV.freePrepaidThreshold || 1999);

    const zonesBody = document.getElementById('delivery-zones-tbody');
    if (zonesBody && DELIV.zones) {
      zonesBody.innerHTML = Object.entries(DELIV.zones).map(([zNum, z]) => `
        <tr>
          <td><strong>Zone ${UI.escapeHtml(zNum)}</strong></td>
          <td>${UI.escapeHtml(z.label)}</td>
          <td>${z.minDays}–${z.maxDays} Days</td>
          <td>${UI.formatPrice(z.baseCharge)}</td>
          <td>+${UI.formatPrice(z.extraPer500g)} / 500g</td>
        </tr>`).join('');
    }
  }

  async function handleQuickPinCheck(e) {
    e.preventDefault();
    const raw = document.getElementById('store-pin-input')?.value || '';
    const out = document.getElementById('store-pin-result');
    if (!out) return;

    out.innerHTML = '<span class="text-muted">Checking pincode...</span>';
    const info = await Pin.lookupPincode(raw);
    if (!info.valid) {
      out.innerHTML = `<span class="form-error">${UI.escapeHtml(info.error)}</span>`;
      return;
    }

    window.RitamState?.savePincode(info);
    out.innerHTML = `
      <span class="text-success fw-bold">&#10003; ${UI.escapeHtml(info.cityState)} (${UI.escapeHtml(info.pincode)})</span> —
      <strong>Zone ${info.zone} (${UI.escapeHtml(info.zoneLabel)})</strong> • Est. Delivery by <strong>${UI.escapeHtml(info.maxDateText)}</strong> (Base ${UI.formatPrice(info.baseCharge)} / Free on Prepaid ${UI.formatPrice(DELIV.freePrepaidThreshold || 1999)}+)`;
  }

  // --------------------------------------------------------------------------
  // 3. BOOTSTRAP
  // --------------------------------------------------------------------------

  async function init() {
    UI.initShell();
    renderStoreDetails();

    document.getElementById('track-order-form')?.addEventListener('submit', handleTrackSubmit);
    document.getElementById('store-pin-form')?.addEventListener('submit', handleQuickPinCheck);

    // Pre-fill Order ID if passed via ?orderId=
    const urlOrderId = UI.getQueryParam('orderId');
    if (urlOrderId) {
      const inp = document.getElementById('track-order-id');
      if (inp) inp.value = urlOrderId;
    }

    try {
      const catalog = await API.getCatalog();
      UI.registerProducts(catalog.products, API.getTopCategories(catalog));
    } catch (e) {}
  }

  document.addEventListener('DOMContentLoaded', init);
})();
