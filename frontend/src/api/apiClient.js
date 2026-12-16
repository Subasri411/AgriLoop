export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

export const AUTH_STORAGE_KEY = 'agriloop_auth';
export const USER_PROFILE_CACHE_KEY = 'agriloop_user_profiles';
export const TRANSPORT_LINK_CACHE_KEY = 'agriloop_transport_links';

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveStoredAuth(authData) {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData));
}

export function clearStoredAuth() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function getCachedUserProfile(email) {
  if (!email) return null;
  try {
    const raw = localStorage.getItem(USER_PROFILE_CACHE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    return map[email.trim().toLowerCase()] || null;
  } catch {
    return null;
  }
}

export function cacheUserProfile(email, profilePatch) {
  if (!email) return;
  try {
    const key = email.trim().toLowerCase();
    const raw = localStorage.getItem(USER_PROFILE_CACHE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[key] = {
      ...(map[key] || {}),
      ...profilePatch,
    };
    localStorage.setItem(USER_PROFILE_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedTransportLinks() {
  try {
    const raw = localStorage.getItem(TRANSPORT_LINK_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function cacheTransportLink(purchaseRequestId, transportJobId) {
  if (!purchaseRequestId || !transportJobId) return;
  try {
    const map = getCachedTransportLinks();
    map[String(purchaseRequestId)] = Number(transportJobId);
    localStorage.setItem(TRANSPORT_LINK_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function getDefaultErrorMessage(status) {
  switch (status) {
    case 400:
      return 'The submitted request could not be processed. Please verify your inputs.';
    case 401:
      return 'Your session is invalid or expired. Please log in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested record could not be found.';
    case 409:
      return 'A conflict occurred with an existing record.';
    default:
      return status >= 500
        ? 'The backend server encountered an error. Please try again.'
        : 'Request failed. Please try again.';
  }
}

async function parseResponseBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    skipAuth = false,
  } = options;

  const finalHeaders = { ...headers };

  if (!skipAuth) {
    const auth = getStoredAuth();
    if (auth?.token) {
      finalHeaders.Authorization = `Bearer ${auth.token}`;
    }
  }

  let finalBody = body;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    if (!finalHeaders['Content-Type']) {
      finalHeaders['Content-Type'] = 'application/json';
    }
    if (typeof body !== 'string') {
      finalBody = JSON.stringify(body);
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: finalHeaders,
      body: finalBody,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the AgriLoop backend server at ' +
        `${API_BASE_URL}. Please ensure Spring Boot is running.`,
      0,
      null,
    );
  }

  const parsed = await parseResponseBody(response);

  if (!response.ok) {
    const extractedMessage =
      typeof parsed === 'string' && parsed.trim()
        ? parsed.trim()
        : parsed?.message || parsed?.error || getDefaultErrorMessage(response.status);

    if (response.status === 401 && !skipAuth && unauthorizedHandler) {
      unauthorizedHandler(extractedMessage);
    }

    throw new ApiError(extractedMessage, response.status, parsed);
  }

  return parsed;
}
