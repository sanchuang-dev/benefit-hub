import { api } from '../../shared/api';

export type {
  ApplicationDetailResponse,
  ApplicationListResponse,
  ApplicationStatus,
} from '@sanchuang-dev/benefit-contracts';
export type {
  ApplicationCredentialDto as ApplicationCredential,
  ApplicationProductDto as ApplicationProduct,
  BusinessApplicationDto as BusinessApplication,
  IssueApplicationCredentialResponse as IssuedApplicationCredential,
} from '@sanchuang-dev/benefit-contracts';
export type {
  ApplicationProductsChange,
  ApplicationStatusChange,
  CreateApplicationInput,
  UpdateApplicationInput,
} from '@sanchuang-dev/benefit-api-client';

export interface ApplicationListParams {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: 'enabled' | 'disabled';
}

export const {
  fetchApplications,
  fetchApplication,
  createApplication,
  updateApplication,
  setApplicationStatus,
  setApplicationProducts,
  issueApplicationCredential,
  revokeApplicationCredential,
} = api;
