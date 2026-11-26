/*
 * Limites de tentativa em memória (melhor esforço, no padrão de `deveEnviar` e de /api/retirada): contam
 * ocorrências por chave dentro de uma janela de tempo. Só servidor.
 * Os contadores ficam em `globalThis`, para as Server Actions e as rotas, que podem ser empacotadas em módulos
 * separados, enxergarem o mesmo contador.
 */

type Contadores = Map<string, number[]>;

const escopo = globalThis as unknown as { __limitesDoSite?: Map<string, Contadores> };

export type Limitador = {
  /** Já atingiu o máximo dentro da janela? */
  bloqueado: (chave: string) => boolean;
  /** Anota uma ocorrência (um erro, uma tentativa). */
  registrar: (chave: string) => void;
  /** Esquece as ocorrências da chave (depois de um acerto). */
  zerar: (chave: string) => void;
  /** Quantas ocorrências restam na janela. */
  total: (chave: string) => number;
};

export function criarLimitador(nome: string, janelaMs: number, maximo: number): Limitador {
  const todos: Map<string, Contadores> = (escopo.__limitesDoSite ??= new Map());
  let mapa = todos.get(nome);
  if (!mapa) {
    mapa = new Map();
    todos.set(nome, mapa);
  }
  const contadores = mapa;

  const recentes = (chave: string, agora: number) => {
    const lista = (contadores.get(chave) ?? []).filter((t) => agora - t < janelaMs);
    if (lista.length === 0) contadores.delete(chave);
    else contadores.set(chave, lista);
    return lista;
  };

  return {
    bloqueado: (chave) => recentes(chave, Date.now()).length >= maximo,
    registrar: (chave) => {
      const agora = Date.now();
      contadores.set(chave, [...recentes(chave, agora), agora]);
      // Não deixa o mapa crescer para sempre.
      if (contadores.size > 5000) for (const k of contadores.keys()) recentes(k, agora);
    },
    zerar: (chave) => void contadores.delete(chave),
    total: (chave) => recentes(chave, Date.now()).length,
  };
}

/** Pausa (a espera de 1 s a cada erro de login). */
export const esperar = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
