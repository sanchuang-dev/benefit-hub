import type {
  AdminAccountListResponse,
  AdminPrepaidGrantResponse,
  ApplicationCredentialDto,
  ApplicationDetailResponse,
  ApplicationListResponse,
  ApplicationProductDto,
  ApplicationStatus,
  AuditEventListResponse,
  AuditEventsQuery,
  BusinessApplicationDto,
  CatalogProduct,
  CatalogProductListResponse,
  CatalogProductResponse,
  CreateApplicationRequest,
  IssueApplicationCredentialResponse,
  LoginResponse,
  MappingOverviewDto,
  OperationsOrderDetailDto,
  OperationsOrderDetailResponse,
  OperationsOrderListResponse,
  OperationsOverviewDto,
  OverviewWindow,
  ProductMappingState,
  ProductSortField,
  ProductSortOrder,
  ProductStatus,
  SaveMappingDraftRequest,
  SessionResponse,
  SupplierCatalogResponse,
  SupplierConnectionInput,
  SupplierConnectionResponse,
  SupplierDetailResponse,
  SupplierGiftVoucherLookup,
  SupplierListResponse,
  SupplierPrepaidOrderLookup,
  SupplierProductDetail,
  SupplierProductDetailResponse,
  SupplierPurchaseEligibility,
  SupplierPurchaseCheckResponse,
  SupplierPrepaidOrderQueryResponse,
  SupplierGiftVoucherQueryResponse,
  SystemRuntimeDto,
  SystemRuntimeResponse,
  SystemStatus,
  UpdateApplicationRequest,
  ValidateMappingDraftRequest,
  ActivateMappingDraftRequest,
  OperationsOverviewResponse,
} from '@sanchuang-dev/benefit-contracts';
import {
  adminPrepaidGrantResponseSchema,
  applicationDetailResponseSchema,
  applicationListResponseSchema,
  applicationResponseSchema,
  auditEventListResponseSchema,
  catalogProductListResponseSchema,
  catalogProductResponseSchema,
  createProductRequestSchema,
  loginResponseSchema,
  mappingOverviewSchema,
  operationsOrderDetailResponseSchema,
  operationsOrderListResponseSchema,
  operationsOverviewResponseSchema,
  sessionResponseSchema,
  supplierCatalogResponseSchema,
  supplierConnectionResponseSchema,
  supplierDetailResponseSchema,
  supplierGiftVoucherQueryResponseSchema,
  supplierListResponseSchema,
  supplierPrepaidOrderQueryResponseSchema,
  supplierProductDetailResponseSchema,
  supplierPurchaseCheckResponseSchema,
  systemRuntimeResponseSchema,
  systemStatusSchema,
  productStatusChangeRequestSchema,
  updateProductRequestSchema,
  adminAccountListResponseSchema,
  adminDDispatchRequestSchema,
  adminPrepaidGrantRequestSchema,
  adminPrepaidRecoverRequestSchema,
  adminDRecoverRequestSchema,
  directTopupReissueRequestSchema,
  issueApplicationCredentialResponseSchema,
  revokeApplicationCredentialResponseSchema,
} from '@sanchuang-dev/benefit-contracts';
import { ApiError, type ApiClientOptions, type RequestOptions, type Transport, createApiClient } from './client.js';

/** Query parameters are strings on the wire; null/undefined/empty are omitted. */
function queryString(values: Record<string, string | number | boolean | undefined | null>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === '') continue;
    query.set(key, String(value));
  }
  return query.toString();
}

export interface ProductListParams {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: ProductStatus;
  supplier?: 'yangmao';
  mappingState?: ProductMappingState;
  displayPriceMinCents?: number;
  displayPriceMaxCents?: number;
  sortBy?: ProductSortField;
  sortOrder?: ProductSortOrder;
}

export type ProductListResponse = CatalogProductListResponse;

export interface ProductWriteInput {
  code: string;
  name: string;
  shortDescription: string;
  displayPriceCents: number | null;
  estimatedCostCents: number | null;
}

