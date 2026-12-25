/**
 * Wire contract for the internal catalogue admin surface and the read-only
 * supplier catalogue projection.
 *
 * A supplier product is a source snapshot, never our internal product. The
 * response types below intentionally keep those two identities separate.
 */

import { z } from 'zod';
import {
  deductionUnitSchema,
  fulfillmentModeSchema,
  mappingProviderSchema,
} from './mapping.js';

export const PRODUCT_STATUSES = ['active', 'disabled'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
export const productStatusSchema = z.enum(PRODUCT_STATUSES);

export const PRODUCT_MAPPING_STATES = ['none', 'draft', 'active'] as const;
export type ProductMappingState = (typeof PRODUCT_MAPPING_STATES)[number];
export const productMappingStateSchema = z.enum(PRODUCT_MAPPING_STATES);

export const PRODUCT_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'code',
  'name',
  'displayPriceCents',
] as const;
export type ProductSortField = (typeof PRODUCT_SORT_FIELDS)[number];
export const productSortFieldSchema = z.enum(PRODUCT_SORT_FIELDS);

export const PRODUCT_SORT_ORDERS = ['asc', 'desc'] as const;
export type ProductSortOrder = (typeof PRODUCT_SORT_ORDERS)[number];
export const productSortOrderSchema = z.enum(PRODUCT_SORT_ORDERS);

const identifierSchema = z.string().min(1).max(128);
const timestampSchema = z.number().int().nonnegative();
const centsSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

export const catalogProductSchema = z
  .object({
    id: identifierSchema,
    code: z.string().min(1).max(64),
    name: z.string().min(1).max(80),
    shortDescription: z.string().max(200),
    status: productStatusSchema,
    displayPriceCents: centsSchema.nullable(),
    estimatedCostCents: centsSchema.nullable(),
    version: z.number().int().min(1),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .strict();
export type CatalogProduct = z.infer<typeof catalogProductSchema>;

/**
 * Mapping facts the catalogue list may show. `versionNumber` only carries a
 * value once a draft/active version exists, never for `none`.
 */
export const productMappingSummarySchema = z
  .object({
    state: productMappingStateSchema,
    provider: mappingProviderSchema.nullable(),
    productCode: z.string().min(1).max(64).nullable(),
    fulfillmentMode: fulfillmentModeSchema.nullable(),
    deductionUnit: deductionUnitSchema.nullable().optional(),
    versionNumber: z.number().int().min(1).nullable(),
  })
  .strict();
export type ProductMappingSummary = z.infer<typeof productMappingSummarySchema>;

export const catalogProductListItemSchema = catalogProductSchema
  .extend({ mapping: productMappingSummarySchema })
  .strict();
export type CatalogProductListItem = z.infer<typeof catalogProductListItemSchema>;

/** Server-owned supplier facet used by the catalogue filter. */
export const supplierFilterOptionSchema = z
  .object({
    key: mappingProviderSchema,
    name: z.string().min(1).max(80),
    configured: z.boolean(),
  })
  .strict();
export type SupplierFilterOption = z.infer<typeof supplierFilterOptionSchema>;

export const catalogProductListResponseSchema = z
  .object({
    products: z.array(catalogProductListItemSchema),
    suppliers: z.array(supplierFilterOptionSchema),
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
    total: z.number().int().nonnegative(),
  })
  .strict();
export type CatalogProductListResponse = z.infer<typeof catalogProductListResponseSchema>;

/**
 * Detail/write responses are the plain product DTO. Some older callers/fixtures
 * also include the list-only `mapping` projection; accepting it as an ignored
 * optional field keeps those clients compatible without making the console
 * depend on mapping facts that the server does not promise here.
 */
export const catalogProductResponseSchema = z
  .object({ product: catalogProductSchema.extend({ mapping: productMappingSummarySchema.optional() }) })
  .strict();
export type CatalogProductResponse = z.infer<typeof catalogProductResponseSchema>;

export const createProductRequestSchema = z
  .object({
    code: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1).max(80),
    shortDescription: z.string().trim().max(200).optional(),
    displayPriceCents: centsSchema.nullable().optional(),
    estimatedCostCents: centsSchema.nullable().optional(),
  })
  .strict();
export type CreateProductRequest = z.infer<typeof createProductRequestSchema>;

export const updateProductRequestSchema = z
  .object({
    version: z.number().int().min(1),
    code: z.string().trim().min(1).max(64).optional(),
    name: z.string().trim().min(1).max(80).optional(),
    shortDescription: z.string().trim().max(200).optional(),
    displayPriceCents: centsSchema.nullable().optional(),
    estimatedCostCents: centsSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== 'version'), {
    message: '至少提供一个可编辑字段',
  });
export type UpdateProductRequest = z.infer<typeof updateProductRequestSchema>;

export const productStatusChangeRequestSchema = z
  .object({ version: z.number().int().min(1) })
  .strict();
export type ProductStatusChangeRequest = z.infer<typeof productStatusChangeRequestSchema>;

export const supplierCatalogProductSchema = z
  .object({
    productCode: z.string().min(1).max(64),
    sellPriceCents: centsSchema,
  })
  .strict();
export type SupplierCatalogProduct = z.infer<typeof supplierCatalogProductSchema>;

/** Read-only supplier snapshot; the browser never talks to the supplier. */
export const supplierCatalogResponseSchema = z
  .object({
    provider: z.literal('yangmao'),
    currency: z.literal('CNY'),
    observedAt: z.string().min(1),
    products: z.array(supplierCatalogProductSchema),
  })
  .strict();
export type SupplierCatalogResponse = z.infer<typeof supplierCatalogResponseSchema>;

export const supplierProductDetailSchema = z
  .object({
    provider: z.literal('yangmao'),
    currency: z.literal('CNY'),
    observedAt: z.string().min(1),
    productCode: z.string().min(1).max(64),
    /** Untrusted vendor text; rendered as text, never as HTML. */
    name: z.string().min(1).max(256),
    sellPriceCents: centsSchema,
  })
  .strict();
export type SupplierProductDetail = z.infer<typeof supplierProductDetailSchema>;

export const supplierProductDetailResponseSchema = z
  .object({ product: supplierProductDetailSchema })
  .strict();
export type SupplierProductDetailResponse = z.infer<typeof supplierProductDetailResponseSchema>;
