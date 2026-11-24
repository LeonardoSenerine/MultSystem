// Cria pedidos de retirada de exemplo no backend de TESTE, um em cada estado, para conferir o painel e a
// página do cliente sem precisar montar carrinho. Usado por `teste-local -Exemplos`.
// Uso: node scripts/pedidos-exemplo.mjs <url-do-backend> <token>

const [base, token] = process.argv.slice(2);
if (!base || !token) {
  console.error("Uso: node scripts/pedidos-exemplo.mjs <url-do-backend> <token>");
  process.exit(1);
}
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) {
  console.error("Por segurança, este script só cria pedidos num backend local (http://localhost...).");
  process.exit(1);
}

async function chamar(metodo, caminho, corpo) {
  const r = await fetch(`${base}/api${caminho}`, {
    method: metodo,
    headers: { "Content-Type": "application/json", "X-Site-Token": token },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${metodo} ${caminho}: ${r.status} ${json.error ?? ""}`);
  return json.data;
}

// ---------- Datas de retirada (calculadas aqui, no fuso de Brasília; feriados não entram) ----------
const hojeBR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()); // AAAA-MM-DD
const somar = (data, dias) => {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
};
const diaUtil = (data) => {
  const dia = new Date(`${data}T12:00:00Z`).getUTCDay();
  return dia >= 1 && dia <= 5;
};
/** Primeiro dia útil a partir de `inicio` (`passo` = +1 para frente, -1 para trás). */
const util = (inicio, passo) => {
  let d = inicio;
  while (!diaUtil(d)) d = somar(d, passo);
  return d;
};
const hojeOuProximo = util(hojeBR, 1); // hoje, se for dia útil
const proximoUtil = util(somar(hojeBR, 1), 1); // o "próximo dia útil" do formulário
const passado = util(somar(hojeBR, -1), -1); // o último dia útil antes de hoje (aparece como "atrasado")
const daqui = (n) => {
  let d = proximoUtil;
  for (let i = 0; i < n; i++) d = util(somar(d, 1), 1);
  return d;
};

// Telefones fictícios (padrão 11 9xxxx-0000) e produtos do catálogo, só para teste.
const exemplos = [
  {
    estados: [],
    aviso: "horario",
    retirada: { data: proximoUtil, tipo: "proximo-dia-util" },
    cliente: { nome: "Ana Souza", whatsapp: "(11) 98888-0001", email: "ana@exemplo.com" },
    itens: [{ codigo: "0014464", nome: "Mouse sem fio Logitech M170", quantidade: 2, preco: 59.9 }],
    observacao: "Passo na hora do almoço.",
  },
  {
    estados: [],
    aviso: "fim-de-semana",
    retirada: { data: daqui(2), tipo: "escolhido" },
    cliente: { nome: "Bruno Lima", whatsapp: "(11) 98888-0002" },
    itens: [
      { codigo: "0013318", nome: "Teclado USB ABNT2", quantidade: 1, preco: 49.9 },
      { codigo: "0014228", nome: "Cabo HDMI 2 metros", quantidade: 1, preco: 29.9 },
    ],
  },
  {
    estados: ["confirmado"],
    aviso: "fora-do-horario",
    retirada: { data: hojeOuProximo, tipo: "escolhido" }, // para hoje
    cliente: { nome: "Carla Mendes", whatsapp: "(11) 98888-0003" },
    itens: [{ codigo: "0014466", nome: "Roteador Wi-Fi TP-Link", quantidade: 1, preco: 189.9 }],
  },
  {
    estados: ["confirmado", "pronto"],
    aviso: "horario",
    retirada: { data: passado, tipo: "proximo-dia-util" }, // data que já passou: aparece "atrasado"
    cliente: { nome: "Diego Rocha", whatsapp: "(11) 98888-0004", email: "diego@exemplo.com" },
    itens: [{ codigo: "0014386", nome: "Nobreak 600VA", quantidade: 1, preco: 459 }],
  },
  {
    estados: ["confirmado", "pronto", "retirado"],
    aviso: "horario",
    retirada: { data: passado, tipo: "escolhido" },
    cliente: { nome: "Elisa Prado", whatsapp: "(11) 98888-0005" },
    itens: [{ codigo: "0013694", nome: "Pen drive 64GB", quantidade: 3, preco: 39.9 }],
  },
  {
    estados: ["cancelado"],
    motivo: "produto sem estoque",
    aviso: "horario",
    retirada: { data: daqui(3), tipo: "escolhido" },
    cliente: { nome: "Fábio Teixeira", whatsapp: "(11) 98888-0006" },
    itens: [{ codigo: "0014409", nome: "Webcam Full HD", quantidade: 1, preco: 229 }],
  },
  {
    // Confirmado com retirada no futuro: serve para testar "Pronto" (mensagem "marcada para ...").
    estados: ["confirmado"],
    aviso: "horario",
    retirada: { data: daqui(1), tipo: "escolhido" },
    cliente: { nome: "Gabriela Alves", whatsapp: "(11) 98888-0007" },
    itens: [{ codigo: "0014228", nome: "Cabo HDMI 2 metros", quantidade: 2, preco: 29.9 }],
  },
];

for (const ex of exemplos) {
  const pedido = await chamar("POST", "/pedidos", {
    cliente: ex.cliente,
    itens: ex.itens,
    aviso: ex.aviso,
    retirada: ex.retirada,
    ...(ex.observacao ? { observacao: ex.observacao } : {}),
  });
  let atual = pedido;
  for (const status of ex.estados) {
    atual = await chamar("PATCH", `/pedidos/${pedido.id}`, { status, ...(status === "cancelado" && ex.motivo ? { motivo: ex.motivo } : {}) });
  }
  console.log(`  ${atual.codigo}  ${atual.status.padEnd(11)} ${ex.cliente.nome}  ->  http://localhost:3000/pedido/${pedido.id}`);
}
console.log(`  ${exemplos.length} pedidos de exemplo criados.`);
