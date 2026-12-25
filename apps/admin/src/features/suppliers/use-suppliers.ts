import { useQuery } from '@tanstack/react-query';
import type { SupplierDetailResponse, SupplierListResponse } from '@sanchuang-dev/benefit-contracts';
import { api, type ApiError } from '../../shared/api';

export type { SupplierSummary } from '@sanchuang-dev/benefit-contracts';

export function useSuppliersQuery() {
  return useQuery<SupplierListResponse, ApiError>({
    queryKey: ['suppliers', 'list'],
    queryFn: ({ signal }) => api.fetchSuppliers(signal),
    retry: false,
  });
}

export function useSupplierQuery(key: 'yangmao') {
  return useQuery<SupplierDetailResponse, ApiError>({
    queryKey: ['suppliers', 'detail', key],
    queryFn: ({ signal }) => api.fetchSupplier(key, signal),
    retry: false,
  });
}
