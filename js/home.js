// ============================================================================
// RITAM MENSWEAR — HOME PAGE CONTROLLER (js/home.js)
// ============================================================================

(function () {
  const UI = window.RitamUI;
  const API = window.RitamAPI;
  const State = window.RitamState;

  let allProducts = [];
  let activeTab = 'ALL';
  let heroTimer = null;

  // --------------------------------------------------------------------------
  // 1. HERO CAROUSEL (data/hero.json + Touch Swipe + Autoplay)
  // --------------------------------------------------------------------------

    function renderHero(heroData) {
    const mount = document.getElementById('hero-mount');
    if (!mount) return;

    clearInterval(heroTimer);

    const slides = (heroData?.slides || []).filter((s) => {
      if (!s || s.active === false) return false;
      const hasImg = Boolean(String(s.mobileImage || s.desktopImage || '').trim());
      const hasText = Boolean(String(s.title || s.subtitle || '').trim());
      return hasImg || hasText;
    });

    if (!slides.length) {
      mount.classList.add('hidden');
      return;
    }

    mount.classList.remove('hidden');

    mount.innerHTML = `
      <div class="hero-viewport" id="hero-viewport">
        <div class="hero-track" id="hero-track">
          ${slides.map((s, idx) => {
            const mobileImg = String(s.mobileImage || '').trim();
            const desktopImg = String(s.desktopImage || '').trim();
            const fallbackImg = mobileImg || desktopImg;
            const hasDiffDesktop = Boolean(desktopImg && mobileImg && desktopImg !== mobileImg);

            const hasText = Boolean(
              String(s.eyebrow || '').trim()
              || String(s.title || '').trim()
              || String(s.subtitle || '').trim()
              || String(s.offerBadge || '').trim()
              || String(s.ctaText || '').trim()
              || String(s.secondaryCtaText || '').trim()
            );

            const isImageOnly = Boolean(fallbackImg) && (s.imageOnly === true || !hasText);
            const imgAlt = s.alt || s.title || 'RITAM Menswear Collection';
            const linkHref = s.ctaLink || 'shop.html';
            const loadingAttr = idx === 0 ? 'eager' : 'lazy';
            const priorityAttr = idx === 0 ? ' fetchpriority="high"' : '';

            // 1. Clean Full-Clickable Image Banner (No Typography, No Dark Scrim)
            if (isImageOnly) {
              return `
                <a href="${UI.escapeHtml(linkHref)}"
                  class="hero-slide is-image-only"
                  aria-label="${UI.escapeHtml(imgAlt)}"
                  style="display:block;min-height:0;padding:0;background:${UI.escapeHtml(s.bgGradient || '#1F2233')};">
                  ${hasDiffDesktop ? `
                    <picture class="hero-banner-picture" style="display:block;width:100%;">
                      <source media="(min-width: 768px)" srcset="${UI.escapeHtml(desktopImg)}">
                      <img class="hero-banner-img" src="${UI.escapeHtml(mobileImg)}" alt="${UI.escapeHtml(imgAlt)}" loading="${loadingAttr}"${priorityAttr} style="display:block;width:100%;height:auto;">
                    </picture>` : `
                    <img class="hero-banner-img" src="${UI.escapeHtml(fallbackImg)}" alt="${UI.escapeHtml(imgAlt)}" loading="${loadingAttr}"${priorityAttr} style="display:block;width:100%;height:auto;">`}
                </a>`;
            }

            // 2. Optional Text + Image Slide (Only renders text fields that are actually filled)
            return `
              <div class="hero-slide" style="background:${UI.escapeHtml(s.bgGradient || '#282C3F')};">
                ${fallbackImg ? `
                  ${hasDiffDesktop ? `
                    <picture>
                      <source media="(min-width: 768px)" srcset="${UI.escapeHtml(desktopImg)}">
                      <img class="hero-bg-img" src="${UI.escapeHtml(mobileImg)}" alt="${UI.escapeHtml(imgAlt)}" loading="${loadingAttr}"${priorityAttr}>
                    </picture>` : `
                    <img class="hero-bg-img" src="${UI.escapeHtml(fallbackImg)}" alt="${UI.escapeHtml(imgAlt)}" loading="${loadingAttr}"${priorityAttr}>`}` : ''}
                <div class="hero-scrim"></div>
                <div class="container">
                  <div class="hero-content">
                    ${(s.eyebrow || s.offerBadge) ? `
                      <div class="hero-eyebrow">
                        ${s.eyebrow ? `<span>${UI.escapeHtml(s.eyebrow)}</span>` : ''}
                        ${s.offerBadge ? `<span class="hero-offer-pill">${UI.escapeHtml(s.offerBadge)}</span>` : ''}
                      </div>` : ''}
                    ${s.title ? `<h1 class="hero-title">${UI.escapeHtml(s.title)}</h1>` : ''}
                    ${s.subtitle ? `<p class="hero-subtitle">${UI.escapeHtml(s.subtitle)}</p>` : ''}
                    ${(s.ctaText || s.secondaryCtaText) ? `
                      <div class="hero-actions">
                        ${s.ctaText ? `<a href="${UI.escapeHtml(linkHref)}" class="btn btn-primary">${UI.escapeHtml(s.ctaText)}</a>` : ''}
                        ${s.secondaryCtaText ? `<a href="${UI.escapeHtml(s.secondaryCtaLink || 'shop.html')}" class="btn hero-btn-ghost">${UI.escapeHtml(s.secondaryCtaText)}</a>` : ''}
                      </div>` : ''}
                  </div>
                </div>
              </div>`;
          }).join('')}
        </div>

        ${slides.length > 1 ? `
          <button type="button" class="hero-nav-btn hero-nav-prev" id="hero-prev" aria-label="Previous slide">&lsaquo;</button>
          <button type="button" class="hero-nav-btn hero-nav-next" id="hero-next" aria-label="Next slide">&rsaquo;</button>
          <div class="hero-dots" id="hero-dots">
            ${slides.map((_, i) => `<button type="button" class="hero-dot ${i === 0 ? 'active' : ''}" data-slide="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}
          </div>` : ''}
      </div>`;

    if (slides.length <= 1) return;

    const track = document.getElementById('hero-track');
    const viewport = document.getElementById('hero-viewport');
    const dots = Array.from(mount.querySelectorAll('.hero-dot'));
    let current = 0;
    const intervalMs = Math.max(2500, Number(heroData.autoplayMs) || 4500);

    const goTo = (index) => {
      current = (index + slides.length) % slides.length;
      track.style.transform = `translateX(-${current * 100}%)`;
      dots.forEach((d, i) => d.classList.toggle('active', i === current));
    };

    const startAuto = () => {
      clearInterval(heroTimer);
      heroTimer = setInterval(() => {
        if (!document.hidden) goTo(current + 1);
      }, intervalMs);
    };
    const stopAuto = () => clearInterval(heroTimer);

    document.getElementById('hero-prev')?.addEventListener('click', () => { goTo(current - 1); startAuto(); });
    document.getElementById('hero-next')?.addEventListener('click', () => { goTo(current + 1); startAuto(); });
    dots.forEach((dot) => dot.addEventListener('click', () => { goTo(Number(dot.dataset.slide)); startAuto(); }));

    viewport.addEventListener('mouseenter', stopAuto);
    viewport.addEventListener('mouseleave', startAuto);

    // Mobile Touch Swipe Support (with accidental-click & vertical-scroll protection)
    let startX = 0;
    let startY = 0;
    let didSwipe = false;

    viewport.addEventListener('touchstart', (e) => {
      if (!e.touches || !e.touches.length) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      didSwipe = false;
      stopAuto();
    }, { passive: true });

    viewport.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const diffX = e.changedTouches[0].clientX - startX;
      const diffY = e.changedTouches[0].clientY - startY;
      if (Math.abs(diffX) > 45 && Math.abs(diffX) > Math.abs(diffY)) {
        didSwipe = true;
        goTo(diffX < 0 ? current + 1 : current - 1);
        setTimeout(() => { didSwipe = false; }, 350);
      }
      startAuto();
    }, { passive: true });

    track.addEventListener('click', (e) => {
      if (didSwipe) {
        e.preventDefault();
        e.stopPropagation();
      }
    });

    startAuto();
  }

  function renderPromoStrip(heroData) {
    const mount = document.getElementById('promo-strip-mount');
    const p = heroData?.promoStrip;
    if (!mount || !p || !p.enabled) return;

    mount.classList.remove('hidden');
    mount.innerHTML = `
      <div class="container promo-strip-inner">
        ${p.badge ? `<span class="badge badge-accent">${UI.escapeHtml(p.badge)}</span>` : ''}
        <span>${UI.escapeHtml(p.text || '')}</span>
        ${p.ctaText ? `<a href="${UI.escapeHtml(p.ctaLink || 'shop.html')}" class="promo-strip-link">${UI.escapeHtml(p.ctaText)} &rarr;</a>` : ''}
      </div>`;
  }

  function renderSpotlights(heroData) {
    const grid = document.getElementById('spotlights-grid');
    const items = heroData?.spotlights || [];
    if (!grid || !items.length) return;

    grid.innerHTML = items.map((item) => `
      <a href="${UI.escapeHtml(item.link || 'shop.html')}" class="spotlight-card" style="background-color:${UI.escapeHtml(item.bgColor || '#F5F5F6')};">
        ${item.image ? `<img class="spotlight-card-bg" src="${UI.escapeHtml(item.image)}" alt="${UI.escapeHtml(item.title)}" loading="lazy">` : ''}
        <div class="spotlight-card-inner">
          ${item.tag ? `<div class="spotlight-tag">${UI.escapeHtml(item.tag)}</div>` : ''}
          <div class="spotlight-title">${UI.escapeHtml(item.title || '')}</div>
          ${item.subtitle ? `<div class="spotlight-sub">${UI.escapeHtml(item.subtitle)}</div>` : ''}
        </div>
        <div class="spotlight-cta">Explore Now &rarr;</div>
      </a>`).join('');
  }

    
        

  // --------------------------------------------------------------------------
  // 2. TOP-10 ORDER-RANKED CATEGORIES GRID
  // --------------------------------------------------------------------------

  function renderTopCategories(categories) {
    const grid = document.getElementById('top-categories-grid');
    if (!grid) return;

    const list = (categories || []).slice(0, 10);
    if (!list.length) return;

    grid.innerHTML = list.map((cat, idx) => {
      const initials = cat.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
      const countLabel = cat.inStockCount > 0 ? `${cat.inStockCount} Live Articles` : 'Explore Collection';
      const rankBadge = idx < 3 && cat.orderCount > 0 ? `<span class="category-tile-rank">#${idx + 1} TOP</span>` : '';

      return `
        <a href="shop.html?category=${encodeURIComponent(cat.name)}" class="category-tile">
          <div class="category-tile-media">
            ${cat.coverImage
              ? `<img src="${UI.escapeHtml(cat.coverImage)}" alt="${UI.escapeHtml(cat.name)}" loading="lazy">`
              : `<span class="category-tile-fallback">${UI.escapeHtml(initials)}</span>`}
            ${rankBadge}
          </div>
          <div class="category-tile-body">
            <div class="category-tile-name line-clamp-1">${UI.escapeHtml(cat.name)}</div>
            <div class="category-tile-meta">${UI.escapeHtml(countLabel)}</div>
          </div>
        </a>`;
    }).join('');
  }

  // --------------------------------------------------------------------------
  // 3. FEATURED PRODUCTS TABS & RECENTLY VIEWED
  // --------------------------------------------------------------------------

  function filterProductsForTab(tab) {
    if (tab === 'ALL') return allProducts.slice(0, 12);
    if (tab === 'ON_SALE') {
      return allProducts
        .filter((p) => p.discountPercent > 0)
        .sort((a, b) => b.discountPercent - a.discountPercent)
        .slice(0, 12);
    }
    const target = tab.toLowerCase();
    const matched = allProducts.filter((p) => (p.tags || []).some((t) => t.toLowerCase() === target));
    return matched.length ? matched.slice(0, 12) : allProducts.slice(0, 8);
  }

  function renderFeaturedGrid() {
    const grid = document.getElementById('home-products-grid');
    const emptyEl = document.getElementById('home-products-empty');
    if (!grid) return;

    if (!allProducts.length) {
      grid.innerHTML = '';
      emptyEl?.classList.remove('hidden');
      return;
    }

    emptyEl?.classList.add('hidden');
    const list = filterProductsForTab(activeTab);
    grid.innerHTML = list.map((p) => UI.renderProductCard(p)).join('');
  }

  function wireTabs() {
    const wrap = document.getElementById('home-collection-tabs');
    if (!wrap) return;
    wrap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-home-tab]');
      if (!btn) return;
      activeTab = btn.dataset.homeTab;
      wrap.querySelectorAll('.home-tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderFeaturedGrid();
    });
  }

  function renderRecentlyViewed() {
    const section = document.getElementById('recently-viewed-section');
    const grid = document.getElementById('recently-viewed-grid');
    if (!section || !grid || !State) return;

    const recentSkus = State.getRecentlyViewed();
    if (!recentSkus.length || !allProducts.length) {
      section.classList.add('hidden');
      return;
    }

    const bySku = new Map(allProducts.map((p) => [String(p.sku).toUpperCase(), p]));
    const items = recentSkus.map((sku) => bySku.get(sku)).filter(Boolean).slice(0, 4);
    if (!items.length) {
      section.classList.add('hidden');
      return;
    }

    grid.innerHTML = items.map((p) => UI.renderProductCard(p)).join('');
    section.classList.remove('hidden');
  }

  function applyCatalog(catalog) {
    allProducts = catalog.products || [];
    const topCats = API.getTopCategories(catalog);
    UI.registerProducts(allProducts, topCats);
    renderTopCategories(topCats);
    renderFeaturedGrid();
    renderRecentlyViewed();

    const statEl = document.getElementById('live-stock-stat');
    if (statEl && catalog.stats) {
      statEl.textContent = `${catalog.stats.inStockProducts || allProducts.length}+`;
    }
  }

  // --------------------------------------------------------------------------
  // 4. BOOTSTRAP HOME PAGE
  // --------------------------------------------------------------------------

  async function init() {
    UI.initShell();
    wireTabs();

    const prodGrid = document.getElementById('home-products-grid');
    if (prodGrid) prodGrid.innerHTML = UI.renderSkeletonCards(8);
    renderTopCategories(API.getTopCategories(null));

    const [heroData, catalog] = await Promise.all([
      API.getHeroData(),
      API.getCatalog({ onFresh: (fresh) => applyCatalog(fresh) }).catch((err) => {
        console.error(err);
        UI.showToast('Could not sync live inventory right now', 'error');
        return { products: [], topCategories: [], stats: {} };
      })
    ]);

    renderHero(heroData);
    renderPromoStrip(heroData);
    renderSpotlights(heroData);
    applyCatalog(catalog);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
