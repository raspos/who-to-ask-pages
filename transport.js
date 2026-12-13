export const pagesMode = document.querySelector('meta[name="wta-mode"]')?.content === 'pages';

// Resolve the API relative to the application, including deployments in a subdirectory.
const apiRoot = new URL('./api/', import.meta.url);
export const apiURL = path => new URL(path, apiRoot).href;

export async function requestApi(path, options = {}) {
  if (pagesMode) {
    const runtime = await import('./pages/transport.js?v=02d14d3aefc6');
    return runtime.request(path, options);
  }
  return fetch(apiURL(path), options);
}

export async function downloadApi(path, filename) {
  const response = await requestApi(path);
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || '파일을 만들지 못했습니다.');
  }
  const url = URL.createObjectURL(await response.blob());
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
