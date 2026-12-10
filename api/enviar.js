'use strict';
// POST /api/enviar { c, texto } → envia a resposta aprovada no painel. É o único caminho de envio do sistema.
const L = require('./_lib');
const D = require('./_dados');
const WA = require('./_wa');

module.exports = async function (req, res) {
  const email = L.painel(req, res, 'POST');
  if (!email) return;
  let b; try { b = await L.lerCorpo(req, 20000); } catch (e) { return L.json(res, 400, { erro: 'corpo' }); }
  const k = String(b.c || ''), texto = String(b.texto || '').trim();
  if (!L.okChave(k)) return L.json(res, 400, { erro: 'conversa' });
  if (!texto || texto.length > 4096) return L.json(res, 400, { erro: 'texto' });
  let c, cred;
  try { c = await D.conversa(k); cred = await WA.credenciais(); } catch (e) { console.error('enviar', e.message); return L.json(res, 500, { erro: 'ler' }); }
  if (!c) return L.json(res, 404, { erro: 'conversa' });
  if (!cred) return L.json(res, 409, { erro: 'sem-conexao' });
  // Fora das 24 horas a Meta recusa texto livre pela API. Pelo app do celular a resposta continua possível.
  if (!D.janelaAberta(c)) return L.json(res, 409, { erro: 'janela' });
  let id;
  try { id = await WA.enviarTexto(cred, c.tel, texto); } catch (e) { console.error('enviar meta', e.message); return L.json(res, 502, { erro: 'meta', detalhe: String(e.message).slice(0, 200) }); }
  try {
    await D.mudarConversa(c.tel, (c) => { c.msgs.push({ id: id || 'painel-' + Date.now(), de: 'fort', origem: 'painel', por: email, tipo: 'text', texto, t: Date.now(), status: 'enviada' }); c.rascunho = null; });
    L.json(res, 200, { ok: true });
  } catch (e) { console.error('enviar gravar', e.message); L.json(res, 200, { ok: true, gravado: false }); }
};
