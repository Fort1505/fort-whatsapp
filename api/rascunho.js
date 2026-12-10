'use strict';
// POST /api/rascunho { c, pedido? } → pede à IA um novo rascunho (o pedido é um ajuste, como "mais curto").
const L = require('./_lib');
const D = require('./_dados');
const IA = require('./_ia');

module.exports = async function (req, res) {
  if (!L.painel(req, res, 'POST')) return;
  try {
    const b = await L.lerCorpo(req, 20000), k = String(b.c || '');
    if (!L.okChave(k)) return L.json(res, 400, { erro: 'conversa' });
    const c = await D.conversa(k);
    if (!c) return L.json(res, 404, { erro: 'conversa' });
    if (!D.pendente(c)) return L.json(res, 409, { erro: 'sem-pendencia' });
    const n = await IA.rascunhar(c.tel, String(b.pedido || '').slice(0, 500));
    L.json(res, 200, { rascunho: (n && n.rascunho) || null });
  } catch (e) { console.error('rascunho', e.message); L.json(res, 500, { erro: 'rascunho' }); }
};
