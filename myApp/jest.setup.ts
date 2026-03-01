/**
 * Jest global setup — runs before every test file.
 * Mocks native modules that are unavailable in the Node/JSDOM environment.
 */

// Pre-load modules that expo's lazy globals require
try { require('@ungap/structured-clone'); } catch {}

// Trigger the structuredClone lazy getter NOW (in a valid Jest context).
// Expo's installGlobal replaces the getter with a static data descriptor
// on first access, so subsequent accesses (even after test teardown)
// return the cached value without calling require() again.
try { void (globalThis as any).structuredClone; } catch {}

// Neutralise __ExpoImportMetaRegistry getter similarly.
(globalThis as any).__ExpoImportMetaRegistry = { url: '' };

// ── expo-secure-store ───────────────────────────────────────
jest.mock('expo-secure-store', () => ({
  getItemAsync:    jest.fn().mockResolvedValue(null),
  setItemAsync:    jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

// ── expo-router ─────────────────────────────────────────────
jest.mock('expo-router', () => ({
  useRouter:             jest.fn(() => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() })),
  useLocalSearchParams:  jest.fn(() => ({ id: 'sess-001' })),
  usePathname:           jest.fn(() => '/'),
  useSegments:           jest.fn(() => []),
  Link:                  ({ children }: any) => children,
  router:                { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
}));

// ── expo-status-bar ─────────────────────────────────────────
jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

// ── react-native-safe-area-context ──────────────────────────
jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  return {
    SafeAreaProvider:     ({ children }: any) => children,
    SafeAreaView:         ({ children }: any) => children,
    useSafeAreaInsets:    () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
    useSafeAreaFrame:     () => ({ x: 0, y: 0, width: 375, height: 812 }),
    initialWindowMetrics: { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } },
  };
});

// ── @expo/vector-icons ──────────────────────────────────────
jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

// ── expo-haptics ────────────────────────────────────────────
jest.mock('expo-haptics', () => ({
  impactAsync:   jest.fn(),
  ImpactFeedbackStyle: { Medium: 'Medium', Light: 'Light', Heavy: 'Heavy' },
}));

// ── @/api/authApi (prevent real HTTP in tests) ───────────────
jest.mock('@/api/authApi', () => ({
  authApi: {
    login:    jest.fn(),
    register: jest.fn(),
    logout:   jest.fn(),
  },
}));

// ── @/api/apiClient — global default (test files can override) ──
jest.mock('@/api/apiClient', () => ({
  __esModule: true,
  default: {
    get:    jest.fn().mockResolvedValue({ data: { success: true, data: [] } }),
    post:   jest.fn().mockResolvedValue({ data: { success: true, data: {} } }),
    patch:  jest.fn().mockResolvedValue({ data: { success: true, data: {} } }),
    put:    jest.fn().mockResolvedValue({ data: { success: true, data: {} } }),
    delete: jest.fn().mockResolvedValue({ data: { success: true, data: {} } }),
  },
}));

// ── @/context/AuthContext — global default (test files can override) ──
jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(() => ({
    state: {
      user: { _id: 'test-user', role: 'patient', name: 'Test User', email: 'test@test.com' },
      isAuthenticated: true,
      isLoading: false,
    },
    login: jest.fn(),
    logout: jest.fn(),
    restoreToken: jest.fn(),
  })),
  AuthProvider: ({ children }: any) => children,
}));

// ── Silence specific RN warnings in test output ─────────────
const IGNORED = [
  'Warning: ReactDOM.render is no longer supported',
  'Warning: An update to',
  'VirtualizedLists should never be nested',
];
const origWarn = console.warn.bind(console);
console.warn = (...args: unknown[]) => {
  if (typeof args[0] === 'string' && IGNORED.some((p) => (args[0] as string).includes(p))) return;
  origWarn(...args);
};
