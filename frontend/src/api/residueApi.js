import { apiRequest } from './apiClient';

/**
 * Create a new residue listing (FARMER only).
 * POST /api/residues
 */
export function createResidue(payload) {
  const body = {
    residueType: payload.residueType.trim(),
    quantity: Number(payload.quantity),
    unit: payload.unit.trim(),
    pricePerUnit: Number(payload.pricePerUnit),
    location: payload.location.trim(),
    description: payload.description?.trim() || '',
  };
  if (payload.minOrderQuantity !== undefined && payload.minOrderQuantity !== null && payload.minOrderQuantity !== '') {
    body.minOrderQuantity = Number(payload.minOrderQuantity);
  }
  return apiRequest('/api/residues', {
    method: 'POST',
    body,
  });
}

/**
 * Fetch all residue listings.
 * GET /api/residues
 */
export function getAllResidues() {
  return apiRequest('/api/residues');
}

/**
 * Fetch available residue listings.
 * GET /api/residues/available
 */
export function getAvailableResidues() {
  return apiRequest('/api/residues/available');
}

/**
 * Fetch listings belonging to the authenticated farmer.
 * GET /api/residues/farmer/{farmerId}
 */
export function getFarmerResidues(farmerId) {
  return apiRequest(`/api/residues/farmer/${farmerId}`);
}

/**
 * Search residue listings by type or location.
 * GET /api/residues/search
 */
export function searchResidues({ type, location } = {}) {
  const params = new URLSearchParams();
  if (type && type.trim()) params.set('type', type.trim());
  if (location && location.trim()) params.set('location', location.trim());
  const qs = params.toString();
  return apiRequest(`/api/residues/search${qs ? `?${qs}` : ''}`);
}

/**
 * Fetch a single residue listing by ID.
 * GET /api/residues/{id}
 */
export function getResidueById(id) {
  return apiRequest(`/api/residues/${id}`);
}

/**
 * Delete a residue listing owned by the authenticated farmer.
 * DELETE /api/residues/{id}
 */
export function deleteResidue(id) {
  return apiRequest(`/api/residues/${id}`, {
    method: 'DELETE',
  });
}