export interface ProductStatusChange {
  id: string;
  status: ProductStatus;
  version: number;
}

export type SupplierSummary = import('@sanchuang-dev/benefit-contracts').SupplierSummary;

export interface AuditEventQuery {
  page: number;
  pageSize: number;
  category?: AuditEventsQuery['category'];
  event?: string;
  accountId?: string;
  from?: number;
  to?: number;
}

export interface OrderListParams {
  page: number;
  pageSize: number;
  businessSource?: string;
  businessOrderNo?: string;
  status?: import('@sanchuang-dev/benefit-contracts').OrderStatus;
  createdFrom?: number;
  createdTo?: number;
}

export type BusinessApplication = BusinessApplicationDto;
export type ApplicationProduct = ApplicationProductDto;
export type ApplicationCredential = ApplicationCredentialDto;
export type IssuedApplicationCredential = IssueApplicationCredentialResponse;
export type CreateApplicationInput = CreateApplicationRequest;
export type UpdateApplicationInput = Pick<UpdateApplicationRequest, 'name' | 'note'>;
export type ApplicationStatusChange = {
  id: string;
  status: ApplicationStatus;
  version: number;
};
export type ApplicationProductsChange = {
  id: string;
  version: number;
  productIds: string[];
};

export interface OrderGrantRequest {
  phone: string;
  refCode: string;
  paymentReference: string;
}

export interface DDispatchRequest {
  mobile: string;
  paymentReference: string;
}

export type APrepaidOperatorResult = AdminPrepaidGrantResponse;

function mappingParser(productId: string) {
  return {
    parse(payload: unknown): MappingOverviewDto {
      const parsed = mappingOverviewSchema.parse(payload);
      if (parsed.productId !== productId) throw new Error('mapping product id mismatch');
      return parsed;
    },
  };
}

/**
 * Business API methods shared by all Admin features. Every path, query name and
 * request body matches the existing `/api/v1` surface; only response validation
 * and transport behavior are centralized here.
 */
