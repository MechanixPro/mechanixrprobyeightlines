// admin/package-price.js — the price of a package for an engine size, from the Prices rows (no DOM, no Supabase). The same rule as the invoice (admin/invoice.js):
// Basic, General and Full have their own price for 150 to 250cc (row id + '250') and, when it exists, for 251 to 500cc (row id + '500'). Without a 251-500cc row the large class
// is the 150-250cc price plus the big-bike surcharge (row 'bigbike', 300 if missing). Other services have one price.
export const PACKAGES = ['basic', 'general', 'full'];
export const ENGINE_LABELS = { std: 'Up to 149cc', mid: '150 to 250cc', big: '251 to 500cc' };

export function packagePriceFor(services, id, engine = 'std') {
  const by = new Map((services || []).map((s) => [s.id, s]));
  const svc = by.get(id); if (!svc) return null;
  if (!PACKAGES.includes(id) || (engine !== 'mid' && engine !== 'big')) return Number(svc.price) || 0;
  const t500 = by.get(id + '500'), t250 = by.get(id + '250');
  const tier = engine === 'big' ? (t500 ?? t250) : t250;
  const base = Number((tier && tier.kind === 'service' ? tier.price : svc.price)) || 0;
  const big = by.get('bigbike'), surcharge = engine === 'big' && !t500 ? (big ? Number(big.price) || 0 : 300) : 0;
  return base + surcharge;
}

/** One line per package for the Prices control: the row that holds each engine size's price. big is null when the large class uses the 150-250cc price plus the surcharge. */
export function packageMatrix(services) {
  const by = new Map((services || []).map((s) => [s.id, s]));
  return PACKAGES.filter((id) => by.has(id)).map((id) => ({ id, name: by.get(id).name, std: by.get(id), mid: by.get(id + '250') || null, big: by.get(id + '500') || null }));
}
