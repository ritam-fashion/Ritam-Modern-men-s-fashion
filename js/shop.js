// ============================================================================
// RITAM MENSWEAR — SHOP / CATALOG FILTER & SORT ENGINE (js/shop.js)
// ============================================================================

(function () {
  const UI = window.RitamUI;
  const API = window.RitamAPI;

  const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '28', '30', '32', '34', '36', '38', '40', 'Free Size'];
  const PRICE_RANGES = [
    { id: '', label: 'All Prices' },
    { id: '0-999', label: 'Under ₹999', min: 0, max: 999 },
    { id: '1000-1999', label: '₹1,000 – ₹1,999', min: 1000, max: 1999 },
    { id: '2000-2999', label: '₹2,000 – ₹2,999', min: 2000, max: 2999 },
    { id: '3000+', label: '₹3,000 & Above', min: 3000, max: Infinity }
  ];
  const SORT_OPTIONS = [
    { id: 'recommended', label: 'Recommended' },
    { id: 'newest', label: 'What\'s New' },
    { id: 'popular', label: 'Popularity (Most Ordered)' },
    { id: 'discount', label: 'Better Discount' },
    { id: 'price_asc', label: 'Price: Low to High' },
    { id: 'price_desc', label: 'Price: High to Low' }
  ];

  let allProducts = [];
  let visibleLimit = 24;
  let activeMobileTab = 'categories';
  let draftState = null;

  const state = {
    q: '',
    categories: [],
    fits: [],
    sizes: [],
    colors: [],
    patterns: [],
    occasions: [],
    tags: [],
    priceRange: '',
    inStockOnly: false,
    sort: 'recommended'
  };

  // --------------------------------------------------------------------------
  // 1. URL PARSING & SYNC
  // --------------------------------------------------------------------------

  function splitParam(name) {
    const val = UI.getQueryParam(name);
    return val ? val.split(',').map((s) => s.trim()).filter(Boolean) : [];
  }

  function hydrateFromUrl() {
    state.q = UI.getQueryParam('q').trim();
    state.categories = splitParam('category');
    state.fits = splitParam('fit');
    state.sizes = splitParam('size');
    state.colors = splitParam('color');
    state.patterns = splitParam('pattern');
    state.occasions = splitParam('occasion');
    state.tags = splitParam('tag');
    state.priceRange = UI.getQueryParam('price') || '';
    state.inStockOnly = UI.getQueryParam('inStock') === '1';
    state.sort = UI.getQueryParam('sort') || 'recommended';
  }

  function syncUrl() {
    const params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.categories.length) params.set('category', state.categories.join(','));
    if (state.fits.length) params.set('fit', state.fits.join(','));
    if (state.sizes.length) params.set('size', state.sizes.join(','));
    if (state.colors.length) params.set('color', state.colors.join(','));
    if (state.patterns.length) params.set('pattern', state.patterns.join(','));
    if (state.occasions.length) params.set('occasion', state.occasions.join(','));
    if (state.tags.length) params.set('tag', state.tags.join(','));
    if (state.priceRange) params.set('price', state.priceRange);
    if (state.inStockOnly) params.set('inStock', '1');
    if (state.sort && state.sort !== 'recommended') params.set('sort', state.sort);

    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }

  function matchCaseInsensitive(selectedArr, value) {
    if (!selectedArr.length) return true;
    const v = String(value || '').toLowerCase();
    return selectedArr.some((s) => s.toLowerCase() === v);
  }

  function matchArrayOverlap(selectedArr, itemArr) {
    if (!selectedArr.length) return true;
    const lowerItem = (itemArr || []).map((x) => String(x).toLowerCase());
    return selectedArr.some((s) => lowerItem.includes(s.toLowerCase()));
  }

  function toggleValue(arr, value) {
    const idx = arr.findIndex((x) => x.toLowerCase() === value.toLowerCase());
    if (idx > -1) arr.splice(idx, 1);
    else arr.push(value);
  }

  // --------------------------------------------------------------------------
  // 2. FILTERING, FACET COUNTS & SORTING
  // --------------------------------------------------------------------------

  function getFilteredProducts(s = state) {
    const qLower = s.q.toLowerCase();
    const priceCfg = PRICE_RANGES.find((r) => r.id === s.priceRange);

    return allProducts.filter((p) => {
      if (s.inStockOnly && p.inStock === false) return false;
      if (!matchCaseInsensitive(s.categories, p.category)) return false;
      if (!matchCaseInsensitive(s.fits, p.fit)) return false;
      if (!matchCaseInsensitive(s.colors, p.color)) return false;
      if (!matchCaseInsensitive(s.patterns, p.pattern)) return false;
      if (!matchArrayOverlap(s.sizes, p.sizes)) return false;
      if (!matchArrayOverlap(s.occasions, p.occasions)) return false;
      if (!matchArrayOverlap(s.tags, p.tags)) return false;

      if (priceCfg && priceCfg.id) {
        const price = Number(p.price) || 0;
        if (price < priceCfg.min || price > priceCfg.max) return false;
      }

      if (qLower) {
        const hay = `${p.name} ${p.sku} ${p.category} ${p.subCategory} ${p.fit} ${p.color} ${p.fabric} ${p.pattern} ${(p.tags || []).join(' ')} ${(p.occasions || []).join(' ')}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }

  function sortProducts(list, sortMode) {
    const copy = list.slice();
    copy.sort((a, b) => {
      if (sortMode === 'price_asc') return (a.price || 0) - (b.price || 0);
      if (sortMode === 'price_desc') return (b.price || 0) - (a.price || 0);
      if (sortMode === 'discount') return (b.discountPercent || 0) - (a.discountPercent || 0);
      if (sortMode === 'popular') return (b.orderCount || 0) - (a.orderCount || 0);
      if (sortMode === 'newest') return (b.id || 0) - (a.id || 0);
      // Recommended: In-stock first -> Popularity -> Discount -> Newest
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      if ((b.orderCount || 0) !== (a.orderCount || 0)) return (b.orderCount || 0) - (a.orderCount || 0);
      return (b.id || 0) - (a.id || 0);
    });
    return copy;
  }

  function buildFacets() {
    const countMap = (fn) => {
      const m = new Map();
      allProducts.forEach((p) => {
        const vals = fn(p);
        (Array.isArray(vals) ? vals : [vals]).filter(Boolean).forEach((v) => {
          m.set(v, (m.get(v) || 0) + 1);
        });
      });
      return Array.from(m.entries()).map(([value, count]) => ({ value, count }));
    };

    const sizes = countMap((p) => p.sizes).sort((a, b) => {
      const ia = SIZE_ORDER.indexOf(a.value);
      const ib = SIZE_ORDER.indexOf(b.value);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.value.localeCompare(b.value);
    });

    return {
      categories: countMap((p) => p.category).sort((a, b) => b.count - a.count),
      sizes,
      fits: countMap((p) => p.fit).sort((a, b) => b.count - a.count),
      colors: countMap((p) => p.color).sort((a, b) => b.count - a.count),
      patterns: countMap((p) => p.pattern).sort((a, b) => b.count - a.count),
      occasions: countMap((p) => p.occasions).sort((a, b) => b.count - a.count),
      tags: countMap((p) => p.tags).sort((a, b) => b.count - a.count)
    };
  }

  function countActiveFilters(s = state) {
    return (
      s.categories.length + s.fits.length + s.sizes.length + s.colors.length +
      s.patterns.length + s.occasions.length + s.tags.length +
      (s.priceRange ? 1 : 0) + (s.inStockOnly ? 1 : 0) + (s.q ? 1 : 0)
    );
  }

  function resetAllFilters(target = state) {
    target.q = '';
    target.categories = [];
    target.fits = [];
    target.sizes = [];
    target.colors = [];
    target.patterns = [];
    target.occasions = [];
    target.tags = [];
    target.priceRange = '';
    target.inStockOnly = false;
  }

  // --------------------------------------------------------------------------
  // 3. RENDER HEADER, BREADCRUMB, CHIPS & GRID
  // --------------------------------------------------------------------------

  function renderHeaderMeta(totalCount) {
    const titleEl = document.getElementById('shop-page-title');
    const countEl = document.getElementById('shop-item-count');
    const crumbEl = document.getElementById('shop-breadcrumb');

    let label = 'All Menswear Articles';
    if (state.q) label = `Search: "${state.q}"`;
    else if (state.categories.length === 1) label = state.categories[0];
    else if (state.tags.length === 1) label = state.tags[0];
    else if (state.fits.length === 1) label = `${state.fits[0]} Collection`;

    if (titleEl) titleEl.textContent = label;
    if (countEl) countEl.textContent = `— ${totalCount} ${totalCount === 1 ? 'item' : 'items'}`;
    if (crumbEl) {
      crumbEl.innerHTML = `
        <a href="index.html">Home</a>
        <span class="breadcrumb-sep">/</span>
        <a href="shop.html">Menswear</a>
        ${label !== 'All Menswear Articles' ? `<span class="breadcrumb-sep">/</span><span class="breadcrumb-current">${UI.escapeHtml(label)}</span>` : ''}`;
    }

    document.title = `${label} — RITAM Menswear`;

    const badge = document.getElementById('mobile-filter-count');
    const activeCount = countActiveFilters();
    if (badge) {
      badge.textContent = activeCount;
      badge.classList.toggle('hidden', activeCount === 0);
    }
    document.getElementById('desktop-clear-all')?.classList.toggle('hidden', activeCount === 0);
  }

  function renderActiveChips() {
    const wrap = document.getElementById('active-filter-chips');
    if (!wrap) return;

    const chips = [];
    if (state.q) chips.push({ key: 'q', val: state.q, label: `"${state.q}"` });
    state.categories.forEach((v) => chips.push({ key: 'categories', val: v, label: v }));
    state.fits.forEach((v) => chips.push({ key: 'fits', val: v, label: `Fit: ${v}` }));
    state.sizes.forEach((v) => chips.push({ key: 'sizes', val: v, label: `Size: ${v}` }));
    state.colors.forEach((v) => chips.push({ key: 'colors', val: v, label: `Color: ${v}` }));
    state.patterns.forEach((v) => chips.push({ key: 'patterns', val: v, label: v }));
    state.occasions.forEach((v) => chips.push({ key: 'occasions', val: v, label: v }));
    state.tags.forEach((v) => chips.push({ key: 'tags', val: v, label: v }));
    if (state.priceRange) {
      const pLabel = PRICE_RANGES.find((r) => r.id === state.priceRange)?.label || state.priceRange;
      chips.push({ key: 'priceRange', val: state.priceRange, label: pLabel });
    }
    if (state.inStockOnly) chips.push({ key: 'inStockOnly', val: '1', label: 'In Stock Only' });

    wrap.innerHTML = chips.map((c) => `
      <button type="button" class="chip active" data-remove-key="${c.key}" data-remove-val="${UI.escapeHtml(c.val)}">
        <span>${UI.escapeHtml(c.label)}</span>
        <span class="chip-close">&times;</span>
      </button>`).join('');
  }

  function renderDesktopSidebar(facets) {
    const container = document.getElementById('desktop-filter-body');
    if (!container) return;

    const checkSection = (title, key, items) => {
      if (!items.length) return '';
      return `
        <div class="filter-group">
          <div class="filter-group-title">${title}</div>
          <div class="filter-list">
            ${items.map((it) => {
              const checked = state[key].some((x) => x.toLowerCase() === it.value.toLowerCase());
              return `
                <label class="filter-check-label">
                  <input type="checkbox" data-filter-key="${key}" value="${UI.escapeHtml(it.value)}" ${checked ? 'checked' : ''}>
                  <span class="line-clamp-1">${UI.escapeHtml(it.value)}</span>
                  <span class="filter-count">(${it.count})</span>
                </label>`;
            }).join('')}
          </div>
        </div>`;
    };

    const sizeSection = facets.sizes.length ? `
      <div class="filter-group">
        <div class="filter-group-title">Size</div>
        <div class="filter-size-grid">
          ${facets.sizes.map((it) => {
            const active = state.sizes.some((x) => x.toLowerCase() === it.value.toLowerCase());
            return `<button type="button" class="filter-size-pill ${active ? 'active' : ''}" data-filter-size="${UI.escapeHtml(it.value)}">${UI.escapeHtml(it.value)}</button>`;
          }).join('')}
        </div>
      </div>` : '';

    const priceSection = `
      <div class="filter-group">
        <div class="filter-group-title">Price</div>
        <div class="filter-list">
          ${PRICE_RANGES.map((r) => `
            <label class="filter-check-label">
              <input type="radio" name="desktop-price" value="${r.id}" ${state.priceRange === r.id ? 'checked' : ''}>
              <span>${r.label}</span>
            </label>`).join('')}
        </div>
      </div>`;

    const stockSection = `
      <div class="filter-group" style="border-bottom:none;">
        <div class="filter-group-title">Availability</div>
        <label class="filter-check-label">
          <input type="checkbox" id="desktop-instock-toggle" ${state.inStockOnly ? 'checked' : ''}>
          <span>Exclude Out of Stock</span>
        </label>
      </div>`;

    container.innerHTML =
      checkSection('Categories', 'categories', facets.categories) +
      sizeSection +
      checkSection('Fit Type', 'fits', facets.fits) +
      priceSection +
      checkSection('Color', 'colors', facets.colors) +
      checkSection('Pattern / Print', 'patterns', facets.patterns) +
      checkSection('Occasion', 'occasions', facets.occasions) +
      checkSection('Collections', 'tags', facets.tags) +
      stockSection;
  }

  function renderGrid() {
    const grid = document.getElementById('shop-products-grid');
    const emptyEl = document.getElementById('shop-empty-state');
    const loadMoreWrap = document.getElementById('shop-load-more-wrap');
    if (!grid) return;

    const filtered = sortProducts(getFilteredProducts(), state.sort);
    renderHeaderMeta(filtered.length);
    renderActiveChips();

    const sortSel = document.getElementById('desktop-sort-select');
    if (sortSel) sortSel.value = state.sort;

    if (!filtered.length) {
      grid.innerHTML = '';
      emptyEl?.classList.remove('hidden');
      loadMoreWrap?.classList.add('hidden');
      return;
    }

    emptyEl?.classList.add('hidden');
    const slice = filtered.slice(0, visibleLimit);
    grid.innerHTML = slice.map((p) => UI.renderProductCard(p)).join('');

    if (loadMoreWrap) {
      loadMoreWrap.classList.toggle('hidden', filtered.length <= visibleLimit);
      const btn = document.getElementById('shop-load-more-btn');
      if (btn) btn.textContent = `Load More (${filtered.length - visibleLimit} remaining)`;
    }
  }

  function refreshView(resetLimit = true) {
    if (resetLimit) visibleLimit = 24;
    syncUrl();
    renderDesktopSidebar(buildFacets());
    renderGrid();
  }

  // --------------------------------------------------------------------------
  // 4. MOBILE SORT SHEET & SPLIT-PANE FILTER MODAL
  // --------------------------------------------------------------------------

  function openSortSheet(open) {
    const overlay = document.getElementById('mobile-sort-overlay');
    if (!overlay) return;
    if (open) {
      const listEl = document.getElementById('mobile-sort-options');
      if (listEl) {
        listEl.innerHTML = SORT_OPTIONS.map((o) => `
          <button type="button" class="sort-sheet-option ${state.sort === o.id ? 'active' : ''}" data-mobile-sort="${o.id}">
            <span>${o.label}</span>
            <span>${state.sort === o.id ? '&#10003;' : ''}</span>
          </button>`).join('');
      }
    }
    overlay.classList.toggle('open', open);
    document.body.classList.toggle('body-lock', open);
  }

  function renderMobileFilterModal() {
    const facets = buildFacets();
    const tabsDef = [
      { id: 'categories', label: 'Category', items: facets.categories },
      { id: 'sizes', label: 'Size', items: facets.sizes },
      { id: 'fits', label: 'Fit Type', items: facets.fits },
      { id: 'priceRange', label: 'Price', items: PRICE_RANGES },
      { id: 'colors', label: 'Color', items: facets.colors },
      { id: 'patterns', label: 'Pattern', items: facets.patterns },
      { id: 'occasions', label: 'Occasion', items: facets.occasions },
      { id: 'tags', label: 'Collection', items: facets.tags },
      { id: 'inStockOnly', label: 'Availability', items: [1] }
    ].filter((t) => t.items.length > 0);

    if (!tabsDef.some((t) => t.id === activeMobileTab)) activeMobileTab = tabsDef[0]?.id || 'categories';

    const tabsEl = document.getElementById('mf-tabs');
    const optsEl = document.getElementById('mf-options');
    if (!tabsEl || !optsEl) return;

    tabsEl.innerHTML = tabsDef.map((t) => {
      let c = 0;
      if (Array.isArray(draftState[t.id])) c = draftState[t.id].length;
      else if (draftState[t.id]) c = 1;
      return `
        <button type="button" class="mf-tab-btn ${activeMobileTab === t.id ? 'active' : ''}" data-mf-tab="${t.id}">
          <span>${t.label}</span>
          ${c ? `<span class="mf-tab-count">${c}</span>` : ''}
        </button>`;
    }).join('');

    if (activeMobileTab === 'priceRange') {
      optsEl.innerHTML = PRICE_RANGES.map((r) => `
        <label class="filter-check-label">
          <input type="radio" name="mf-price" value="${r.id}" ${draftState.priceRange === r.id ? 'checked' : ''}>
          <span>${r.label}</span>
        </label>`).join('');
    } else if (activeMobileTab === 'inStockOnly') {
      optsEl.innerHTML = `
        <label class="filter-check-label">
          <input type="checkbox" id="mf-instock" ${draftState.inStockOnly ? 'checked' : ''}>
          <span>Exclude Out of Stock</span>
        </label>`;
    } else {
      const currentTab = tabsDef.find((t) => t.id === activeMobileTab);
      optsEl.innerHTML = (currentTab?.items || []).map((it) => {
        const checked = draftState[activeMobileTab].some((x) => x.toLowerCase() === it.value.toLowerCase());
        return `
          <label class="filter-check-label">
            <input type="checkbox" data-mf-key="${activeMobileTab}" value="${UI.escapeHtml(it.value)}" ${checked ? 'checked' : ''}>
            <span>${UI.escapeHtml(it.value)}</span>
            <span class="filter-count">(${it.count})</span>
          </label>`;
      }).join('');
    }

    const matchCount = getFilteredProducts(draftState).length;
    const applyBtn = document.getElementById('mf-apply-btn');
    if (applyBtn) applyBtn.textContent = `Apply (${matchCount})`;
  }

  function openMobileFilter(open) {
    const modal = document.getElementById('mobile-filter-modal');
    if (!modal) return;
    if (open) {
      draftState = JSON.parse(JSON.stringify(state));
      renderMobileFilterModal();
    }
    modal.classList.toggle('open', open);
    document.body.classList.toggle('body-lock', open);
  }

  // --------------------------------------------------------------------------
  // 5. EVENT WIRING & BOOTSTRAP
  // --------------------------------------------------------------------------

  function wireEvents() {
    const sidebar = document.getElementById('desktop-filter-body');
    sidebar?.addEventListener('change', (e) => {
      if (e.target.id === 'desktop-instock-toggle') {
        state.inStockOnly = e.target.checked;
        refreshView();
      } else if (e.target.name === 'desktop-price') {
        state.priceRange = e.target.value;
        refreshView();
      } else if (e.target.dataset.filterKey) {
        toggleValue(state[e.target.dataset.filterKey], e.target.value);
        refreshView();
      }
    });

    sidebar?.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-filter-size]');
      if (!pill) return;
      toggleValue(state.sizes, pill.dataset.filterSize);
      refreshView();
    });

    document.getElementById('desktop-clear-all')?.addEventListener('click', () => {
      resetAllFilters(state);
      refreshView();
    });

    document.getElementById('shop-empty-reset')?.addEventListener('click', () => {
      resetAllFilters(state);
      refreshView();
    });

    document.getElementById('active-filter-chips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-key]');
      if (!btn) return;
      const { removeKey, removeVal } = btn.dataset;
      if (removeKey === 'q') state.q = '';
      else if (removeKey === 'priceRange') state.priceRange = '';
      else if (removeKey === 'inStockOnly') state.inStockOnly = false;
      else if (Array.isArray(state[removeKey])) toggleValue(state[removeKey], removeVal);
      refreshView();
    });

    document.getElementById('desktop-sort-select')?.addEventListener('change', (e) => {
      state.sort = e.target.value;
      syncUrl();
      renderGrid();
    });

    document.getElementById('shop-load-more-btn')?.addEventListener('click', () => {
      visibleLimit += 24;
      renderGrid();
    });

    // Mobile Sort Sheet
    document.getElementById('mobile-sort-trigger')?.addEventListener('click', () => openSortSheet(true));
    document.getElementById('mobile-sort-close')?.addEventListener('click', () => openSortSheet(false));
    document.getElementById('mobile-sort-overlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'mobile-sort-overlay') openSortSheet(false);
    });
    document.getElementById('mobile-sort-options')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mobile-sort]');
      if (!btn) return;
      state.sort = btn.dataset.mobileSort;
      openSortSheet(false);
      syncUrl();
      renderGrid();
    });

    // Mobile Filter Modal
    document.getElementById('mobile-filter-trigger')?.addEventListener('click', () => openMobileFilter(true));
    document.getElementById('mf-close-btn')?.addEventListener('click', () => openMobileFilter(false));
    document.getElementById('mf-clear-all')?.addEventListener('click', () => {
      resetAllFilters(draftState);
      renderMobileFilterModal();
    });
    document.getElementById('mf-apply-btn')?.addEventListener('click', () => {
      Object.assign(state, draftState);
      openMobileFilter(false);
      refreshView();
    });
    document.getElementById('mf-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mf-tab]');
      if (!btn) return;
      activeMobileTab = btn.dataset.mfTab;
      renderMobileFilterModal();
    });
    document.getElementById('mf-options')?.addEventListener('change', (e) => {
      if (e.target.id === 'mf-instock') draftState.inStockOnly = e.target.checked;
      else if (e.target.name === 'mf-price') draftState.priceRange = e.target.value;
      else if (e.target.dataset.mfKey) toggleValue(draftState[e.target.dataset.mfKey], e.target.value);
      renderMobileFilterModal();
    });
  }

  function applyCatalog(catalog) {
    allProducts = catalog.products || [];
    UI.registerProducts(allProducts, API.getTopCategories(catalog));
    refreshView(false);
  }

  async function init() {
    hydrateFromUrl();
    UI.initShell({ activeCategory: state.categories.length === 1 ? state.categories[0] : '' });
    wireEvents();

    const grid = document.getElementById('shop-products-grid');
    if (grid) grid.innerHTML = UI.renderSkeletonCards(8);

    try {
      const catalog = await API.getCatalog({ onFresh: (fresh) => applyCatalog(fresh) });
      applyCatalog(catalog);
    } catch (err) {
      console.error(err);
      UI.showToast('Unable to load live catalog right now', 'error');
      applyCatalog({ products: [], topCategories: [] });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();