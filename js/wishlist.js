// ============================================================================
// RITAM MENSWEAR — WISHLIST PAGE CONTROLLER (js/wishlist.js)
// ============================================================================

(function () {
  const UI = window.RitamUI;
  const API = window.RitamAPI;
  const State = window.RitamState;

  let activeMoveItem = null;
  let chosenSize = '';

  function renderWishlist() {
    const list = State.getWishlist();
    const grid = document.getElementById('wishlist-grid');
    const emptyEl = document.getElementById('wishlist-empty');
    const countEl = document.getElementById('wishlist-count-label');

    if (countEl) {
      countEl.textContent = `${list.length} ${list.length === 1 ? 'item' : 'items'}`;
    }

    if (!list.length) {
      if (grid) grid.innerHTML = '';
      emptyEl?.classList.remove('hidden');
      return;
    }

    emptyEl?.classList.add('hidden');
    if (!grid) return;

    grid.innerHTML = list.map((item) => {
      const img = item.image || UI.getPlaceholderImage(item.brand);
      const isOut = item.inStock === false;
      const pdpUrl = `product.html?sku=${encodeURIComponent(item.sku)}`;

      return `
        <article class="product-card ${isOut ? 'is-out' : ''}" style="border:1px solid var(--color-border);border-radius:var(--radius-sm);overflow:hidden;">
          <div class="product-media">
            <a href="${pdpUrl}" aria-label="${UI.escapeHtml(item.name)}">
              <img src="${UI.escapeHtml(img)}" alt="${UI.escapeHtml(item.name)}" loading="lazy">
            </a>
            <button type="button" class="wishlist-icon-btn" data-remove-wish="${UI.escapeHtml(item.sku)}" aria-label="Remove from wishlist" title="Remove">
              <span style="font-size:18px;line-height:1;">&times;</span>
            </button>
            ${isOut ? '<div class="product-out-overlay"><span>Out of Stock</span></div>' : ''}
          </div>

          <a href="${pdpUrl}" class="product-info" style="flex:1;">
            <div class="product-brand">${UI.escapeHtml(item.brand || 'RITAM')}</div>
            <div class="product-title line-clamp-1">${UI.escapeHtml(item.name)}</div>
            <div class="product-price-row">
              <span class="price-selling">${UI.formatPrice(item.price)}</span>
              ${item.mrp > item.price ? `<span class="price-mrp">${UI.formatPrice(item.mrp)}</span>` : ''}
              ${item.discountPercent > 0 ? `<span class="price-discount">(${item.discountPercent}% OFF)</span>` : ''}
            </div>
          </a>

          <div style="border-top:1px solid var(--color-border);padding:8px;">
            <button type="button" class="btn btn-ghost btn-sm btn-block"
              style="color:var(--color-accent);font-weight:800;"
              data-move-bag="${UI.escapeHtml(item.sku)}"
              ${isOut ? 'disabled' : ''}>
              ${isOut ? 'Out of Stock' : 'Move to Bag'}
            </button>
          </div>
        </article>`;
    }).join('');
  }

  function openSizeModal(item) {
    activeMoveItem = item;
    chosenSize = '';

    const modal = document.getElementById('wishlist-size-modal');
    const titleEl = document.getElementById('ws-modal-item-name');
    const circlesEl = document.getElementById('ws-size-circles');
    const errEl = document.getElementById('ws-size-error');

    if (titleEl) titleEl.textContent = `${item.brand || 'RITAM'} — ${item.name}`;
    if (errEl) errEl.classList.add('hidden');

    const sizes = Array.isArray(item.sizes) && item.sizes.length ? item.sizes : ['Free Size'];
    if (circlesEl) {
      circlesEl.innerHTML = sizes.map((sz) => `
        <button type="button" class="size-circle-btn" data-ws-size="${UI.escapeHtml(sz)}"
          style="min-width:46px;height:46px;padding:0 12px;border-radius:9999px;border:1px solid var(--color-border-strong);font-size:13px;font-weight:700;">
          ${UI.escapeHtml(sz)}
        </button>`).join('');
    }

    modal?.classList.add('open');
    document.body.classList.add('body-lock');
  }

  function closeSizeModal() {
    document.getElementById('wishlist-size-modal')?.classList.remove('open');
    document.body.classList.remove('body-lock');
    activeMoveItem = null;
    chosenSize = '';
  }

  function wireEvents() {
    document.getElementById('wishlist-grid')?.addEventListener('click', (e) => {
      const remBtn = e.target.closest('[data-remove-wish]');
      if (remBtn) {
        State.removeFromWishlist(remBtn.dataset.removeWish);
        UI.showToast('Removed from Wishlist', 'info');
        renderWishlist();
        return;
      }

      const moveBtn = e.target.closest('[data-move-bag]');
      if (moveBtn && !moveBtn.disabled) {
        const sku = moveBtn.dataset.moveBag;
        const item = State.getWishlist().find((i) => i.sku === String(sku).toUpperCase());
        if (!item) return;

        const sizes = Array.isArray(item.sizes) && item.sizes.length ? item.sizes : ['Free Size'];
        if (sizes.length === 1) {
          State.moveWishlistToBag(item.sku, sizes[0]);
          UI.showToast(`Moved (${sizes[0]}) to Bag`, 'success');
          renderWishlist();
        } else {
          openSizeModal(item);
        }
      }
    });

    document.getElementById('ws-size-circles')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ws-size]');
      if (!btn) return;
      chosenSize = btn.dataset.wsSize;
      document.getElementById('ws-size-error')?.classList.add('hidden');
      document.querySelectorAll('#ws-size-circles [data-ws-size]').forEach((b) => {
        const active = b === btn;
        b.style.borderColor = active ? 'var(--color-accent)' : 'var(--color-border-strong)';
        b.style.borderWidth = active ? '2px' : '1px';
        b.style.color = active ? 'var(--color-accent)' : 'var(--color-text-primary)';
        b.style.backgroundColor = active ? 'var(--color-accent-soft)' : 'var(--color-bg)';
      });
    });

    document.getElementById('ws-confirm-move')?.addEventListener('click', () => {
      if (!activeMoveItem) return;
      if (!chosenSize) {
        document.getElementById('ws-size-error')?.classList.remove('hidden');
        return;
      }
      State.moveWishlistToBag(activeMoveItem.sku, chosenSize);
      UI.showToast(`Moved (${chosenSize}) to Bag`, 'success');
      closeSizeModal();
      renderWishlist();
    });

    document.getElementById('ws-modal-close')?.addEventListener('click', closeSizeModal);
    document.getElementById('wishlist-size-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'wishlist-size-modal') closeSizeModal();
    });

    window.addEventListener('ritam:state-changed', (e) => {
      if (e.detail?.section === 'wishlist' || e.detail?.section === 'sync') renderWishlist();
    });
  }

  async function init() {
    UI.initShell();
    wireEvents();
    renderWishlist();

    // Sync fresh prices & stock from Google Sheet silently
    try {
      const catalog = await API.getCatalog();
      UI.registerProducts(catalog.products, API.getTopCategories(catalog));
      const bySku = new Map((catalog.products || []).map((p) => [String(p.sku || '').toUpperCase(), p]));
      const current = State.getWishlist();
      let updated = false;
      current.forEach((item) => {
        const fresh = bySku.get(item.sku);
        if (!fresh) return;
        if (item.price !== fresh.price || item.mrp !== fresh.mrp || item.inStock !== fresh.inStock) {
          item.price = Number(fresh.price) || item.price;
          item.mrp = Number(fresh.mrp) || item.mrp;
          item.discountPercent = Number(fresh.discountPercent) || item.discountPercent;
          item.inStock = fresh.inStock !== false;
          if (Array.isArray(fresh.sizes) && fresh.sizes.length) item.sizes = fresh.sizes;
          updated = true;
        }
      });
      if (updated) {
        localStorage.setItem((window.RITAM_CONFIG?.CACHE?.prefix || 'ritam_v2_') + 'wishlist', JSON.stringify(current));
        renderWishlist();
      }
    } catch (e) {}
  }

  document.addEventListener('DOMContentLoaded', init);
})();
