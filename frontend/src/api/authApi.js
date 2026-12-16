import { apiRequest } from './apiClient';

/**
 * Register a new user account.
 * POST /api/users/register
 */
export function registerUser({ name, email, password, role, phone, location }) {
  return apiRequest('/api/users/register', {
    method: 'POST',
    skipAuth: true,
    body: {
      name: name.trim(),
      email: email.trim(),
      password,
      role: String(role || '').trim().toUpperCase(),
      phone: phone?.trim() || '',
      location: location?.trim() || '',
    },
  });
}

/**
 * Authenticate an existing user and receive a JWT token.
 * POST /api/users/login
 */
export function loginUser({ email, password }) {
  return apiRequest('/api/users/login', {
    method: 'POST',
    skipAuth: true,
    body: {
      email: email.trim(),
      password,
    },
  });
}
