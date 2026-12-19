// Tiny localStorage wrapper (keys are prefixed "zc_"). Safe when storage is blocked or missing,
// e.g. private browsing or Node tests.
export function load(key, fallback) {
  try {
    const v = globalThis.localStorage?.getItem(`zc_${key}`);
    return v == null ? fallback : JSON.parse(v);
  } catch (e) {
    return fallback;
  }
}

export function save(key, value) {
  try {
    globalThis.localStorage?.setItem(`zc_${key}`, JSON.stringify(value));
  } catch (e) { /* storage unavailable: settings just won't persist */ }
}
