import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  decideFinding,
  deleteScan,
  fetchCatalog,
  fetchScan,
  fetchScans,
  reportUrl,
  scanHistory,
  scanProcesses,
  seedDemo,
  type AccountType,
  type CatalogTool,
  type Finding,
  type Recommendation,
  type ScanRow,
  type ScanSummary,
} from './api';
import { Radar, LEVEL_COLORS } from './components/Radar';
import './styles.css';

const LEVEL_LABELS: Record<string, string> = {
  baixo: 'Baixo',
  moderado: 'Moderado',
  alto: 'Alto',
  critico: 'Crítico',
};

const RECOMMENDATION_LABELS: Record<string, string> = {
  aprovar: 'Aprovar',
  treinar: 'Treinar a equipe',
  monitorar: 'Monitorar',
  bloquear: 'Bloquear',
};

const DECISIONS: Recommendation[] = ['aprovar', 'treinar', 'monitorar', 'bloquear'];

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function kindLabel(kind: string): string {
  if (kind === 'history') return 'Histórico de navegação';
  if (kind === 'processes') return 'Processos em execução';
  return 'Demonstração';
}

export default function App() {
  useEffect(() => { document.getElementById('carregando-inicial')?.remove(); }, []);
  const [catalog, setCatalog] = useState<CatalogTool[]>([]);
  const [catalogVersion, setCatalogVersion] = useState('');
  const [scans, setScans] = useState<ScanRow[]>([]);
  const [current, setCurrent] = useState<ScanSummary | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [accountType, setAccountType] = useState<AccountType>('desconhecido');
  const [approvedTools, setApprovedTools] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [booted, setBooted] = useState(false);

  const refreshScans = useCallback(async () => {
    try {
      const data = await fetchScans();
      setScans(data.varreduras);
    } catch {
      // A lista de varreduras é secundária: não trava a tela por isso.
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const [catalogData, scansData] = await Promise.all([fetchCatalog(), fetchScans()]);
        setCatalog(catalogData.ferramentas);
        setCatalogVersion(catalogData.versao);
        setScans(scansData.varreduras);
        if (scansData.varreduras.length > 0) {
          const latest = await fetchScan(scansData.varreduras[0].id);
          setCurrent(latest);
          setSelectedId(latest.findings[0]?.id ?? null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Não foi possível carregar o painel.');
      } finally {
        setBooted(true);
      }
    })();
  }, []);

  const selected = useMemo(
    () => current?.findings.find((f) => f.id === selectedId) ?? null,
    [current, selectedId],
  );

  const runWithFeedback = useCallback(
    async (label: string, task: () => Promise<ScanSummary>) => {
      setLoading(true);
      setError('');
      setNotice('');
      try {
        const summary = await task();
        setCurrent(summary);
        setSelectedId(summary.findings[0]?.id ?? null);
        await refreshScans();
        setNotice(
          `${label}: ${summary.findings.length} ferramenta(s) de IA Aplicada encontrada(s). ` +
            `${summary.summary.critico} em risco crítico, ${summary.summary.alto} em risco alto.`,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Falha na varredura.');
      } finally {
        setLoading(false);
      }
    },
    [refreshScans],
  );

  const handleDemo = () => {
    void runWithFeedback('Demonstração carregada', () => seedDemo());
  };

  const handleProcessScan = () => {
    if (!consent) {
      setError('Marque o consentimento explícito antes de varrer os processos.');
      return;
    }
    void runWithFeedback('Varredura de processos concluída', () =>
      scanProcesses(true, accountType, [...approvedTools]),
    );
  };

  const handleHistoryScan = () => {
    if (!consent) {
      setError('Marque o consentimento explícito antes de varrer o histórico.');
      return;
    }
    if (!file) {
      setError('Escolha o arquivo de histórico (History do Chrome/Edge ou places.sqlite do Firefox).');
      return;
    }
    const sourceLabel = `Arquivo ${file.name}`;
    void runWithFeedback('Varredura de histórico concluída', () =>
      scanHistory(file, true, accountType, [...approvedTools], sourceLabel),
    );
  };

  const handleOpenScan = async (id: number) => {
    setError('');
    try {
      const summary = await fetchScan(id);
      setCurrent(summary);
      setSelectedId(summary.findings[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível abrir a varredura.');
    }
  };

  const handleDeleteScan = async (id: number) => {
    setError('');
    try {
      await deleteScan(id);
      await refreshScans();
      if (current?.scan.id === id) {
        setCurrent(null);
        setSelectedId(null);
      }
      setNotice(`Varredura #${id} apagada.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível apagar a varredura.');
    }
  };

  const handleDecide = async (finding: Finding, decision: Recommendation) => {
    setError('');
    try {
      const updated = await decideFinding(finding.id, decision, finding.account_type, finding.approved === 1);
      setCurrent((prev) =>
        prev
          ? { ...prev, findings: prev.findings.map((f) => (f.id === updated.id ? updated : f)) }
          : prev,
      );
      setNotice(`Decisão registrada para ${finding.tool_name}: ${RECOMMENDATION_LABELS[decision]}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível registrar a decisão.');
    }
  };

  const selectedCatalog = selected ? catalog.find((t) => t.id === selected.tool_id) : undefined;
  const summary = current?.summary;

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="29" fill="none" stroke="#84cc16" strokeWidth="2" />
            <circle cx="32" cy="32" r="20" fill="none" stroke="#84cc16" strokeWidth="1" opacity="0.5" />
            <circle cx="32" cy="32" r="10" fill="none" stroke="#84cc16" strokeWidth="1" opacity="0.35" />
            <line x1="32" y1="32" x2="56" y2="14" stroke="#a3e635" strokeWidth="2.5" />
            <circle cx="32" cy="32" r="4" fill="#84cc16" />
            <circle cx="46" cy="26" r="3" fill="#f87171" />
            <circle cx="24" cy="44" r="3" fill="#fde047" />
          </svg>
          <div>
            <h1>
              Radar de <span>Shadow AI</span>
            </h1>
            <p>Descubra quais ferramentas de IA Aplicada sua empresa usa — sem sair da máquina.</p>
          </div>
        </div>
        <div className="header-meta">
          <div>
            Catálogo curado: <strong>{catalog.length} ferramentas</strong> · versão{' '}
            <strong>{catalogVersion || '—'}</strong>
          </div>
          <div>100% local · com consentimento · nada sai da máquina</div>
        </div>
      </header>

      {error && (
        <div className="alert error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert ok" role="status">
          {notice}
        </div>
      )}

      {!booted && <p>Carregando o radar…</p>}

      {booted && (
        <>
          <section className="stats" aria-label="Resumo da varredura">
            <div className="stat lima">
              <div className="stat-value">{summary?.total ?? 0}</div>
              <div className="stat-label">Ferramentas encontradas</div>
            </div>
            <div className="stat critico">
              <div className="stat-value">{summary?.critico ?? 0}</div>
              <div className="stat-label">Risco crítico</div>
            </div>
            <div className="stat alto">
              <div className="stat-value">{summary?.alto ?? 0}</div>
              <div className="stat-label">Risco alto</div>
            </div>
            <div className="stat">
              <div className="stat-value">{summary?.moderado ?? 0}</div>
              <div className="stat-label">Risco moderado</div>
            </div>
            <div className="stat">
              <div className="stat-value">{summary?.baixo ?? 0}</div>
              <div className="stat-label">Risco baixo</div>
            </div>
            <div className="stat lima">
              <div className="stat-value">{summary?.averageScore ?? 0}</div>
              <div className="stat-label">Risco médio (0–100)</div>
            </div>
          </section>

          <div className="layout">
            <div>
              <section className="panel" aria-label="Radar">
                <h2>O radar</h2>
                <p className="panel-sub">
                  {current
                    ? `Varredura #${current.scan.id} · ${kindLabel(current.scan.kind)} · ${formatDate(current.scan.created_at)}`
                    : 'Nenhuma varredura carregada.'}{' '}
                  Centro = risco crítico · borda = risco baixo. Clique num ponto para ver o detalhe.
                </p>
                <Radar
                  findings={current?.findings ?? []}
                  selectedId={selectedId}
                  onSelect={(f) => setSelectedId(f.id)}
                />
              </section>

              <section className="panel" aria-label="Ferramentas encontradas">
                <h2>Ferramentas encontradas</h2>
                <p className="panel-sub">Ordenadas por risco. Clique para abrir o detalhe e decidir.</p>
                {current && current.findings.length === 0 && (
                  <p className="detail-empty">
                    Nenhuma ferramenta de IA Aplicada conhecida nesta varredura. Isso não prova ausência de uso — veja os
                    limites honestos abaixo.
                  </p>
                )}
                <ul className="finding-list">
                  {(current?.findings ?? []).map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        className={`finding-item ${f.id === selectedId ? 'selected' : ''}`}
                        aria-pressed={f.id === selectedId}
                        onClick={() => setSelectedId(f.id)}
                      >
                      <span
                        className="finding-dot"
                        style={{ backgroundColor: LEVEL_COLORS[f.risk_level], color: LEVEL_COLORS[f.risk_level] }}
                      />
                      <span className="finding-main">
                        <span className="name">{f.tool_name}</span>{' '}
                        <span className="meta">
                          · {f.occurrences} ocorrência(s) ·{' '}
                          {f.decision ? `decisão: ${RECOMMENDATION_LABELS[f.decision]}` : 'sem decisão'}
                        </span>
                        <br />
                        <span className="meta">
                          {f.category} · conta {f.account_type} · {f.approved === 1 ? 'aprovada' : 'não aprovada'}
                        </span>
                      </span>
                      <span className="finding-score">
                        <span className="num" style={{ color: LEVEL_COLORS[f.risk_level] }}>
                          {f.risk_score}
                        </span>
                        <br />
                        <span className="lbl">{LEVEL_LABELS[f.risk_level]}</span>
                      </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <div>
              <section className="panel detail" aria-label="Detalhe da ferramenta">
                <h2>Detalhe</h2>
                {!selected && <p className="detail-empty">Selecione uma ferramenta no radar ou na lista.</p>}
                {selected && (
                  <>
                    <div className="detail-head">
                      <div>
                        <h3>{selected.tool_name}</h3>
                        <div className="vendor">{selectedCatalog?.vendor ?? 'Fornecedor não catalogado'}</div>
                      </div>
                      <div
                        className="score-badge"
                        style={{ borderColor: LEVEL_COLORS[selected.risk_level] }}
                      >
                        <div className="score" style={{ color: LEVEL_COLORS[selected.risk_level] }}>
                          {selected.risk_score}
                        </div>
                        <div className="score-label">{LEVEL_LABELS[selected.risk_level]}</div>
                      </div>
                    </div>
                    <div className="chip-row">
                      <span className={`chip level-${selected.risk_level}`}>
                        {RECOMMENDATION_LABELS[selected.recommendation]}
                      </span>
                      <span className="chip">{selected.category}</span>
                      <span className="chip">conta {selected.account_type}</span>
                      <span className="chip">{selected.approved === 1 ? 'aprovada' : 'não aprovada'}</span>
                      <span className="chip">
                        {selected.source === 'history'
                          ? 'histórico'
                          : selected.source === 'processes'
                            ? 'processos'
                            : 'demonstração'}
                      </span>
                    </div>
                    <p>{selectedCatalog?.notes ?? 'Ferramenta conhecida do catálogo curado.'}</p>
                    <p className="label">O que a ferramenta recebe</p>
                    <p>{(selectedCatalog?.dataTypes ?? []).join(', ') || 'Não informado no catálogo.'}</p>
                    <p className="label">Retenção e treino</p>
                    <p>{selectedCatalog?.retentionNote ?? 'Não informado no catálogo.'}</p>
                    <p className="label">Por que este risco</p>
                    <ul className="reasons">
                      {selected.reasons.map((reason, i) => (
                        <li key={i}>{reason}</li>
                      ))}
                    </ul>
                    <p className="label">Decisão da governança</p>
                    <div className="decision-grid">
                      {DECISIONS.map((d) => (
                        <button
                          key={d}
                          className={`btn small ${selected.decision === d ? 'active' : ''}`}
                          aria-pressed={selected.decision === d}
                          onClick={() => void handleDecide(selected, d)}
                          disabled={loading}
                        >
                          {RECOMMENDATION_LABELS[d]}
                        </button>
                      ))}
                    </div>
                    <p className="hint">
                      A decisão fica registrada na trilha de auditoria, com data e hora. O risco é recalculado
                      quando a conta ou a aprovação mudam.
                    </p>
                  </>
                )}
              </section>

              <section className="panel" aria-label="Nova varredura">
                <h2>Nova varredura</h2>
                <p className="panel-sub">
                  A varredura só roda com o seu consentimento explícito e só lê o que você apontar. Nada é enviado
                  para servidor nenhum.
                </p>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  <span>
                    Eu autorizo a varredura LOCAL desta máquina.
                    <small>
                      A varredura lê apenas o arquivo de histórico que eu enviar (ou a lista de processos) e cruza
                      com o catálogo de ferramentas de IA Aplicada. Nenhuma URL completa, título de página ou conteúdo é
                      guardado.
                    </small>
                  </span>
                </label>
                <div className="field">
                  <label htmlFor="account-type">Tipo de conta usada para acessar as ferramentas</label>
                  <select
                    id="account-type"
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as AccountType)}
                  >
                    <option value="desconhecido">Não sei / misto</option>
                    <option value="pessoal">Pessoal</option>
                    <option value="corporativa">Corporativa</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="history-file">Arquivo de histórico (Chrome/Edge: History · Firefox: places.sqlite)</label>
                  <input
                    id="history-file"
                    type="file"
                    accept=".sqlite,.db,application/octet-stream"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                  <p className="hint">
                    Feche o navegador antes de copiar o arquivo: com o navegador aberto, o arquivo fica travado.
                    Caminhos usuais: <code>~/.config/google-chrome/Default/History</code> ·{' '}
                    <code>~/.mozilla/firefox/*.default*/places.sqlite</code> · Windows:{' '}
                    <code>%LOCALAPPDATA%\Google\Chrome\User Data\Default\History</code>
                  </p>
                </div>
                <div className="field">
                  <label htmlFor="approved-tools">Ferramentas já aprovadas pela empresa (opcional)</label>
                  <select
                    id="approved-tools"
                    multiple
                    size={6}
                    value={[...approvedTools]}
                    onChange={(e) => {
                      const next = new Set<string>();
                      for (const option of e.target.selectedOptions) next.add(option.value);
                      setApprovedTools(next);
                    }}
                  >
                    {catalog.map((tool) => (
                      <option key={tool.id} value={tool.id}>
                        {tool.name} — {tool.vendor}
                      </option>
                    ))}
                  </select>
                  <p className="hint">Segure Ctrl (ou Cmd no Mac) para selecionar mais de uma.</p>
                </div>
                <div className="btn-row">
                  <button className="btn primary" onClick={handleHistoryScan} disabled={loading || !consent}>
                    {loading ? 'Varrendo…' : 'Varrer histórico'}
                  </button>
                  <button className="btn" onClick={handleProcessScan} disabled={loading || !consent}>
                    Varrer processos
                  </button>
                  <button className="btn ghost" onClick={handleDemo} disabled={loading}>
                    Carregar demonstração
                  </button>
                </div>
              </section>

              {current && (
                <section className="panel" aria-label="Relatório">
                  <h2>Relatório</h2>
                  <p className="panel-sub">
                    Exporte os achados da varredura #{current.scan.id} para levar à reunião de governança.
                  </p>
                  <div className="btn-row">
                    <a className="btn small" href={reportUrl(current.scan.id, 'json')} download>
                      Baixar JSON
                    </a>
                    <a className="btn small" href={reportUrl(current.scan.id, 'csv')} download>
                      Baixar CSV
                    </a>
                    <a
                      className="btn small"
                      href={reportUrl(current.scan.id, 'html')}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Relatório imprimível
                    </a>
                  </div>
                </section>
              )}

              <section className="panel" aria-label="Varreduras anteriores">
                <h2>Varreduras anteriores</h2>
                {scans.length === 0 && <p className="detail-empty">Nenhuma varredura registrada ainda.</p>}
                <ul className="scan-history">
                  {scans.map((scan) => (
                    <li key={scan.id}>
                      <span className="scan-info">
                        <strong>#{scan.id}</strong> · {kindLabel(scan.kind)}
                        <small>
                          {formatDate(scan.created_at)} · {scan.source_label} ·{' '}
                          {scan.matched_urls ?? 0} ferramenta(s)
                          {scan.consent_at ? ' · consentimento registrado' : ' · demonstração'}
                        </small>
                      </span>
                      <button className="btn small" onClick={() => void handleOpenScan(scan.id)}>
                        Abrir
                      </button>
                      <button className="btn small danger" onClick={() => void handleDeleteScan(scan.id)}>
                        Apagar
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>

          <section className="panel" aria-label="Limites honestos" style={{ marginTop: 20 }}>
            <h2>Limites honestos — o que o radar NÃO faz</h2>
            <ul className="limits">
              <li>
                <strong>Não vê celular nem outro computador.</strong> A varredura lê o histórico e os processos
                desta máquina. Uso no celular, no computador de casa ou no navegador do colega não aparece.
              </li>
              <li>
                <strong>Não vê navegação anônima.</strong> Janela anônima/privada não grava histórico — e o radar
                não tem como saber o que passou por ela.
              </li>
              <li>
                <strong>Não detecta ferramenta fora do catálogo.</strong> O catálogo tem as ferramentas mais
                conhecidas (versão {catalogVersion || '—'}). Uma ferramenta nova ou obscura passa batida — e o
                catálogo precisa ser atualizado.
              </li>
              <li>
                <strong>Não lê conteúdo.</strong> O radar não sabe O QUE foi colado na ferramenta — só que a
                ferramenta foi acessada, quantas vezes e quando. O risco é estimado pela política do fornecedor,
                não pelo conteúdo real.
              </li>
              <li>
                <strong>Não prova ausência de uso.</strong> Zero achado significa "nada encontrado nas fontes
                varridas", não "ninguém usa IA Aplicada aqui".
              </li>
              <li>
                <strong>Não bloqueia nada sozinho.</strong> A recomendação é um parecer; bloquear, monitorar ou
                aprovar é decisão humana — do dono da empresa ou do DPO — registrada no painel.
              </li>
            </ul>
          </section>

          <footer className="footer">
            <p>
              <strong>Shadow AI Radar</strong> — varredura local de Shadow AI, com consentimento. Nada sai da
              máquina. O incidente de Shadow AI é o achado mais rápido do diagnóstico de governança de IA Aplicada:
              ver o problema é o primeiro passo para governar.
            </p>
            <p>
              Fonte da dor: IBM/Ponemon, Cost of a Data Breach 2026 — 43% dos incidentes envolvendo IA Aplicada em 2026
              vieram de ferramentas sem supervisão. Código aberto (MIT). Sem conta, sem servidor, sem telemetria.
            </p>
          </footer>
        </>
      )}
    </div>
  );
}
