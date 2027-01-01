import axios from "axios";

const getApiUrl = () => {
  if (typeof window === "undefined") return "/api";
  
  const hostname = window.location.hostname;
  
  // 1. Спочатку перевіряємо чи є явно заданий VITE_API_URL в .env
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  // 2. Якщо ми на localhost або в локальній мережі і VITE_API_URL не задано
  if (
    hostname === "localhost" || 
    hostname === "127.0.0.1" || 
    hostname.startsWith("192.168.") || 
    hostname.startsWith("10.") ||
    hostname.endsWith(".local")
  ) {
    return `http://${hostname}:8080/api`;
  }
  
  // 3. Для продакшену (Vercel) без VITE_API_URL
  return "https://wegas-finance.vercel.app/api";
};

const API_URL = getApiUrl();

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

// 1. Додаємо токен до запитів
api.interceptors.request.use((config) => {
  // Запит без відповіді не має тримати екран вічно. Файли й копії бази — довгі, їх не чіпаємо.
  if ((config.method ?? "get") === "get" && !config.timeout && config.responseType !== "blob") config.timeout = 30_000;
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Сторінки для людини без сеансу: 401 тут звичайна річ, на вхід звідси не ведемо.
const AUTH_PAGES = ["/login", "/register", "/pin-login", "/forgot-password", "/reset-password"];

// 2. JWT Rotation logic
let isRefreshing = false;
interface FailedRequest {
  resolve: (token: string | null) => void;
  reject: (error: unknown) => void;
}
let failedQueue: FailedRequest[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });

  failedQueue = [];
};

// 3. Слухаємо відповіді
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Якщо помилка 503 (Maintenance Mode)
    if (error.response?.status === 503) {
      window.dispatchEvent(new Event("maintenanceMode"));
      // Повертаємо Promise, який ніколи не виконається, щоб запобігти unhandled rejection,
      // який може зловити AppErrorBoundary і показати "застосунок зламався".
      return new Promise(() => {});
    }

    // Якщо помилка 401 і ми ще не пробували повторити цей запит
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (AUTH_PAGES.includes(window.location.pathname)) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise(function (resolve, reject) {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const response = await axios.post(
          `${API_URL}/refresh`,
          {},
          { withCredentials: true }
        );
        const { access_token } = response.data;

        localStorage.setItem("token", access_token);
        api.defaults.headers.common["Authorization"] = `Bearer ${access_token}`;
        originalRequest.headers.Authorization = `Bearer ${access_token}`;

        processQueue(null, access_token);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        
        // Only log out if it is a definitive authentication failure (e.g. 401 or 403 status code).
        // If there's no response (network error) or it's a server error (5xx), do not log out.
        const isAuthError = axios.isAxiosError(refreshError) && 
                            refreshError.response && 
                            (refreshError.response.status === 401 || refreshError.response.status === 403);

        if (isAuthError) {
          localStorage.removeItem("token");
          localStorage.removeItem("user_name");
          localStorage.removeItem("user_id");
          localStorage.removeItem("user_email");
          localStorage.removeItem("has_pin");
          localStorage.removeItem("has_passkeys");
          // Подарунок за QR відкривається й без входу: туди він кличе сам.
          if (window.location.pathname !== "/gift") window.location.href = "/login";
        }
        
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default api;
