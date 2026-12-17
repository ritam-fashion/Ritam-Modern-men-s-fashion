// ============================================================================
// RITAM MENSWEAR — MASTER SITE CONFIGURATION (js/config.js)
// ============================================================================

window.RITAM_CONFIG = {
  // 1. Live Backend v2.0 API URL (Google Apps Script)
  API_URL: 'https://script.google.com/macros/s/AKfycby_YB2QFrJGYIi0OR1WuSe5EVmE_TgvwJxAoCP0brvA_GHv0K0fIdCaexDZUPhgamAJ/exec',

  // 2. Brand & Store Details (Store Page, Footer & SEO ke liye)
  BRAND: {
    name: 'RITAM',
    sanskrit: 'ऋतम्',
    meaning: 'Cosmic Order',
    tagline: 'The Art of Modern Menswear',
    logoPath: 'assets/logo.svg', // Optional: agar file upload na ho to text logo dikhega
    siteUrl: 'https://ritam-fashion.github.io/Ritam/', // Exact GitHub Pages URL (baad me update kar sakte hain)
    whatsappNumber: '917056078054',
    supportPhoneDisplay: '+91 70560 78054',
    email: 'ritammenswear@gmail.com',
    address: "RITAM Men's Clothing Store, Kaithal, Haryana - 136027",
    hours: 'Open Daily: 10:00 AM – 9:00 PM',
    dispatchPincode: '136027',
    dispatchCity: 'Kaithal, Haryana'
  },

  // 3. Prepaid UPI Payment Setup (Merchant UPI ID yahan update karein)
  UPI: {
    enabled: true,
    upiId: '101209215@ybl', // Apni PhonePe/Paytm/GPay Business UPI ID yahan daalein
    merchantName: 'RITAM Menswear',
    requireUtrDigits: 12
  },

  // 4. All-India Delivery, Weight Slab & COD Rules
  DELIVERY: {
    freePrepaidThreshold: 1999, // ₹1,999+ Prepaid orders par FREE delivery
    codEnabled: true,
    codFee: 50,                 // COD par ₹50 handling fee
    maxCodAmount: 5000,         // ₹5,000 se upar sirf Prepaid UPI
    weightSlabGrams: 500,       // Har 500g par slab calculate hoga
    dispatchCutoffHourIST: 17,  // 5:00 PM IST ke baad order next day dispatch hoga
    zones: {
      1: {
        label: 'Local Kaithal & Nearby',
        approxKm: '0–40 km',
        minDays: 1,
        maxDays: 2,
        baseCharge: 40,
        extraPer500g: 15
      },
      2: {
        label: 'North India Express',
        approxKm: '40–450 km',
        minDays: 2,
        maxDays: 4,
        baseCharge: 60,
        extraPer500g: 25
      },
      3: {
        label: 'Metro Cities Air/Express',
        approxKm: '450–1,800 km',
        minDays: 4,
        maxDays: 6,
        baseCharge: 80,
        extraPer500g: 35
      },
      4: {
        label: 'Rest of India Standard',
        approxKm: '500–2,200 km',
        minDays: 5,
        maxDays: 7,
        baseCharge: 90,
        extraPer500g: 40
      },
      5: {
        label: 'Remote / J&K / North-East',
        approxKm: '1,000+ km',
        minDays: 7,
        maxDays: 10,
        baseCharge: 130,
        extraPer500g: 50
      }
    }
  },

    // 5. Navigation Settings (Dynamic Top-10 Order-Based Categories)
  NAV: {
    maxTopCategories: 10,
    fallbackCategories: [
      'Jackets & Winterwear',
      'Shirts',
      'T-Shirts & Polos',
      'Jeans & Denims',
      'Trousers & Cargos',
      'Sweatshirts & Hoodies',
      'Co-ords & Tracksuits',
      'Ethnic & Wedding',
      'Accessories'
    ]
  },

  // 6. Scalable Social Media Links (Naya link add karne ke liye bas 1 object badha dein)
  SOCIAL_LINKS: [
    { name: 'Instagram', handle: '@ritam.menswear', url: 'https://instagram.com/', icon: 'instagram', active: true },
    { name: 'YouTube', handle: 'RITAM Official', url: 'https://youtube.com/', icon: 'youtube', active: true },
    { name: 'WhatsApp', handle: 'WhatsApp Store', url: 'https://wa.me/917056078054', icon: 'whatsapp', active: true },
    { name: 'Facebook', handle: 'RITAM Menswear', url: 'https://facebook.com/', icon: 'facebook', active: false },
    { name: 'Pinterest', handle: 'RITAM Lookbook', url: 'https://pinterest.com/', icon: 'pinterest', active: false }
  ],

  // 7. Browser Speed Cache Settings (Stale-While-Revalidate)
  CACHE: {
    prefix: 'ritam_v3_',
    catalogTtlMs: 5 * 60 * 1000 // 5 minutes
  }
};
