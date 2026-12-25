/**
 * Tolerant reader for the existing flat HTTP error envelope.
 *
 * Benefit Hub business endpoints keep their established flat shape:
 * `{ error, message, fields?, issues?, vendorCode?, httpStatus? }`.
 * Error codes stay module-owned (see the per-domain contracts); this schema is
 * only the transport-level shape the Admin client needs to classify a failed
 * request without losing safe diagnostics such as a request id.
 */

import { z } from 'zod';

const nullableNumberSchema = z.number().int().nullable().optional();

export const apiErrorResponseSchema = z
  .object({
    error: z.string().min(1).max(128),
    message: z.string().max(2000).optional(),
    fields: z.array(z.string().min(1).max(128)).optional(),
    issues: z.array(z.string().min(1).max(128)).optional(),
    vendorCode: nullableNumberSchema,
    httpStatus: nullableNumberSchema,
  })
  .loose();
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
