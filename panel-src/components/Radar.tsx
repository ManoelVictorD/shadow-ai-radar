// O radar: as ferramentas como pontos (blips) num mostrador circular.
// O centro é o risco crítico; a borda é o risco baixo. Cada categoria de
// ferramenta ocupa um setor do círculo; a linha de varredura gira sem parar.
// SVG puro: nítido em qualquer resolução, sem imagem externa.

import { useMemo } from 'react';
import type { Finding, RiskLevel } from '../api';

export const LEVEL_COLORS: Record<RiskLevel, string> = {
  baixo: '#84cc16',
  moderado: '#fde047',
  alto: '#fb923c',
  critico: '#f87171',
};

const LEVEL_LABELS: Record<RiskLevel, string> = {
  baixo: 'BAIXO',
  moderado: 'MODERADO',
  alto: 'ALTO',
  critico: 'CRÍTICO',
};

const CATEGORIES = [
  'chat',
  'codigo',
  'imagem',
  'audio',
  'reuniao',
  'produtividade',
  'escrita',
  'video',
  'dados',
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  chat: 'CHAT',
  codigo: 'CÓDIGO',
  imagem: 'IMAGEM',
  audio: 'ÁUDIO',
  reuniao: 'REUNIÃO',
  produtividade: 'PRODUTIVIDADE',
  escrita: 'ESCRITA',
  video: 'VÍDEO',
  dados: 'DADOS',
};

const SIZE = 640;
const CENTER = SIZE / 2;
const MAX_R = 272;

/** Raio do blip: quanto maior o risco, mais perto do centro. */
export function radiusForScore(score: number): number {
  const clamped = Math.max(0, Math.min(100, score));
  return 44 + ((100 - clamped) / 100) * (MAX_R - 44);
}

function hashString(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) % 1_000_000;
  }
  return hash;
}

interface Blip {
  finding: Finding;
  x: number;
  y: number;
  r: number;
  angleDeg: number;
}

function computeBlips(findings: Finding[]): Blip[] {
  const byCategory = new Map<string, Finding[]>();
  for (const finding of findings) {
    const list = byCategory.get(finding.category) ?? [];
    list.push(finding);
    byCategory.set(finding.category, list);
  }
  const blips: Blip[] = [];
  for (const [category, list] of byCategory) {
    const categoryIndex = CATEGORIES.indexOf(category as (typeof CATEGORIES)[number]);
    const sectorCenter = categoryIndex === -1 ? 0 : categoryIndex * (360 / CATEGORIES.length);
    list.forEach((finding, index) => {
      // Espalha dentro do setor para blips não se sobreporem.
      const spread = (index - (list.length - 1) / 2) * 9;
      const jitter = (hashString(finding.tool_id) % 7) - 3;
      const angleDeg = sectorCenter - 90 + spread + jitter;
      const angleRad = (angleDeg * Math.PI) / 180;
      const r = radiusForScore(finding.risk_score);
      blips.push({
        finding,
        x: CENTER + r * Math.cos(angleRad),
        y: CENTER + r * Math.sin(angleRad),
        r,
        angleDeg,
      });
    });
  }
  return blips;
}

interface RadarProps {
  findings: Finding[];
  selectedId: number | null;
  onSelect: (finding: Finding) => void;
}

