{
const C = window.SITE_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = n => n.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const norm = s => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const num = s => { s = String(s ?? '').replace(/[^\d,.-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isNaN(n) ? 0 : n; };
const yes = s => ['sim','s','yes','true','1','x','verdadeiro'].includes(norm(s));
const lista = s => String(s ?? '').split(/[;\n|]/).map(x => x.trim()).filter(Boolean);
const parseData = s => { let m = String(s).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return new Date(+m[3], m[2]-1, +m[1]); m = String(s).match(/(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], m[2]-1, +m[3]) : null; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const deIso = s => { const [y,m,d] = String(s).split('-').map(Number); return y ? new Date(y, m-1, d) : null; };
const br = d => d.toLocaleDateString('pt-BR');
const brCurto = d => d.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'});
const hoje = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const diaria = n => n === 1 ? '1 diária' : `${n} diárias`;

function parseCSV(t){
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++){
    const c = t[i];
    if (q){ if (c === '"'){ if (t[i+1] === '"'){ f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ','){ row.push(f); f = ''; }
    else if (c === '\n' || c === '\r'){ if (c === '\r' && t[i+1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length){ row.push(f); rows.push(row); }
  if (!rows.length) return [];
  const head = rows.shift().map(norm);
  return rows.filter(r => r.some(x => x.trim())).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

const ABAS = ['Opcoes','Eventos','Extras','Config','Textos'];
async function carregar(){
  const src = C.planilha || {};
  const aoVivo = ABAS.some(k => src[k]);
  const texto = async k => {
    if (!aoVivo) return (window.DADOS_EXEMPLO || {})[k] || '';
    if (!src[k]) return '';
    // Se colarem o link da página (pubhtml), troca pelo link do CSV.
    const url = src[k].replace('/pubhtml', '/pub').replace(/&output=\w+/, '') + '&output=csv';
    const r = await fetch(url, {cache:'no-store'});
    if (!r.ok) throw new Error(k);
    return r.text();
  };
  const [o, e, x, c, t] = (await Promise.all(ABAS.map(texto))).map(parseCSV);
  const cfg = Object.fromEntries(c.map(r => [norm(r.chave), r.valor]));
  const opcoes = o.filter(r => r.id && yes(r.ativo)).map(r => ({
    id: norm(r.id), nome: r.nome || r.id, descricao: r.descricao, comodidades: lista(r.comodidades), fotos: lista(r.fotos),
    diaria: num(r.diaria), inclusos: num(r.hospedes_inclusos) || num(r.maximo_hospedes) || 1, maximo: num(r.maximo_hospedes) || num(r.hospedes_inclusos) || 1
  })).filter(r => r.diaria > 0);
  if (!opcoes.length) throw new Error('sem opções');
  const eventos = e.map(r => ({opcao: norm(r.opcao), nome: r.evento || r.nome || 'Evento', inicio: parseData(r.inicio), fim: parseData(r.fim), diaria: num(r.diaria)}))
    .filter(r => r.inicio && r.fim && r.diaria > 0);
  const extras = x.filter(r => r.id && yes(r.ativo)).map(r => ({
    id: norm(r.id), nome: r.nome || r.id, preco: num(r.preco), porDiaria: !norm(r.cobranca).includes('estadia'), opcoes: String(r.opcoes || '').split(/[,;]/).map(norm).filter(Boolean)
  }));
  const textos = t.map(r => ({secao: norm(r.secao), titulo: r.titulo, texto: r.texto}));
  return {aoVivo, cfg, opcoes, eventos, extras, textos};
}

let D = null;
const KEY = 'al_carrinho_v1';
let cart = [];
try { cart = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(cart)) cart = []; } catch { cart = []; }
const salvar = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch {} };
let editando = null;

const cfgNum = (k, d) => { const v = D.cfg[k]; return v === undefined || v === '' ? d : num(v); };
const wppNumero = () => String((D && D.cfg.whatsapp) || C.whatsappReserva || '').replace(/\D/g, '');

function orcar(it, ignorarId){
  const op = D.opcoes.find(o => o.id === it.opcao);
  const erros = [];
  if (!op) return {erros: ['Essa opção não está disponível no momento.']};
  const a = deIso(it.entrada), b = deIso(it.saida);
  if (!a || !b) return {erros: ['Escolha as datas de entrada e saída.'], op};
  if (a < hoje()) erros.push('A data de entrada já passou.');
  const n = Math.round((b - a) / 864e5);
  if (n < 1) return {erros: [...erros, 'A saída precisa ser depois da entrada.'], op};
  const hosp = Math.max(1, Math.floor(num(it.hospedes)) || 1);
  if (hosp > op.maximo) erros.push(`${op.nome} comporta no máximo ${op.maximo} ${op.maximo === 1 ? 'pessoa' : 'pessoas'}.`);
  const noites = []; let fds = false;
  for (let i = 0; i < n; i++){
    const d = new Date(a.getFullYear(), a.getMonth(), a.getDate() + i);
    if (d.getDay() === 5 || d.getDay() === 6) fds = true;
    const ev = D.eventos.find(e => e.opcao === op.id && d >= e.inicio && d <= e.fim);
    noites.push({d, preco: ev ? ev.diaria : op.diaria, rot: ev ? ev.nome : 'Diária padrão'});
  }
  const minFds = cfgNum('minimo_fim_de_semana', 2), minSem = cfgNum('minimo_semana', 1);
  if (fds && n < minFds) erros.push(`Estadias com a noite de sexta ou sábado têm mínimo de ${diaria(minFds)}.`);
  else if (n < minSem) erros.push(`O mínimo é de ${diaria(minSem)}.`);
  const conflito = cart.find(c => c.id !== ignorarId && deIso(c.entrada) < b && a < deIso(c.saida));
  if (conflito) erros.push('Essas datas se sobrepõem a outra estadia do seu pedido. Quarto e casa toda são o mesmo apartamento.');
  const limite = cfgNum('limite_diarias_site', 30);
  if (n > limite) return {erros, op, n, hosp, negociar: true};
  const grupos = [];
  for (const x of noites){ const g = grupos.find(g => g.rot === x.rot && g.preco === x.preco); g ? g.q++ : grupos.push({rot: x.rot, preco: x.preco, q: 1}); }
  const linhas = grupos.map(g => ({rot: `${g.rot}: ${diaria(g.q)} × ${brl(g.preco)}`, v: g.q * g.preco}));
  const valorDiarias = linhas.reduce((s, l) => s + l.v, 0);
  const extras = [];
  for (const id of it.extras || []){
    const ex = D.extras.find(e => e.id === id);
    if (ex && (!ex.opcoes.length || ex.opcoes.includes(op.id))) extras.push({rot: ex.nome, v: ex.preco * (ex.porDiaria ? n : 1)});
  }
  const acima = Math.max(0, hosp - op.inclusos);
  const taxa = cfgNum('taxa_pessoa_extra', 0);
  if (acima && taxa){
    const porDiaria = !norm(D.cfg.taxa_pessoa_extra_cobranca).includes('estadia');
    extras.push({rot: `Pessoa extra (${acima})`, v: acima * taxa * (porDiaria ? n : 1)});
  }
  const total = valorDiarias + extras.reduce((s, l) => s + l.v, 0);
  return {erros, op, n, hosp, linhas, valorDiarias, eventos: grupos.filter(g => g.rot !== 'Diária padrão').map(g => g.rot), extras, total};
}

function htmlOrc(q){
  if (q.negociar) return `<p>${diaria(q.n)}. Para estadias longas, o valor e o sinal são combinados pelo WhatsApp.</p>`;
  return q.linhas.map(l => `<div class="linha"><span>${esc(l.rot)}</span><span>${brl(l.v)}</span></div>`).join('')
    + q.extras.map(l => `<div class="linha"><span>${esc(l.rot)}</span><span>${brl(l.v)}</span></div>`).join('')
    + `<div class="linha tot"><span>Total (${diaria(q.n)})</span><span>${brl(q.total)}</span></div>`;
}

/* ---------- formulário ---------- */
const form = $('#form'), fOp = $('#f-opcao'), fEnt = $('#f-entrada'), fSai = $('#f-saida'), fHosp = $('#f-hospedes'), fEx = $('#f-extras');
const lerForm = () => ({opcao: fOp.value, entrada: fEnt.value, saida: fSai.value, hospedes: fHosp.value,
  extras: [...fEx.querySelectorAll('input:checked')].map(i => i.dataset.id)});

function montarExtras(){
  const op = fOp.value, marcados = new Set(lerForm().extras);
  const ex = D.extras.filter(e => !e.opcoes.length || e.opcoes.includes(op));
  fEx.innerHTML = ex.length ? '<legend>Extras</legend>' + ex.map(e => `<label class="check"><input type="checkbox" id="f-ex-${esc(e.id)}" data-id="${esc(e.id)}" ${marcados.has(e.id) ? 'checked' : ''}> ${esc(e.nome)} · ${brl(e.preco)} ${e.porDiaria ? 'por diária' : 'por estadia'}</label>`).join('') : '';
  const o = D.opcoes.find(o => o.id === op);
  if (o){ fHosp.max = o.maximo; if (num(fHosp.value) > o.maximo) fHosp.value = o.maximo; }
}

function atualizarResumo(){
  const it = lerForm();
  fEnt.min = iso(hoje());
  if (fEnt.value){ const m = deIso(fEnt.value); m.setDate(m.getDate() + 1); fSai.min = iso(m); }
  const box = $('#f-resumo');
  if (!it.entrada || !it.saida){ box.innerHTML = ''; $('#f-add').disabled = true; return; }
  const q = orcar(it, editando);
  box.innerHTML = q.erros.map(e => `<p class="erro">${esc(e)}</p>`).join('') + (q.erros.length || !q.n ? '' : htmlOrc(q));
  $('#f-add').disabled = q.erros.length > 0;
}

form.addEventListener('input', e => { if (e.target === fOp) montarExtras(); atualizarResumo(); });
form.addEventListener('change', e => { if (e.target === fOp) montarExtras(); atualizarResumo(); });
form.addEventListener('submit', e => {
  e.preventDefault();
  const it = lerForm(), q = orcar(it, editando);
  if (q.erros.length) return atualizarResumo();
  it.hospedes = q.hosp;
  if (editando){ const i = cart.findIndex(c => c.id === editando); it.id = editando; if (i >= 0) cart[i] = it; else cart.push(it); }
  else { it.id = Date.now().toString(36); cart.push(it); }
  editando = null; $('#f-cancel').hidden = true; $('#f-add').textContent = 'Adicionar ao pedido';
  fEnt.value = ''; fSai.value = ''; salvar(); atualizarResumo(); renderCart();
  $('#pedido').scrollIntoView();
});
$('#f-cancel').addEventListener('click', () => { editando = null; $('#f-cancel').hidden = true; $('#f-add').textContent = 'Adicionar ao pedido'; fEnt.value = ''; fSai.value = ''; atualizarResumo(); });

/* ---------- carrinho ---------- */
function mensagem(){
  const partes = ['Olá! Gostaria de solicitar esta reserva:', ''];
  let total = 0, negociar = false;
  cart.forEach((it, i) => {
    const q = orcar(it, it.id);
    if (!q.op || !q.n) return;
    partes.push(`${i+1}) ${q.op.nome}`, `   Entrada: ${br(deIso(it.entrada))} | Saída: ${br(deIso(it.saida))} (${diaria(q.n)})`, `   Hóspedes: ${q.hosp}`);
    if (q.negociar){ negociar = true; partes.push('   Estadia longa: valor a combinar'); }
    else {
      partes.push(`   Diárias: ${brl(q.valorDiarias)}${q.eventos.length ? ' (inclui ' + q.eventos.join(', ') + ')' : ''}`);
      q.extras.forEach(x => partes.push(`   ${x.rot}: ${brl(x.v)}`));
      total += q.total;
    }
    partes.push('');
  });
  partes.push(`Total estimado: ${brl(total)}${negociar ? ' + estadia longa a combinar' : ''}`, 'Aguardo a confirmação de disponibilidade.');
  return partes.join('\n');
}

function renderCart(){
  const box = $('#cart-list');
  $('#cart-count').textContent = cart.length;
  if (!cart.length){
    box.innerHTML = '<p class="vazio">Seu pedido está vazio. Escolha a opção e as datas acima.</p>';
    $('#cart-total').textContent = brl(0); $('#cart-send').setAttribute('aria-disabled', 'true'); return;
  }
  let total = 0, problemas = false;
  box.innerHTML = cart.map(it => {
    const q = orcar(it, it.id);
    if (q.erros.length) problemas = true;
    if (!q.negociar && q.total) total += q.total;
    const nome = q.op ? q.op.nome : 'Opção indisponível';
    const datas = it.entrada && it.saida ? `${br(deIso(it.entrada))} a ${br(deIso(it.saida))} · ${diaria(q.n || 0)} · ${q.hosp || it.hospedes} ${(q.hosp || 1) === 1 ? 'hóspede' : 'hóspedes'}` : '';
    const extras = q.extras && q.extras.length ? `<div class="meta">${q.extras.map(x => esc(x.rot) + ' ' + brl(x.v)).join(' · ')}</div>` : '';
    return `<div class="item"><div><h3>${esc(nome)}</h3><div class="meta">${esc(datas)}</div>${extras}${q.erros.map(e => `<p class="erro">${esc(e)}</p>`).join('')}</div>
      <div class="v">${q.negociar ? 'A combinar' : q.total ? brl(q.total) : ''}</div>
      <div class="bts"><button type="button" data-ed="${esc(it.id)}">Editar</button><button type="button" data-rm="${esc(it.id)}">Remover</button></div></div>`;
  }).join('');
  $('#cart-total').textContent = brl(total);
  const send = $('#cart-send');
  send.href = `https://wa.me/${wppNumero()}?text=${encodeURIComponent(mensagem())}`;
  send.setAttribute('aria-disabled', problemas ? 'true' : 'false');
}

$('#cart-list').addEventListener('click', e => {
  const rm = e.target.dataset.rm, ed = e.target.dataset.ed;
  if (rm){ cart = cart.filter(c => c.id !== rm); salvar(); renderCart(); atualizarResumo(); }
  if (ed){
    const it = cart.find(c => c.id === ed); if (!it) return;
    editando = ed; fOp.value = it.opcao; montarExtras();
    fEnt.value = it.entrada; fSai.value = it.saida; fHosp.value = it.hospedes;
    fEx.querySelectorAll('input').forEach(i => i.checked = (it.extras || []).includes(i.dataset.id));
    $('#f-cancel').hidden = false; $('#f-add').textContent = 'Salvar alterações';
    atualizarResumo(); $('#reservar').scrollIntoView();
  }
});

/* ---------- conteúdo ---------- */
const FOTO = {
  quarto: `<svg class="foto" viewBox="0 0 320 200" role="img" aria-label="Ilustração do quarto"><rect width="320" height="200" fill="#F4EBDD"/><rect x="200" y="30" width="80" height="60" fill="#2A9D8F"/><path d="M200 70h80" stroke="#F4EBDD" stroke-width="4"/><rect x="50" y="90" width="170" height="70" rx="6" fill="#0E4D5C"/><rect x="50" y="70" width="40" height="90" rx="6" fill="#0E4D5C"/><rect x="95" y="84" width="40" height="18" rx="8" fill="#fff"/><rect x="140" y="84" width="40" height="18" rx="8" fill="#fff"/><rect x="95" y="104" width="125" height="30" fill="#E76F51"/><text x="160" y="190" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#0E4D5C">Foto em breve</text></svg>`,
  casa: `<svg class="foto" viewBox="0 0 320 200" role="img" aria-label="Ilustração da sala com rede e sofá"><rect width="320" height="200" fill="#F4EBDD"/><path d="M30 40 Q110 120 190 40" fill="none" stroke="#E76F51" stroke-width="14" stroke-linecap="round"/><path d="M30 40v-20M190 40v-20" stroke="#0E4D5C" stroke-width="4"/><rect x="150" y="110" width="140" height="50" rx="10" fill="#0E4D5C"/><rect x="150" y="95" width="140" height="25" rx="10" fill="#2A9D8F"/><rect x="230" y="30" width="60" height="50" fill="#2A9D8F"/><text x="160" y="190" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#0E4D5C">Foto em breve</text></svg>`
};

function renderConteudo(){
  const c = D.cfg;
  if (c.nome_negocio){ $('#nome-negocio').textContent = c.nome_negocio; $('#nome-rodape').textContent = c.nome_negocio; }
  if (c.titulo) $('#titulo').textContent = c.titulo;
  if (c.subtitulo) $('#subtitulo').textContent = c.subtitulo;
  const fatos = [c.checkin && `Check-in a partir das ${c.checkin}`, c.checkout && `Check-out até ${c.checkout}`, ...lista(c.destaques)].filter(Boolean);
  $('#fatos').innerHTML = fatos.map(f => `<li>${esc(f)}</li>`).join('');
  $('#horarios').textContent = [c.checkin && `Check-in a partir das ${c.checkin}.`, c.checkout && `Check-out até ${c.checkout}.`, 'A saída não conta como diária.'].filter(Boolean).join(' ');
  const n = wppNumero();
  // Localização (opcional): só aparece se a aba Config tiver mapa_link.
  if (c.mapa_link){
    const loc = $('#localizacao'); loc.hidden = false;
    loc.innerHTML = `${esc(c.localizacao || 'Como chegar')} · <a href="${esc(c.mapa_link)}" target="_blank" rel="noopener">Ver no Google Maps</a>`;
  }
  if (n){ $('#contato-wpp').href = `https://wa.me/${n}`; $('#contato-wpp').textContent = n.length === 13 ? `(${n.slice(2,4)}) ${n.slice(4,9)}-${n.slice(9)}` : n; }

  $('#lista-opcoes').innerHTML = D.opcoes.map(o => {
    const foto = o.fotos[0] ? `<img class="foto" src="${esc(o.fotos[0])}" alt="${esc(o.nome)}" loading="lazy">` : (FOTO[o.id] || FOTO.quarto);
    return `<article class="card">${foto}<div class="corpo"><h3>${esc(o.nome)}</h3>
      <p class="cap">Até ${o.maximo} ${o.maximo === 1 ? 'pessoa' : 'pessoas'}</p><p>${esc(o.descricao)}</p>
      <ul>${o.comodidades.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="preco">${brl(o.diaria)} <small>por diária, fora de datas especiais</small></p>
      <a class="btn" href="#reservar" data-escolher="${esc(o.id)}">Reservar ${esc(o.nome.toLowerCase())}</a></div></article>`;
  }).join('');

  fOp.innerHTML = D.opcoes.map(o => `<option value="${esc(o.id)}">${esc(o.nome)} · até ${o.maximo} pessoas</option>`).join('');
  montarExtras();

  const futuros = D.eventos.filter(e => e.fim >= hoje()).sort((a, b) => a.inicio - b.inicio);
  const grupos = [];
  for (const e of futuros){
    const k = e.nome + iso(e.inicio) + iso(e.fim);
    let g = grupos.find(g => g.k === k); if (!g) grupos.push(g = {k, e, p: []});
    const op = D.opcoes.find(o => o.id === e.opcao); if (op) g.p.push(`<span>${esc(op.nome)} <b>${brl(e.diaria)}</b></span>`);
  }
  $('#eventos').innerHTML = grupos.length ? grupos.map(g => {
    const ultima = g.e.fim, saida = new Date(ultima.getFullYear(), ultima.getMonth(), ultima.getDate() + 1);
    return `<div class="ev"><b>${esc(g.e.nome)}</b> <span class="d">noites de ${brCurto(g.e.inicio)} a ${brCurto(ultima)} (saída ${brCurto(saida)})</span><div class="p">${g.p.join('')}</div></div>`;
  }).join('') : '<p class="sub">Nenhuma data especial cadastrada agora.</p>';

  const sec = s => D.textos.filter(t => t.secao === s);
  const taxa = num(c.taxa_pessoa_extra);
  $('#lista-regras').innerHTML = sec('regras').map(t => {
    let tx = t.texto;
    if (taxa && norm(t.titulo).includes('extra')) tx += ` Valor: ${brl(taxa)} por pessoa${norm(c.taxa_pessoa_extra_cobranca).includes('estadia') ? '.' : ', por diária.'}`;
    return `<div class="regra"><b>${esc(t.titulo)}</b><p>${esc(tx)}</p></div>`;
  }).join('');
  const par = s => sec(s).map(t => `<p><b>${esc(t.titulo)}.</b> ${esc(t.texto)}</p>`).join('');
  $('#lista-quarto').innerHTML = par('quarto');
  $('#lista-cancelamento').innerHTML = par('cancelamento');
  $('#lista-faq').innerHTML = sec('faq').map(t => `<details><summary>${esc(t.titulo)}</summary><p>${esc(t.texto)}</p></details>`).join('');

  if (!D.aoVivo){
    const aviso = document.createElement('p'); aviso.className = 'nota';
    aviso.textContent = 'Preços e datas de exemplo, enquanto a planilha não está ligada.';
    $('#reservar .lado').append(aviso);
  }
}

document.addEventListener('click', e => {x
  const id = e.target.closest('[data-escolher]')?.dataset.escolher;
  if (id && D){ fOp.value = id; montarExtras(); atualizarResumo(); }
});

carregar().then(d => {
  D = d;
  cart = cart.filter(it => it && it.id && it.opcao);
  renderConteudo(); atualizarResumo(); renderCart();
}).catch(() => {
  const n = wppNumero();
  const av = $('#aviso'); av.hidden = false;
  av.innerHTML = `Não conseguimos carregar os preços agora. <a href="https://wa.me/${esc(n)}" target="_blank" rel="noopener">Fale com a gente pelo WhatsApp</a>.`;
  ['#reservar', '#pedido'].forEach(s => $(s).hidden = true);
  $('#lista-opcoes').innerHTML = '<p class="vazio">As opções e os preços voltam em instantes.</p>';
});
}
