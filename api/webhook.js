'use strict';
/* Endereço de avisos da Meta (webhook).
   GET  → cadastro do endereço: devolve o desafio se o WA_VERIFY_TOKEN bater.
   POST → mensagens recebidas, mensagens enviadas pelo app do celular (coexistência) e situação das enviadas.
   Só aceita avisos com a assinatura da Meta (WA_APP_SECRET) e só do número conectado. */
const crypto = require('crypto');
const L = require('./_lib');
const D = require('./_dados');
const WA = require('./_wa');
const IA = require('./_ia');

let depois = null;
try { depois = require('@vercel/functions').waitUntil; } catch (e) { depois = null; }

const ORDEM = { enviada: 1, sent: 1, delivered: 2, read: 3, failed: 9 };
const NOME_ST = { sent: 'enviada', delivered: 'entregue', read: 'lida', failed: 'falhou' };

// Junta os avisos por conversa: { tel: { nome, msgs: [...], sts: [...] } }
function separar(corpo, fone) {
  const por = {};
  const de = (tel) => { const t = L.normTel(tel); return L.okTel(t) ? (por[t] = por[t] || { nome: '', msgs: [], sts: [] }) : null; };
  for (const en of (corpo && corpo.entry) || []) for (const ch of en.changes || []) {
    const v = ch.value || {};
    if (!v.metadata || String(v.metadata.phone_number_id) !== String(fone)) continue;
    if (ch.field === 'messages') {
      const nomes = {}; for (const c of v.contacts || []) nomes[L.normTel(c.wa_id)] = (c.profile && c.profile.name) || '';
      for (const m of v.messages || []) {
        if (!m.id || m.type === 'reaction' || m.type === 'system') continue;
        const g = de(m.from); if (!g) continue;
        g.nome = nomes[L.normTel(m.from)] || g.nome;
        g.msgs.push({ id: m.id, de: 'cliente', tipo: m.type, texto: WA.textoDe(m).slice(0, 4096), t: Number(m.timestamp) * 1000 || Date.now() });
      }
      for (const s of v.statuses || []) { const g = de(s.recipient_id); if (g && s.id && NOME_ST[s.status]) g.sts.push({ id: s.id, st: s.status }); }
    } else if (ch.field === 'smb_message_echoes') {
      for (const m of v.message_echoes || []) {
        if (!m.id) continue;
        const g = de(m.to); if (!g) continue;
        g.msgs.push({ id: m.id, de: 'fort', origem: 'app', tipo: m.type, texto: WA.textoDe(m).slice(0, 4096), t: Number(m.timestamp) * 1000 || Date.now(), status: 'enviada' });
      }
    }
    // Demais avisos (histórico, contatos, conta) não são guardados no piloto.
  }
  return por;
}

async function guardar(por) {
  const rascunhar = [];
  for (const tel of Object.keys(por)) {
    const g = por[tel]; let novaDoCliente = false;
    const c = await D.mudarConversa(tel, (c) => {
      let mudou = false; novaDoCliente = false;
      // As mensagens entram na ordem em que chegam (as do mesmo aviso, pela hora), sem reordenar as já guardadas.
      for (const m of g.msgs.slice().sort((a, b) => a.t - b.t)) {
        if (c.msgs.some((x) => x.id === m.id)) continue;
        c.msgs.push(m); mudou = true; c.rascunho = null;
        if (m.de === 'cliente') { novaDoCliente = true; c.ultimaCliente = Math.max(c.ultimaCliente || 0, m.t); }
      }
      if (g.nome && g.nome !== c.nome) { c.nome = g.nome; mudou = true; }
      for (const s of g.sts) { const m = c.msgs.find((x) => x.id === s.id); if (m && (ORDEM[s.st] || 0) > (ORDEM[m.statusMeta || 'enviada'] || 0)) { m.statusMeta = s.st; m.status = NOME_ST[s.st]; mudou = true; } }
      if (!mudou) return D.naoGravar();
    });
    if (novaDoCliente && D.pendente(c) && D.ultima(c).tipo === 'text') rascunhar.push(tel);
  }
  return rascunhar;
}

module.exports = async function (req, res) {
  if (req.method === 'GET') {
    const q = L.consulta(req), esperado = String(process.env.WA_VERIFY_TOKEN || ''), veio = String(q['hub.verify_token'] || '');
    const a = Buffer.from(veio), b = Buffer.from(esperado);
    const ok = esperado.length >= 16 && q['hub.mode'] === 'subscribe' && a.length === b.length && crypto.timingSafeEqual(a, b);
    res.statusCode = ok ? 200 : 403; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
    return res.end(ok ? String(q['hub.challenge'] || '') : 'recusado');
  }
  if (req.method !== 'POST') return L.json(res, 405, { erro: 'metodo' });
  let bruto;
  try { bruto = await L.lerBruto(req, 2 * 1024 * 1024); } catch (e) { return L.json(res, 413, { erro: 'grande' }); }
  if (!WA.assinaturaOk(bruto, req.headers['x-hub-signature-256'])) return L.json(res, 401, { erro: 'assinatura' });
  let corpo; try { corpo = JSON.parse(bruto.toString('utf8')); } catch (e) { return L.json(res, 400, { erro: 'corpo' }); }
  try {
    const cred = await WA.credenciais();
    if (!cred) return L.json(res, 200, { ok: true });
    const fila = await guardar(separar(corpo, cred.fone));
    // O rascunho é escrito depois da resposta à Meta, que precisa ser rápida.
    const tarefa = Promise.all(fila.map((tel) => IA.rascunhar(tel).catch((e) => console.error('rascunho', e.message))));
    if (depois) depois(tarefa); else await tarefa;
    return L.json(res, 200, { ok: true });
  } catch (e) {
    // Erro ao guardar: a Meta tenta de novo, e as mensagens repetidas são ignoradas pelo id.
    console.error('webhook', e.message);
    return L.json(res, 500, { erro: 'guardar' });
  }
};
module.exports.separar = separar;
