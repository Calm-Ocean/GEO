import axios from 'axios';

const API_BASE = 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('geo_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('geo_token');
      localStorage.removeItem('geo_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ── Auth ──────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
};

// ── Campaigns ─────────────────────────────────────────────
export const campaignAPI = {
  create: (data) => api.post('/campaigns', data),
  list: () => api.get('/campaigns'),
  get: (id) => api.get(`/campaigns/${id}`),
  delete: (id) => api.delete(`/campaigns/${id}`),
};

// ── Prompts ───────────────────────────────────────────────
export const promptAPI = {
  generate: (campaignId) => api.post(`/campaigns/${campaignId}/generate-prompts`),
  list: (campaignId) => api.get(`/campaigns/${campaignId}/prompts`),
  select: (campaignId, promptIds) => api.put(`/campaigns/${campaignId}/prompts/select`, { prompt_ids: promptIds }),
  edit: (campaignId, promptId, text) => api.put(`/campaigns/${campaignId}/prompts/${promptId}`, { text }),
};

// ── Scraping ──────────────────────────────────────────────
export const scrapingAPI = {
  run: (campaignId, llmNames = null) => api.post(`/campaigns/${campaignId}/run`, { llm_names: llmNames }),
  status: (campaignId) => api.get(`/campaigns/${campaignId}/status`),
  responses: (campaignId) => api.get(`/campaigns/${campaignId}/responses`),
};

// ── Analysis ──────────────────────────────────────────────
export const analysisAPI = {
  analyze: (campaignId) => api.post(`/campaigns/${campaignId}/analyze`),
  report: (campaignId) => api.get(`/campaigns/${campaignId}/report`),
};

export default api;
