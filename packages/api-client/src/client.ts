import { apiErrorResponseSchema } from '@sanchuang-dev/benefit-contracts';

/** The shared client never reaches for a concrete UI framework or browser API. */
export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface TransportRequest {
  url: string;
  method: Method;
  headers: Record<string, string>;
  body?: string;
  signal: AbortSignal;
}

/**
 * The application owns the last mile (fetch, cookies, CSRF). Returning text
 * keeps malformed JSON observable instead of letting the transport invent a
 * partially parsed object.
 */
export interface TransportResponse {
  status: number;
  body: string;
  requestId?: string;
}

export type Transport = (request: TransportRequest) => Promise<TransportResponse>;

interface Parser<T> {
  parse(input: unknown): T;
}

export interface ApiErrorOptions {
  fields?: readonly string[];
  issues?: readonly string[];
  requestId?: string;
  vendorCode?: number | null;
  httpStatus?: number | null;
}

/**
 * Stable failure carried to every Admin feature.
 *
 * `fields` and `issues` remain string[] because the existing server sends field
 * paths and issue codes, not translated field messages. Keeping that wire
 * shape avoids changing public error bodies while still giving the UI one
 * classification and a request id for support.
 */
export class ApiError extends Error {
  readonly fields: readonly string[];
  readonly issues: readonly string[];
  readonly requestId?: string;
  readonly vendorCode?: number | null;
  readonly httpStatus?: number | null;

  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    options: ApiErrorOptions = {},
  ) {
    // Carry the correlation suffix on the Error itself so every existing
    // `error.message` display (alerts, drawers, message.toast) shows the same
    // support reference without duplicating copy in each feature.
    super(options.requestId ? `${message}（请求编号：${options.requestId}）` : message);
    this.name = 'ApiError';
    this.fields = options.fields ?? [];
    this.issues = options.issues ?? [];
    if (options.requestId) this.requestId = options.requestId;
    if (options.vendorCode !== undefined) this.vendorCode = options.vendorCode;
    if (options.httpStatus !== undefined) this.httpStatus = options.httpStatus;
  }
}

export function isCanceled(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/** A missing or expired session ends the console session; bad credentials also use 401. */
export function isSessionExpired(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 401 &&
    (error.code === 'UNAUTHENTICATED' || error.code === 'SESSION_EXPIRED')
  );
}

export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return '请求失败，请稍后重试';
  return error.message;
}

function canceled(): Error {
  const error = new Error('Request canceled');
  error.name = 'AbortError';
  return error;
}

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface ApiClientOptions {
  timeoutMs?: number;
}

function parseJson(text: string): unknown {
  return JSON.parse(text) as unknown;
}

function errorFromResponse(response: TransportResponse): ApiError {
  let payload: unknown = null;
  try {
    payload = parseJson(response.body);
  } catch {
    payload = null;
  }
  const parsed = apiErrorResponseSchema.safeParse(payload);
  if (!parsed.success) {
    return new ApiError(response.status, 'REQUEST_FAILED', '请求失败，请稍后重试', {
      requestId: response.requestId,
    });
  }
  const error = parsed.data;
  return new ApiError(
    response.status,
    error.error,
    error.message ?? '请求失败，请稍后重试',
    {
      fields: error.fields,
      issues: error.issues,
      requestId: response.requestId,
      vendorCode: error.vendorCode,
      httpStatus: error.httpStatus,
    },
  );
}

export function createApiClient(transport: Transport, options: ApiClientOptions = {}) {
  const defaultTimeoutMs = options.timeoutMs ?? 15_000;

  async function send(
    request: Omit<TransportRequest, 'signal'>,
    signal: AbortSignal | undefined,
    timeoutMs: number,
  ): Promise<TransportResponse> {
    if (signal?.aborted) throw canceled();
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancel = () => {};
    try {
      const interruption = new Promise<never>((_, reject) => {
        cancel = () => {
          reject(canceled());
          controller.abort();
        };
        signal?.addEventListener('abort', cancel, { once: true });
        timer = setTimeout(() => {
          reject(
            new ApiError(0, 'REQUEST_TIMEOUT', '请求超时，请确认操作结果后再重试'),
          );
          controller.abort();
        }, timeoutMs);
      });
      try {
        return await Promise.race([
          interruption,
          transport({ ...request, signal: controller.signal }),
        ]);
      } catch (error) {
        if (error instanceof ApiError || isCanceled(error)) throw error;
        if (signal?.aborted) throw canceled();
        throw new ApiError(0, 'NETWORK_ERROR', '网络请求失败，请检查网络连接后重试');
      }
    } finally {
      if (timer) clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  async function request<T>(
    path: string,
    schema: Parser<T>,
    requestOptions: RequestOptions = {},
  ): Promise<T> {
    const method = requestOptions.method ?? 'GET';
    const headers: Record<string, string> = { accept: 'application/json' };
    if (requestOptions.body !== undefined) headers['content-type'] = 'application/json';
    const response = await send(
      {
        url: path,
        method,
        headers,
        ...(requestOptions.body === undefined ? {} : { body: JSON.stringify(requestOptions.body) }),
      },
      requestOptions.signal,
      requestOptions.timeoutMs ?? defaultTimeoutMs,
    );
    if (response.status < 200 || response.status >= 300) throw errorFromResponse(response);
    let payload: unknown;
    try {
      payload = parseJson(response.body);
    } catch {
      throw new ApiError(response.status, 'INVALID_RESPONSE', '服务返回内容异常，请稍后重试', {
        requestId: response.requestId,
      });
    }
    try {
      return schema.parse(payload);
    } catch {
      throw new ApiError(response.status, 'INVALID_RESPONSE', '服务返回内容异常，请稍后重试', {
        requestId: response.requestId,
      });
    }
  }

  async function requestVoid(
    path: string,
    requestOptions: RequestOptions = {},
  ): Promise<void> {
    const method = requestOptions.method ?? 'GET';
    const response = await send(
      {
        url: path,
        method,
        headers: { accept: 'application/json' },
        ...(requestOptions.body === undefined ? {} : { body: JSON.stringify(requestOptions.body) }),
      },
      requestOptions.signal,
      requestOptions.timeoutMs ?? defaultTimeoutMs,
    );
    if (response.status < 200 || response.status >= 300) throw errorFromResponse(response);
    if (response.status !== 204) {
      throw new ApiError(response.status, 'INVALID_RESPONSE', '服务返回内容异常，请稍后重试', {
        requestId: response.requestId,
      });
    }
  }

  return { request, requestVoid };
}
