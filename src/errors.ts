// Erros da API: mensagem genérica para o usuário + ID de referência.
// O detalhe técnico vai só para o log do servidor — nunca para a resposta
// (baseline A8: erro sem vazar informação).

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    /** Mensagem segura, sem detalhe interno, que pode ir para o usuário. */
    public readonly userMessage: string,
    /** Código estável para o painel decidir o que mostrar. */
    public readonly code: string,
  ) {
    super(userMessage);
    this.name = 'ApiError';
  }
}

export function badRequest(message: string, code = 'ENTRADA_INVALIDA'): ApiError {
  return new ApiError(400, message, code);
}

export function notFound(message = 'Recurso não encontrado.'): ApiError {
  return new ApiError(404, message, 'NAO_ENCONTRADO');
}

export function unprocessable(message: string, code = 'NAO_PROCESSAVEL'): ApiError {
  return new ApiError(422, message, code);
}

export function internalError(): ApiError {
  return new ApiError(
    500,
    'Ocorreu um erro interno. Tente de novo; se persistir, verifique o log do servidor.',
    'ERRO_INTERNO',
  );
}
