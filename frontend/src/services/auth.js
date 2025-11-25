import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080/api';

const authApi = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authService = {
  getAuthUrl: (provider) => authApi.get(`/auth/connect/${provider}`),
  handleCallback: (code) => authApi.post('/auth/callback', { code }),
};

// Store grantId in localStorage
export const grantStorage = {
  setGrantId: (grantId) => localStorage.setItem('nylas_grant_id', grantId),
  getGrantId: () => localStorage.getItem('nylas_grant_id'),
  clearGrantId: () => localStorage.removeItem('nylas_grant_id'),
};

export default authService;

