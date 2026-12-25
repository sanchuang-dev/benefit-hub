import {
  ApiError,
  createBenefitApiClient,
  type Transport,
} from '@sanchuang-dev/benefit-api-client';
import { csrfResponseSchema } from '@sanchuang-dev/benefit-contracts';

const CSRF_COOKIE_NAME = 'bh_csrf';

/**
 * The CSRF cookie is intentionally readable by this origin (double-submit),
 * while the session cookie stays HttpOnly and is never touched by JavaScript.
 */
function readBrowserCookie(name: string): string | undefined {
  const prefix = `${name}=`;
  const entry = document.cookie.split('; ').find((part) => part.startsWith(prefix));
  return entry ? entry.slice(prefix.length) : undefined;
}

async function fetchCsrfToken(): Promise<string> {
  const response = await fetch('/api/v1/auth/csrf', {
    credentials: 'same-origin',
    headers: { accept: 'application/json' },
  });
  if (!response.ok) {
    throw new ApiError(503, 'CSRF_UNAVAILABLE', '无法建立安全会话，请刷新页面后重试');
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(503, 'CSRF_UNAVAILABLE', '无法建立安全会话，请刷新页面后重试');
  }
  const parsed = csrfResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(503, 'CSRF_UNAVAILABLE', '无法建立安全会话，请刷新页面后重试');
  }
  return parsed.data.csrfToken;
}

async function csrfToken(): Promise<string> {
  return readBrowserCookie(CSRF_COOKIE_NAME) ?? (await fetchCsrfToken());
}

/**
 * Admin transport adapter: same-origin fetch, CSRF for every non-GET request,
 * and no UI/React dependencies. Only this file calls the browser fetch API for
 * business requests; tests may stub it directly.
 */
const fetchTransport: Transport = async ({ url, method, headers, body, signal }) => {
  const requestHeaders: Record<string, string> = { ...headers };
  if (method !== 'GET') requestHeaders['x-csrf-token'] = await csrfToken();
  const response = await fetch(url, {
    method,
    headers: requestHeaders,
    credentials: 'same-origin',
    signal,
    ...(body === undefined ? {} : { body }),
  });
  return {
    status: response.status,
    body: await response.text(),
    requestId: response.headers.get('x-request-id') ?? undefined,
  };
};

/** The only Admin business API singleton. */
export const api = createBenefitApiClient(fetchTransport);

export { ApiError, errorMessage, isCanceled, isSessionExpired } from '@sanchuang-dev/benefit-api-client';
