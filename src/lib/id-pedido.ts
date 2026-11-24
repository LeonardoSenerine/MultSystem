/** O id do link público de um pedido tem 32 caracteres hexadecimais; qualquer outra coisa nem chega ao backend. */
export const idValido = (id: string) => /^[0-9a-f]{32}$/.test(id);
