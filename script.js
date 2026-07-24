import { supabase } from './supabase.js';

let pedidos = [];
const STATUS_LABELS = ["", "Recebido", "Preparando", "Saiu para entrega", "Entregue"];
const STATUS_CLASSES = ["", "recebido", "preparando", "entrega", "entregue"];
let canalAtivo = null;
let PEDIDO_ID_ATUAL = null;

// AUXILIARES
function obterRotulo(s) { return STATUS_LABELS[s]; }
function obterClasse(s) { return STATUS_CLASSES[s]; }

function mostrarToast(msg) {
  const t = document.querySelector("#toast");
  if(!t) return;
  t.textContent = msg;
  t.classList.add("visivel");
  setTimeout(() => t.classList.remove("visivel"), 2500);
}

function definirIndicador(estado) {
  const ponto = document.querySelector("#ponto-ao-vivo");
  if(!ponto) return;
  const cores = { 'conectado': '#28C840', 'reconectando': '#F5A623', 'erro': '#FF3B30' };
  ponto.style.background = cores[estado];
}

// ==========================================
// DASHBOARD
// ==========================================
async function carregarPedidosDashboard() {
  const tbody = document.querySelector('#corpo-tabela');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan='5' style="text-align: center;">Carregando...</td></tr>`;

  try {
    const { data, error } = await supabase
      .from('pedidos')
      .select('*')
      .order('criado_em', { ascending: false });

    if (error) throw error;

    pedidos = data;
    renderizarTabela();
    atualizarMetricas();
  } catch (err) {
    console.error('Erro Supabase:', err);
    tbody.innerHTML = `<tr><td colspan='5' style='color:red; text-align: center;'>Erro ao carregar. Verifique sua conexão.</td></tr>`;
  }
}

function renderizarTabela() {
  const tbody = document.querySelector("#corpo-tabela");
  if(!tbody) return;
  tbody.innerHTML = "";
  
  pedidos.forEach(ped => {
    const tr = document.createElement("tr");
    const hora = new Date(ped.criado_em).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"});
    
    tr.innerHTML = `
      <td data-label="Nº">${ped.numero}</td>
      <td data-label="Cliente">${ped.cliente_nome}</td>
      <td data-label="Status"><span class="badge-status ${obterClasse(ped.status)}">${obterRotulo(ped.status)}</span></td>
      <td data-label="Atualizado">${hora}</td>
      <td data-label="Ações"><button class="btn-avancar" data-id="${ped.id}">Avançar →</button></td>
    `;
    tbody.appendChild(tr);
  });
  anexarListenersDashboard();
}

function atualizarMetricas() {
  const contar = (s) => pedidos.filter(p => p.status === s).length;
  const elRecebidos = document.querySelector("#total-recebidos");
  if(!elRecebidos) return;

  elRecebidos.textContent = contar(1);
  document.querySelector("#total-preparando").textContent = contar(2);
  document.querySelector("#total-entrega").textContent = contar(3);
  document.querySelector("#total-entregues").textContent = contar(4);
}

async function avancarStatus(pedidoId, novoStatus) {
  if (novoStatus > 4) return;

  const { error } = await supabase
    .from('pedidos')
    .update({ status: novoStatus })
    .eq('id', pedidoId);

  if (!error) {
    await inserirEvento(pedidoId, obterRotulo(novoStatus));
    await carregarPedidosDashboard();
    mostrarToast('✓ Status atualizado!');
  } else {
    console.error(error);
    mostrarToast('Erro ao atualizar status');
  }
}

async function inserirEvento(pedidoId, descricao) {
  await supabase
    .from('eventos_pedido')
    .insert({ pedido_id: pedidoId, descricao });
}

function anexarListenersDashboard() {
  document.querySelectorAll('.btn-avancar').forEach(btn => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = 'Atualizando...';

      const pedidoId = btn.dataset.id;
      const pedido = pedidos.find(p => p.id === pedidoId);

      if (pedido && pedido.status < 4) {
        await avancarStatus(pedidoId, pedido.status + 1);
      }

      btn.disabled = false;
    });
  });
}

// ==========================================
// CLIENTE (index.html)
// ==========================================
function renderizarPedidoCliente(data) {
  const area = document.querySelector("#area-pedido");
  if(!area) return;

  area.innerHTML = `
    <section class="card-pedido">
      <div class="info-pedido">
        <span class="label">Pedido</span>
        <span class="nome-cliente" id="numero-pedido">${data.numero}</span>
        <span class="nome-cliente" id="nome-cliente">${data.cliente_nome}</span>
      </div>
      <div class="status-atual">
        <span id="badge-status" class="badge-status ${obterClasse(data.status)}">${obterRotulo(data.status)}</span>
      </div>
    </section>

    <section class="progresso">
      <div class="etapas">
        <div class="etapa ativa"><div class="circulo">1</div><span>Recebido</span></div>
        <div class="linha"></div>
        <div class="etapa"><div class="circulo">2</div><span>Preparando</span></div>
        <div class="linha"></div>
        <div class="etapa"><div class="circulo">3</div><span>Saiu p/ entrega</span></div>
        <div class="linha"></div>
        <div class="etapa"><div class="circulo">4</div><span>Entregue</span></div>
      </div>
    </section>

    <section class="timeline">
      <h2>Histórico do pedido</h2>
      <ul id="lista-eventos"></ul>
    </section>
  `;
}

function atualizarBarra(status) {
  const etapas = document.querySelectorAll(".etapa");
  const linhas = document.querySelectorAll(".linha");
  if (etapas.length === 0) return;

  etapas.forEach(e => e.classList.remove("ativa"));
  linhas.forEach(l => l.classList.remove("ativa"));

  for (let i = 0; i < status; i++) {
    if(etapas[i]) etapas[i].classList.add("ativa");
    if (i < status - 1 && linhas[i]) {
      linhas[i].classList.add("ativa");
    }
  }

  const badge = document.querySelector("#badge-status");
  if (badge) {
    badge.textContent = obterRotulo(status);
    badge.className = "badge-status " + obterClasse(status);
  }
}

function renderizarTimeline(eventos) {
  const lista = document.querySelector("#lista-eventos");
  if (!lista) return;
  lista.innerHTML = "";
  eventos.forEach(ev => adicionarItemTimeline(ev.descricao, ev.criado_em, false));
}

function adicionarItemTimeline(descricao, criadoEm, prepend = true) {
  const lista = document.querySelector("#lista-eventos");
  if (!lista) return;
  
  const hora = new Date(criadoEm).toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"});
  const li = document.createElement("li");
  li.innerHTML = `
    <span class="hora">${hora}</span>
    <span class="descricao">${descricao}</span>
  `;
  
  if (prepend) {
    lista.prepend(li);
  } else {
    lista.appendChild(li);
  }
}

function assinarCanalRealtime(pedidoId) {
  if (canalAtivo) supabase.removeChannel(canalAtivo);

  canalAtivo = supabase
    .channel(`status-${pedidoId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'pedidos', filter: `id=eq.${pedidoId}` },
      (payload) => {
        const novoStatus = payload.new.status;
        atualizarBarra(novoStatus);
        mostrarToast("Status atualizado ao vivo! 🔔");
      }
    )
    .subscribe((status, err) => {
      if (status === 'SUBSCRIBED') definirIndicador('conectado');
      if (status === 'CHANNEL_ERROR') definirIndicador('erro');
      if (status === 'TIMED_OUT') definirIndicador('reconectando');
    });
}

