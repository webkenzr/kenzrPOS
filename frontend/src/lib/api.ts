import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor: attach token
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response interceptor: handle 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      if (typeof window !== 'undefined') {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          try {
            const { data } = await axios.post(`${API_URL}/auth/refresh`, { refreshToken });
            const { accessToken, refreshToken: newRefreshToken } = data.data;
            localStorage.setItem('accessToken', accessToken);
            localStorage.setItem('refreshToken', newRefreshToken);
            originalRequest.headers.Authorization = `Bearer ${accessToken}`;
            return api(originalRequest);
          } catch {
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            window.location.href = '/admin/login';
          }
        } else {
          window.location.href = '/admin/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

// API methods
export const authApi = {
  login: (data: { email: string; password: string }) => api.post('/auth/login', data),
  getProfile: () => api.get('/auth/profile'),
  listUsers: () => api.get('/auth/users'),
  createUser: (data: any) => api.post('/auth/users', data),
  updateUser: (id: string, data: any) => api.put(`/auth/users/${id}`, data),
  deleteUser: (id: string) => api.delete(`/auth/users/${id}`),
  changePassword: (data: any) => api.put('/auth/change-password', data),
};

export const categoryApi = {
  list: (params?: any) => api.get('/categories', { params }),
  get: (id: string) => api.get(`/categories/${id}`),
  create: (data: any) => api.post('/categories', data),
  update: (id: string, data: any) => api.put(`/categories/${id}`, data),
  delete: (id: string) => api.delete(`/categories/${id}`),
};

export const menuApi = {
  list: (params?: any) => api.get('/menus', { params }),
  get: (id: string) => api.get(`/menus/${id}`),
  create: (data: any) => api.post('/menus', data),
  update: (id: string, data: any) => api.put(`/menus/${id}`, data),
  updateAvailability: (id: string, isAvailable: boolean) =>
    api.patch(`/menus/${id}/availability`, { isAvailable }),
  updateImage: (id: string, imagePath: string) =>
    api.patch(`/menus/${id}/image`, { imagePath }),
  delete: (id: string) => api.delete(`/menus/${id}`),
};

export const tableApi = {
  list: (params?: any) => api.get('/tables', { params }),
  get: (id: string) => api.get(`/tables/${id}`),
  getByNumber: (tableNumber: string) => api.get(`/tables/number/${tableNumber}`),
  create: (data: any) => api.post('/tables', data),
  update: (id: string, data: any) => api.put(`/tables/${id}`, data),
  updateStatus: (id: string, status: string) => api.patch(`/tables/${id}/status`, { status }),
  generateQR: (id: string) => api.post(`/tables/${id}/qr`),
  regenerateAllQR: () => api.post('/tables/qr/regenerate-all'),
  delete: (id: string) => api.delete(`/tables/${id}`),
};

export const cartApi = {
  get: (tableNumber: string) => api.get(`/cart/${tableNumber}`),
  addItem: (tableNumber: string, data: any) => api.post(`/cart/${tableNumber}/items`, data),
  updateItem: (tableNumber: string, itemId: string, data: any) =>
    api.put(`/cart/${tableNumber}/items/${itemId}`, data),
  removeItem: (tableNumber: string, itemId: string) =>
    api.delete(`/cart/${tableNumber}/items/${itemId}`),
  clear: (tableNumber: string) => api.delete(`/cart/${tableNumber}`),
};

export const orderApi = {
  list: (params?: any) => api.get('/orders', { params }),
  get: (id: string) => api.get(`/orders/${id}`),
  getTableOrders: (tableNumber: string) => api.get(`/orders/table/${tableNumber}`),
  create: (data: any) => api.post('/orders', data),
  checkoutFromCart: (tableNumber: string, data?: any) =>
    api.post(`/orders/table/${tableNumber}/checkout`, data),
  updateStatus: (id: string, data: any) => api.patch(`/orders/${id}/status`, data),
  addItem: (id: string, data: any) => api.post(`/orders/${id}/items`, data),
  updateItem: (id: string, itemId: string, data: any) =>
    api.put(`/orders/${id}/items/${itemId}`, data),
  cancelItem: (id: string, itemId: string) => api.delete(`/orders/${id}/items/${itemId}`),
};

export const kitchenApi = {
  listTickets: (params?: any) => api.get('/kitchen', { params }),
  getTicket: (id: string) => api.get(`/kitchen/${id}`),
  updateStatus: (id: string, data: any) => api.patch(`/kitchen/${id}/status`, data),
  getStats: () => api.get('/kitchen/stats'),
};

export const paymentApi = {
  list: (params?: any) => api.get('/payments', { params }),
  get: (id: string) => api.get(`/payments/${id}`),
  create: (data: any) => api.post('/payments', data),
  confirm: (id: string, data?: any) => api.patch(`/payments/${id}/confirm`, data),
  refund: (id: string, data?: any) => api.patch(`/payments/${id}/refund`, data),
  generatePromptPay: (data: any) => api.post('/payments/promptpay/generate', data),
};

export const dashboardApi = {
  getStats: () => api.get('/dashboard/stats'),
  getPopularMenus: (params?: any) => api.get('/dashboard/popular-menus', { params }),
  getSalesChart: (params?: any) => api.get('/dashboard/sales-chart', { params }),
  getTableStatus: () => api.get('/dashboard/table-status'),
  getDailySummary: (params?: any) => api.get('/dashboard/daily-summary', { params }),
};

export const uploadApi = {
  uploadMenuImage: (file: File) => {
    const form = new FormData();
    form.append('image', file);
    return api.post('/upload/menu', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadCategoryImage: (file: File) => {
    const form = new FormData();
    form.append('image', file);
    return api.post('/upload/category', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};