export function Radar({ findings, selectedId, onSelect }: RadarProps) {
  const blips = useMemo(() => computeBlips(findings), [findings]);
  const rings = [25, 50, 75].map((score) => radiusForScore(score));

  return (
    <div className="radar-wrap" role="group" aria-label="Radar de ferramentas de IA Aplicada por nível de risco">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="radar-svg">
        <defs>
          <radialGradient id="radar-bg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#14532d" stopOpacity="0.55" />
            <stop offset="55%" stopColor="#052e16" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#052e16" stopOpacity="0.05" />
          </radialGradient>
          <linearGradient id="sweep-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#84cc16" stopOpacity="0" />
            <stop offset="100%" stopColor="#84cc16" stopOpacity="0.5" />
          </linearGradient>
        </defs>

        <circle cx={CENTER} cy={CENTER} r={MAX_R} fill="url(#radar-bg)" />
        {/* Anéis de risco */}
        {rings.map((r, i) => (
          <circle
            key={r}
            cx={CENTER}
            cy={CENTER}
            r={r}
            fill="none"
            stroke="#84cc16"
            strokeOpacity={0.28 - i * 0.05}
            strokeWidth="1"
            strokeDasharray={i === 2 ? '2 5' : undefined}
          />
        ))}
        <circle cx={CENTER} cy={CENTER} r={MAX_R} fill="none" stroke="#84cc16" strokeOpacity="0.5" strokeWidth="1.5" />
        {/* Raios dos setores */}
        {CATEGORIES.map((_, i) => {
          const angle = ((i * (360 / CATEGORIES.length) - 90) * Math.PI) / 180;
          return (
            <line
              key={i}
              x1={CENTER}
              y1={CENTER}
              x2={CENTER + MAX_R * Math.cos(angle)}
              y2={CENTER + MAX_R * Math.sin(angle)}
              stroke="#84cc16"
              strokeOpacity="0.14"
              strokeWidth="1"
            />
          );
        })}
        {/* Rótulos das zonas de risco */}
        <text x={CENTER + 8} y={CENTER - radiusForScore(88)} className="radar-zone-label" fill="#f87171">
          CRÍTICO
        </text>
        <text x={CENTER + 8} y={CENTER - radiusForScore(62)} className="radar-zone-label" fill="#fb923c">
          ALTO
        </text>
        <text x={CENTER + 8} y={CENTER - radiusForScore(37)} className="radar-zone-label" fill="#fde047">
          MODERADO
        </text>
        <text x={CENTER + 8} y={CENTER - radiusForScore(12)} className="radar-zone-label" fill="#84cc16">
          BAIXO
        </text>
        {/* Rótulos das categorias na borda */}
        {CATEGORIES.map((category, i) => {
          const angle = ((i * (360 / CATEGORIES.length) - 90) * Math.PI) / 180;
          const labelR = MAX_R + 18;
          const x = CENTER + labelR * Math.cos(angle);
          const y = CENTER + labelR * Math.sin(angle);
          return (
            <text
              key={category}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="radar-category-label"
              fill="#a3e635"
            >
              {CATEGORY_LABELS[category]}
            </text>
          );
        })}

        {/* Linha de varredura girando */}
        <g className="radar-sweep">
          <line x1={CENTER} y1={CENTER} x2={CENTER + MAX_R} y2={CENTER} stroke="#a3e635" strokeWidth="1.5" strokeOpacity="0.9" />
          <path
            d={`M ${CENTER} ${CENTER} L ${CENTER + MAX_R} ${CENTER} A ${MAX_R} ${MAX_R} 0 0 0 ${CENTER + MAX_R * Math.cos((-28 * Math.PI) / 180)} ${CENTER + MAX_R * Math.sin((-28 * Math.PI) / 180)} Z`}
            fill="url(#sweep-grad)"
            opacity="0.55"
          />
        </g>

        {/* Blips */}
        {blips.map(({ finding, x, y }) => {
          const color = LEVEL_COLORS[finding.risk_level];
          const selected = finding.id === selectedId;
          const pulsing = finding.risk_level === 'critico' || finding.risk_level === 'alto';
          return (
            <g
              key={finding.id}
              className="radar-blip"
              onClick={() => onSelect(finding)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(finding);
                }
              }}
              tabIndex={0}
              role="button"
              aria-pressed={selected}
              aria-label={`${finding.tool_name}: risco ${LEVEL_LABELS[finding.risk_level]}, ${finding.risk_score} de 100`}
            >
              {pulsing && <circle cx={x} cy={y} r={10} fill={color} className="radar-blip-ping" />}
              <circle
                cx={x}
                cy={y}
                r={selected ? 11 : 8}
                fill={color}
                fillOpacity="0.9"
                stroke={selected ? '#fafaf9' : '#052e16'}
                strokeWidth={selected ? 2.5 : 1.5}
              />
              <circle cx={x} cy={y} r={2.5} fill="#052e16" />
              <text x={x} y={y - 15} textAnchor="middle" className="radar-blip-label" fill="#fafaf9">
                {finding.tool_name}
              </text>
            </g>
          );
        })}
        <circle cx={CENTER} cy={CENTER} r={4} fill="#84cc16" />
      </svg>
      {findings.length === 0 && (
        <div className="radar-empty">
          <p>Nenhuma ferramenta no radar ainda.</p>
          <p>Carregue a demonstração ou faça uma varredura com consentimento.</p>
        </div>
      )}
    </div>
  );
}
