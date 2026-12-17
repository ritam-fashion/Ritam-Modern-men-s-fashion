// ============================================================================
// RITAM MENSWEAR — BAG, WISHLIST & PINCODE STATE ENGINE (js/state.js)
// ============================================================================

(function () {
  const PREFIX = window.RITAM_CONFIG?.CACHE?.prefix || 'ritam_v2_';
  const KEYS = {
    bag: PREFIX + 'bag',
    wishlist: PREFIX + 'wishlist',
    pincode: PREFIX + 'pincode',
    recent: PREFIX + 'recent'
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // Ignore storage quota errors in private mode
    }
  }

  function emitChange(section) {
    window.dispatchEvent(new CustomEvent('ritam:state-changed', { detail: { section } }));
  }

  function normalizeItem(product, size) {
    const sku = String(product.sku || '').trim().toUpperCase();
    const chosenSize = String(size || (product.sizes && product.sizes[0]) || 'Free Size').trim();
    const img =
      (product.thumbs && product.thumbs[0]) ||
      (product.images && product.images[0]) ||
      product.image ||
      '';

    return {
      key: `${sku}__${chosenSize}`,
      id: product.id || 0,
      sku,
      brand: product.brand || 'RITAM',
      name: product.name || 'Menswear Article',
      category: product.category || 'Menswear',
      color: product.color || '',
      size: chosenSize,
      sizes: Array.isArray(product.sizes) && product.sizes.length ? product.sizes : [chosenSize],
      price: Number(product.price) || 0,
      mrp: Number(product.mrp) || Number(product.price) || 0,
      discountPercent: Number(product.discountPercent) || 0,
      weightGrams: Number(product.weightGrams) || 450,
      image: img,
      inStock: product.inStock !== false,
      stock: product.stock || 'In Stock'
    };
  }

  // --------------------------------------------------------------------------
  // 1. SHOPPING BAG OPERATIONS
  // --------------------------------------------------------------------------

  function getBag() {
    const list = readJSON(KEYS.bag, []);
    return Array.isArray(list) ? list : [];
  }

  function saveBag(list) {
    writeJSON(KEYS.bag, list);
    emitChange('bag');
  }

  function getBagCount() {
    return getBag().reduce((sum, item) => sum + Math.max(1, Number(item.qty) || 1), 0);
  }

  function addToBag(product, size, qty = 1) {
    const bag = getBag();
    const item = normalizeItem(product, size);
    const addQty = Math.max(1, Number(qty) || 1);
    const existing = bag.find((i) => i.key === item.key);

    if (existing) {
      existing.qty = Math.min(10, (Number(existing.qty) || 1) + addQty);
      existing.price = item.price;
      existing.mrp = item.mrp;
      existing.weightGrams = item.weightGrams;
      if (item.image) existing.image = item.image;
    } else {
      bag.push({ ...item, qty: Math.min(10, addQty) });
    }

    saveBag(bag);
    return item;
  }

  function updateBagQty(key, deltaOrQty, isExact = false) {
    const bag = getBag();
    const idx = bag.findIndex((i) => i.key === key);
    if (idx === -1) return;

    const nextQty = isExact ? Number(deltaOrQty) : (Number(bag[idx].qty) || 1) + Number(deltaOrQty);
    if (nextQty <= 0) {
      bag.splice(idx, 1);
    } else {
      bag[idx].qty = Math.min(10, nextQty);
    }
    saveBag(bag);
  }

  function changeBagSize(oldKey, newSize) {
    const bag = getBag();
    const idx = bag.findIndex((i) => i.key === oldKey);
    if (idx === -1) return;

    const item = bag[idx];
    const cleanSize = String(newSize || '').trim();
    if (!cleanSize || item.size === cleanSize) return;

    const newKey = `${item.sku}__${cleanSize}`;
    const duplicateIdx = bag.findIndex((i) => i.key === newKey);

    if (duplicateIdx > -1) {
      bag[duplicateIdx].qty = Math.min(10, (Number(bag[duplicateIdx].qty) || 1) + (Number(item.qty) || 1));
      bag.splice(idx, 1);
    } else {
      item.size = cleanSize;
      item.key = newKey;
    }
    saveBag(bag);
  }

  function removeFromBag(key) {
    const bag = getBag().filter((i) => i.key !== key);
    saveBag(bag);
  }

  function clearBag() {
    saveBag([]);
  }

  function getBagTotals() {
    const bag = getBag();
    let itemCount = 0;
    let totalMrp = 0;
    let subtotal = 0;
    let totalWeightGrams = 0;

    bag.forEach((item) => {
      const qty = Math.max(1, Number(item.qty) || 1);
      const price = Number(item.price) || 0;
      const mrp = Math.max(price, Number(item.mrp) || price);
      const weight = Number(item.weightGrams) || 450;

      itemCount += qty;
      subtotal += price * qty;
      totalMrp += mrp * qty;
      totalWeightGrams += weight * qty;
    });

    return {
      itemCount,
      totalMrp,
      subtotal,
      totalDiscount: Math.max(0, totalMrp - subtotal),
      totalWeightGrams
    };
  }

  function syncBagWithCatalog(products) {
    if (!Array.isArray(products) || !products.length) return;
    const bag = getBag();
    if (!bag.length) return;

    let changed = false;
    const bySku = new Map(products.map((p) => [String(p.sku || '').toUpperCase(), p]));

    bag.forEach((item) => {
      const fresh = bySku.get(String(item.sku || '').toUpperCase());
      if (!fresh) return;
      if (item.price !== fresh.price || item.mrp !== fresh.mrp || item.weightGrams !== fresh.weightGrams || item.inStock !== fresh.inStock) {
        item.price = Number(fresh.price) || item.price;
        item.mrp = Number(fresh.mrp) || item.mrp;
        item.weightGrams = Number(fresh.weightGrams) || item.weightGrams;
        item.inStock = fresh.inStock !== false;
        item.stock = fresh.stock || item.stock;
        if (Array.isArray(fresh.sizes) && fresh.sizes.length) item.sizes = fresh.sizes;
        changed = true;
      }
    });

    if (changed) saveBag(bag);
  }

  // --------------------------------------------------------------------------
  // 2. WISHLIST OPERATIONS
  // --------------------------------------------------------------------------

  function getWishlist() {
    const list = readJSON(KEYS.wishlist, []);
    return Array.isArray(list) ? list : [];
  }

  function saveWishlist(list) {
    writeJSON(KEYS.wishlist, list);
    emitChange('wishlist');
  }

  function getWishlistCount() {
    return getWishlist().length;
  }

  function isWishlisted(sku) {
    const target = String(sku || '').trim().toUpperCase();
    return getWishlist().some((i) => i.sku === target);
  }

  function toggleWishlist(product) {
    const list = getWishlist();
    const sku = String(product.sku || '').trim().toUpperCase();
    const idx = list.findIndex((i) => i.sku === sku);

    if (idx > -1) {
      list.splice(idx, 1);
      saveWishlist(list);
      return { added: false };
    }

    const item = normalizeItem(product);
    delete item.key;
    delete item.size;
    list.unshift(item);
    saveWishlist(list);
    return { added: true };
  }

  function removeFromWishlist(sku) {
    const target = String(sku || '').trim().toUpperCase();
    saveWishlist(getWishlist().filter((i) => i.sku !== target));
  }

  function moveWishlistToBag(sku, size) {
    const target = String(sku || '').trim().toUpperCase();
    const found = getWishlist().find((i) => i.sku === target);
    if (!found) return null;
    const added = addToBag(found, size, 1);
    removeFromWishlist(target);
    return added;
  }

  function moveBagToWishlist(key) {
    const found = getBag().find((i) => i.key === key);
    if (!found) return false;
    if (!isWishlisted(found.sku)) {
      toggleWishlist(found);
    }
    removeFromBag(key);
    return true;
  }

  // --------------------------------------------------------------------------
  // 3. SAVED PINCODE & RECENTLY VIEWED
  // --------------------------------------------------------------------------

  function getSavedPincode() {
    return readJSON(KEYS.pincode, null);
  }

  function savePincode(pinData) {
    writeJSON(KEYS.pincode, pinData);
    emitChange('pincode');
  }

  function clearPincode() {
    try { localStorage.removeItem(KEYS.pincode); } catch (e) {}
    emitChange('pincode');
  }

  function addRecentlyViewed(sku) {
    const clean = String(sku || '').trim().toUpperCase();
    if (!clean) return;
    const list = readJSON(KEYS.recent, []).filter((s) => s !== clean);
    list.unshift(clean);
    writeJSON(KEYS.recent, list.slice(0, 12));
  }

  function getRecentlyViewed() {
    const list = readJSON(KEYS.recent, []);
    return Array.isArray(list) ? list : [];
  }

  // Sync across multiple open tabs automatically
  window.addEventListener('storage', (e) => {
    if (Object.values(KEYS).includes(e.key)) emitChange('sync');
  });

  window.RitamState = {
    getBag,
    getBagCount,
    addToBag,
    updateBagQty,
    changeBagSize,
    removeFromBag,
    clearBag,
    getBagTotals,
    syncBagWithCatalog,
    getWishlist,
    getWishlistCount,
    isWishlisted,
    toggleWishlist,
    removeFromWishlist,
    moveWishlistToBag,
    moveBagToWishlist,
    getSavedPincode,
    savePincode,
    clearPincode,
    addRecentlyViewed,
    getRecentlyViewed
  };
})();
