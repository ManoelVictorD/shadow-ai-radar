// Validação de entrada (Zod) — toda entrada externa é validada antes de
// qualquer uso (baseline A9). Nenhum campo aceita texto livre sem limite.

import { z } from 'zod';

export const accountTypeSchema = z.enum(['pessoal', 'corporativa', 'desconhecido']);
export const decisionSchema = z.enum(['aprovar', 'treinar', 'monitorar', 'bloquear']);

const toolIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'Identificador de ferramenta inválido.');

export const historyScanBodySchema = z.object({
  consent: z.literal(true, {
    error: 'O consentimento explícito é obrigatório para varrer o histórico.',
  }),
  accountType: accountTypeSchema.optional().default('desconhecido'),
  approvedTools: z.array(toolIdSchema).max(100).optional().default([]),
  sourceLabel: z.string().trim().min(1).max(120).optional().default('Arquivo de histórico enviado'),
});

export const processScanBodySchema = z.object({
  consent: z.literal(true, {
    error: 'O consentimento explícito é obrigatório para varrer os processos.',
  }),
  accountType: accountTypeSchema.optional().default('desconhecido'),
  approvedTools: z.array(toolIdSchema).max(100).optional().default([]),
});

export const findingDecisionSchema = z.object({
  decision: decisionSchema,
  accountType: accountTypeSchema.optional(),
  approved: z.boolean().optional(),
});

export const reportQuerySchema = z.object({
  format: z.enum(['json', 'csv', 'html']).optional().default('json'),
});

export const scanIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const findingIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});
