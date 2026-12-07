// Motor de classificação de risco de Shadow AI.
//
// O risco é uma soma explicável: cada ponto tem um motivo em texto claro,
// para que o DPO ou o dono da empresa entenda POR QUE a ferramenta foi
// classificada assim — e possa discordar com fundamento (decisão manual).
// Nenhum fator é secreto: `reasons` lista todos os ajustes aplicados.

import type { CatalogTool } from './catalog.js';

export type RiskLevel = 'baixo' | 'moderado' | 'alto' | 'critico';
export type Recommendation = 'aprovar' | 'treinar' | 'monitorar' | 'bloquear';
export type AccountType = 'pessoal' | 'corporativa' | 'desconhecido';

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  baixo: 'Baixo',
  moderado: 'Moderado',
  alto: 'Alto',
  critico: 'Crítico',
};

export const RECOMMENDATION_LABELS: Record<Recommendation, string> = {
  aprovar: 'Aprovar',
  treinar: 'Treinar a equipe',
  monitorar: 'Monitorar',
  bloquear: 'Bloquear',
};

export interface RiskInput {
  tool: CatalogTool;
  /** Tipo de conta usada para acessar a ferramenta (declarado por quem varre). */
  accountType: AccountType;
  /** A empresa já aprovou formalmente esta ferramenta? */
  approved: boolean;
  /** Quantas visitas (histórico) ou ocorrências (processos) foram vistas. */
  usageCount: number;
}

export interface RiskAssessment {
  score: number;
  level: RiskLevel;
  recommendation: Recommendation;
  reasons: string[];
}

function levelFor(score: number): RiskLevel {
  if (score >= 75) return 'critico';
  if (score >= 50) return 'alto';
  if (score >= 25) return 'moderado';
  return 'baixo';
}

function recommendationFor(level: RiskLevel, approved: boolean): Recommendation {
  if (approved) return 'aprovar';
  switch (level) {
    case 'critico':
      return 'bloquear';
    case 'alto':
      return 'monitorar';
    case 'moderado':
      return 'treinar';
    case 'baixo':
      return 'aprovar';
  }
}

const clamp = (value: number): number => Math.max(0, Math.min(100, value));

/** Classifica o risco de uma ferramenta de IA Aplicada encontrada na varredura. */
export function assessRisk(input: RiskInput): RiskAssessment {
  const { tool } = input;
  const reasons: string[] = [];
  let score = tool.baseRisk;
  reasons.push(`Risco-base de ${tool.name}: ${tool.baseRisk}/100 (${tool.retentionNote})`);

  // Conta pessoal: o dado sai do controle da empresa (sem DLP, sem SSO, sem retenção).
  if (input.accountType === 'pessoal') {
    score += 12;
    reasons.push('Conta pessoal: fora do controle da empresa (sem SSO, sem retenção gerenciada) +12.');
  } else if (input.accountType === 'corporativa') {
    score -= 10;
    reasons.push('Conta corporativa: sob o contrato e os controles da empresa −10.');
  } else {
    score += 5;
    reasons.push('Tipo de conta desconhecido: na dúvida, o risco sobe +5.');
  }

  // Plano gratuito que treina com o dado enviado.
  if (tool.trainsOnFreeTier === 'sim') {
    score += 8;
    reasons.push('O plano gratuito pode treinar modelos com o conteúdo enviado +8.');
  } else if (tool.trainsOnFreeTier === 'desconhecido') {
    score += 4;
    reasons.push('Política de treino e retenção não declarada com clareza +4.');
  }

  // Dado sensível: documento, áudio de reunião ou dado de cliente pesa mais.
  const sensitive = tool.dataTypes.some((d) =>
    ['documentos', 'áudio', 'dados de clientes'].includes(d),
  );
  if (sensitive) {
    score += 6;
    reasons.push('A ferramenta recebe documentos, áudio de reunião ou dados de clientes +6.');
  }

  // Uso frequente: quanto mais usada sem governança, maior a exposição acumulada.
  if (input.usageCount >= 50) {
    score += 5;
    reasons.push(`Uso frequente (${input.usageCount} ocorrências registradas) +5.`);
  }

  // Ferramenta aprovada formalmente: o risco residual cai, mas não some.
  if (input.approved) {
    score -= 25;
    reasons.push('Ferramenta aprovada formalmente pela empresa −25.');
  }

  const finalScore = clamp(score);
  const level = levelFor(finalScore);
  const recommendation = recommendationFor(level, input.approved);

  if (input.approved) {
    reasons.push('Recomendação: aprovar — a ferramenta já passou pela governança da empresa.');
  } else if (recommendation === 'bloquear') {
    reasons.push('Recomendação: bloquear — o risco é crítico e o uso não é governado.');
  } else if (recommendation === 'monitorar') {
    reasons.push('Recomendação: monitorar — acompanhar o uso e decidir com o DPO.');
  } else if (recommendation === 'treinar') {
    reasons.push('Recomendação: treinar — orientar a equipe sobre o uso seguro.');
  } else {
    reasons.push('Recomendação: aprovar — risco baixo, mas registre a ferramenta no inventário.');
  }

  return { score: finalScore, level, recommendation, reasons };
}

/** Resumo de risco de uma varredura inteira. */
export function summarizeRisks(assessments: RiskAssessment[]): {
  total: number;
  critico: number;
  alto: number;
  moderado: number;
  baixo: number;
  averageScore: number;
  worstScore: number;
} {
  const counts = { critico: 0, alto: 0, moderado: 0, baixo: 0 };
  let sum = 0;
  let worst = 0;
  for (const a of assessments) {
    counts[a.level] += 1;
    sum += a.score;
    worst = Math.max(worst, a.score);
  }
  return {
    total: assessments.length,
    ...counts,
    averageScore: assessments.length === 0 ? 0 : Math.round(sum / assessments.length),
    worstScore: worst,
  };
}
