// ============================================================================
// RITAM MENSWEAR — ALL-INDIA PINCODE & AUTO DELIVERY ENGINE (js/pincode.js)
// ============================================================================

(function () {
  const CFG = window.RITAM_CONFIG || {};
  const PIN_CACHE_KEY = (CFG.CACHE?.prefix || 'ritam_v2_') + 'pin_lookup';

  // Offline Fallback: India Post 2-Digit Prefix -> State
  const PREFIX_STATE_MAP = {
    11: 'Delhi', 12: 'Haryana', 13: 'Haryana', 14: 'Punjab', 15: 'Punjab',
    16: 'Chandigarh', 17: 'Himachal Pradesh', 18: 'Jammu & Kashmir', 19: 'Jammu & Kashmir',
    20: 'Uttar Pradesh', 21: 'Uttar Pradesh', 22: 'Uttar Pradesh', 23: 'Uttar Pradesh',
    24: 'Uttarakhand', 25: 'Uttar Pradesh', 26: 'Uttarakhand', 27: 'Uttar Pradesh', 28: 'Uttar Pradesh',
    30: 'Rajasthan', 31: 'Rajasthan', 32: 'Rajasthan', 33: 'Rajasthan', 34: 'Rajasthan',
    36: 'Gujarat', 37: 'Gujarat', 38: 'Gujarat', 39: 'Gujarat',
    40: 'Maharashtra', 41: 'Maharashtra', 42: 'Maharashtra', 43: 'Maharashtra', 44: 'Maharashtra',
    45: 'Madhya Pradesh', 46: 'Madhya Pradesh', 47: 'Madhya Pradesh', 48: 'Madhya Pradesh', 49: 'Chhattisgarh',
    50: 'Telangana', 51: 'Andhra Pradesh', 52: 'Andhra Pradesh', 53: 'Andhra Pradesh',
    56: 'Karnataka', 57: 'Karnataka', 58: 'Karnataka', 59: 'Karnataka',
    60: 'Tamil Nadu', 61: 'Tamil Nadu', 62: 'Tamil Nadu', 63: 'Tamil Nadu', 64: 'Tamil Nadu',
    67: 'Kerala', 68: 'Kerala', 69: 'Kerala',
    70: 'West Bengal', 71: 'West Bengal', 72: 'West Bengal', 73: 'West Bengal', 74: 'West Bengal',
    75: 'Odisha', 76: 'Odisha', 77: 'Odisha', 78: 'Assam', 79: 'North East',
    80: 'Bihar', 81: 'Bihar', 82: 'Jharkhand', 83: 'Jharkhand', 84: 'Bihar', 85: 'Bihar'
  };

  const METRO_3 = ['400', '401', '411', '412', '380', '382', '560', '562', '500', '501', '600', '601', '700', '711'];
  const REMOTE_3 = ['737', '744', '682'];
  const REMOTE_2 = ['18', '19', '78', '79'];
  const NORTH_2 = ['11', '12', '13', '14', '15', '16', '17', '20', '24', '25', '26', '28', '30', '31', '32', '33', '34'];

  function isValidFormat(pin) {
    return /^[1-8][0-9]{5}$/.test(String(pin || '').trim());
  }

  function readPinCache() {
    try {
      return JSON.parse(localStorage.getItem(PIN_CACHE_KEY) || '{}');
    } catch (e) {
      return {};
    }
  }

  function writePinCache(pin, data) {
    try {
      const map = readPinCache();
      map[pin] = data;
      localStorage.setItem(PIN_CACHE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function getZoneNumber(pin) {
    const p = String(pin).trim();
    const p2 = p.slice(0, 2);
    const p3 = p.slice(0, 3);

    if (p3 === '136') return 1; // Kaithal & Nearby Local Zone
    if (REMOTE_3.includes(p3) || REMOTE_2.includes(p2)) return 5;
    if (NORTH_2.includes(p2)) return 2;
    if (METRO_3.includes(p3)) return 3;
    return 4;
  }

  function getCurrentISTDate() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utcMs + 5.5 * 3600000);
  }

  function addTransitDays(startDate, daysToAdd) {
    const d = new Date(startDate.getTime());
    let added = 0;
    while (added < daysToAdd) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0) added += 1; // Skip Sunday
    }
    return d;
  }

  function formatShortDate(dateObj) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${days[dateObj.getDay()]}, ${dateObj.getDate()} ${months[dateObj.getMonth()]}`;
  }

  function buildPincodeInfo(pin, city, state, source) {
    const zoneNum = getZoneNumber(pin);
    const zoneCfg = (CFG.DELIVERY?.zones && CFG.DELIVERY.zones[zoneNum]) || {
      label: 'Standard Delivery', approxKm: 'Pan-India', minDays: 5, maxDays: 7, baseCharge: 90, extraPer500g: 40
    };

    const istNow = getCurrentISTDate();
    const cutoff = CFG.DELIVERY?.dispatchCutoffHourIST || 17;
    const extraDispatch = istNow.getHours() >= cutoff ? 1 : 0;

    const minDate = addTransitDays(istNow, zoneCfg.minDays + extraDispatch);
    const maxDate = addTransitDays(istNow, zoneCfg.maxDays + extraDispatch);

    return {
      valid: true,
      pincode: pin,
      city: city || state || 'India',
      state: state || 'India',
      cityState: city && state && city !== state ? `${city}, ${state}` : (state || 'India'),
      zone: zoneNum,
      zoneLabel: zoneCfg.label,
      approxKm: zoneCfg.approxKm,
      minDays: zoneCfg.minDays,
      maxDays: zoneCfg.maxDays,
      baseCharge: zoneCfg.baseCharge,
      extraPer500g: zoneCfg.extraPer500g,
      minDateText: formatShortDate(minDate),
      maxDateText: formatShortDate(maxDate),
      etaText: `${zoneCfg.minDays}–${zoneCfg.maxDays} Days (By ${formatShortDate(maxDate)})`,
      isLocalStoreZone: zoneNum === 1,
      source
    };
  }

  async function lookupPincode(rawPin) {
    const pin = String(rawPin || '').replace(/\D/g, '').slice(0, 6);
    if (!isValidFormat(pin)) {
      return { valid: false, error: 'Please enter a valid 6-digit Indian pincode.' };
    }

    // Check saved cache first (rebuild fresh dates dynamically)
    const cached = readPinCache()[pin];
    if (cached && cached.state) {
      return buildPincodeInfo(pin, cached.city, cached.state, 'cache');
    }

    // Try live India Post API with 3.5s timeout
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        const json = await res.json();
        const entry = Array.isArray(json) ? json[0] : null;
        if (entry && entry.Status === 'Success' && Array.isArray(entry.PostOffice) && entry.PostOffice.length) {
          const po = entry.PostOffice[0];
          const city = po.District || po.Block || po.Name || '';
          const state = po.State || '';
          writePinCache(pin, { city, state });
          return buildPincodeInfo(pin, city, state, 'indiapost');
        }
        if (entry && entry.Status === 'Error') {
          return { valid: false, error: `Pincode ${pin} is not serviceable or invalid.` };
        }
      }
    } catch (e) {
      // Fallback seamlessly to offline prefix table
    }

    const fallbackState = PREFIX_STATE_MAP[pin.slice(0, 2)];
    if (!fallbackState) {
      return { valid: false, error: `Pincode ${pin} could not be verified. Please re-check.` };
    }
    return buildPincodeInfo(pin, '', fallbackState, 'prefix-fallback');
  }

  // Master Shipping & Total Calculator (Used on Product Page & Bag Checkout)
  function calculateShipping({ pincodeInfo, orderType = 'Home Delivery', paymentMode = 'Prepaid UPI', subtotal = 0, totalWeightGrams = 450 }) {
    const D = CFG.DELIVERY || {};
    const freeLimit = Number(D.freePrepaidThreshold) || 1999;
    const slabSize = Number(D.weightSlabGrams) || 500;
    const maxCod = Number(D.maxCodAmount) || 5000;
    const configuredCodFee = Number(D.codFee) || 50;

    const cleanSubtotal = Math.max(0, Number(subtotal) || 0);
    const cleanWeight = Math.max(100, Number(totalWeightGrams) || 450);
    const slabs = Math.max(1, Math.ceil(cleanWeight / slabSize));

    if (orderType === 'Store Pickup') {
      return {
        orderType,
        slabs,
        totalWeightGrams: cleanWeight,
        rawDeliveryCharge: 0,
        deliveryCharge: 0,
        savedDelivery: 0,
        codFee: 0,
        codEligible: true,
        isFreeDelivery: true,
        freeDeliveryGap: 0,
        grandTotal: cleanSubtotal,
        etaSummary: 'Store Pickup — Ready Today / Tomorrow (FREE)'
      };
    }

    const base = pincodeInfo?.baseCharge || 80;
    const extra = pincodeInfo?.extraPer500g || 35;
    const rawDeliveryCharge = base + (slabs - 1) * extra;

    const isPrepaid = /upi|prepaid/i.test(String(paymentMode));
    const isCod = /cod|cash/i.test(String(paymentMode));
    const codEligible = D.codEnabled !== false && cleanSubtotal <= maxCod;

    const isFreeDelivery = isPrepaid && cleanSubtotal >= freeLimit;
    const deliveryCharge = isFreeDelivery ? 0 : rawDeliveryCharge;
    const savedDelivery = isFreeDelivery ? rawDeliveryCharge : 0;
    const codFee = isCod && codEligible ? configuredCodFee : 0;
    const freeDeliveryGap = Math.max(0, freeLimit - cleanSubtotal);

    return {
      orderType,
      slabs,
      totalWeightGrams: cleanWeight,
      rawDeliveryCharge,
      deliveryCharge,
      savedDelivery,
      codFee,
      codEligible,
      isFreeDelivery,
      freeDeliveryGap,
      grandTotal: cleanSubtotal + deliveryCharge + codFee,
      etaSummary: pincodeInfo ? `Zone ${pincodeInfo.zone} • ${pincodeInfo.etaText}` : 'Enter pincode for ETA'
    };
  }

  window.RitamPincode = {
    isValidFormat,
    lookupPincode,
    calculateShipping
  };
})();
