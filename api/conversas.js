'use strict';
// GET /api/conversas → lista das conversas (mais recentes primeiro) e o que está configurado.
const L = require('./_lib');
const D = require('./_dados');
const MS = require('./_ms');
const WA = require('./_wa');
const IA = require('./_ia');

module.exports = async function (req, res) {
  if (!L.painel(req, res, 'GET')) return;
  if (!MS.spPronto()) return L.json(res, 200, { conversas: [], estado: { sp: false, wa: false, ia: IA.pronta() } });
  try {
    const [ix, cfg] = await Promise.all([D.indice(), D.config()]);
    const agora = Date.now();
    const conversas = Object.keys(ix).map((k) => Object.assign({ c: k, janela: D.janelaAberta(ix[k], agora) }, ix[k])).sort((a, b) => b.t - a.t).slice(0, 300);
    L.json(res, 200, { conversas, agora, estado: { sp: true, wa: !!(await WA.credenciais(cfg)), ia: IA.pronta() } });
  } catch (e) { console.error('conversas', e.message); L.json(res, 500, { erro: 'ler' }); }
};
