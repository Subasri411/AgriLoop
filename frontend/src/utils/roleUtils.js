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
