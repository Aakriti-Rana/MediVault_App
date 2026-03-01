// Mock: expo/src/winter/runtime.native — no-op for test environment
// Prevents lazy global getters (structuredClone, __ExpoImportMetaRegistry, etc.)
// from being registered on globalThis during Jest execution.
