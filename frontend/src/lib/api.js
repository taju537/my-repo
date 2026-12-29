const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const API_BASE_URL = `${API_ORIGIN}/api`;

export function apiUrl(path) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${cleanPath}`;
}

export function getToken() {
  return localStorage.getItem('medcore_token');
}

export function setToken(token) {
  if (token) localStorage.setItem('medcore_token', token);
  else localStorage.removeItem('medcore_token');
}

export async function api(path, { method = 'GET', body, params, raw = false } = {}) {
  const fullPath = apiUrl(path);
  const url = /^https?:\/\//i.test(fullPath)
    ? new URL(fullPath)
    : new URL(fullPath, window.location.origin);

  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }

  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(url.toString(), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (raw) {
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return res;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    err.details = data.details;
    err.current = data.current;
    throw err;
  }
  return data;
}
