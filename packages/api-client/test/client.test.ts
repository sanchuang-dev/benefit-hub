import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  ApiError,
  createApiClient,
  errorMessage,
  isCanceled,
  isSessionExpired,
  type Transport,
} from '../src/index.js';

const payloadSchema = z.object({ ok: z.literal(true), message: z.string() });

function clientWith(response: Awaited<ReturnType<Transport>>, delayMs = 0) {
  const transport = vi.fn<Transport>(async () => {
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    return response;
  });
  return { transport, client: createApiClient(transport, { timeoutMs: 50 }) };
}

describe('shared api-client core', () => {
  it('validates a successful response against the supplied schema', async () => {
    const { client, transport } = clientWith({
      status: 200,
      body: JSON.stringify({ ok: true, message: 'saved' }),
      requestId: 'req-1',
    });
    await expect(client.request('/api/v1/example', payloadSchema)).resolves.toEqual({
      ok: true,
      message: 'saved',
    });
    expect(transport).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/api/v1/example', method: 'GET' }),
    );
  });

  it('treats an invalid success payload as INVALID_RESPONSE, never as empty data', async () => {
    const { client } = clientWith({
      status: 200,
      body: JSON.stringify({ ok: false }),
      requestId: 'req-2',
    });
    await expect(client.request('/api/v1/example', payloadSchema)).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      requestId: 'req-2',
    });
  });

  it('parses the existing flat error envelope and keeps safe diagnostics', async () => {
    const { client } = clientWith({
      status: 409,
      requestId: 'req-3',
      body: JSON.stringify({
        error: 'PRODUCT_VERSION_CONFLICT',
        message: '商品已被他人更新',
        fields: ['version'],
        issues: ['x'],
        vendorCode: 400,
        httpStatus: 502,
      }),
    });
    const error = await client.request('/api/v1/example', payloadSchema).catch((reason) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'PRODUCT_VERSION_CONFLICT',
      message: '商品已被他人更新（请求编号：req-3）',
      fields: ['version'],
      issues: ['x'],
      vendorCode: 400,
      httpStatus: 502,
      requestId: 'req-3',
    });
    expect(errorMessage(error)).toBe('商品已被他人更新（请求编号：req-3）');
  });

  it('uses a generic failure for unknown error bodies', async () => {
    const { client } = clientWith({ status: 500, body: '<html>broken</html>' });
    await expect(client.request('/api/v1/example', payloadSchema)).rejects.toMatchObject({
      status: 500,
      code: 'REQUEST_FAILED',
    });
  });

  it('does not turn malformed JSON into a successful value', async () => {
    const { client } = clientWith({ status: 200, body: '{oops' });
    await expect(client.request('/api/v1/example', payloadSchema)).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('returns void only for a 204', async () => {
    const { client } = clientWith({ status: 204, body: '' });
    await expect(client.requestVoid('/api/v1/example', { method: 'POST' })).resolves.toBeUndefined();
    const wrong = clientWith({ status: 200, body: '{}' }).client;
    await expect(wrong.requestVoid('/api/v1/example', { method: 'POST' })).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('turns transport failures into NETWORK_ERROR', async () => {
    const transport = vi.fn<Transport>(async () => {
      throw new Error('offline');
    });
    const client = createApiClient(transport);
    await expect(client.request('/api/v1/example', payloadSchema)).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
      message: '网络请求失败，请检查网络连接后重试',
    });
  });

  it('honours caller cancellation without converting it to a network error', async () => {
    const { client } = clientWith({ status: 200, body: '{"ok":true,"message":"x"}' }, 200);
    const controller = new AbortController();
    const pending = client.request('/api/v1/example', payloadSchema, { signal: controller.signal });
    controller.abort();
    const error = await pending.catch((reason) => reason);
    expect(isCanceled(error)).toBe(true);
  });

  it('times out a stalled transport with a safe message', async () => {
    const { client } = clientWith({ status: 200, body: '{"ok":true,"message":"x"}' }, 200);
    await expect(client.request('/api/v1/example', payloadSchema)).rejects.toMatchObject({
      status: 0,
      code: 'REQUEST_TIMEOUT',
    });
  });

  it('distinguishes an expired session from bad login credentials', () => {
    expect(isSessionExpired(new ApiError(401, 'UNAUTHENTICATED', '请先登录'))).toBe(true);
    expect(isSessionExpired(new ApiError(401, 'SESSION_EXPIRED', '登录已过期'))).toBe(true);
    expect(isSessionExpired(new ApiError(401, 'INVALID_CREDENTIALS', '账号或密码不正确'))).toBe(
      false,
    );
  });
});
