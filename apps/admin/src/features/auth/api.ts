import { api } from '../../shared/api';

export type {
  AdminIdentity,
  AdminRole,
  LoginResponse,
  SessionResponse,
  SystemStatus,
} from '@sanchuang-dev/benefit-contracts';
export type { AdminAccountSummary as AccountSummary } from '@sanchuang-dev/benefit-contracts';

export const { fetchSession, login, logout, fetchAccounts, fetchSystemStatus } = api;
