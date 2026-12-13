// JobHunter API Client

const STORAGE_KEY = "jobhunter_gemini_key";

export function getStoredGeminiKey() {
  try {
    return localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveStoredGeminiKey(key) {
  try {
    if (key && key.trim()) {
      localStorage.setItem(STORAGE_KEY, key.trim());
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch (e) {
    console.error("Failed to save key in localStorage:", e);
  }
}

export function hasCustomGeminiKey() {
  try {
    const key = localStorage.getItem(STORAGE_KEY);
    return Boolean(key && key.trim());
  } catch {
    return false;
  }
}

export async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});

  const storedKey = getStoredGeminiKey();
  if (storedKey && !headers.has("X-Gemini-Key")) {
    headers.set("X-Gemini-Key", storedKey);
  }

  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(url, {
    ...options,
    headers,
  });
}
