import { api } from '../../shared/api';

export type { AuditEventQuery } from '@sanchuang-dev/benefit-api-client';

export const { fetchRuntime, fetchAuditEvents } = api;
