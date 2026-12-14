const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function getAdminToken() {
  return localStorage.getItem('puredesi_admin_token') || '';
}

export function setAdminToken(token) {
  if (token) {
    localStorage.setItem('puredesi_admin_token', token);
  } else {
    localStorage.removeItem('puredesi_admin_token');
  }
}

export async function apiRequest(path, options = {}) {
  const token = getAdminToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `API error (${res.status})`);
  }
  return data;
}

export const api = {
  // Products
  getProducts: (all = false) => apiRequest(`/products${all ? '?all=true' : ''}`),
  getProductBySlug: (slug) => apiRequest(`/products/${slug}`),
  createProduct: (payload) =>
    apiRequest('/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    apiRequest(`/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteProduct: (id) => apiRequest(`/products/${id}`, { method: 'DELETE' }),

  // Payments & Checkout
  createRazorpayOrder: (payload) =>
    apiRequest('/payments/razorpay/create-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyRazorpayPayment: (payload) =>
    apiRequest('/payments/razorpay/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  placeCodOrder: (payload) =>
    apiRequest('/orders/cod', { method: 'POST', body: JSON.stringify(payload) }),
  trackOrder: (query) => apiRequest(`/orders/track/${encodeURIComponent(query)}`),

  // Inquiries
  submitInquiry: (payload) =>
    apiRequest('/inquiries', { method: 'POST', body: JSON.stringify(payload) }),

  // Admin
  loginAdmin: (payload) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminStats: () => apiRequest('/orders/admin/stats'),
  getAllOrders: () => apiRequest('/orders'),
  updateOrderStatus: (id, payload) =>
    apiRequest(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),
  pushOrderToShiprocket: (id) =>
    apiRequest(`/orders/${id}/shiprocket`, { method: 'POST' }),
  getAllInquiries: () => apiRequest('/inquiries'),
  updateInquiryStatus: (id, status) =>
    apiRequest(`/inquiries/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};
