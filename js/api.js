// ============================================================================
// RITAM MENSWEAR — LIVE API & INSTANT CACHE ENGINE (js/api.js)
// Production-Hardened: Style Grouping, Stale-While-Revalidate, Timeouts &
// Duplicate-Order Protection
// ============================================================================

(function () {
  const CFG = window.RITAM_CONFIG || {};
  const CACHE_KEY = (CFG.CACHE?.prefix || 'ritam_v2_') + 'catalog';
  const CACHE_SCHEMA = 3;
  const TTL_MS = CFG.CACHE?.catalogTtlMs || 5 * 60 * 1000;
  const DEFAULT_TIMEOUT_MS = 12000;
  const HERO_TIMEOUT_MS = 8000;
  const ORDER_TIMEOUT_MS = 25000;

  const INVALID_STYLE_GROUPS = new Set([
    '', '-', '—', '–', 'NA', 'N/A', 'N.A.', 'NONE', 'NULL', 'NIL', 'SINGLE', 'DEFAULT'
  ]);
  const OUT_OF_STOCK_RE = /\b(out\s*of\s*stock|sold\s*out|unavailable)\b|^0$|^no$/i;

  let memoryCatalog = null;
  let memorySavedAt = 0;
  let memoryHero = null;
  let inFlightCatalog = null;
  const inFlightOrders = new Map();
  const styleIndexCache = new WeakMap();

  // --------------------------------------------------------------------------
  // 1. SANITIZATION & NORMALIZATION HELPERS
  // --------------------------------------------------------------------------

  function toNumber(val, fallback = 0) {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    const cleaned = String(val ?? '').replace(/[^0-9.-]/g, '').trim();
    if (!cleaned) return fallback;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : fallback;
  }

  function normalizeStyleGroup(val) {
    const clean = String(val ?? '').trim();
    if (!clean) return '';
    if (INVALID_STYLE_GROUPS.has(clean.toUpperCase())) return '';
    return clean;
  }

  function toCleanUrlArray(val) {
    // Split only on pipe/newline to avoid breaking URLs containing commas
    const rawList = Array.isArray(val)
      ? val
      : (typeof val === 'string' ? val.split(/[\n|]+/) : []);
    const seen = new Set();
    const out = [];
    for (let i = 0; i < rawList.length; i++) {
      const url = String(rawList[i] ?? '').trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      out.push(url);
    }
    return out;
  }

  function toCleanStringArray(val, caseInsensitiveDedup = true) {
    const rawList = Array.isArray(val)
      ? val
      : (typeof val === 'string' ? val.split(/[,|\n]+/) : []);
    const seen = new Set();
    const out = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = String(rawList[i] ?? '').trim();
      if (!item) continue;
      const key = caseInsensitiveDedup ? item.toLowerCase() : item;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }

  function normalizeProduct(p) {
    if (!p || typeof p !== 'object') return null;

    const sku = String(p.sku ?? p['Article Code (SKU)'] ?? '').trim();
    if (!sku) return null;

    const name = String(p.name ?? p['Product Name'] ?? '').trim();
    const category = String(p.category ?? p['Category'] ?? '').trim();
    const subCategory = String(p.subCategory ?? p['Sub-Category'] ?? '').trim();
    const brand = String(p.brand || CFG.BRAND?.name || 'RITAM').trim();
    const fit = String(p.fit ?? p['Fit Type'] ?? '').trim();
    const fabric = String(p.fabric ?? p['Fabric / Material'] ?? '').trim();
    const color = String(p.color ?? p['Color'] ?? '').trim();
    const pattern = String(p.pattern ?? p['Pattern / Print'] ?? '').trim();
    const styleGroup = normalizeStyleGroup(
      p.styleGroup ?? p.style_group ?? p['Style_Group'] ?? p.groupId
    );

    const price = Math.max(0, toNumber(p.price ?? p['Selling Price (INR)'], 0));
    const mrp = Math.max(0, toNumber(p.mrp ?? p['MRP (INR)'], 0));
    const discountPercent = (mrp > price && price > 0)
      ? Math.round(((mrp - price) / mrp) * 100)
      : 0;

    const weightGrams = Math.max(
      0,
      Math.round(toNumber(p.weightGrams ?? p['Parcel Weight (Grams)'], 0))
    );

    const stock = String(p.stock ?? p['Stock Status'] ?? '').trim();
    const inStock = typeof p.inStock === 'boolean'
      ? p.inStock
      : !OUT_OF_STOCK_RE.test(stock);

    const rawImages = p.images ?? p['Product Photos'];
    const images = rawImages !== undefined ? toCleanUrlArray(rawImages) : [];
    const thumbs = p.thumbs !== undefined ? toCleanUrlArray(p.thumbs) : [];
    const sizes = (p.sizes ?? p['Available Sizes']) !== undefined
      ? toCleanStringArray(p.sizes ?? p['Available Sizes'])
      : [];
    const occasions = (p.occasions ?? p['Occasion']) !== undefined
      ? toCleanStringArray(p.occasions ?? p['Occasion'])
      : [];
    const tags = (p.tags ?? p['Collection / Tag']) !== undefined
      ? toCleanStringArray(p.tags ?? p['Collection / Tag'])
      : [];

    return {
      ...p,
      sku,
      name,
      brand,
      category,
      subCategory,
      fit,
      fabric,
      color,
      pattern,
      styleGroup,
      price,
      mrp,
      discountPercent,
      weightGrams,
      stock,
      inStock,
      images,
      thumbs,
      sizes,
      occasions,
      tags
    };
  }

  function normalizeCatalog(raw) {
    const data = raw && typeof raw === 'object' ? raw : {};
    const rawProducts = Array.isArray(data.products) ? data.products : [];
    const products = [];
    const seenSkus = new Set();

    for (let i = 0; i < rawProducts.length; i++) {
      const clean = normalizeProduct(rawProducts[i]);
      if (!clean) continue;
      const skuKey = clean.sku.toUpperCase();
      if (seenSkus.has(skuKey)) continue;
      seenSkus.add(skuKey);
      products.push(clean);
    }

    const inStockCount = products.reduce((acc, item) => acc + (item.inStock ? 1 : 0), 0);
    const rawStats = data.stats && typeof data.stats === 'object' ? data.stats : {};

    return {
      apiVersion: data.apiVersion || '2.1',
      generatedAt: data.generatedAt || new Date().toISOString(),
      stats: {
        totalProducts: products.length,
        inStockProducts: inStockCount,
        totalOrders: Math.max(0, toNumber(rawStats.totalOrders, 0))
      },
      topCategories: Array.isArray(data.topCategories) ? data.topCategories : [],
      filtersMeta: data.filtersMeta && typeof data.filtersMeta === 'object'
        ? data.filtersMeta
        : {
            categories: [],
            fits: [],
            colors: [],
            sizes: [],
            patterns: [],
            occasions: [],
            minPrice: 0,
            maxPrice: 0
          },
      products
    };
  }

  // --------------------------------------------------------------------------
  // 2. NETWORK & CACHE HELPERS
  // --------------------------------------------------------------------------

  async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof AbortController === 'undefined') {
      return fetch(url, options);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Request timed out. Please check your internet connection.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function parseJsonResponse(res, fallbackLabel) {
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error(fallbackLabel || 'Invalid JSON response from server.');
    }
  }

  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.data || !Array.isArray(parsed.data.products)) return null;
      return {
        schema: Number(parsed.schema || 0),
        savedAt: Number(parsed.savedAt || 0),
        data: parsed.data
      };
    } catch (e) {
      return null;
    }
  }

  function writeCache(data, savedAt = Date.now()) {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ schema: CACHE_SCHEMA, savedAt, data })
      );
    } catch (e) {
      // Ignore storage quota or private-mode errors
    }
  }

  function clearCache() {
    memoryCatalog = null;
    memorySavedAt = 0;
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch (e) {}
  }

  function revalidateSilently(onFresh) {
    fetchFreshCatalog()
      .then((fresh) => {
        if (typeof onFresh === 'function') onFresh(fresh);
      })
      .catch(() => {});
  }

  // Sync memory cache across open browser tabs
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('storage', (e) => {
      if (e.key !== CACHE_KEY) return;
      if (!e.newValue) {
        memoryCatalog = null;
        memorySavedAt = 0;
        return;
      }
      try {
        const parsed = JSON.parse(e.newValue);
        if (parsed && parsed.data && Number(parsed.savedAt || 0) > memorySavedAt) {
          memoryCatalog = normalizeCatalog(parsed.data);
          memorySavedAt = Number(parsed.savedAt || 0);
        }
      } catch (err) {}
    });
  }

  // --------------------------------------------------------------------------
  // 3. CATALOG & HERO FETCHERS
  // --------------------------------------------------------------------------

  async function fetchFreshCatalog() {
    if (inFlightCatalog) return inFlightCatalog;

    if (!CFG.API_URL || typeof CFG.API_URL !== 'string') {
      throw new Error('API URL missing in config.js');
    }

    inFlightCatalog = (async () => {
      const sep = CFG.API_URL.includes('?') ? '&' : '?';
      const url = `${CFG.API_URL}${sep}t=${Date.now()}`;
      const res = await fetchWithTimeout(url, { cache: 'no-store' }, DEFAULT_TIMEOUT_MS);
      if (!res.ok) throw new Error('Catalog API network error: ' + res.status);

      const raw = await parseJsonResponse(
        res,
        'Catalog API returned invalid data. Check Apps Script deployment access.'
      );
      if (raw && raw.status === 'error') {
        throw new Error(raw.message || 'Backend API error');
      }

      const clean = normalizeCatalog(raw);
      const now = Date.now();
      memoryCatalog = clean;
      memorySavedAt = now;
      writeCache(clean, now);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ritam:catalog-updated', { detail: clean }));
      }
      return clean;
    })();

    try {
      return await inFlightCatalog;
    } finally {
      inFlightCatalog = null;
    }
  }

  // Stale-While-Revalidate for both memory and localStorage caches
  async function getCatalog(options = {}) {
    const { forceRefresh = false, onFresh = null } = options;

    if (!forceRefresh) {
      if (memoryCatalog) {
        if (Date.now() - memorySavedAt > TTL_MS) {
          revalidateSilently(onFresh);
        }
        return memoryCatalog;
      }

      const cached = readCache();
      if (cached) {
        memoryCatalog = normalizeCatalog(cached.data);
        memorySavedAt = cached.savedAt;
        const isExpired = Date.now() - memorySavedAt > TTL_MS;
        const isOldSchema = cached.schema !== CACHE_SCHEMA;
        if (isExpired || isOldSchema) {
          revalidateSilently(onFresh);
        }
        return memoryCatalog;
      }
    }

    return await fetchFreshCatalog();
  }

  async function getHeroData() {
    if (memoryHero) return memoryHero;
    try {
      const res = await fetchWithTimeout(
        'data/hero.json?v=' + Math.floor(Date.now() / 60000),
        {},
        HERO_TIMEOUT_MS
      );
      if (!res.ok) throw new Error('hero.json not found');
      const data = await parseJsonResponse(res, 'hero.json is invalid JSON');
      if (data && typeof data === 'object') {
        memoryHero = data;
        return memoryHero;
      }
      throw new Error('hero.json format mismatch');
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

  // --------------------------------------------------------------------------
  // 4. CATEGORIES, LOOKUPS & STYLE_GROUP COLOR VARIANTS
  // --------------------------------------------------------------------------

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
    const list = Array.isArray(catalogData) ? catalogData : catalogData?.products;
    if (!Array.isArray(list) || !sku) return null;
    const target = String(sku).trim().toUpperCase();
    return list.find((p) => p && String(p.sku || '').trim().toUpperCase() === target) || null;
  }

  function getStyleIndex(list) {
    if (!Array.isArray(list)) return null;
    const cached = styleIndexCache.get(list);
    if (cached && cached.length === list.length) {
      return cached.map;
    }

    const map = new Map();
    const seenByGroup = new Map();

    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item || typeof item !== 'object') continue;

      const groupKey = normalizeStyleGroup(
        item.styleGroup ?? item.style_group ?? item['Style_Group'] ?? item.groupId
      ).toUpperCase();
      if (!groupKey) continue;

      if (!map.has(groupKey)) {
        map.set(groupKey, []);
        seenByGroup.set(groupKey, new Set());
      }

      const skuKey = String(item.sku || '').trim().toUpperCase();
      if (skuKey) {
        const groupSkus = seenByGroup.get(groupKey);
        if (groupSkus.has(skuKey)) continue;
        groupSkus.add(skuKey);
      }

      map.get(groupKey).push(item);
    }

    // Place in-stock colors first while keeping Sheet order inside each bucket
    map.forEach((items, key) => {
      if (items.length > 1) {
        const available = [];
        const out = [];
        for (let i = 0; i < items.length; i++) {
          if (items[i].inStock === false) out.push(items[i]);
          else available.push(items[i]);
        }
        map.set(key, available.concat(out));
      }
    });

    styleIndexCache.set(list, { length: list.length, map });
    return map;
  }

  // Returns all color variants in the same Style_Group (returns [] if only 1 color exists)
  function getColorVariants(catalogOrProducts, product) {
    const list = Array.isArray(catalogOrProducts) ? catalogOrProducts : catalogOrProducts?.products;
    if (!Array.isArray(list) || !product) return [];

    const groupKey = normalizeStyleGroup(
      product.styleGroup ?? product.style_group ?? product['Style_Group'] ?? product.groupId
    ).toUpperCase();
    if (!groupKey) return [];

    const index = getStyleIndex(list);
    const variants = index ? index.get(groupKey) : null;
    if (!variants || variants.length <= 1) return [];
    return variants.slice();
  }

  // Returns total number of colors for a style (0 if standalone single-color article)
  function getStyleVariantCount(catalogOrProducts, product) {
    return getColorVariants(catalogOrProducts, product).length;
  }

  // Deduplicates Home/Shop cards to 1 card per Style_Group (picking an in-stock color first)
  function getUniqueStyleProducts(catalogOrProducts) {
    const list = Array.isArray(catalogOrProducts) ? catalogOrProducts : catalogOrProducts?.products;
    if (!Array.isArray(list)) return [];

    const index = getStyleIndex(list);
    const usedGroups = new Set();
    const out = [];

    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item || typeof item !== 'object') continue;

      const groupKey = normalizeStyleGroup(
        item.styleGroup ?? item.style_group ?? item['Style_Group'] ?? item.groupId
      ).toUpperCase();

      if (!groupKey) {
        out.push(item);
        continue;
      }
      if (usedGroups.has(groupKey)) continue;
      usedGroups.add(groupKey);

      const variants = index ? index.get(groupKey) : null;
      out.push(variants && variants.length ? variants[0] : item);
    }

    return out;
  }

  // --------------------------------------------------------------------------
  // 5. ORDER SUBMISSION & LIVE TRACKING
  // --------------------------------------------------------------------------

  async function submitOrder(payload) {
    if (!CFG.API_URL || typeof CFG.API_URL !== 'string') {
      throw new Error('API URL missing in config.js');
    }
    if (!payload || typeof payload !== 'object') {
      throw new Error('Invalid order payload.');
    }

    const orderKey = String(payload.orderId || '').trim();
    if (orderKey && inFlightOrders.has(orderKey)) {
      return inFlightOrders.get(orderKey);
    }

    const reqPromise = (async () => {
      // Apps Script Web App accepts no-cors text/plain POST cleanly from GitHub Pages
      await fetchWithTimeout(
        CFG.API_URL,
        {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        },
        ORDER_TIMEOUT_MS
      );

      // Clear cache only after POST resolves so live stock & rankings refresh on next load
      clearCache();
      return { status: 'submitted', orderId: payload.orderId };
    })();

    if (orderKey) inFlightOrders.set(orderKey, reqPromise);
    try {
      return await reqPromise;
    } finally {
      if (orderKey) inFlightOrders.delete(orderKey);
    }
  }

  async function trackOrder(orderId, phone) {
    if (!CFG.API_URL || typeof CFG.API_URL !== 'string') {
      throw new Error('API URL missing in config.js');
    }
    const cleanOrder = String(orderId || '').trim();
    const cleanPhone = String(phone || '').trim();
    if (!cleanOrder || !cleanPhone) {
      throw new Error('Order ID and phone number are required.');
    }

    const sep = CFG.API_URL.includes('?') ? '&' : '?';
    const url = `${CFG.API_URL}${sep}action=track&orderId=${encodeURIComponent(cleanOrder)}&phone=${encodeURIComponent(cleanPhone)}&t=${Date.now()}`;
    const res = await fetchWithTimeout(url, { cache: 'no-store' }, DEFAULT_TIMEOUT_MS);
    if (!res.ok) throw new Error('Unable to reach order tracking service');
    return await parseJsonResponse(res, 'Unable to read order tracking status.');
  }

  window.RitamAPI = {
    getCatalog,
    fetchFreshCatalog,
    getHeroData,
    getTopCategories,
    findProductBySku,
    getColorVariants,
    getStyleVariantCount,
    getUniqueStyleProducts,
    submitOrder,
    trackOrder,
    clearCache
  };
})();
