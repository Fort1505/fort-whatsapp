'use strict';
/* WhatsApp Fort · Meta (WhatsApp Business Platform, Cloud API).
   Variáveis: WA_APP_SECRET (assinatura dos avisos), WA_VERIFY_TOKEN (cadastro do endereço de avisos),
   WA_APP_ID e WA_CONFIG_ID (tela de conexão), WA_VERSAO (padrão v27.0).
   Conexão do número: pela tela "Conexão" (coexistência; o token fica cifrado no config.json)
   ou, como alternativa, por WA_TOKEN + WA_PHONE_ID colados na Vercel. */
const crypto = require('crypto');
const L = require('./_lib');
const D = require('./_dados');

const V = () => String(process.env.WA_VERSAO || 'v27.0').trim();
const G = () => 'https://graph.facebook.com/' + V() + '/';

// Confere que o aviso veio mesmo da Meta: HMAC-SHA256 do corpo bruto com o segredo do aplicativo.
function assinaturaOk(bruto, cabecalho) {
  const s = process.env.WA_APP_SECRET;
  if (!s) return false;
  const a = Buffer.from(String(cabecalho || '')), b = Buffer.from('sha256=' + crypto.createHmac('sha256', s.trim()).update(bruto).digest('hex'));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Número conectado: { fone (id do número na Meta), token, waba, origem } ou null.
async function credenciais(cfg) {
  const e = process.env;
  if (e.WA_TOKEN && e.WA_PHONE_ID) return { fone: e.WA_PHONE_ID.trim(), token: e.WA_TOKEN.trim(), waba: (e.WA_WABA_ID || '').trim(), origem: 'vercel' };
  const w = (cfg || await D.config()).wa;
  if (!w || !w.fone || !w.token) return null;
  const token = L.decifrar(w.token);
  return token ? { fone: w.fone, token, waba: w.waba || '', origem: 'conexao' } : null;
}

async function chamar(caminho, token, corpo, metodo) {
  const r = await fetch(G() + caminho, { method: metodo || (corpo ? 'POST' : 'GET'), headers: Object.assign({ Authorization: 'Bearer ' + token }, corpo ? { 'Content-Type': 'application/json' } : {}), body: corpo ? JSON.stringify(corpo) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) { const er = new Error('meta ' + r.status + ' ' + ((j.error && (j.error.error_user_msg || j.error.message)) || '')); er.codigo = j.error && j.error.code; throw er; }
  return j;
}
async function enviarTexto(cred, para, texto) {
  const j = await chamar(cred.fone + '/messages', cred.token, { messaging_product: 'whatsapp', recipient_type: 'individual', to: L.normTel(para), type: 'text', text: { preview_url: false, body: texto } });
  return (j.messages && j.messages[0] && j.messages[0].id) || '';
}

// ── Conexão por coexistência (Embedded Signup) ──
// Troca o código devolvido pela tela da Meta por um token do negócio.
async function trocarCodigo(code) {
  const e = process.env;
  if (!e.WA_APP_ID || !e.WA_APP_SECRET) throw new Error('meta sem configuração');
  const q = new URLSearchParams({ client_id: e.WA_APP_ID.trim(), client_secret: e.WA_APP_SECRET.trim(), code });
  const r = await fetch(G() + 'oauth/access_token?' + q.toString());
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('meta token ' + ((j.error && j.error.message) || r.status));
  return j.access_token;
}
// Liga os avisos da conta ao nosso aplicativo.
const assinarAvisos = (waba, token) => chamar(waba + '/subscribed_apps', token, {});
// Descobre o número da conta (a tela de coexistência devolve só a conta).
async function numeros(waba, token) { return (await chamar(waba + '/phone_numbers?fields=id,display_phone_number,verified_name,is_on_biz_app,platform_type', token)).data || []; }
const situacao = (cred) => chamar(cred.fone + '?fields=display_phone_number,verified_name,is_on_biz_app,platform_type', cred.token);
// Pede à Meta a sincronização exigida depois da conexão: 'smb_app_state_sync' (contatos) ou 'history' (histórico).
const sincronizar = (cred, tipo) => chamar(cred.fone + '/smb_app_data', cred.token, { messaging_product: 'whatsapp', sync_type: tipo });

// Texto que o painel mostra para cada tipo de mensagem. Mídia não é baixada: fica o aviso para ver no celular.
function textoDe(m) {
  const t = m.type, leg = (o) => (o && o.caption ? ' ' + o.caption : '');
  if (t === 'text') return String((m.text && m.text.body) || '');
  if (t === 'image') return '[imagem]' + leg(m.image);
  if (t === 'video') return '[vídeo]' + leg(m.video);
  if (t === 'document') return '[documento' + (m.document && m.document.filename ? ': ' + m.document.filename : '') + ']' + leg(m.document);
  if (t === 'audio') return '[áudio]';
  if (t === 'sticker') return '[figurinha]';
  if (t === 'location') return '[localização' + (m.location && m.location.name ? ': ' + m.location.name : '') + ']';
  if (t === 'contacts') return '[contato compartilhado]';
  if (t === 'button') return String((m.button && m.button.text) || '[botão]');
  if (t === 'interactive') { const i = m.interactive || {}; return String((i.button_reply && i.button_reply.title) || (i.list_reply && i.list_reply.title) || '[resposta de menu]'); }
  return '[mensagem de um tipo que o painel não mostra; veja no celular]';
}

module.exports = { V, assinaturaOk, credenciais, enviarTexto, trocarCodigo, assinarAvisos, numeros, situacao, sincronizar, textoDe };
