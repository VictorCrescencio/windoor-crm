/**
 * Padroniza o formato de retorno de todas as funções de serviço:
 * { data, error }
 * - Nunca lança exceção para o componente React "fingir" sucesso.
 * - `error` é sempre uma string legível quando existe.
 */
export function ok(data) {
  return { data, error: null };
}

export function fail(error, context) {
  const message = error?.message || String(error) || 'Erro desconhecido';
  if (context) {
    console.error(`[${context}]`, error);
  } else {
    console.error(error);
  }
  return { data: null, error: message };
}

export async function wrap(promise, context) {
  try {
    const { data, error } = await promise;
    if (error) return fail(error, context);
    return ok(data);
  } catch (e) {
    return fail(e, context);
  }
}
