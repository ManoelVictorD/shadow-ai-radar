// Catálogo curado de ferramentas de IA Aplicada Aplicada conhecidas.
// Cada entrada descreve o que a ferramenta faz com os dados do usuário,
// com base nas políticas públicas de cada fornecedor (consultadas em
// dezembro/2026 — ver docs/architecture.md). A base é versionada junto com
// o código: nada é baixado de servidor externo em tempo de varredura.
// "desconhecido" significa: o fornecedor não declara o comportamento de
// forma clara — e a incerteza, aqui, aumenta o risco, não diminui.

export type ToolCategory =
  | 'chat'
  | 'codigo'
  | 'imagem'
  | 'audio'
  | 'reuniao'
  | 'produtividade'
  | 'escrita'
  | 'video'
  | 'dados';

export type TrainsOnFreeTier = 'sim' | 'nao' | 'desconhecido';

export interface CatalogTool {
  /** Identificador estável (nunca muda — usado nos relatórios). */
  id: string;
  name: string;
  vendor: string;
  category: ToolCategory;
  /** Domínios (host exato ou sufixo) que identificam o uso no histórico. */
  domains: string[];
  /** Substrings (minúsculas) do nome do processo desktop, quando houver app. */
  desktopProcesses: string[];
  /** Tipos de dado que o usuário costuma enviar para a ferramenta. */
  dataTypes: string[];
  /** O plano gratuito treina modelo com o que o usuário envia? */
  trainsOnFreeTier: TrainsOnFreeTier;
  /** O que se sabe sobre retenção/uso dos dados enviados. */
  retentionNote: string;
  /** Risco-base (0–100) antes dos ajustes de contexto (conta, aprovação). */
  baseRisk: number;
  notes: string;
}

export const CATEGORY_LABELS: Record<ToolCategory, string> = {
  chat: 'Chat de IA Aplicada',
  codigo: 'Código',
  imagem: 'Imagem',
  audio: 'Áudio',
  reuniao: 'Reunião',
  produtividade: 'Produtividade',
  escrita: 'Escrita',
  video: 'Vídeo',
  dados: 'Dados',
};

export const CATALOG_VERSION = '2026.12.07';