function assinarCanalEventos(pedidoId) {
  supabase
    .channel(`eventos-${pedidoId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'eventos_pedido', filter: `pedido_id=eq.${pedidoId}` },
      (payload) => {
        adicionarItemTimeline(payload.new.descricao, payload.new.criado_em, true);
      }
    )
    .subscribe();
}

async function buscarPedido(numero) {
  const area = document.querySelector("#area-pedido");
  if(!area) return;

  area.innerHTML = `
    <div class="estado-vazio">
      <div class="spinner"></div>
      <p>Buscando pedido...</p>
    </div>
  `;

  try {
    const { data, error } = await supabase
      .from('pedidos')
      .select('*, eventos_pedido(*)')
      .eq('numero', numero)
      .order('criado_em', {referencedTable: 'eventos_pedido', ascending: true })
      .single();

    if (error || !data) {
      area.innerHTML = `
        <div class="estado-vazio">
          <span class="icone">🔍</span>
          <h3>Pedido não encontrado</h3>
          <p>Verifique o número <strong>${numero}</strong> e tente novamente.</p>
        </div>
      `;
      return;
    }

    PEDIDO_ID_ATUAL = data.id;
    renderizarPedidoCliente(data);
    atualizarBarra(data.status);
    renderizarTimeline(data.eventos_pedido);

    assinarCanalRealtime(data.id);
    assinarCanalEventos(data.id);
    
  } catch (err) {
    area.innerHTML = `
      <div class="estado-vazio erro">
        <span class="icone">⚠️</span>
        <h3>Erro de conexão</h3>
        <p>Verifique sua internet e tente novamente.</p>
      </div>
    `;
  }
}

// Listeners da Busca
const btnBuscar = document.querySelector("#btn-buscar");
const inputNumero = document.querySelector("#input-numero");

if (btnBuscar && inputNumero) {
  btnBuscar.addEventListener("click", async () => {
    const numero = inputNumero.value.trim();
    if (!numero) return;
    await buscarPedido(numero);
  });

  inputNumero.addEventListener("keydown", async (e) => {
    if (e.key === "Enter") await buscarPedido(e.target.value.trim());
  });
}

// INICIALIZAÇÃO
if (document.querySelector("#corpo-tabela")) {
  carregarPedidosDashboard();
}
