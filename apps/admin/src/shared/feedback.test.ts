// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ApiError, isSessionExpired } from './api';
import {
  fieldErrorsFor,
  requestFailureTitle,
  shouldPresentError,
} from './feedback';

describe('shared feedback semantics', () => {
  it('keeps the request id on the ApiError message and in helper classification', () => {
    const error = new ApiError(409, 'PRODUCT_VERSION_CONFLICT', '商品已被他人更新', {
      requestId: 'req-feedback-1',
    });
    expect(error.message).toBe('商品已被他人更新（请求编号：req-feedback-1）');
    expect(requestFailureTitle(error)).toBe('数据加载失败');
  });

  it('maps only known server field paths through the page-provided form map', () => {
    const error = new ApiError(400, 'INVALID_REQUEST', '参数不正确', {
      fields: ['code', 'unknownField', 'code'],
    });
    expect(fieldErrorsFor(error, { code: 'code', name: 'name' })).toEqual([
      { name: 'code', errors: ['未通过服务端校验'] },
    ]);
    expect(fieldErrorsFor(new Error('offline'), { code: 'code' })).toEqual([]);
  });

  it('only treats missing/expired sessions as session expiry, never bad credentials', () => {
    expect(isSessionExpired(new ApiError(401, 'UNAUTHENTICATED', '请先登录'))).toBe(true);
    expect(isSessionExpired(new ApiError(401, 'SESSION_EXPIRED', '登录已过期'))).toBe(true);
    expect(isSessionExpired(new ApiError(401, 'INVALID_CREDENTIALS', '账号或密码不正确'))).toBe(
      false,
    );
  });

  it('suppresses canceled and session-expiry errors from page-level feedback', () => {
    const canceled = new Error('canceled');
    canceled.name = 'AbortError';
    expect(shouldPresentError(canceled)).toBe(false);
    expect(shouldPresentError(new ApiError(401, 'UNAUTHENTICATED', '请先登录'))).toBe(false);
    expect(shouldPresentError(new ApiError(401, 'INVALID_CREDENTIALS', '账号或密码不正确'))).toBe(
      true,
    );
    expect(requestFailureTitle(new ApiError(403, 'FORBIDDEN', 'no'))).toBe('没有访问权限');
    expect(requestFailureTitle(new ApiError(404, 'NOT_FOUND', 'no'))).toBe('资源不存在');
    expect(requestFailureTitle(new ApiError(502, 'INVALID_RESPONSE', 'bad'))).toBe(
      '服务返回异常',
    );
  });
});
