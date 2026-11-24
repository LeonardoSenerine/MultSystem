"use client";

import { useEffect } from "react";
import { registrarPedido } from "@/lib/meus-pedidos";

/**
 * Não mostra nada: ao abrir /pedido/[id], guarda o pedido na lista "Meus pedidos" deste aparelho. Assim quem abre o
 * link recebido no WhatsApp também passa a ver o pedido na lista.
 */
export function RegistrarPedido({ id, codigo, criadoEm }: { id: string; codigo: string; criadoEm: string }) {
  useEffect(() => {
    registrarPedido({ id, codigo, criadoEm });
  }, [id, codigo, criadoEm]);
  return null;
}
