'use strict';
// GET /api/auth-ms/entrar → leva para o login da Microsoft (conta da Fort).
const crypto = require('crypto');
const L = require('../_lib');
const MS = require('../_ms');

module.exports = function (req, res) {
  if (!MS.cfg()) return L.ir(res, '/?erro=microsoft-config');
  // O pedido leva um número único, guardado também num cookie curto: a volta só vale se os dois baterem.
  const n = crypto.randomBytes(16).toString('base64url');
  let estado; try { estado = L.assinar({ t: 'msst', n, x: Date.now() + 10 * 60 * 1000 }); } catch (e) { return L.ir(res, '/?erro=microsoft-config'); }
  L.addCookie(res, 'wa_msst', n, 600);
  L.ir(res, MS.urlEntrar(estado, ''));
};
