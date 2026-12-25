import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  SupplierConnection,
  SupplierConnectionInput,
  SupplierConnectionResponse,
} from '@sanchuang-dev/benefit-contracts';
import { api, type ApiError } from '../../shared/api';

export type ConnectionEditorData = SupplierConnection;
export type ConnectionInput = SupplierConnectionInput;

export function useConnectionEditorQuery(enabled: boolean) {
  return useQuery<SupplierConnectionResponse, ApiError>({
    queryKey: ['suppliers', 'yangmao', 'connection'],
    queryFn: ({ signal }) => api.fetchSupplierConnection(signal),
    enabled,
    retry: false,
  });
}

export function useConnectionSave() {
  const client = useQueryClient();
  return useMutation<SupplierConnectionResponse, ApiError, ConnectionInput>({
    mutationFn: (input) => api.saveSupplierConnection(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['suppliers'] });
      void client.invalidateQueries({ queryKey: ['catalog', 'supplier-products'] });
    },
  });
}
