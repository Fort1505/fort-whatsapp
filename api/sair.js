'use strict';
// POST /api/sair → encerra a sessão do painel.
const L = require('./_lib');
module.exports = function (req, res) {
  if (req.method !== 'POST' || !L.mesmaOrigem(req)) return L.json(res, 405, { erro: 'metodo' });
  L.addCookie(res, 'wa_a', '', 0);
  L.json(res, 200, { ok: true });
};
