import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// The dashboard uses its own user session. API keys belong to external API clients.
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('gareen_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      typeof window !== 'undefined' &&
      error.response?.status === 401 &&
      !/\/auth\/(login|register)$/.test(error.config?.url || '') &&
      localStorage.getItem('gareen_token')
    ) {
      localStorage.removeItem('gareen_token');
      window.dispatchEvent(new Event('gareen:auth-changed'));
    }
    return Promise.reject(error);
  }
);