export const CATALOG: CatalogTool[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    vendor: 'OpenAI',
    category: 'chat',
    domains: ['chatgpt.com', 'chat.openai.com', 'platform.openai.com'],
    desktopProcesses: ['chatgpt'],
    dataTypes: ['texto', 'documentos', 'código', 'imagem'],
    trainsOnFreeTier: 'sim',
    retentionNote:
      'No plano gratuito, conversas podem ser usadas para treinar modelos; o usuário pode pedir exclusão nas configurações.',
    baseRisk: 62,
    notes:
      'O chatbot mais usado do mundo. O risco principal é colar documento interno, contrato ou dado de cliente na conta pessoal.',
  },
  {
    id: 'claude',
    name: 'Claude',
    vendor: 'Anthropic',
    category: 'chat',
    domains: ['claude.ai', 'anthropic.com'],
    desktopProcesses: ['claude'],
    dataTypes: ['texto', 'documentos', 'código'],
    trainsOnFreeTier: 'nao',
    retentionNote:
      'A Anthropic declara não treinar modelos com conversas de planos pagos nem do gratuito por padrão.',
    baseRisk: 48,
    notes:
      'Política de dados mais restritiva que a média, mas continua sendo um destino externo para documento interno.',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    vendor: 'Google',
    category: 'chat',
    domains: ['gemini.google.com', 'aistudio.google.com', 'makersuite.google.com'],
    desktopProcesses: [],
    dataTypes: ['texto', 'documentos', 'código', 'imagem'],
    trainsOnFreeTier: 'sim',
    retentionNote:
      'No app Gemini gratuito, conversas podem ser revisadas por humanos e usadas para melhorar o serviço.',
    baseRisk: 64,
    notes:
      'Integrado ao Google Workspace: o dado pode circular entre Drive, Gmail e o chat sem que o usuário perceba.',
  },
  {
    id: 'copilot-m365',
    name: 'Microsoft Copilot',
    vendor: 'Microsoft',
    category: 'chat',
    domains: ['copilot.microsoft.com', 'm365.cloud.microsoft'],
    desktopProcesses: ['copilot'],
    dataTypes: ['texto', 'documentos', 'e-mail'],
    trainsOnFreeTier: 'nao',
    retentionNote:
      'Na versão corporativa (M365), a Microsoft declara não treinar modelos com os dados do tenant.',
    baseRisk: 38,
    notes:
      'Na conta corporativa do Microsoft 365 o risco é menor; na conta pessoal gratuita, o tratamento muda.',
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    vendor: 'Perplexity AI',
    category: 'chat',
    domains: ['perplexity.ai'],
    desktopProcesses: ['perplexity'],
    dataTypes: ['texto', 'documentos'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote:
      'A política de retenção e treino não é declarada com a mesma clareza que a dos grandes fornecedores.',
    baseRisk: 55,
    notes: 'Busca com IA Aplicada; usuários colam contexto de trabalho para resumir e pesquisar.',
  },
  {
    id: 'grok',
    name: 'Grok',
    vendor: 'xAI',
    category: 'chat',
    domains: ['grok.com', 'x.ai'],
    desktopProcesses: [],
    dataTypes: ['texto', 'imagem'],
    trainsOnFreeTier: 'sim',
    retentionNote:
      'Conversas e interações no X podem ser usadas para treinar os modelos da xAI.',
    baseRisk: 66,
    notes: 'Integrado ao X: o limite entre uso pessoal e profissional some rápido.',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    vendor: 'DeepSeek',
    category: 'chat',
    domains: ['chat.deepseek.com', 'deepseek.com'],
    desktopProcesses: [],
    dataTypes: ['texto', 'código'],
    trainsOnFreeTier: 'sim',
    retentionNote:
      'Os dados são processados em servidores na China, sob a legislação local; a política de retenção é ampla.',
    baseRisk: 78,
    notes:
      'Jurisdição dos dados fora do Brasil e da União Europeia. Para dado de cliente brasileiro, o risco é crítico.',
  },
  {
    id: 'mistral-lechat',
    name: 'Mistral Le Chat',
    vendor: 'Mistral AI',
    category: 'chat',
    domains: ['chat.mistral.ai', 'mistral.ai'],
    desktopProcesses: [],
    dataTypes: ['texto', 'documentos', 'código'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'Política de retenção e treino pouco detalhada para o plano gratuito.',
    baseRisk: 54,
    notes: 'Alternativa europeia aos grandes chats; pouco conhecida das equipes de segurança.',
  },
  {
    id: 'meta-ai',
    name: 'Meta AI',
    vendor: 'Meta',
    category: 'chat',
    domains: ['meta.ai'],
    desktopProcesses: [],
    dataTypes: ['texto', 'imagem'],
    trainsOnFreeTier: 'sim',
    retentionNote:
      'Interações podem ser usadas para melhorar os produtos da Meta, salvo opção de exclusão.',
    baseRisk: 63,
    notes: 'Chega pelo WhatsApp, Instagram e Facebook: o uso no trabalho quase nunca passa pela TI.',
  },
  {
    id: 'poe',
    name: 'Poe',
    vendor: 'Quora',
    category: 'chat',
    domains: ['poe.com'],
    desktopProcesses: [],
    dataTypes: ['texto'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'Agrega modelos de terceiros; o dado passa pela Quora e pelo provedor do modelo.',
    baseRisk: 58,
    notes: 'Um intermediário a mais no caminho do dado: a empresa não sabe nem qual modelo recebeu o texto.',
  },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    vendor: 'GitHub / Microsoft',
    category: 'codigo',
    domains: [],
    desktopProcesses: ['copilot'],
    dataTypes: ['código'],
    trainsOnFreeTier: 'nao',
    retentionNote:
      'A GitHub declara não treinar modelos com o código de repositórios privados nem com sugestões no plano Business.',
    baseRisk: 42,
    notes:
      'O risco é o código proprietário sair do repositório para o editor do funcionário. Em conta corporativa, risco controlado. O Copilot não tem domínio próprio no histórico — é detectado pelo processo desktop e pelo uso do editor; visita ao github.com sozinha NÃO conta como uso do Copilot.',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    vendor: 'Anysphere',
    category: 'codigo',
    domains: ['cursor.com'],
    desktopProcesses: ['cursor'],
    dataTypes: ['código'],
    trainsOnFreeTier: 'nao',
    retentionNote:
      'Declara não treinar com código de planos pagos e reter o código apenas para a inferência.',
    baseRisk: 46,
    notes:
      'Editor com IA Aplicada que indexa o repositório inteiro. O índice do código vive fora da máquina.',
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    vendor: 'Codeium',
    category: 'codigo',
    domains: ['windsurf.com', 'codeium.com'],
    desktopProcesses: ['windsurf'],
    dataTypes: ['código'],
    trainsOnFreeTier: 'nao',
    retentionNote: 'Declara não treinar com código do usuário em planos pagos.',
    baseRisk: 47,
    notes: 'Mesmo padrão do Cursor: o código sai da máquina para um serviço de terceiros.',
  },
  {
    id: 'tabnine',
    name: 'Tabnine',
    vendor: 'Tabnine',
    category: 'codigo',
    domains: ['tabnine.com'],
    desktopProcesses: ['tabnine'],
    dataTypes: ['código'],
    trainsOnFreeTier: 'nao',
    retentionNote: 'Oferece modo com modelo local e declara não treinar com o código do usuário.',
    baseRisk: 40,
    notes: 'Uma das opções com menor exposição de código, quando configurado para uso local.',
  },
  {
    id: 'midjourney',
    name: 'Midjourney',
    vendor: 'Midjourney',
    category: 'imagem',
    domains: ['midjourney.com'],
    desktopProcesses: [],
    dataTypes: ['texto', 'imagem'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote:
      'Imagens geradas em planos básicos são públicas por padrão; o prompt pode conter marca e material interno.',
    baseRisk: 52,
    notes: 'O prompt vira imagem pública. Material de campanha e marca interna vazam sem que ninguém perceba.',
  },
  {
    id: 'leonardo',
    name: 'Leonardo.AI',
    vendor: 'Leonardo.AI',
    category: 'imagem',
    domains: ['leonardo.ai'],
    desktopProcesses: [],
    dataTypes: ['texto', 'imagem'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'Imagens geradas no plano gratuito podem ser públicas.',
    baseRisk: 50,
    notes: 'Geração de imagem para marketing: prompts com briefings internos e identidade visual.',
  },
  {
    id: 'ideogram',
    name: 'Ideogram',
    vendor: 'Ideogram',
    category: 'imagem',
    domains: ['ideogram.ai'],
    desktopProcesses: [],
    dataTypes: ['texto', 'imagem'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'Gerações do plano gratuito são públicas por padrão.',
    baseRisk: 50,
    notes: 'Muito usado para peças com texto; o briefing da peça vai junto com o prompt.',
  },
  {
    id: 'firefly',
    name: 'Adobe Firefly',
    vendor: 'Adobe',
    category: 'imagem',
    domains: ['firefly.adobe.com', 'adobe.com'],
    desktopProcesses: [],
    dataTypes: ['texto', 'imagem'],
    trainsOnFreeTier: 'nao',
    retentionNote:
      'A Adobe declara não treinar com conteúdo do usuário do Firefly em planos pagos.',
    baseRisk: 40,
    notes: 'Dentro do ecossistema Adobe, com controles corporativos disponíveis.',
  },
  {
    id: 'runway',
    name: 'Runway',
    vendor: 'Runway',
    category: 'video',
    domains: ['runwayml.com'],
    desktopProcesses: [],
    dataTypes: ['texto', 'imagem', 'vídeo'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'O conteúdo enviado pode ser usado para melhorar o serviço no plano gratuito.',
    baseRisk: 56,
    notes: 'Vídeo gerado a partir de material da empresa: o material de origem é enviado para fora.',
  },
  {
    id: 'gamma',
    name: 'Gamma',
    vendor: 'Gamma',
    category: 'produtividade',
    domains: ['gamma.app'],
    desktopProcesses: [],
    dataTypes: ['texto', 'documentos'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'Apresentações geradas no plano gratuito são públicas por padrão.',
    baseRisk: 53,
    notes: 'Apresentações com dados internos viram links públicos com um clique.',
  },
  {
    id: 'notion-ai',
    name: 'Notion AI',
    vendor: 'Notion',
    category: 'produtividade',
    domains: ['notion.so', 'notion.com'],
    desktopProcesses: ['notion'],
    dataTypes: ['texto', 'documentos'],
    trainsOnFreeTier: 'nao',
    retentionNote:
      'A Notion declara não treinar modelos com os dados do workspace em planos pagos.',
    baseRisk: 44,
    notes: 'A IA lê o workspace inteiro para responder: o dado já está na nuvem, mas o uso de IA Aplicada é novo.',
  },
  {
    id: 'grammarly',
    name: 'Grammarly',
    vendor: 'Grammarly',
    category: 'escrita',
    domains: ['grammarly.com', 'app.grammarly.com'],
    desktopProcesses: ['grammarly'],
    dataTypes: ['texto', 'documentos', 'e-mail'],
    trainsOnFreeTier: 'sim',
    retentionNote:
      'O texto digitado passa pelos servidores da Grammarly; no plano gratuito, pode ser usado para melhorar o produto.',
    baseRisk: 57,
    notes:
      'Correção de texto em tudo que o funcionário digita — e-mail, contrato, proposta — tudo passa por um terceiro.',
  },
  {
    id: 'jasper',
    name: 'Jasper',
    vendor: 'Jasper',
    category: 'escrita',
    domains: ['jasper.ai'],
    desktopProcesses: [],
    dataTypes: ['texto', 'documentos'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'Política de treino pouco detalhada para o plano gratuito.',
    baseRisk: 52,
    notes: 'Escrita de marketing com briefing interno: o posicionamento da empresa vai para fora.',
  },
  {
    id: 'otter',
    name: 'Otter.ai',
    vendor: 'Otter.ai',
    category: 'reuniao',
    domains: ['otter.ai'],
    desktopProcesses: [],
    dataTypes: ['áudio', 'texto'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote:
      'Transcreve reuniões e armazena o áudio e a transcrição; no plano gratuito, o conteúdo pode ser usado para melhorar o serviço.',
    baseRisk: 71,
    notes:
      'Reunião gravada e transcrita por terceiro: decisão, salário, estratégia e dado de cliente em áudio externo.',
  },
  {
    id: 'fireflies',
    name: 'Fireflies.ai',
    vendor: 'Fireflies.ai',
    category: 'reuniao',
    domains: ['fireflies.ai'],
    desktopProcesses: [],
    dataTypes: ['áudio', 'texto'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'Grava e transcreve reuniões; retenção e treino variam por plano.',
    baseRisk: 70,
    notes: 'Um participante invisível em toda reunião: o bot entra, grava e leva o áudio embora.',
  },
  {
    id: 'descript',
    name: 'Descript',
    vendor: 'Descript',
    category: 'audio',
    domains: ['descript.com'],
    desktopProcesses: ['descript'],
    dataTypes: ['áudio', 'vídeo'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'O áudio enviado é processado na nuvem; o plano gratuito tem retenção ampla.',
    baseRisk: 55,
    notes: 'Edição de áudio e vídeo com IA: entrevistas e material interno processados fora.',
  },
  {
    id: 'chatpdf',
    name: 'ChatPDF',
    vendor: 'ChatPDF',
    category: 'dados',
    domains: ['chatpdf.com'],
    desktopProcesses: [],
    dataTypes: ['documentos'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote:
      'O PDF enviado fica armazenado no serviço; a exclusão depende de ação do usuário.',
    baseRisk: 74,
    notes:
      'O caso clássico de Shadow AI: contrato, laudo ou planilha inteira enviada para um site que ninguém na empresa conhece.',
  },
  {
    id: 'humata',
    name: 'Humata',
    vendor: 'Humata',
    category: 'dados',
    domains: ['humata.ai'],
    desktopProcesses: [],
    dataTypes: ['documentos'],
    trainsOnFreeTier: 'desconhecido',
    retentionNote: 'Documentos enviados ficam no serviço; a política de retenção é pouco detalhada.',
    baseRisk: 72,
    notes: 'Perguntas sobre documentos: o documento inteiro é o preço da resposta.',
  },
  {
    id: 'canva-magic',
    name: 'Canva Magic Studio',
    vendor: 'Canva',
    category: 'imagem',
    domains: ['canva.com'],
    desktopProcesses: ['canva'],
    dataTypes: ['texto', 'imagem'],
    trainsOnFreeTier: 'nao',
    retentionNote:
      'A Canva declara não treinar com conteúdo privado do usuário em planos pagos.',
    baseRisk: 38,
    notes: 'Muito usado por marketing; o risco é baixo quando a conta é corporativa.',
  },
  {
    id: 'ollama',
    name: 'Ollama',
    vendor: 'Ollama',
    category: 'chat',
    domains: [],
    desktopProcesses: ['ollama'],
    dataTypes: ['texto', 'código'],
    trainsOnFreeTier: 'nao',
    retentionNote: 'Modelo local: o dado não sai da máquina por desenho.',
    baseRisk: 12,
    notes:
      'IA Aplicada local, o padrão-ouro de privacidade. O radar a mostra como referência do que é seguro.',
  },
  {
    id: 'lm-studio',
    name: 'LM Studio',
    vendor: 'LM Studio',
    category: 'chat',
    domains: ['lmstudio.ai'],
    desktopProcesses: ['lm studio', 'lm-studio'],
    dataTypes: ['texto', 'código'],
    trainsOnFreeTier: 'nao',
    retentionNote: 'Modelo local: o dado não sai da máquina por desenho.',
    baseRisk: 12,
    notes: 'IA Aplicada local. Se aparecer no radar, é bom sinal — mas confirma que é a versão local.',
  },
];

export const CATALOG_BY_ID = new Map(CATALOG.map((t) => [t.id, t]));

const DOMAIN_INDEX = new Map<string, CatalogTool>();
for (const tool of CATALOG) {
  for (const domain of tool.domains) {
    DOMAIN_INDEX.set(domain.toLowerCase(), tool);
  }
}

/** Normaliza um host para comparação: minúsculas, sem porta, sem `www.`. */
export function normalizeHost(host: string): string {
  let h = host.trim().toLowerCase();
  h = h.replace(/:\d+$/, '');
  if (h.startsWith('www.')) h = h.slice(4);
  return h;
}

/**
 * Encontra a ferramenta do catálogo para um host.
 * Casa o host exato ou qualquer subdomínio (ex.: `app.grammarly.com` → Grammarly).
 * Retorna `undefined` quando o host não é uma ferramenta de IA Aplicada conhecida.
 */
export function findToolByHost(host: string): CatalogTool | undefined {
  const normalized = normalizeHost(host);
  if (!normalized || normalized === 'localhost') return undefined;
  let current: string | undefined = normalized;
  while (current) {
    const tool = DOMAIN_INDEX.get(current);
    if (tool) return tool;
    const dot = current.indexOf('.');
    if (dot === -1) return undefined;
    current = current.slice(dot + 1);
  }
  return undefined;
}

/** Encontra ferramentas de IA Aplicada pelo nome do processo em execução. */
export function findToolsByProcessName(processName: string): CatalogTool[] {
  const name = processName.trim().toLowerCase();
  if (!name) return [];
  const found: CatalogTool[] = [];
  for (const tool of CATALOG) {
    for (const proc of tool.desktopProcesses) {
      if (name.includes(proc)) {
        found.push(tool);
        break;
      }
    }
  }
  return found;
}
