/**
 * Wire contract for the operations-console session and account read model.
 *
 * These schemas mirror the existing `/api/v1/auth` and `/api/v1/admin`
 * responses exactly. They describe the session boundary used by the console;
 * they do not move authentication or authorization into the browser.
 */

import { z } from 'zod';

export const ADMIN_ROLES = ['admin', 'viewer'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
export const adminRoleSchema = z.enum(ADMIN_ROLES);

const identifierSchema = z.string().min(1).max(128);
const timestampSchema = z.number().int().nonnegative();

export const adminIdentitySchema = z
  .object({
    id: identifierSchema,
    username: z.string().min(1).max(64),
    displayName: z.string().min(1).max(120),
    role: adminRoleSchema,
  })
  .strict();
export type AdminIdentity = z.infer<typeof adminIdentitySchema>;

export const adminSessionSchema = z.object({ expiresAt: timestampSchema }).strict();
export type AdminSession = z.infer<typeof adminSessionSchema>;

export const sessionResponseSchema = z
  .object({
    admin: adminIdentitySchema,
    session: adminSessionSchema,
  })
  .strict();
export type SessionResponse = z.infer<typeof sessionResponseSchema>;

export const loginRequestSchema = z
  .object({
    username: z.string().trim().min(1).max(64),
    password: z.string().min(1).max(256),
  })
  .strict();
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const loginResponseSchema = sessionResponseSchema
  .extend({ csrfToken: z.string().min(1) })
  .strict();
export type LoginResponse = z.infer<typeof loginResponseSchema>;

export const csrfResponseSchema = z.object({ csrfToken: z.string().min(1) }).strict();
export type CsrfResponse = z.infer<typeof csrfResponseSchema>;

export const adminAccountSummarySchema = z
  .object({
    id: identifierSchema,
    username: z.string().min(1).max(64),
    displayName: z.string().min(1).max(120),
    role: adminRoleSchema,
    createdAt: timestampSchema,
    disabled: z.boolean(),
  })
  .strict();
export type AdminAccountSummary = z.infer<typeof adminAccountSummarySchema>;

export const adminAccountListResponseSchema = z
  .object({ accounts: z.array(adminAccountSummarySchema) })
  .strict();
export type AdminAccountListResponse = z.infer<typeof adminAccountListResponseSchema>;

export const systemStatusSchema = z
  .object({
    service: z.literal('benefit-hub'),
    phase: z.string().min(1).max(64),
    adminEnabled: z.boolean(),
    authenticationRequired: z.boolean(),
  })
  .strict();
export type SystemStatus = z.infer<typeof systemStatusSchema>;
