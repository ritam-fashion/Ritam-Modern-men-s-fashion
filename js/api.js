// ============================================================================
// RITAM MENSWEAR — LIVE API & INSTANT CACHE ENGINE (js/api.js)
// ============================================================================

(function () {
  const CFG = window.RITAM_CONFIG || {};
  const CACHE_KEY = (CFG.CACHE?.prefix || 'ritam_v2_') + 'catalog';
  const TTL_MS = CFG.CACHE?.catalogTtlMs || 5 * 60 * 1000;

  let memoryCatalog = null;
  let memoryHero = null;
  let inFlightCatalog = null;

  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.data || !Array.isArray(parsed.data.products)) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data }));
    } catch (e) {
      // Ignore storage quota errors in private mode
    }
  }

  function normalizeCatalog(raw) {
    const data = raw && typeof raw === 'object' ? raw : {};
    return {
      apiVersion: data.apiVersion || '2.0',
      generatedAt: data.generatedAt || new Date().toISOString(),
      stats: data.stats || { totalProducts: 0, inStockProducts: 0, totalOrders: 0 },
      topCategories: Array.isArray(data.topCategories) ? data.topCategories : [],
      filtersMeta: data.filtersMeta || {
        categories: [], fits: [], colors: [], sizes: [], patterns: [], occasions: [], minPrice: 0, maxPrice: 0
      },
      products: Array.isArray(data.products) ? data.products : []
    };
  }

  async function fetchFreshCatalog() {
    if (inFlightCatalog) return inFlightCatalog;

    inFlightCatalog = (async () => {
      const sep = CFG.API_URL.includes('?') ? '&' : '?';
      const res = await fetch(`${CFG.API_URL}${sep}t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Catalog API network error: ' + res.status);
      const raw = await res.json();
      if (raw && raw.status === 'error') throw new Error(raw.message || 'Backend API error');

      const clean = normalizeCatalog(raw);
      memoryCatalog = clean;
      writeCache(clean);
      window.dispatchEvent(new CustomEvent('ritam:catalog-updated', { detail: clean }));
      return clean;
    })();

    try {
      return await inFlightCatalog;
    } finally {
      inFlightCatalog = null;
    }
  }

  // Stale-While-Revalidate: Returns cached catalog instantly, refreshes silently if stale
  async function getCatalog(options = {}) {
    const { forceRefresh = false, onFresh = null } = options;

    if (!forceRefresh) {
      if (memoryCatalog) {
        return memoryCatalog;
      }
      const cached = readCache();
      if (cached) {
        memoryCatalog = normalizeCatalog(cached.data);
        const isStale = Date.now() - (cached.savedAt || 0) > TTL_MS;
        if (isStale) {
          fetchFreshCatalog()
            .then((fresh) => { if (typeof onFresh === 'function') onFresh(fresh); })
            .catch(() => {});
        }
        return memoryCatalog;
      }
    }

    return await fetchFreshCatalog();
  }

  async function getHeroData() {
    if (memoryHero) return memoryHero;
    try {
      const res = await fetch('data/hero.json?v=' + Math.floor(Date.now() / 60000));
      if (!res.ok) throw new Error('hero.json not found');
      memoryHero = await res.json();
      return memoryHero;
    } catch (e) {
      return {
        announcementBar: { enabled: false, messages: [] },
        autoplayMs: 4500,
        slides: [],
        promoStrip: { enabled: false },
        spotlights: []
      };
    }
  }

  function getTopCategories(catalogData) {
    const max = CFG.NAV?.maxTopCategories || 10;
    if (catalogData && Array.isArray(catalogData.topCategories) && catalogData.topCategories.length) {
      return catalogData.topCategories.slice(0, max);
    }
    const fallback = CFG.NAV?.fallbackCategories || [];
    return fallback.slice(0, max).map((name) => ({
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
      productCount: 0,
      inStockCount: 0,
      orderCount: 0,
      coverImage: ''
    }));
  }

  function findProductBySku(catalogData, sku) {
    if (!catalogData || !Array.isArray(catalogData.products) || !sku) return null;
    const target = String(sku).trim().toUpperCase();
    return catalogData.products.find((p) => String(p.sku || '').trim().toUpperCase() === target) || null;
  }

  async function submitOrder(payload) {
    if (!CFG.API_URL) throw new Error('API URL missing in config.js');
    // Apps Script Web App accepts no-cors text/plain POST cleanly from GitHub Pages
    await fetch(CFG.API_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    // Mark cache stale so updated order-based category ranking reflects on next load
    try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
    memoryCatalog = null;
    return { status: 'submitted', orderId: payload.orderId };
  }

  async function trackOrder(orderId, phone) {
    const url = `${CFG.API_URL}?action=track&orderId=${encodeURIComponent(orderId)}&phone=${encodeURIComponent(phone)}&t=${Date.now()}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('Unable to reach order tracking service');
    return await res.json();
  }

  function clearCache() {
    memoryCatalog = null;
    try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
  }

  window.RitamAPI = {
    getCatalog,
    fetchFreshCatalog,
    getHeroData,
    getTopCategories,
    findProductBySku,
    submitOrder,
    trackOrder,
    clearCache
  };
})();
