import { apiRequest } from './apiClient';

/**
 * Fetch all available transport jobs (COLLECTOR only).
 * GET /api/transport/available
 */
export function getAvailableTransportJobs() {
  return apiRequest('/api/transport/available');
}

/**
 * Fetch transport jobs assigned to the authenticated collector.
 * GET /api/transport/collector/{collectorId}
 */
export function getCollectorJobs(collectorId) {
  return apiRequest(`/api/transport/collector/${collectorId}`);
}

/**
 * Fetch transport jobs belonging to the authenticated industry's purchase requests.
 * GET /api/transport/industry/{industryId}
 */
export function getIndustryJobs(industryId) {
  return apiRequest(`/api/transport/industry/${industryId}`);
}

/**
 * Fetch a single transport job (assigned COLLECTOR or owning INDUSTRY).
 * GET /api/transport/{id}
 */
export function getTransportJobById(jobId) {
  return apiRequest(`/api/transport/${jobId}`);
}

/**
 * Accept an available transport job (COLLECTOR only) and establish the transportation fee.
 * PUT /api/transport/{id}/accept/{collectorId}
 */
export function acceptTransportJob(jobId, collectorId, transportationFee) {
  const hasFee =
    transportationFee !== undefined &&
    transportationFee !== null &&
    String(transportationFee).trim() !== '';

  return apiRequest(`/api/transport/${jobId}/accept/${collectorId}`, {
    method: 'PUT',
    ...(hasFee ? { body: { transportationFee: Number(transportationFee) } } : {}),
  });
}

/**
 * Confirm pickup and transition job to IN_TRANSIT (assigned COLLECTOR only).
 * PUT /api/transport/{id}/pickup/{collectorId}
 */
export function confirmTransportPickup(jobId, collectorId) {
  return apiRequest(`/api/transport/${jobId}/pickup/${collectorId}`, {
    method: 'PUT',
  });
}

/**
 * Mark job delivered by collector (assigned COLLECTOR only).
 * PUT /api/transport/{id}/deliver/{collectorId}
 */
export function confirmTransportDelivery(jobId, collectorId) {
  return apiRequest(`/api/transport/${jobId}/deliver/${collectorId}`, {
    method: 'PUT',
  });
}

/**
 * Confirm receipt of delivery by the industry buyer (INDUSTRY owner only).
 * PUT /api/transport/{id}/confirm-delivery/{industryId}
 */
export function confirmIndustryDelivery(jobId, industryId) {
  return apiRequest(`/api/transport/${jobId}/confirm-delivery/${industryId}`, {
    method: 'PUT',
  });
}
