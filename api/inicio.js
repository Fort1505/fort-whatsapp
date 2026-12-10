'use strict';
// GET / → painel. Com sessão, entra direto; sem sessão, mostra a entrada (Entrar com Microsoft).
const fs = require('fs');
const path = require('path');
const L = require('./_lib');
const MS = require('./_ms');
const WA = require('./_wa');

let PAG = null;
const pagina = () => PAG || (PAG = fs.readFileSync(path.join(process.cwd(), 'paginas', 'painel.html'), 'utf8'));

module.exports = function (req, res) {
  const email = L.admin(req), e = process.env;
  // Os ids do aplicativo e da configuração da Meta são públicos por natureza (vão para a tela de conexão); segredos nunca saem do servidor.
  const cfg = { email: email || null, ms: !!MS.cfg(), erro: String(L.consulta(req).erro || '').slice(0, 30) || undefined,
    meta: email ? { appId: (e.WA_APP_ID || '').trim(), configId: (e.WA_CONFIG_ID || '').trim(), versao: WA.V() } : undefined };
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(pagina().replace('/*%%API%%*/null', JSON.stringify(cfg).replace(/</g, '\\u003c')));
};
