import { apiRequest } from './apiClient';

/**
 * Submit a purchase request for a residue listing (INDUSTRY only).
 * POST /api/requests
 */
export function createPurchaseRequest({ residueId, requestedQuantity }) {
  return apiRequest('/api/requests', {
    method: 'POST',
    body: {
      residueId: Number(residueId),
      requestedQuantity: Number(requestedQuantity),
    },
  });
}

/**
 * Fetch purchase requests received by the authenticated farmer.
 * GET /api/requests/farmer/{farmerId}
 */
export function getFarmerRequests(farmerId) {
  return apiRequest(`/api/requests/farmer/${farmerId}`);
}

/**
 * Fetch purchase requests submitted by the authenticated industry.
 * GET /api/requests/industry/{industryId}
 */
export function getIndustryRequests(industryId) {
  return apiRequest(`/api/requests/industry/${industryId}`);
}

/**
 * Accept a pending purchase request (FARMER owner only).
 * PUT /api/requests/{id}/accept
 */
export function acceptPurchaseRequest(requestId) {
  return apiRequest(`/api/requests/${requestId}/accept`, {
    method: 'PUT',
  });
}

/**
 * Reject a pending purchase request (FARMER owner only).
 * PUT /api/requests/{id}/reject
 */
export function rejectPurchaseRequest(requestId) {
  return apiRequest(`/api/requests/${requestId}/reject`, {
    method: 'PUT',
  });
}
