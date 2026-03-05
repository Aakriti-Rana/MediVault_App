/**
 * Dedicated Axios client for the MediVault Diet Microservice.
 *
 * The diet service is a separate FastAPI app running on port 5001,
 * with routes under /api/v1/diet/...
 *
 * Auth: Uses the same JWT tokens as the main backend — the diet service
 * verifies tokens against the same secret.
 */
import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { getAccessToken } from './tokenStorage';

// Set EXPO_PUBLIC_DIET_API_URL in .env for production builds
// On a physical device/emulator use the machine's LAN IP
//   e.g. http://192.168.x.x:5001/api/v1/diet
const DIET_BASE_URL = process.env.EXPO_PUBLIC_DIET_API_URL || 'http://localhost:5001/api/v1/diet';

const dietClient: AxiosInstance = axios.create({
  baseURL: DIET_BASE_URL,
  timeout: 30_000, // longer timeout — diet plan generation may be slow
  headers: { 'Content-Type': 'application/json' },
});

// Attach access token from memory
dietClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  if (token && config.headers && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default dietClient;
