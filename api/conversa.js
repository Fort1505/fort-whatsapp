'use strict';
// GET /api/conversa?c=<chave> → mensagens e rascunho de uma conversa.
const L = require('./_lib');
const D = require('./_dados');

module.exports = async function (req, res) {
  if (!L.painel(req, res, 'GET')) return;
  const k = String(L.consulta(req).c || '');
  if (!L.okChave(k)) return L.json(res, 400, { erro: 'conversa' });
  try {
    const c = await D.conversa(k);
    if (!c) return L.json(res, 404, { erro: 'conversa' });
    L.json(res, 200, { c: k, tel: c.tel, nome: c.nome || '', msgs: c.msgs.slice(-200), rascunho: D.pendente(c) ? (c.rascunho || null) : null, pendente: D.pendente(c), janela: D.janelaAberta(c), ultimaCliente: c.ultimaCliente || 0 });
  } catch (e) { console.error('conversa', e.message); L.json(res, 500, { erro: 'ler' }); }
};