export function createBenefitApiClient(transport: Transport, options: ApiClientOptions = {}) {
  const core = createApiClient(transport, options);
  const { request, requestVoid } = core;

  const call = <T>(path: string, schema: { parse(input: unknown): T }, opts?: RequestOptions) =>
    request(path, schema, opts);

  return {
    /* auth and console session */
    fetchSession: (signal?: AbortSignal): Promise<SessionResponse> =>
      call('/api/v1/auth/session', sessionResponseSchema, { signal }),
    login: (username: string, password: string): Promise<LoginResponse> =>
      call('/api/v1/auth/login', loginResponseSchema, {
        method: 'POST',
        body: { username, password },
      }),
    logout: (): Promise<void> =>
      requestVoid('/api/v1/auth/logout', { method: 'POST' }),
    fetchAccounts: (signal?: AbortSignal): Promise<AdminAccountListResponse> =>
      call('/api/v1/admin/accounts', adminAccountListResponseSchema, { signal }),
    fetchSystemStatus: (signal?: AbortSignal): Promise<SystemStatus> =>
      call('/api/v1/system/status', systemStatusSchema, { signal }),

    /* platform settings */
    fetchRuntime: (signal?: AbortSignal): Promise<SystemRuntimeDto> =>
      call<SystemRuntimeResponse>('/api/v1/system/runtime', systemRuntimeResponseSchema, { signal })
        .then((body) => body.runtime),
    fetchAuditEvents: (query: AuditEventQuery, signal?: AbortSignal): Promise<AuditEventListResponse> =>
      call(
        `/api/v1/admin/audit-events?${queryString({
          page: query.page,
          pageSize: query.pageSize,
          category: query.category,
          event: query.event,
          accountId: query.accountId,
          from: query.from,
          to: query.to,
        })}`,
        auditEventListResponseSchema,
        { signal },
      ),

    /* overview */
    fetchOverview: (window: OverviewWindow, signal?: AbortSignal): Promise<OperationsOverviewDto> =>
      call<OperationsOverviewResponse>(
        `/api/v1/operations/overview?window=${encodeURIComponent(window)}`,
        operationsOverviewResponseSchema,
        { signal },
      ).then((body) => body.overview),

    /* internal catalogue */
    fetchProducts: (params: ProductListParams, signal?: AbortSignal): Promise<ProductListResponse> =>
      call(
        `/api/v1/catalog/products?${queryString({
          page: params.page,
          pageSize: params.pageSize,
          keyword: params.keyword,
          status: params.status,
          supplier: params.supplier,
          mappingState: params.mappingState,
          displayPriceMinCents: params.displayPriceMinCents,
          displayPriceMaxCents: params.displayPriceMaxCents,
          sortBy: params.sortBy,
          sortOrder: params.sortOrder,
        })}`,
        catalogProductListResponseSchema,
        { signal },
      ),
    fetchProduct: (id: string, signal?: AbortSignal): Promise<CatalogProduct> =>
      call<CatalogProductResponse>(
        `/api/v1/catalog/products/${encodeURIComponent(id)}`,
        catalogProductResponseSchema,
        { signal },
      ).then((body) => body.product),
    createProduct: (input: ProductWriteInput): Promise<CatalogProduct> =>
      call<CatalogProductResponse>('/api/v1/catalog/products', catalogProductResponseSchema, {
        method: 'POST',
        body: createProductRequestSchema.parse(input),
      }).then((body) => body.product),
    updateProduct: (id: string, version: number, input: ProductWriteInput): Promise<CatalogProduct> =>
      call<CatalogProductResponse>(
        `/api/v1/catalog/products/${encodeURIComponent(id)}`,
        catalogProductResponseSchema,
        { method: 'PATCH', body: updateProductRequestSchema.parse({ version, ...input }) },
      ).then((body) => body.product),
    setProductStatus: ({ id, status, version }: ProductStatusChange): Promise<CatalogProduct> =>
      call<CatalogProductResponse>(
        `/api/v1/catalog/products/${encodeURIComponent(id)}/${status === 'active' ? 'enable' : 'disable'}`,
        catalogProductResponseSchema,
        { method: 'POST', body: productStatusChangeRequestSchema.parse({ version }) },
      ).then((body) => body.product),

    /* supplier catalogue (read-only) */
    fetchSupplierProducts: (signal?: AbortSignal): Promise<SupplierCatalogResponse> =>
      call('/api/v1/catalog/supplier-products', supplierCatalogResponseSchema, { signal }),
    fetchSupplierProduct: (productCode: string, signal?: AbortSignal): Promise<SupplierProductDetail> =>
      call<SupplierProductDetailResponse>(
        `/api/v1/catalog/supplier-products/${encodeURIComponent(productCode)}`,
        supplierProductDetailResponseSchema,
        { signal },
      ).then((body) => body.product),

    /* supplier registry and connection editor */
    fetchSuppliers: (signal?: AbortSignal): Promise<SupplierListResponse> =>
      call('/api/v1/suppliers', supplierListResponseSchema, { signal }),
    fetchSupplier: (key: 'yangmao', signal?: AbortSignal): Promise<SupplierDetailResponse> =>
      call(`/api/v1/suppliers/${encodeURIComponent(key)}`, supplierDetailResponseSchema, { signal }),
    fetchSupplierConnection: (signal?: AbortSignal): Promise<SupplierConnectionResponse> =>
      call('/api/v1/suppliers/yangmao/connection', supplierConnectionResponseSchema, { signal }),
    saveSupplierConnection: (input: SupplierConnectionInput): Promise<SupplierConnectionResponse> =>
      call('/api/v1/suppliers/yangmao/connection', supplierConnectionResponseSchema, {
        method: 'PUT',
        body: input,
      }),
    checkSupplierPurchase: (phone: string): Promise<SupplierPurchaseEligibility> =>
      call<SupplierPurchaseCheckResponse>(
        '/api/v1/suppliers/yangmao/purchase-check',
        supplierPurchaseCheckResponseSchema,
        { method: 'POST', body: { phone } },
      ).then((body) => body.eligibility),
    querySupplierPrepaidOrder: (requestId: string): Promise<SupplierPrepaidOrderLookup> =>
      call<SupplierPrepaidOrderQueryResponse>(
        '/api/v1/suppliers/yangmao/prepaid/orders/query',
        supplierPrepaidOrderQueryResponseSchema,
        { method: 'POST', body: { requestId } },
      ).then((body) => body.order),
    querySupplierGiftVoucher: (code: string): Promise<SupplierGiftVoucherLookup> =>
      call<SupplierGiftVoucherQueryResponse>(
        '/api/v1/suppliers/yangmao/gift-vouchers/query',
        supplierGiftVoucherQueryResponseSchema,
        { method: 'POST', body: { code } },
      ).then((body) => body.voucher),

    /* mapping */
    fetchMappingOverview: (productId: string, signal?: AbortSignal): Promise<MappingOverviewDto> =>
      call(
        `/api/v1/catalog/products/${encodeURIComponent(productId)}/mapping`,
        mappingParser(productId),
        { signal },
      ),
    saveMappingDraft: (
      productId: string,
      input: SaveMappingDraftRequest,
    ): Promise<MappingOverviewDto> =>
      call(
        `/api/v1/catalog/products/${encodeURIComponent(productId)}/mapping/draft`,
        mappingParser(productId),
        { method: 'PUT', body: input },
      ),
    validateMappingDraft: (
      productId: string,
      input: ValidateMappingDraftRequest,
    ): Promise<MappingOverviewDto> =>
      call(
        `/api/v1/catalog/products/${encodeURIComponent(productId)}/mapping/validate`,
        mappingParser(productId),
        { method: 'POST', body: input },
      ),
    activateMappingDraft: (
      productId: string,
      input: ActivateMappingDraftRequest,
    ): Promise<MappingOverviewDto> =>
      call(
        `/api/v1/catalog/products/${encodeURIComponent(productId)}/mapping/activate`,
        mappingParser(productId),
        { method: 'POST', body: input },
      ),

    /* applications and machine credentials */
    fetchApplications: (
      params: { page: number; pageSize: number; keyword?: string; status?: 'enabled' | 'disabled' },
      signal?: AbortSignal,
    ): Promise<ApplicationListResponse> =>
      call(
        `/api/v1/applications?${queryString({
          page: params.page,
          pageSize: params.pageSize,
          keyword: params.keyword,
          status: params.status,
        })}`,
        applicationListResponseSchema,
        { signal },
      ),
    fetchApplication: (id: string, signal?: AbortSignal): Promise<ApplicationDetailResponse> =>
      call(`/api/v1/applications/${encodeURIComponent(id)}`, applicationDetailResponseSchema, {
        signal,
      }),
    createApplication: (input: CreateApplicationInput): Promise<BusinessApplication> =>
      call<{ application: BusinessApplication }>('/api/v1/applications', applicationResponseSchema, {
        method: 'POST',
        body: input,
      }).then((body) => body.application),
    updateApplication: (
      id: string,
      version: number,
      input: UpdateApplicationInput,
    ): Promise<BusinessApplication> =>
      call(
        `/api/v1/applications/${encodeURIComponent(id)}`,
        applicationResponseSchema,
        { method: 'PATCH', body: { version, ...input } },
      ).then((body) => body.application),
    setApplicationStatus: ({
      id,
      status,
      version,
    }: ApplicationStatusChange): Promise<BusinessApplication> =>
      call(
        `/api/v1/applications/${encodeURIComponent(id)}/${status === 'enabled' ? 'enable' : 'disable'}`,
        applicationResponseSchema,
        { method: 'POST', body: { version } },
      ).then((body) => body.application),
    setApplicationProducts: ({
      id,
      version,
      productIds,
    }: ApplicationProductsChange): Promise<ApplicationDetailResponse> =>
      call(
        `/api/v1/applications/${encodeURIComponent(id)}/products`,
        applicationDetailResponseSchema,
        { method: 'PUT', body: { version, productIds } },
      ),
    issueApplicationCredential: (id: string): Promise<IssuedApplicationCredential> =>
      call(
        `/api/v1/applications/${encodeURIComponent(id)}/credentials`,
        issueApplicationCredentialResponseSchema,
        { method: 'POST' },
      ),
    revokeApplicationCredential: (
      id: string,
      credentialId: string,
    ): Promise<ApplicationCredential> =>
      call(
        `/api/v1/applications/${encodeURIComponent(id)}/credentials/${encodeURIComponent(credentialId)}/revoke`,
        revokeApplicationCredentialResponseSchema,
        { method: 'POST' },
      ).then((body) => body.credential),

    /* operator orders and controlled fulfilment */
    fetchOrders: (params: OrderListParams, signal?: AbortSignal): Promise<OperationsOrderListResponse> =>
      call(
        `/api/v1/operations/orders?${queryString({
          page: params.page,
          pageSize: params.pageSize,
          businessSource: params.businessSource,
          businessOrderNo: params.businessOrderNo,
          status: params.status,
          createdFrom: params.createdFrom,
          createdTo: params.createdTo,
        })}`,
        operationsOrderListResponseSchema,
        { signal },
      ),
    fetchOrderDetail: (id: string, signal?: AbortSignal): Promise<OperationsOrderDetailDto> =>
      call<OperationsOrderDetailResponse>(
        `/api/v1/operations/orders/${encodeURIComponent(id)}`,
        operationsOrderDetailResponseSchema,
        { signal },
      ).then((body) => body.order),
    reissueDirectTopup: (id: string, request: OrderGrantRequest): Promise<OperationsOrderDetailDto> =>
      call<OperationsOrderDetailResponse>(
        `/api/v1/operations/orders/${encodeURIComponent(id)}/direct-topup/reissue`,
        operationsOrderDetailResponseSchema,
        { method: 'POST', body: directTopupReissueRequestSchema.parse({ ...request, confirmReissue: true }) },
      ).then((body) => body.order),
    dispatchDOrder: (id: string, request: DDispatchRequest): Promise<OperationsOrderDetailDto> =>
      call<OperationsOrderDetailResponse>(
        `/api/v1/operations/orders/${encodeURIComponent(id)}/dispatch`,
        operationsOrderDetailResponseSchema,
        {
          method: 'POST',
          body: adminDDispatchRequestSchema.parse({ ...request, confirmDispatch: true }),
        },
      ).then((body) => body.order),
    recoverDOrder: (id: string): Promise<OperationsOrderDetailDto> =>
      call<OperationsOrderDetailResponse>(
        `/api/v1/operations/orders/${encodeURIComponent(id)}/dispatch/recover`,
        operationsOrderDetailResponseSchema,
        { method: 'POST', body: adminDRecoverRequestSchema.parse({}) },
      ).then((body) => body.order),
    grantAPrepaidOrder: (id: string, request: OrderGrantRequest): Promise<APrepaidOperatorResult> =>
      call(
        `/api/v1/operations/orders/${encodeURIComponent(id)}/prepaid-grant`,
        adminPrepaidGrantResponseSchema,
        {
          method: 'POST',
          body: adminPrepaidGrantRequestSchema.parse({ ...request, confirmGrant: true }),
        },
      ),
    recoverAPrepaidOrder: (id: string): Promise<APrepaidOperatorResult> =>
      call(
        `/api/v1/operations/orders/${encodeURIComponent(id)}/prepaid-grant/recover`,
        adminPrepaidGrantResponseSchema,
        { method: 'POST', body: adminPrepaidRecoverRequestSchema.parse({}) },
      ),
  };
}

export type BenefitApiClient = ReturnType<typeof createBenefitApiClient>;

export { ApiError };
