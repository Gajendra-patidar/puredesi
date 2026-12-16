const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api');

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
    cache: 'no-store',
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      setAdminToken('');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('puredesi:admin-unauthorized'));
      }
    }
    const err = new Error(data.message || `API error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Site Settings (CMS & Store Config)
  getSiteSettings: () => apiRequest('/settings'),
  updateSiteSettings: (payload) =>
    apiRequest('/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  // Products
  getProducts: (all = false) => apiRequest(`/products${all ? '?all=true' : ''}`),
  getProductBySlug: (slug) => apiRequest(`/products/${slug}`),
  createProduct: (payload) =>
    apiRequest('/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    apiRequest(`/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteProduct: (id) => apiRequest(`/products/${id}`, { method: 'DELETE' }),
  uploadProductImage: async (file) => {
    const token = getAdminToken();
    const formData = new FormData();
    formData.append('image', file);
    const res = await fetch(`${API_BASE}/upload/product-image`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `Upload error (${res.status})`);
    }
    return data;
  },

  // Recipes
  getRecipes: (all = false) => apiRequest(`/recipes${all ? '?all=true' : ''}`),
  createRecipe: (payload) =>
    apiRequest('/recipes', { method: 'POST', body: JSON.stringify(payload) }),
  updateRecipe: (id, payload) =>
    apiRequest(`/recipes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteRecipe: (id) => apiRequest(`/recipes/${id}`, { method: 'DELETE' }),

  // Blogs
  getBlogs: (all = false) => apiRequest(`/blogs${all ? '?all=true' : ''}`),
  getBlogBySlug: (slug) => apiRequest(`/blogs/${encodeURIComponent(slug)}`),
  createBlog: (payload) =>
    apiRequest('/blogs', { method: 'POST', body: JSON.stringify(payload) }),
  updateBlog: (id, payload) =>
    apiRequest(`/blogs/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteBlog: (id) => apiRequest(`/blogs/${id}`, { method: 'DELETE' }),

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
  trackOrder: (query) => apiRequest(`/orders/track/${encodeURIComponent(query)}`),
  getOrderHistory: ({ contact = '', numbers = [] } = {}) => {
    const qs = new URLSearchParams();
    if (contact) qs.set('contact', contact);
    if (Array.isArray(numbers) && numbers.length > 0) qs.set('numbers', numbers.join(','));
    return apiRequest(`/orders/history?${qs.toString()}`);
  },

  // Inquiries & Subscribers
  submitInquiry: (payload) =>
    apiRequest('/inquiries', { method: 'POST', body: JSON.stringify(payload) }),
  subscribeNewsletter: (email, source = 'footer') =>
    apiRequest('/subscribers', { method: 'POST', body: JSON.stringify({ email, source }) }),

  // Reviews
  getReviews: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.productCode) qs.set('productCode', params.productCode);
    if (params.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/reviews${suffix}`);
  },
  getOrderForReview: (orderNumber) =>
    apiRequest(`/reviews/order/${encodeURIComponent(orderNumber)}`),
  submitReview: (payload) =>
    apiRequest('/reviews', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminReviews: () => apiRequest('/reviews/admin'),
  updateReviewApproval: (id, isApproved) =>
    apiRequest(`/reviews/${id}`, { method: 'PATCH', body: JSON.stringify({ isApproved }) }),
  deleteReview: (id) => apiRequest(`/reviews/${id}`, { method: 'DELETE' }),

  // Admin Auth & Dashboard
  loginAdmin: (payload) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminMe: () => apiRequest('/auth/me'),
  changeAdminPassword: (payload) =>
    apiRequest('/auth/change-password', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminStats: () => apiRequest('/orders/admin/stats'),
  getAllOrders: () => apiRequest('/orders'),
  updateOrderStatus: (id, payload) =>
    apiRequest(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),
  pushOrderToShiprocket: (id) =>
    apiRequest(`/orders/${id}/shiprocket`, { method: 'POST' }),
  getShiprocketStatus: () => apiRequest('/orders/shiprocket/status'),
  checkShiprocketServiceability: (pickup, delivery, weight = 0.5) =>
    apiRequest(
      `/orders/shiprocket/serviceability?pickup=${encodeURIComponent(pickup)}&delivery=${encodeURIComponent(delivery)}&weight=${encodeURIComponent(weight)}`
    ),
  assignShiprocketAwb: (id) =>
    apiRequest(`/orders/${id}/shiprocket/awb`, { method: 'POST' }),
  requestShiprocketPickup: (id) =>
    apiRequest(`/orders/${id}/shiprocket/pickup`, { method: 'POST' }),
  getShiprocketLabel: (id) => apiRequest(`/orders/${id}/shiprocket/label`),
  getShiprocketInvoice: (id) => apiRequest(`/orders/${id}/shiprocket/invoice`),
  cancelShiprocketOrder: (id) =>
    apiRequest(`/orders/${id}/shiprocket/cancel`, { method: 'POST' }),

  // Shadowfax Logistics
  checkShadowfaxServiceability: (pincode) =>
    apiRequest(`/shipping/shadowfax/serviceability?pincode=${encodeURIComponent(pincode)}`),
  getShadowfaxStatus: () => apiRequest('/admin/shadowfax/status'),
  getShadowfaxDashboard: () => apiRequest('/admin/shadowfax/dashboard'),
  checkAdminShadowfaxServiceability: (deliveryPincode, pickupPincode = '') =>
    apiRequest('/admin/shadowfax/serviceability', {
      method: 'POST',
      body: JSON.stringify({
        deliveryPincode,
        ...(pickupPincode ? { pickupPincode } : {}),
      }),
    }),
  calculateShadowfaxRate: (payload) =>
    apiRequest('/admin/shadowfax/rate-calculator', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createShadowfaxShipment: (id, payload = {}) =>
    apiRequest(`/admin/orders/${id}/shadowfax/shipment`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  trackShadowfaxShipment: (id) =>
    apiRequest(`/admin/orders/${id}/shadowfax/track`),
  cancelShadowfaxShipment: (id, reason = 'Cancelled by admin') =>
    apiRequest(`/admin/orders/${id}/shadowfax/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  getShadowfaxLabel: (id, fileType = 'pdf') =>
    apiRequest(`/admin/orders/${id}/shadowfax/label?fileType=${encodeURIComponent(fileType)}`),
  getShadowfaxPod: (id) => apiRequest(`/admin/orders/${id}/shadowfax/pod`),
  getShadowfaxHistory: (id) => apiRequest(`/admin/orders/${id}/shadowfax/history`),

  deleteOrder: (id) => apiRequest(`/orders/${id}`, { method: 'DELETE' }),
  getAllInquiries: () => apiRequest('/inquiries'),
  updateInquiryStatus: (id, status) =>
    apiRequest(`/inquiries/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteInquiry: (id) => apiRequest(`/inquiries/${id}`, { method: 'DELETE' }),
  getSubscribers: () => apiRequest('/subscribers'),
  deleteSubscriber: (id) => apiRequest(`/subscribers/${id}`, { method: 'DELETE' }),

  // Firebase Push Notifications
  getNotificationConfig: () => apiRequest('/notifications/config'),
  registerFcmToken: (payload) =>
    apiRequest('/notifications/register', { method: 'POST', body: JSON.stringify(payload) }),
  unregisterFcmToken: (token) =>
    apiRequest('/notifications/unregister', { method: 'POST', body: JSON.stringify({ token }) }),
  getNotificationStatus: () => apiRequest('/notifications/status'),
  sendTestNotification: (token = '') =>
    apiRequest('/notifications/test', {
      method: 'POST',
      body: JSON.stringify(token ? { token } : {}),
    }),
  broadcastNotification: (payload) =>
    apiRequest('/notifications/broadcast', { method: 'POST', body: JSON.stringify(payload) }),
};
