/**
 * Wire contract for supplier registry, encrypted connection editor and the
 * administrator-only supplier read tools.
 *
 * Credentials and raw supplier payloads never appear in these read models.
 * The read-tool schemas mirror the already-normalized provider results, not
 * the vendor's raw envelope.
 */

import { z } from 'zod';
import { mappingProviderSchema } from './mapping.js';

export const SUPPLIER_CREDENTIAL_SOURCES = ['database', 'environment', 'none'] as const;
export type SupplierCredentialSource = (typeof SUPPLIER_CREDENTIAL_SOURCES)[number];
export const supplierCredentialSourceSchema = z.enum(SUPPLIER_CREDENTIAL_SOURCES);

export const supplierCatalogReadSchema = z
  .object({
    supported: z.boolean(),
    configured: z.boolean(),
    source: supplierCredentialSourceSchema,
    locked: z.boolean(),
    canEdit: z.boolean(),
  })
  .strict();
export type SupplierCatalogRead = z.infer<typeof supplierCatalogReadSchema>;

export const supplierSummarySchema = z
  .object({
    key: mappingProviderSchema,
    name: z.string().min(1).max(80),
    catalogRead: supplierCatalogReadSchema,
  })
  .strict();
export type SupplierSummary = z.infer<typeof supplierSummarySchema>;

export const supplierListResponseSchema = z
  .object({ suppliers: z.array(supplierSummarySchema) })
  .strict();
export type SupplierListResponse = z.infer<typeof supplierListResponseSchema>;

export const supplierDetailResponseSchema = z
  .object({ supplier: supplierSummarySchema })
  .strict();
export type SupplierDetailResponse = z.infer<typeof supplierDetailResponseSchema>;

/** Admin-only editor metadata; credential values are never returned. */
export const supplierConnectionSchema = z
  .object({
    provider: mappingProviderSchema,
    baseUrl: z.string().max(240),
    version: z.number().int().min(0),
    source: supplierCredentialSourceSchema,
    hasCredentials: z.boolean(),
    canSave: z.boolean(),
  })
  .strict();
export type SupplierConnection = z.infer<typeof supplierConnectionSchema>;

export const supplierConnectionResponseSchema = z
  .object({ connection: supplierConnectionSchema })
  .strict();
export type SupplierConnectionResponse = z.infer<typeof supplierConnectionResponseSchema>;

export const supplierConnectionInputSchema = z
  .object({
    baseUrl: z.string().trim().url().max(240),
    appKey: z.string().min(1).max(256).optional(),
    appSecret: z.string().min(1).max(512).optional(),
    version: z.number().int().min(0),
  })
  .strict();
export type SupplierConnectionInput = z.infer<typeof supplierConnectionInputSchema>;

export const supplierPurchaseCheckRequestSchema = z
  .object({ phone: z.string().regex(/^1\d{10}$/) })
  .strict();
export type SupplierPurchaseCheckRequest = z.infer<typeof supplierPurchaseCheckRequestSchema>;

export const supplierPrepaidOrderQueryRequestSchema = z
  .object({ requestId: z.string().regex(/^[!-~]{1,64}$/) })
  .strict();
export type SupplierPrepaidOrderQueryRequest = z.infer<
  typeof supplierPrepaidOrderQueryRequestSchema
>;

export const supplierGiftVoucherQueryRequestSchema = z
  .object({ code: z.string().regex(/^[a-zA-Z0-9._-]{1,128}$/) })
  .strict();
export type SupplierGiftVoucherQueryRequest = z.infer<
  typeof supplierGiftVoucherQueryRequestSchema
>;

const observedSnapshot = {
  provider: z.literal('yangmao'),
  observedAt: z.string().min(1),
};

export const supplierPurchaseEligibilitySchema = z
  .object({
    ...observedSnapshot,
    purchaseRestricted: z.boolean(),
    giftUnclaimed: z.boolean(),
    lotteryUnbet: z.boolean(),
    message: z.string().max(256).nullish(),
    claimUrl: z.string().max(2048).nullish(),
  })
  .strict();
export type SupplierPurchaseEligibility = z.infer<typeof supplierPurchaseEligibilitySchema>;

export const supplierPrepaidOrderLookupSchema = z
  .object({
    ...observedSnapshot,
    claimUrl: z.string().max(2048).nullish(),
    claimable: z.boolean().nullish(),
    orderNo: z.string().max(128).nullish(),
  })
  .strict();
export type SupplierPrepaidOrderLookup = z.infer<typeof supplierPrepaidOrderLookupSchema>;

export const supplierGiftVoucherLookupSchema = z
  .object({
    ...observedSnapshot,
    claimUrl: z.string().max(2048).nullish(),
    packTotal: z.number().int().nonnegative().nullish(),
    packRemaining: z.number().int().nonnegative().nullish(),
    expiresAt: z.union([z.string().max(128), z.number()]).nullish(),
  })
  .strict();
export type SupplierGiftVoucherLookup = z.infer<typeof supplierGiftVoucherLookupSchema>;

export const supplierPurchaseCheckResponseSchema = z
  .object({ eligibility: supplierPurchaseEligibilitySchema })
  .strict();
export type SupplierPurchaseCheckResponse = z.infer<typeof supplierPurchaseCheckResponseSchema>;

export const supplierPrepaidOrderQueryResponseSchema = z
  .object({ order: supplierPrepaidOrderLookupSchema })
  .strict();
export type SupplierPrepaidOrderQueryResponse = z.infer<
  typeof supplierPrepaidOrderQueryResponseSchema
>;

export const supplierGiftVoucherQueryResponseSchema = z
  .object({ voucher: supplierGiftVoucherLookupSchema })
  .strict();
export type SupplierGiftVoucherQueryResponse = z.infer<
  typeof supplierGiftVoucherQueryResponseSchema
>;
