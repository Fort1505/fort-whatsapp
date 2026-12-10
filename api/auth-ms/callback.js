'use strict';
// Volta do login da Microsoft: confere o pedido, lê a identidade e abre a sessão do painel.
// Só entra quem está na lista (L.admins); os demais voltam com "sem acesso".
const L = require('../_lib');
const MS = require('../_ms');

module.exports = async function (req, res) {
  res.setHeader('Referrer-Policy', 'no-referrer');
  const q = L.consulta(req);
  const erro = (cod) => { L.addCookie(res, 'wa_msst', '', 0); L.ir(res, '/?erro=' + cod); };
  if (q.error) return erro('microsoft-cancelado');
  const c = MS.cfg();
  const n = L.cookies(req).wa_msst;
  let st = null;
  try { st = L.verificar(String(q.state || ''), 'msst'); } catch (e) { st = null; }
  if (!c || !st || !n || st.n !== n || !q.code) return erro('microsoft');
  let j;
  try { j = await MS.trocarCodigo(String(q.code)); } catch (e) { console.error('ms token', e.message); return erro('microsoft'); }
  const id = MS.identidade(j.id_token);
  if (!id.tid || String(id.tid).toLowerCase() !== c.tenant.toLowerCase()) return erro('acesso');
  const email = L.normEmail(id.preferred_username || id.email || id.upn || '');
  if (!L.ehAdmin(email)) { console.log('painel: acesso negado'); return erro('acesso'); }
  L.abrirAdmin(res, email);
  L.addCookie(res, 'wa_msst', '', 0);
  L.ir(res, '/');
};
