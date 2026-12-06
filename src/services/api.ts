import axios from 'axios';

// Uses VITE_API_URL when set, else production default
const API_URL = (import.meta as any).env?.VITE_API_URL || 'https://codetype-production.up.railway.app';

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // Important for cookies (auth)
  timeout: 10000,
});

export default api;
