// Links are built here from fixed templates. The AI supplies search words only,
// never a URL. Marketplaces block scripts, so nothing is fetched: these open in
// the user's own browser.
export const ALLOWED_HOSTS = ['www.google.com', 'www.carousell.com.my', 'www.mudah.my', 'www.facebook.com', 'shopee.com.my', 'www.lazada.com.my'];

const q = s => encodeURIComponent(String(s).trim().slice(0, 80));

export function sparePartLinks(words) {
  return [
    { kind: 'buy_part', label: 'Shopee', url: `https://shopee.com.my/search?keyword=${q(words)}` },
    { kind: 'buy_part', label: 'Lazada', url: `https://www.lazada.com.my/catalog/?q=${q(words)}` },
    { kind: 'buy_part', label: 'Electrical shops near you', url: `https://www.google.com/maps/search/?api=1&query=${q('kedai elektrik')}` },
  ];
}

export function repairHelpLinks() {
  return [{ kind: 'repair_help', label: 'Repair cafes and repair shops near you', url: `https://www.google.com/maps/search/?api=1&query=${q('repair cafe kedai baiki elektrik')}` }];
}

export function sellLinks(words) {
  return [
    { kind: 'sell', label: 'Carousell', url: `https://www.carousell.com.my/search/${q(words)}` },
    { kind: 'sell', label: 'Mudah', url: `https://www.mudah.my/malaysia/for-sale?q=${q(words)}` },
    { kind: 'sell', label: 'Facebook Marketplace', url: `https://www.facebook.com/marketplace/search?query=${q(words)}` },
  ];
}

export function recycleLinks() {
  return [
    { kind: 'recycle', label: 'E-waste collection centres near you', url: `https://www.google.com/maps/search/?api=1&query=${q('e-waste collection centre')}` },
    { kind: 'recycle', label: 'Scrap metal buyers near you', url: `https://www.google.com/maps/search/?api=1&query=${q('kedai besi buruk')}` },
  ];
}

export function isAllowedUrl(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && ALLOWED_HOSTS.includes(u.hostname) && (u.hostname !== 'www.google.com' || u.pathname.startsWith('/maps/')); }
  catch { return false; }
}
