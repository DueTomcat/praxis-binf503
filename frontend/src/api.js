const sessionKey = 'kustomize.session';

export const sessionToken = {
  get: () => localStorage.getItem(sessionKey),
  save: token => localStorage.setItem(sessionKey, token),
  clear: () => localStorage.removeItem(sessionKey),
};

export async function api(path, options = {}) {
  const headers = new Headers(options.headers);
  const token = sessionToken.get();
  if (token) headers.set('Authorization', 'Bearer ' + token);
  let body = options.body;
  if (body != null && !(body instanceof FormData) && !(body instanceof Blob)) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(body);
  }
  const response = await fetch('/api' + path, { ...options, headers, body });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && token && sessionToken.get() === token) {
      window.dispatchEvent(new Event('kustomize:expired'));
    }
    const error = new Error(data.error || 'The request failed. Please try again.');
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  if (options.blob) return response.blob();
  return response.json();
}
