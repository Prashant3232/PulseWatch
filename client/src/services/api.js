import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('pw_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired/invalid token anywhere in the app logs the user out.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.startsWith('/auth/login')) {
      window.dispatchEvent(new Event('pw:unauthorized'));
    }
    return Promise.reject(err);
  }
);

// Turns an API error into one readable sentence (includes field-level validation messages).
export function errorMessage(err) {
  const data = err.response?.data;
  if (!data) return 'Cannot reach the server. Check that the API is running.';
  if (data.details?.length) return data.details.map((d) => d.message).join('. ');
  return data.message || 'Something went wrong';
}

export default api;
