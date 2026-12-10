'use strict';
// GET  /api/config → o que está configurado (sem mostrar nenhum segredo) e as orientações para a IA.
// POST /api/config { orientacoes } → grava as orientações.
const L = require('./_lib');
const D = require('./_dados');
const MS = require('./_ms');
const WA = require('./_wa');
const IA = require('./_ia');

module.exports = async function (req, res) {
  const email = L.painel(req, res, req.method === 'POST' ? 'POST' : 'GET');
  if (!email) return;
  const e = process.env;
  try {
    if (req.method === 'POST') {
      const b = await L.lerCorpo(req, 20000), o = String(b.orientacoes || '').slice(0, 6000);
      await D.mudarConfig((c) => { c.orientacoes = o; c.orientacoesPor = email; c.orientacoesEm = new Date().toISOString(); });
      return L.json(res, 200, { ok: true });
    }
    const sp = MS.spPronto(), cfg = sp ? await D.config() : {}, cred = sp ? await WA.credenciais(cfg) : null;
    let numero = null;
    if (cred) { try { const s = await WA.situacao(cred); numero = { numero: s.display_phone_number || '', nome: s.verified_name || '', noApp: s.is_on_biz_app === true, plataforma: s.platform_type || '' }; } catch (er) { numero = { erro: String(er.message).slice(0, 160) }; } }
    L.json(res, 200, {
      orientacoes: cfg.orientacoes || '', sp, ms: !!MS.cfg(),
      ia: { pronta: IA.pronta(), modelo: IA.MODELO() },
      meta: { appId: !!e.WA_APP_ID, configId: !!e.WA_CONFIG_ID, segredo: !!e.WA_APP_SECRET, verificacao: String(e.WA_VERIFY_TOKEN || '').length >= 16, versao: WA.V() },
      wa: cred ? { conectado: true, origem: cred.origem, em: (cfg.wa && cfg.wa.em) || '', por: (cfg.wa && cfg.wa.por) || '', sinc: (cfg.wa && cfg.wa.sinc) || {}, numero } : { conectado: false }
    });
  } catch (er) { console.error('config', er.message); L.json(res, 500, { erro: 'config' }); }
};
