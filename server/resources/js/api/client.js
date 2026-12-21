const API_BASE = import.meta.env.VITE_API_URL || '/api';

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

export function getCustomerToken() {
  return localStorage.getItem('puredesi_customer_token') || '';
}

export function setCustomerToken(token) {
  if (token) {
    localStorage.setItem('puredesi_customer_token', token);
  } else {
    localStorage.removeItem('puredesi_customer_token');
  }
}

export async function apiRequest(path, options = {}) {
  const useCustomerAuth = Boolean(options.useCustomerAuth);
  const token = useCustomerAuth ? getCustomerToken() : getAdminToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const fetchOpts = { ...options };
  delete fetchOpts.useCustomerAuth;

  const res = await fetch(`${API_BASE}${path}`, {
    cache: 'no-store',
    ...fetchOpts,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      if (useCustomerAuth) {
        setCustomerToken('');
      } else {
        setAdminToken('');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('puredesi:admin-unauthorized'));
        }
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
  uploadMedia: async (file, folder = 'site') => {
    const token = getAdminToken();
    const formData = new FormData();
    formData.append('image', file);
    formData.append('folder', folder);
    const res = await fetch(`${API_BASE}/upload/media`, {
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
  uploadMultipleMedia: async (files, folder = 'site') => {
    const token = getAdminToken();
    const formData = new FormData();
    Array.from(files).forEach((f) => formData.append('images[]', f));
    formData.append('folder', folder);
    const res = await fetch(`${API_BASE}/upload/media`, {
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

  // 5-Step Loyalty Rewards & Customer Preferences
  getRewardsConfig: () => apiRequest('/rewards/config'),
  validateRewardCoupon: (payload) =>
    apiRequest('/rewards/validate', { method: 'POST', body: JSON.stringify(payload) }),
  verifyRewardOrder: (payload) =>
    apiRequest('/rewards/auth/verify-order', { method: 'POST', body: JSON.stringify(payload) }),
  requestRewardOtp: (identifier) =>
    apiRequest('/rewards/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    }),
  verifyRewardOtp: (identifier, otp) =>
    apiRequest('/rewards/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier, otp }),
    }),
  getMyRewards: () => apiRequest('/rewards/my', { useCustomerAuth: true }),
  updateRewardPreferences: (payload) =>
    apiRequest('/rewards/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
      useCustomerAuth: true,
    }),

  // Admin Loyalty Rewards
  getAdminLoyaltyDashboard: () => apiRequest('/admin/loyalty/dashboard'),
  updateAdminLoyaltySettings: (payload) =>
    apiRequest('/admin/loyalty/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminLoyaltyCycles: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.search) qs.set('search', params.search);
    return apiRequest(`/admin/loyalty/cycles?${qs.toString()}`);
  },
  getAdminLoyaltyRewards: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.search) qs.set('search', params.search);
    return apiRequest(`/admin/loyalty/rewards?${qs.toString()}`);
  },
  updateAdminRewardStatus: (id, status) =>
    apiRequest(`/admin/loyalty/rewards/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  runAdminLoyaltyReminders: () =>
    apiRequest('/admin/loyalty/run-reminders', { method: 'POST' }),
  downloadAdminBlob: async (path, filename) => {
    const token = getAdminToken();
    const res = await fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `Download failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Admin WhatsApp Cloud API Integration
  getAdminWhatsAppSettings: () => apiRequest('/admin/whatsapp/settings'),
  updateAdminWhatsAppSettings: (payload) =>
    apiRequest('/admin/whatsapp/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  testWhatsAppConnection: () =>
    apiRequest('/admin/whatsapp/test-connection', { method: 'POST' }),
  sendWhatsAppTestMessage: (payload) =>
    apiRequest('/admin/whatsapp/test-message', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminWhatsAppDashboard: () => apiRequest('/admin/whatsapp/dashboard'),
  getAdminWhatsAppLogs: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    return apiRequest(`/admin/whatsapp/logs?${qs.toString()}`);
  },
  retryAdminWhatsAppLog: (id) =>
    apiRequest(`/admin/whatsapp/logs/${id}/retry`, { method: 'POST' }),
  cancelAdminWhatsAppLog: (id) =>
    apiRequest(`/admin/whatsapp/logs/${id}/cancel`, { method: 'POST' }),
  markAdminWhatsAppLogSent: (id) =>
    apiRequest(`/admin/whatsapp/logs/${id}/mark-sent`, { method: 'POST' }),
  createAdminWhatsAppManualDraft: (payload) =>
    apiRequest('/admin/whatsapp/manual-draft', { method: 'POST', body: JSON.stringify(payload) }),
};
