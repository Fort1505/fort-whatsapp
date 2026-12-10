'use strict';
/* WhatsApp Fort · Microsoft 365 (mesma base do Minha carteira Fort).
   1) Login do painel: conta Microsoft da Fort (openid, profile, email; nenhum token é guardado).
   2) SharePoint: o servidor grava as conversas com a identidade do aplicativo (client credentials).
   Variáveis: MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET, PUBLIC_URL, SP_DRIVE_ID, SP_PASTA_WHATSAPP. */

const ESCOPO = 'openid profile email';
const SP = { drive: process.env.SP_DRIVE_ID || '', pasta: process.env.SP_PASTA_WHATSAPP || '' };
const spPronto = () => !!(SP.drive && SP.pasta);

function cfg() {
  const e = process.env;
  if (!e.MS_TENANT_ID || !e.MS_CLIENT_ID || !e.MS_CLIENT_SECRET) return null;
  // Na prévia, o retorno vai para o endereço fixo do branch (precisa estar cadastrado no aplicativo do Entra).
  const previa = e.VERCEL_ENV === 'preview' && e.VERCEL_BRANCH_URL ? 'https://' + e.VERCEL_BRANCH_URL : '';
  const base = String(previa || e.PUBLIC_URL || '').replace(/\/+$/, '');
  if (!base) return null;
  return { tenant: e.MS_TENANT_ID.trim(), client: e.MS_CLIENT_ID.trim(), secret: e.MS_CLIENT_SECRET.trim(), volta: base + '/api/auth-ms/callback' };
}

function urlEntrar(state, dica) {
  const c = cfg();
  const q = new URLSearchParams({ client_id: c.client, response_type: 'code', redirect_uri: c.volta, response_mode: 'query', scope: ESCOPO, state, prompt: 'select_account' });
  if (dica) q.set('login_hint', dica);
  return 'https://login.microsoftonline.com/' + encodeURIComponent(c.tenant) + '/oauth2/v2.0/authorize?' + q.toString();
}
async function trocarCodigo(code) {
  const c = cfg();
  const r = await fetch('https://login.microsoftonline.com/' + encodeURIComponent(c.tenant) + '/oauth2/v2.0/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.client, client_secret: c.secret, scope: ESCOPO, grant_type: 'authorization_code', code, redirect_uri: c.volta }).toString()
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id_token) throw new Error('ms ' + (j.error || r.status));
  return j;
}
// O id_token vem direto da Microsoft pelo canal do servidor (troca do código com o segredo), por isso basta ler o conteúdo.
function identidade(idToken) {
  try { return JSON.parse(Buffer.from(String(idToken || '').split('.')[1] || '', 'base64url').toString('utf8')); } catch (e) { return {}; }
}

let tok = null;
async function tokenApp() {
  if (tok && tok.x > Date.now() + 60000) return tok.v;
  const e = process.env;
  if (!e.MS_TENANT_ID || !e.MS_CLIENT_ID || !e.MS_CLIENT_SECRET) throw new Error('ms sem configuração');
  const r = await fetch('https://login.microsoftonline.com/' + encodeURIComponent(e.MS_TENANT_ID.trim()) + '/oauth2/v2.0/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: e.MS_CLIENT_ID.trim(), client_secret: e.MS_CLIENT_SECRET.trim(), scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }).toString()
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('graph token ' + (j.error || r.status));
  tok = { v: j.access_token, x: Date.now() + (j.expires_in || 3000) * 1000 };
  return tok.v;
}
const G = 'https://graph.microsoft.com/v1.0/drives/';
const item = (nome) => G + encodeURIComponent(SP.drive) + '/items/' + encodeURIComponent(SP.pasta) + ':/' + encodeURIComponent(nome) + ':';

// Leitura com a versão do arquivo (eTag), para depois gravar só se ninguém mudou no meio do caminho.
async function lerComVersao(nome) {
  const cab = { Authorization: 'Bearer ' + await tokenApp() };
  const r = await fetch(item(nome), { headers: cab });
  if (r.status === 404) return { dados: null, versao: null };
  if (!r.ok) throw new Error('graph versão ' + r.status);
  const m = await r.json(), url = m['@microsoft.graph.downloadUrl'];
  const c = url ? await fetch(url) : await fetch(item(nome) + '/content', { headers: cab });
  if (!c.ok) throw new Error('graph ler ' + c.status);
  return { dados: await c.json(), versao: m.eTag || null };
}
// Grava só se o arquivo ainda estiver na versão lida (ou se ainda não existir, quando versao é null).
// Devolve false se outra gravação chegou antes: quem chamou lê de novo e repete.
async function gravarSe(nome, conteudo, versao) {
  const cab = { Authorization: 'Bearer ' + await tokenApp(), 'Content-Type': 'application/json' };
  if (versao) cab['If-Match'] = versao;
  const r = await fetch(item(nome) + '/content?@microsoft.graph.conflictBehavior=' + (versao ? 'replace' : 'fail'), { method: 'PUT', headers: cab, body: conteudo });
  if (r.status === 412 || r.status === 409) return false;
  if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error('graph gravar ' + r.status + ' ' + t.slice(0, 300)); }
  return true;
}

module.exports = { SP, spPronto, cfg, urlEntrar, trocarCodigo, identidade, lerComVersao, gravarSe };
