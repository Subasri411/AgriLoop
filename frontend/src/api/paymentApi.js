import { apiRequest } from './apiClient';

const RAZORPAY_CHECKOUT_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

/**
 * Ensure Razorpay Checkout script is loaded in window.Razorpay.
 */
export function ensureRazorpayCheckoutLoaded() {
  if (typeof window !== 'undefined' && typeof window.Razorpay === 'function') {
    return Promise.resolve(window.Razorpay);
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_CHECKOUT_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        if (typeof window.Razorpay === 'function') {
          resolve(window.Razorpay);
        } else {
          reject(new Error('Razorpay Checkout SDK failed to initialize.'));
        }
      });
      existing.addEventListener('error', () => {
        reject(new Error('Unable to load Razorpay Checkout script. Check your internet connection.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_CHECKOUT_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (typeof window.Razorpay === 'function') {
        resolve(window.Razorpay);
      } else {
        reject(new Error('Razorpay Checkout SDK failed to initialize.'));
      }
    };
    script.onerror = () => {
      reject(new Error('Unable to load Razorpay Checkout script. Check your internet connection.'));
    };
    document.body.appendChild(script);
  });
}

/**
 * Fetch non-secret backend fee configuration (service fee & default transport fee).
 * GET /api/payments/config
 */
export function getPublicPaymentConfig() {
  return apiRequest('/api/payments/config');
}

/**
 * Fetch backend-computed payment summaries for all accepted orders of an industry buyer.
 * GET /api/payments/industry/{industryId}
 */
export function getIndustryPaymentSummaries(industryId) {
  return apiRequest(`/api/payments/industry/${industryId}`);
}

/**
 * Fetch payment breakdown and status for a single purchase request.
 * GET /api/payments/request/{purchaseRequestId}
 */
export function getPaymentSummaryForRequest(purchaseRequestId) {
  return apiRequest(`/api/payments/request/${purchaseRequestId}`);
}

/**
 * Create a Razorpay Test order on the backend for an accepted purchase request.
 * POST /api/payments/orders
 */
export function createRazorpayOrder(purchaseRequestId) {
  return apiRequest('/api/payments/orders', {
    method: 'POST',
    body: {
      purchaseRequestId: Number(purchaseRequestId),
    },
  });
}

/**
 * Verify Razorpay payment signature on the backend and persist payment & payout records.
 * POST /api/payments/verify
 */
export function verifyRazorpayPayment({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  return apiRequest('/api/payments/verify', {
    method: 'POST',
    body: {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    },
  });
}

/**
 * Complete or fail a simulated checkout order in DEMO payment mode.
 * POST /api/payments/demo/complete
 */
export function completeDemoPayment({ orderId, success, failureReason = null }) {
  return apiRequest('/api/payments/demo/complete', {
    method: 'POST',
    body: {
      orderId,
      success: Boolean(success),
      failureReason,
    },
  });
}

/**
 * Record failed or cancelled checkout attempt on the backend.
 * POST /api/payments/failure
 */
export function reportPaymentFailure({
  razorpayOrderId,
  razorpayPaymentId = null,
  failureCode = null,
  failureReason = null,
  cancelled = false,
}) {
  return apiRequest('/api/payments/failure', {
    method: 'POST',
    body: {
      razorpayOrderId,
      razorpayPaymentId,
      failureCode,
      failureReason,
      cancelled: Boolean(cancelled),
    },
  });
}

/**
 * Fetch payout allocations for the authenticated farmer.
 * GET /api/payments/payouts/farmer/{farmerId}
 */
export function getFarmerPayouts(farmerId) {
  return apiRequest(`/api/payments/payouts/farmer/${farmerId}`);
}

/**
 * Fetch payout allocations for the authenticated collector.
 * GET /api/payments/payouts/collector/{collectorId}
 */
export function getCollectorPayouts(collectorId) {
  return apiRequest(`/api/payments/payouts/collector/${collectorId}`);
}
