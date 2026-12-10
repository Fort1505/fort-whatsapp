'use strict';
/* WhatsApp Fort · sessão e utilidades (mesma base do Minha carteira Fort).
   Cookie assinado com AUTH_SECRET (HMAC-SHA256):
   - wa_a: sessão de quem usa o painel (conta Microsoft da Fort), 12 horas. */
const crypto = require('crypto');

function segredo() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error('AUTH_SECRET ausente ou curto');
  return s;
}
const hmac = (txt) => crypto.createHmac('sha256', segredo()).update(String(txt)).digest('base64url');
function assinar(obj) { const p = Buffer.from(JSON.stringify(obj)).toString('base64url'); return p + '.' + hmac(p); }
function verificar(tok, tipo) {
  const [p, h] = String(tok || '').split('.');
  if (!p || !h) return null;
  const a = Buffer.from(h), b = Buffer.from(hmac(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let o; try { o = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!o || o.t !== tipo || !o.x || o.x < Date.now()) return null;
  return o;
}

function cookies(req) {
  const o = {};
  String(req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) o[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return o;
}
function addCookie(res, nome, valor, seg) {
  const c = [nome + '=' + encodeURIComponent(valor), 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Secure'];
  if (seg !== null) c.push('Max-Age=' + seg);
  const a = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', (Array.isArray(a) ? a : a ? [a] : []).concat(c.join('; ')));
}

const normEmail = (e) => String(e || '').trim().toLowerCase();
// Número do WhatsApp: só dígitos (a Meta já manda com o código do país).
const normTel = (t) => String(t || '').replace(/\D/g, '');
const okTel = (d) => /^\d{8,15}$/.test(d);

// Segredos guardados no SharePoint (o token do WhatsApp) ficam cifrados: AES-256-GCM com chave derivada do AUTH_SECRET.
const chaveCifra = () => crypto.createHash('sha256').update('whatsapp-fort:' + segredo()).digest();
function cifrar(txt) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', chaveCifra(), iv); const d = Buffer.concat([c.update(String(txt), 'utf8'), c.final()]); return [iv, c.getAuthTag(), d].map((b) => b.toString('base64url')).join('.'); }
function decifrar(s) { try { const [iv, tag, d] = String(s || '').split('.').map((x) => Buffer.from(x, 'base64url')); const c = crypto.createDecipheriv('aes-256-gcm', chaveCifra(), iv); c.setAuthTag(tag); return Buffer.concat([c.update(d), c.final()]).toString('utf8'); } catch (e) { return null; } }

// Quem entra no painel. No piloto, só o Rafael (as conversas são do número dele). ADMINS na Vercel substitui a lista.
const ADMINS_PADRAO = ['rafael@fortrealestate.com.br'];
function admins() { const l = String(process.env.ADMINS || '').split(',').map(normEmail).filter(Boolean); return l.length ? l : ADMINS_PADRAO; }
const ehAdmin = (email) => admins().includes(normEmail(email));
function abrirAdmin(res, email) { addCookie(res, 'wa_a', assinar({ t: 'adm', e: email, x: Date.now() + 12 * 36e5 }), 12 * 3600); }
function admin(req) { try { const s = verificar(cookies(req).wa_a, 'adm'); return s && ehAdmin(s.e) ? s.e : null; } catch (e) { return null; } }

// Nome de arquivo estável e sem o número legível.
const chave = (tel) => crypto.createHash('sha256').update('whatsapp:' + normTel(tel)).digest('hex').slice(0, 24);
const okChave = (c) => /^[0-9a-f]{24}$/.test(String(c || ''));

function mesmaOrigem(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch (e) { return false; }
}
async function lerBruto(req, limite) {
  const partes = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > limite) throw new Error('grande'); partes.push(c); }
  return Buffer.concat(partes);
}
async function lerCorpo(req, limite) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  return JSON.parse((await lerBruto(req, limite)).toString('utf8') || '{}');
}
function json(res, cod, obj) {
  res.statusCode = cod;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
function ir(res, url) { res.statusCode = 302; res.setHeader('Location', url); res.setHeader('Cache-Control', 'no-store'); res.end(); }
const consulta = (req) => req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);

// Entrada comum das rotas do painel: confere sessão, método e origem. Devolve o e-mail ou null (já respondido).
function painel(req, res, metodo) {
  const email = admin(req);
  if (!email) { json(res, 401, { erro: 'sessao' }); return null; }
  if (req.method !== metodo) { json(res, 405, { erro: 'metodo' }); return null; }
  if (metodo !== 'GET' && !mesmaOrigem(req)) { json(res, 403, { erro: 'origem' }); return null; }
  return email;
}

module.exports = { hmac, assinar, verificar, cookies, addCookie, normEmail, normTel, okTel, cifrar, decifrar, admins, ehAdmin, abrirAdmin, admin, chave, okChave, mesmaOrigem, lerBruto, lerCorpo, json, ir, consulta, painel };
