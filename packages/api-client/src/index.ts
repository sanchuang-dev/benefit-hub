/**
 * Shared Benefit Hub business API client.
 *
 * Server-only provider adapters are intentionally not part of this package:
 * it only knows public `/api/v1` contracts, the injected transport and
 * runtime response validation.
 */
export {
  ApiError,
  createApiClient,
  errorMessage,
  isCanceled,
  isSessionExpired,
  type ApiClientOptions,
  type ApiErrorOptions,
  type Method,
  type RequestOptions,
  type Transport,
  type TransportRequest,
  type TransportResponse,
} from './client.js';
export {
  createBenefitApiClient,
  type APrepaidOperatorResult,
  type ApplicationCredential,
  type ApplicationProduct,
  type ApplicationProductsChange,
  type ApplicationStatusChange,
  type AuditEventQuery,
  type BusinessApplication,
  type CreateApplicationInput,
  type DDispatchRequest,
  type IssuedApplicationCredential,
  type OrderGrantRequest,
  type OrderListParams,
  type ProductListParams,
  type ProductListResponse,
  type ProductStatusChange,
  type ProductWriteInput,
  type SupplierSummary,
  type UpdateApplicationInput,
  type BenefitApiClient,
} from './api.js';
