'use strict';
/* WhatsApp Fort · dados no SharePoint (pasta SP_PASTA_WHATSAPP):
   - config.json            conexão com a Meta (token cifrado) e orientações para a IA
   - indice.json            uma linha por conversa, para a lista do painel
   - conversa-<chave>.json  mensagens e rascunho de uma conversa (a chave vem do número, sem mostrá-lo)
   Toda alteração passa por transacao(): lê com a versão, muda e grava só se ninguém gravou no meio; senão repete.
   Assim duas mensagens chegando ao mesmo tempo não apagam uma à outra. */
const MS = require('./_ms');
const L = require('./_lib');

const SEM_GRAVAR = Symbol('sem gravar');
const naoGravar = (valor) => ({ [SEM_GRAVAR]: true, valor });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX_MSGS = 400;

async function ler(nome) { return (await MS.lerComVersao(nome)).dados; }
// fn(dados) muda o objeto e devolve o resultado; pode rodar mais de uma vez. Para não gravar, devolve naoGravar(resultado).
async function transacao(nome, fn) {
  for (let i = 0; i < 6; i++) {
    const { dados, versao } = await MS.lerComVersao(nome);
    const d = dados || {}, r = await fn(d);
    if (r && r[SEM_GRAVAR]) return r.valor;
    d.atualizado = new Date().toISOString();
    if (await MS.gravarSe(nome, JSON.stringify(d), versao)) return r;
    await espera(40 + Math.random() * 120 * (i + 1));
  }
  throw new Error(nome + ': muitas gravações ao mesmo tempo');
}

const arq = (chave) => 'conversa-' + chave + '.json';
const ultima = (c) => (c.msgs && c.msgs.length ? c.msgs[c.msgs.length - 1] : null);
// A conversa espera resposta quando a última mensagem é do cliente e ninguém a marcou como resolvida.
function pendente(c) { const u = ultima(c); return !!u && u.de === 'cliente' && c.resolvida !== u.id; }
// A Meta só aceita texto livre pela API até 24 horas depois da última mensagem do cliente.
const JANELA = 24 * 36e5;
const janelaAberta = (c, agora) => !!c.ultimaCliente && (agora || Date.now()) - c.ultimaCliente < JANELA;

function resumo(c) {
  const u = ultima(c);
  return { tel: c.tel, nome: c.nome || '', previa: u ? String(u.texto || '').slice(0, 90) : '', t: u ? u.t : 0, de: u ? u.de : '',
    rev: c.rev || 0, pendente: pendente(c), rascunho: !!(c.rascunho && c.rascunho.texto && pendente(c)), ultimaCliente: c.ultimaCliente || 0 };
}
async function conversa(chave) { return ler(arq(chave)); }
// Muda a conversa do número e atualiza a linha dela no índice. fn(c) pode devolver naoGravar().
async function mudarConversa(tel, fn) {
  const t = L.normTel(tel), k = L.chave(t);
  let mudou = false;
  const c = await transacao(arq(k), async (c) => {
    if (!c.tel) { c.tel = t; c.msgs = []; }
    const r = await fn(c);
    if (r && r[SEM_GRAVAR]) return naoGravar(c);
    if (c.msgs.length > MAX_MSGS) c.msgs = c.msgs.slice(-MAX_MSGS);
    c.rev = (c.rev || 0) + 1; mudou = true; return c;
  });
  // Gravações simultâneas da mesma conversa podem chegar ao índice fora de ordem: vale a de revisão mais alta.
  if (mudou) await transacao('indice.json', (ix) => { ix.conversas = ix.conversas || {}; const a = ix.conversas[k]; if (a && (a.rev || 0) >= c.rev) return naoGravar(); ix.conversas[k] = resumo(c); });
  return c;
}
async function indice() { const ix = await ler('indice.json'); return (ix && ix.conversas) || {}; }
async function config() { return (await ler('config.json')) || {}; }
const mudarConfig = (fn) => transacao('config.json', fn);

module.exports = { transacao, naoGravar, conversa, mudarConversa, indice, config, mudarConfig, pendente, janelaAberta, ultima, resumo };
