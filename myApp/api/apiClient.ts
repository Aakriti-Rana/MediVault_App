import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosError } from 'axios';
import {
  getAccessToken,
  setAccessToken,
  getRefreshToken,
  clearAllTokens,
} from './tokenStorage';

// ─── Base URL – reads from environment variable, falls back to localhost for dev ───
// Set EXPO_PUBLIC_API_URL in .env for production builds
// On a physical device/emulator use the machine's LAN IP instead of localhost
//   e.g. http://192.168.x.x:5000/api/v1  or  http://10.0.2.2:5000/api/v1 (Android emulator)
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90_000, // 90 s – allows for slow/cold-start servers
  headers: { 'Content-Type': 'application/json' },
});

// ─── Request interceptor: attach access_token from memory ───
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken(); // sync — in memory
    // Only inject the access token when the caller hasn't already set
    // its own Authorization header (e.g. set-mpin / reset-mpin pass an OTP token)
    if (token && config.headers && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ─── Response interceptor: auto-refresh on 401 ───
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token!);
  });
  failedQueue = [];
}

// Callback that AuthContext will register so we can force a logout from here
let _onForceLogout: (() => void) | null = null;
export function registerForceLogout(fn: () => void) {
  _onForceLogout = fn;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    // Only attempt refresh on 401 and not already retried
    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    // If the failing request was the refresh call itself, force logout
    if (originalRequest.url === '/auth/refresh') {
      await clearAllTokens();
      _onForceLogout?.();
      return Promise.reject(error);
    }

    if (isRefreshing) {
      // Another refresh is in flight — queue this request
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((newToken) => {
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
        }
        return apiClient(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) throw new Error('No refresh token');

      const { data } = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken },
        { headers: { 'Content-Type': 'application/json' }, timeout: 60_000 },
      );

      const newAccessToken: string =
        data.data?.access_token ?? data.data?.accessToken ??
        data.access_token ?? data.accessToken;
      setAccessToken(newAccessToken);

      processQueue(null, newAccessToken);

      if (originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      }
      return apiClient(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      await clearAllTokens();
      _onForceLogout?.();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

export default apiClient;
