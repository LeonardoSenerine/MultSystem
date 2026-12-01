/** Pausa (a espera de 1 s a cada erro de login). */
export const esperar = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
