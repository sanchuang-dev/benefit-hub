import { useRef, useState, type ReactNode } from 'react';
import { Alert, App, Button, Result } from 'antd';
import {
  ApiError,
  errorMessage,
  isCanceled,
  isSessionExpired,
} from './api';

/** Errors already handled by the session boundary or caller cancellation stay silent. */
export function shouldPresentError(error: unknown): error is Error {
  return error != null && !isCanceled(error) && !isSessionExpired(error);
}

export function requestFailureTitle(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return '没有访问权限';
    if (error.status === 404) return '资源不存在';
    if (error.code === 'NETWORK_ERROR') return '网络连接异常';
    if (error.code === 'REQUEST_TIMEOUT') return '请求超时';
    if (error.code === 'INVALID_RESPONSE') return '服务返回异常';
  }
  return '数据加载失败';
}

type NamedFieldErrors<K extends string> = { name: K; errors: string[] };

/**
 * Convert the server's field paths to AntD Form errors. The server still sends
 * only field paths (never values); the page supplies the wire-to-form mapping
 * because only it knows the local form field names.
 */
export function fieldErrorsFor<K extends string>(
  error: unknown,
  fieldMap: Readonly<Record<string, K>>,
  message = '未通过服务端校验',
): NamedFieldErrors<K>[] {
  if (!(error instanceof ApiError) || error.fields.length === 0) return [];
  const seen = new Set<string>();
  const result: NamedFieldErrors<K>[] = [];
  for (const field of error.fields) {
    const name = fieldMap[field];
    if (!name || seen.has(name)) continue;
    seen.add(name);
    result.push({ name, errors: [message] });
  }
  return result;
}

/** A compact, contextual error with an optional retry button. */
export function RequestAlert({
  error,
  onRetry,
  title,
  description,
}: {
  error: unknown;
  onRetry?: () => void;
  title?: ReactNode;
  description?: ReactNode;
}) {
  if (!shouldPresentError(error)) return null;
  return (
    <Alert
      type="error"
      showIcon
      title={title ?? requestFailureTitle(error)}
      description={description ?? errorMessage(error)}
      action={
        onRetry ? (
          <Button size="small" onClick={onRetry}>
            重试
          </Button>
        ) : undefined
      }
    />
  );
}

/** Full-page read failure; 403/404 use AntD's semantic Result states. */
export function RequestPageError({
  error,
  onRetry,
  onBack,
  title,
}: {
  error: unknown;
  onRetry?: () => void;
  onBack?: () => void;
  title?: ReactNode;
}) {
  if (!shouldPresentError(error)) return null;
  const status =
    error instanceof ApiError && error.status === 403
      ? '403'
      : error instanceof ApiError && error.status === 404
        ? '404'
        : 'error';
  return (
    <Result
      status={status}
      title={title ?? requestFailureTitle(error)}
      subTitle={errorMessage(error)}
      extra={
        status === 'error' && onRetry ? (
          <Button onClick={onRetry}>重试</Button>
        ) : onBack ? (
          <Button onClick={onBack}>返回</Button>
        ) : undefined
      }
    />
  );
}

/** Native Ant Design message feedback with the shared error classification. */
export function useOperationFeedback() {
  const { message } = App.useApp();
  return {
    success: (text: string) => {
      void message.success(text);
    },
    failure: (error: unknown, fallback = '操作失败，请稍后重试') => {
      if (isCanceled(error)) return;
      void message.error(shouldPresentError(error) ? errorMessage(error) : fallback);
    },
  };
}

/**
 * Synchronous latch prevents two submits from firing before React re-renders.
 * Disabled buttons alone are not sufficient for double-click protection.
 */
export function useSubmitGuard() {
  const active = useRef(false);
  const [pending, setPending] = useState(false);
  async function run(work: () => Promise<unknown>) {
    if (active.current) return;
    active.current = true;
    setPending(true);
    try {
      await work();
    } finally {
      active.current = false;
      setPending(false);
    }
  }
  return { run, pending };
}
