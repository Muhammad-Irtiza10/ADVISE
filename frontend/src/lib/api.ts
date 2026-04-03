import axios from "axios";

const LEGACY_LOCAL_API_BASE = "http://localhost:8000";

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || LEGACY_LOCAL_API_BASE
).replace(/\/$/, "");

export const TEASER_ONLY_MODE =
  String(import.meta.env.VITE_TEASER_ONLY_MODE || "").toLowerCase() === "true";

function rewriteLegacyApiUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith(LEGACY_LOCAL_API_BASE)) {
    return `${API_BASE_URL}${url.slice(LEGACY_LOCAL_API_BASE.length)}`;
  }
  return url;
}

export function toBackendAssetUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return rewriteLegacyApiUrl(path);
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export function setupApiUrlRewriter(): void {
  if (typeof window === "undefined") return;

  const globalWindow = window as Window & { __adviseApiRewriterInstalled__?: boolean };
  if (globalWindow.__adviseApiRewriterInstalled__) return;
  globalWindow.__adviseApiRewriterInstalled__ = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (typeof input === "string") {
      return originalFetch(rewriteLegacyApiUrl(input), init);
    }

    if (input instanceof URL) {
      return originalFetch(new URL(rewriteLegacyApiUrl(input.toString())), init);
    }

    if (input instanceof Request) {
      const rewritten = rewriteLegacyApiUrl(input.url);
      if (rewritten !== input.url) {
        const rewrittenRequest = new Request(rewritten, input);
        return originalFetch(rewrittenRequest, init);
      }
    }

    return originalFetch(input, init);
  };

  axios.interceptors.request.use((config) => {
    if (config.url) {
      config.url = rewriteLegacyApiUrl(config.url);
    }
    return config;
  });
}
