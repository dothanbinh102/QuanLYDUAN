import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_URL || '') + '/api';
const api = axios.create({ baseURL });
let refreshInFlight;

function refreshSession(previousToken) {
  if (refreshInFlight?.previousToken === previousToken) return refreshInFlight.promise;

  const promise = axios.post(baseURL + '/auth/refresh', null, { withCredentials: true })
    .then(({ data }) => {
      if (localStorage.getItem('token') !== previousToken) return false;
      localStorage.setItem('token', data.token);
      return true;
    })
    .finally(() => {
      if (refreshInFlight?.promise === promise) refreshInFlight = undefined;
    });
  refreshInFlight = { previousToken, promise };
  return promise;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res.data,
  async (err) => {
    const request = err.config;
    const previousToken = localStorage.getItem('token');
    if (err.response?.status === 401 && request?.url !== '/auth/login'
        && previousToken && request?.headers.Authorization === `Bearer ${previousToken}`) {
      if (!request.retriedAfterRefresh) {
        try {
          if (await refreshSession(previousToken)) {
            request.retriedAfterRefresh = true;
            return api(request);
          }
        } catch (refreshError) {
          if (refreshError.response?.status !== 401) {
            throw new Error(refreshError.response?.data?.message || 'Không thể kết nối để làm mới phiên');
          }
        }
      }
      if (localStorage.getItem('token') === previousToken) {
        localStorage.removeItem('token');
        if (location.pathname !== '/login') location.href = '/login';
      }
    }
    throw new Error(err.response?.data?.message || 'Có lỗi xảy ra');
  }
);

export default api;
