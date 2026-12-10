'use strict';
/* POST /api/conectar
   { code, waba_id, phone_number_id? } → conclui a conexão por coexistência: troca o código por um token do negócio,
                                         liga os avisos da conta ao aplicativo e guarda o token cifrado no SharePoint.
   { acao: 'sincronizar', tipo }       → pede à Meta a sincronização de contatos ('contatos') ou do histórico ('historico').
   { acao: 'esquecer' }                → apaga o token guardado (o número continua conectado na Meta até ser desligado no app). */
const L = require('./_lib');
const D = require('./_dados');
const MS = require('./_ms');
const WA = require('./_wa');

module.exports = async function (req, res) {
  const email = L.painel(req, res, 'POST');
  if (!email) return;
  if (!MS.spPronto()) return L.json(res, 409, { erro: 'sem-sharepoint' });
  let b; try { b = await L.lerCorpo(req, 20000); } catch (e) { return L.json(res, 400, { erro: 'corpo' }); }
  try {
    if (b.acao === 'esquecer') { await D.mudarConfig((c) => { delete c.wa; }); return L.json(res, 200, { ok: true }); }
    if (b.acao === 'sincronizar') {
      const tipo = b.tipo === 'historico' ? 'history' : b.tipo === 'contatos' ? 'smb_app_state_sync' : '';
      const cred = await WA.credenciais();
      if (!tipo || !cred) return L.json(res, 400, { erro: 'pedido' });
      await WA.sincronizar(cred, tipo);
      await D.mudarConfig((c) => { if (c.wa) { c.wa.sinc = c.wa.sinc || {}; c.wa.sinc[b.tipo] = new Date().toISOString(); } });
      return L.json(res, 200, { ok: true });
    }
    const code = String(b.code || ''), waba = String(b.waba_id || '');
    if (!code || !/^\d{5,25}$/.test(waba)) return L.json(res, 400, { erro: 'pedido' });
    const token = await WA.trocarCodigo(code);
    let fone = /^\d{5,25}$/.test(String(b.phone_number_id || '')) ? String(b.phone_number_id) : '';
    if (!fone) {
      const ns = await WA.numeros(waba, token), n = ns.find((x) => x.is_on_biz_app) || (ns.length === 1 ? ns[0] : null);
      if (!n) return L.json(res, 409, { erro: 'numero', quantos: ns.length });
      fone = String(n.id);
    }
    await WA.assinarAvisos(waba, token);
    await D.mudarConfig((c) => { c.wa = { waba, fone, token: L.cifrar(token), em: new Date().toISOString(), por: email, sinc: {} }; });
    L.json(res, 200, { ok: true });
  } catch (e) { console.error('conectar', e.message); L.json(res, 502, { erro: 'meta', detalhe: String(e.message).slice(0, 200) }); }
};
