import axios from 'axios';

const TOKEN_KEY = 'dt_token';

export const session = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = session.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired session sends them to sign in. A wrong password also answers 401,
// but there's no session yet, so the form gets to show its own message.
api.interceptors.response.use(undefined, (err) => {
  if (err.response?.status === 401 && session.get()) {
    session.clear();
    window.location.assign('/login');
  }
  return Promise.reject(err);
});

export default api;
