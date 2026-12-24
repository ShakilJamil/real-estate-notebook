const AUTH_TOKEN_KEY = 'ren_auth_token';
const PIN_STORAGE_KEY = 'ren_session_pin';

export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  }
}

export function getStoredPin() {
  return sessionStorage.getItem(PIN_STORAGE_KEY) || '';
}

export function setStoredPin(pin) {
  if (pin) {
    sessionStorage.setItem(PIN_STORAGE_KEY, pin);
  } else {
    sessionStorage.removeItem(PIN_STORAGE_KEY);
  }
}

async function request(url, options = {}) {
  const token = getAuthToken();
  const pin = getStoredPin();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(pin ? { 'x-app-pin': pin } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'সার্ভারের সাথে সংযোগে সমস্যা হয়েছে।');
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export const api = {
  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  getMe: () => request('/api/auth/me'),
  verifyPin: (pin) =>
    request('/api/auth/verify-pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
  bootstrap: () => request('/api/bootstrap'),

  createBuyer: (payload) =>
    request('/api/buyers', { method: 'POST', body: JSON.stringify(payload) }),
  updateBuyer: (id, payload) =>
    request(`/api/buyers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteBuyer: (id) => request(`/api/buyers/${id}`, { method: 'DELETE' }),

  createSeller: (payload) =>
    request('/api/sellers', { method: 'POST', body: JSON.stringify(payload) }),
  updateSeller: (id, payload) =>
    request(`/api/sellers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteSeller: (id) => request(`/api/sellers/${id}`, { method: 'DELETE' }),

  createPurchased: (payload) =>
    request('/api/purchased', { method: 'POST', body: JSON.stringify(payload) }),
  updatePurchased: (id, payload) =>
    request(`/api/purchased/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePurchased: (id) => request(`/api/purchased/${id}`, { method: 'DELETE' }),

  updateSettings: (payload) =>
    request('/api/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  clearDemo: () => request('/api/demo/clear', { method: 'POST' }),

  downloadBackup: async () => {
    const data = await request('/api/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `property-notebook-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },
  restoreBackup: (payload) =>
    request('/api/restore', { method: 'POST', body: JSON.stringify(payload) }),
};
