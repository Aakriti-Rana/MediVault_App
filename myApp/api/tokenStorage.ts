import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// ─── In-memory access token (never persisted to disk) ───
let _accessToken: string | null = null;

export function getAccessToken(): string | null {
  return _accessToken;
}

export function setAccessToken(token: string | null): void {
  _accessToken = token;
}

// ─── Refresh token (SecureStore on native, sessionStorage on web) ───
const REFRESH_KEY = 'medivault_refresh_token';

export async function getRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(REFRESH_KEY)
      : null;
  }
  return SecureStore.getItemAsync(REFRESH_KEY);
}

export async function setRefreshToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(REFRESH_KEY, token);
    }
    return;
  }
  return SecureStore.setItemAsync(REFRESH_KEY, token);
}

export async function deleteRefreshToken(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(REFRESH_KEY);
    }
    return;
  }
  return SecureStore.deleteItemAsync(REFRESH_KEY);
}

// ─── Clear all tokens (logout) ───
export async function clearAllTokens(): Promise<void> {
  _accessToken = null;
  await deleteRefreshToken();
}

// ─── Backward-compat helpers (used transitionally by apiClient) ───
export async function getToken(key: string): Promise<string | null> {
  if (key === 'userToken') return getAccessToken();
  if (Platform.OS === 'web') {
    return typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(key)
      : null;
  }
  return SecureStore.getItemAsync(key);
}

export async function deleteToken(key: string): Promise<void> {
  if (key === 'userToken') {
    _accessToken = null;
    return;
  }
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
    return;
  }
  return SecureStore.deleteItemAsync(key);
}
