export const ROLES = {
  FARMER: 'FARMER',
  INDUSTRY: 'INDUSTRY',
  COLLECTOR: 'COLLECTOR',
};

export function normalizeRole(role) {
  return String(role || '').trim().toUpperCase();
}

export function getRoleHomePath(role) {
  switch (normalizeRole(role)) {
    case ROLES.FARMER:
      return '/farmer';
    case ROLES.INDUSTRY:
      return '/industry';
    case ROLES.COLLECTOR:
      return '/collector';
    default:
      return '/';
  }
}

export function getRoleLabel(role) {
  switch (normalizeRole(role)) {
    case ROLES.FARMER:
      return 'Farmer';
    case ROLES.INDUSTRY:
      return 'Industry Buyer';
    case ROLES.COLLECTOR:
      return 'Transport Collector';
    default:
      return 'Member';
  }
}

export function formatCurrency(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatNumber(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return '0';
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export const DEFAULT_MIN_ORDER_QUANTITY = 0.01;

export function getEffectiveMinOrderQuantity(listing) {
  if (!listing) return DEFAULT_MIN_ORDER_QUANTITY;
  const available = Number(listing.quantity || 0);
  if (Number.isNaN(available) || available <= 0) {
    const configured = Number(listing.minOrderQuantity);
    return !Number.isNaN(configured) && configured > 0
      ? configured
      : DEFAULT_MIN_ORDER_QUANTITY;
  }
  const backendEffective = Number(listing.effectiveMinOrderQuantity);
  if (listing.effectiveMinOrderQuantity != null && !Number.isNaN(backendEffective) && backendEffective > 0) {
    return Math.min(backendEffective, available);
  }
  const configured = Number(listing.minOrderQuantity);
  const baseMin = !Number.isNaN(configured) && configured > 0
    ? configured
    : DEFAULT_MIN_ORDER_QUANTITY;
  return Math.min(baseMin, available);
}

export function formatFarmerAttribution(listing, fallbackFarmerId = null) {
  const farmerId = listing?.farmerId ?? fallbackFarmerId;
  const farmerName = listing?.farmerName?.trim();
  if (farmerName && farmerId != null) {
    return `${farmerName} (Farmer #${farmerId})`;
  }
  if (farmerName) {
    return farmerName;
  }
  return farmerId != null ? `Farmer #${farmerId}` : 'Farmer unavailable';
}
