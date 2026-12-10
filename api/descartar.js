'use strict';
// POST /api/descartar { c } → marca a conversa como resolvida sem responder pelo painel (some da fila; o rascunho é apagado).
const L = require('./_lib');
const D = require('./_dados');

module.exports = async function (req, res) {
  if (!L.painel(req, res, 'POST')) return;
  try {
    const b = await L.lerCorpo(req, 2000), k = String(b.c || '');
    if (!L.okChave(k)) return L.json(res, 400, { erro: 'conversa' });
    const c = await D.conversa(k);
    if (!c) return L.json(res, 404, { erro: 'conversa' });
    await D.mudarConversa(c.tel, (c) => { const u = D.ultima(c); if (!u) return D.naoGravar(); c.resolvida = u.id; c.rascunho = null; });
    L.json(res, 200, { ok: true });
  } catch (e) { console.error('descartar', e.message); L.json(res, 500, { erro: 'gravar' }); }
};
