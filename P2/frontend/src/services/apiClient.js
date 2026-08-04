import axios from 'axios';

// withCredentials: true es indispensable para que el navegador
// envíe/reciba la cookie HTTP-only del backend-auth.
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000/api',
  withCredentials: true,
});

export default apiClient;
