import apiClient from './apiClient';

export const register = (data) => apiClient.post('/auth/register', data).then((r) => r.data);

export const login = (data) => apiClient.post('/auth/login', data).then((r) => r.data);

export const logout = () => apiClient.post('/auth/logout').then((r) => r.data);

export const getCurrentUser = () => apiClient.get('/auth/me').then((r) => r.data);

export const fetchProtectedRoute = (routeName) =>
  apiClient.get(`/protected/${routeName}`).then((r) => r.data);
