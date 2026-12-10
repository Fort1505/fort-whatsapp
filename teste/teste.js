'use strict';
/* Testes locais, só com dados fictícios. Meta, Microsoft, SharePoint e Anthropic são simulados em memória
   (troca do fetch); o código testado é o mesmo que roda na Vercel. Uso: node teste/teste.js */
const crypto = require('crypto');
const { Readable } = require('stream');
Object.assign(process.env, { AUTH_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres!', MS_TENANT_ID: 'tenant-t', MS_CLIENT_ID: 'cli', MS_CLIENT_SECRET: 'seg-ms',
  PUBLIC_URL: 'https://teste.local', SP_DRIVE_ID: 'drive', SP_PASTA_WHATSAPP: 'pasta', WA_APP_SECRET: 'segredo-do-app-meta', WA_VERIFY_TOKEN: 'verificacao-0123456789',
  WA_APP_ID: '111', WA_CONFIG_ID: '222', ANTHROPIC_API_KEY: 'chave-ia-teste' });

// ── simuladores ──
const sp = new Map(); let etag = 0; const chamadas = { meta: [], ia: [] }; let latencia = 0, iaFalha = false;
const resp = (st, obj) => new Response(obj === undefined ? null : JSON.stringify(obj), { status: st, headers: { 'content-type': 'application/json' } });
global.fetch = async (url, o = {}) => {
  const u = new URL(String(url)), m = o.method || 'GET';
  if (latencia) await new Promise((r) => setTimeout(r, Math.random() * latencia));
  if (u.host === 'login.microsoftonline.com') return resp(200, { access_token: 'tok-graph', expires_in: 3600 });
  if (u.host === 'graph.microsoft.com') {
    const mm = decodeURIComponent(u.pathname).match(/:\/(.+?):(\/content)?$/); const nome = mm[1], f = sp.get(nome);
    if (m === 'GET') return mm[2] ? (f ? resp(200, JSON.parse(f.c)) : resp(404, {})) : (f ? resp(200, { eTag: f.e }) : resp(404, {}));
    if (m === 'PUT') {
      const se = o.headers['If-Match'];
      if (se ? (!f || f.e !== se) : !!f) return resp(se ? 412 : 409, {});
      sp.set(nome, { c: String(o.body), e: 'v' + (++etag) }); return resp(200, {});
    }
  }
  if (u.host === 'graph.facebook.com') {
    chamadas.meta.push({ m, caminho: u.pathname, corpo: o.body ? JSON.parse(o.body) : null, auth: (o.headers || {}).Authorization });
    if (u.pathname.endsWith('/oauth/access_token')) return resp(200, { access_token: 'TOKEN-DO-NEGOCIO-SECRETO' });
    if (u.pathname.endsWith('/phone_numbers')) return resp(200, { data: [{ id: '5550001', display_phone_number: '+55 11 90000-0000', is_on_biz_app: true }] });
    if (u.pathname.endsWith('/subscribed_apps')) return resp(200, { success: true });
    if (u.pathname.endsWith('/messages')) return resp(200, { messages: [{ id: 'wamid.SAIDA' + chamadas.meta.length }] });
    if (u.pathname.endsWith('/smb_app_data')) return resp(200, { request_id: 'r1' });
    return resp(200, { display_phone_number: '+55 11 90000-0000', verified_name: 'Teste', is_on_biz_app: true, platform_type: 'CLOUD_API' });
  }
  if (u.host === 'api.anthropic.com') {
    chamadas.ia.push(JSON.parse(o.body));
    return iaFalha ? resp(500, { error: { type: 'api_error' } }) : resp(200, { content: [{ type: 'text', text: 'Rascunho fictício ' + chamadas.ia.length }] });
  }
  throw new Error('fetch não simulado: ' + url);
};

const L = require('../api/_lib');
const rota = (n) => require('../api/' + n);
const sessao = (email) => 'wa_a=' + encodeURIComponent(L.assinar({ t: 'adm', e: email, x: Date.now() + 36e5 }));
const RAFA = sessao('rafael@fortrealestate.com.br');
async function chamar(nome, { metodo = 'GET', q = '', corpo, cookie, bruto, cab = {} } = {}) {
  const dados = bruto !== undefined ? bruto : corpo !== undefined ? JSON.stringify(corpo) : '';
  const req = Readable.from(dados ? [Buffer.from(dados)] : []);
  Object.assign(req, { method: metodo, url: '/api/' + nome + (q ? '?' + q : ''), headers: Object.assign({ host: 'teste.local' }, cookie ? { cookie } : {}, cab) });
  let fim; const pronto = new Promise((r) => { fim = r; }); const hs = {};
  const res = { statusCode: 200, setHeader: (k, v) => { hs[k.toLowerCase()] = v; }, getHeader: (k) => hs[k.toLowerCase()], end: (t) => fim(t) };
  await rota(nome)(req, res); const t = await pronto;
  let j = null; try { j = JSON.parse(t); } catch (e) {}
  return { st: res.statusCode, j, texto: t, hs };
}
const assina = (b) => 'sha256=' + crypto.createHmac('sha256', process.env.WA_APP_SECRET).update(b).digest('hex');
const aviso = (valor, campo = 'messages', fone = '5550001') => JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'waba1', changes: [{ field: campo, value: Object.assign({ messaging_product: 'whatsapp', metadata: { display_phone_number: '5511900000000', phone_number_id: fone } }, valor) }] }] });
const recebida = (de, id, texto, quando, tipo) => ({ contacts: [{ wa_id: de, profile: { name: 'Cliente Fictício' } }], messages: [Object.assign({ from: de, id, timestamp: String(Math.floor((quando || Date.now()) / 1000)), type: tipo || 'text' }, tipo === 'image' ? { image: { caption: 'foto' } } : { text: { body: texto } })] });
const posta = (b, ass) => chamar('webhook', { metodo: 'POST', bruto: b, cab: { 'x-hub-signature-256': ass === undefined ? assina(b) : ass } });
const conv = (tel) => JSON.parse(sp.get('conversa-' + L.chave(tel) + '.json').c);

let ok = 0, falhas = 0;
function t(nome, cond) { if (cond) { ok++; console.log('  ok  ' + nome); } else { falhas++; console.log('FALHA ' + nome); } }

(async () => {
  const A = '5511911110001', B = '5511911110002', C = '5511911110003', K = L.chave(A);
  let r = await chamar('webhook', { q: 'hub.mode=subscribe&hub.verify_token=verificacao-0123456789&hub.challenge=abc123' });
  t('cadastro do endereço devolve o desafio', r.st === 200 && r.texto === 'abc123');
  r = await chamar('webhook', { q: 'hub.mode=subscribe&hub.verify_token=errado&hub.challenge=abc123' });
  t('cadastro com código errado é recusado', r.st === 403);

  let b = aviso(recebida(A, 'wamid.1', 'Olá, o apartamento ainda está disponível?'));
  r = await posta(b);
  t('sem número conectado: aviso aceito e nada guardado', r.st === 200 && !sp.has('indice.json'));

  r = await chamar('conectar', { metodo: 'POST', cookie: RAFA, corpo: { code: 'codigo-x', waba_id: '99887766' } });
  const cfgBruto = sp.get('config.json').c;
  t('conexão guarda o número e liga os avisos', r.st === 200 && JSON.parse(cfgBruto).wa.fone === '5550001' && chamadas.meta.some((c) => c.caminho.endsWith('/99887766/subscribed_apps')));
  t('token guardado cifrado, nunca em texto', !cfgBruto.includes('TOKEN-DO-NEGOCIO-SECRETO'));

  r = await posta(b, 'sha256=' + '0'.repeat(64));
  t('aviso com assinatura falsa é recusado', r.st === 401 && !sp.has('indice.json'));
  r = await posta(b, '');
  t('aviso sem assinatura é recusado', r.st === 401);
  r = await posta(b);
  let c = conv(A);
  t('mensagem recebida é guardada', r.st === 200 && c.msgs.length === 1 && c.nome === 'Cliente Fictício' && c.msgs[0].de === 'cliente');
  t('rascunho da IA fica pronto e nada é enviado', c.rascunho && c.rascunho.estado === 'pronto' && !chamadas.meta.some((x) => x.caminho.endsWith('/messages')));
  t('a IA recebe as regras e a conversa', chamadas.ia[0].system.includes('Nunca invente') && chamadas.ia[0].messages[0].content.includes('ainda está disponível'));
  await posta(b);
  t('aviso repetido não duplica a mensagem', conv(A).msgs.length === 1);
  await posta(aviso(recebida(B, 'wamid.x', 'oi'), 'messages', '9999999'));
  t('aviso de outro número é ignorado', !sp.has('conversa-' + L.chave(B) + '.json'));

  r = await chamar('conversas');
  t('lista sem sessão é recusada', r.st === 401);
  r = await chamar('conversas', { cookie: sessao('outra.pessoa@fortrealestate.com.br') });
  t('conta fora da lista é recusada', r.st === 401);
  r = await chamar('conversas', { cookie: RAFA });
  t('lista mostra a conversa aguardando, com rascunho', r.st === 200 && r.j.conversas.length === 1 && r.j.conversas[0].pendente && r.j.conversas[0].rascunho && r.j.estado.wa && r.j.estado.ia);
  r = await chamar('conversa', { cookie: RAFA, q: 'c=' + K });
  t('conversa aberta traz mensagens e rascunho', r.st === 200 && r.j.msgs.length === 1 && r.j.rascunho.texto.startsWith('Rascunho') && r.j.janela);
  r = await chamar('conversa', { cookie: RAFA, q: 'c=../config' });
  t('chave inválida é recusada', r.st === 400);

  r = await chamar('enviar', { metodo: 'POST', cookie: RAFA, corpo: { c: K, texto: 'x' }, cab: { origin: 'https://outro.site' } });
  t('envio vindo de outro site é recusado', r.st === 403);
  r = await chamar('enviar', { metodo: 'POST', corpo: { c: K, texto: 'x' } });
  t('envio sem sessão é recusado', r.st === 401);
  r = await chamar('rascunho', { metodo: 'POST', cookie: RAFA, corpo: { c: K, pedido: 'mais curto' } });
  t('novo rascunho leva o ajuste pedido', r.st === 200 && r.j.rascunho.estado === 'pronto' && chamadas.ia[chamadas.ia.length - 1].messages[0].content.includes('mais curto'));
  r = await chamar('enviar', { metodo: 'POST', cookie: RAFA, corpo: { c: K, texto: 'Está sim. Vou confirmar os detalhes e retorno.' }, cab: { origin: 'https://teste.local' } });
  const env = chamadas.meta.filter((x) => x.caminho.endsWith('/5550001/messages'));
  c = conv(A);
  t('resposta aprovada é enviada uma vez, para o cliente certo', r.st === 200 && env.length === 1 && env[0].corpo.to === A && env[0].corpo.text.body.startsWith('Está sim') && env[0].auth === 'Bearer TOKEN-DO-NEGOCIO-SECRETO');
  t('envio fica registrado com quem aprovou e sai da fila', c.msgs.length === 2 && c.msgs[1].por === 'rafael@fortrealestate.com.br' && !c.rascunho && !JSON.parse(sp.get('indice.json').c).conversas[K].pendente);
  await posta(aviso({ statuses: [{ id: c.msgs[1].id, status: 'read', recipient_id: A }] }));
  await posta(aviso({ statuses: [{ id: c.msgs[1].id, status: 'delivered', recipient_id: A }] }));
  t('situação da mensagem avança e não volta', conv(A).msgs[1].status === 'lida');

  const nIA = chamadas.ia.length;
  await posta(aviso(recebida(B, 'wamid.b1', 'Mensagem antiga', Date.now() - 25 * 36e5)));
  r = await chamar('enviar', { metodo: 'POST', cookie: RAFA, corpo: { c: L.chave(B), texto: 'resposta' } });
  t('fora das 24 horas o painel não envia', r.st === 409 && r.j.erro === 'janela' && chamadas.meta.filter((x) => x.caminho.endsWith('/messages')).length === 1);
  await posta(aviso({ message_echoes: [{ from: '5511900000000', to: B, id: 'wamid.eco1', timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: 'Respondi pelo celular' } }] }, 'smb_message_echoes'));
  c = conv(B);
  t('resposta dada pelo celular aparece e tira da fila', c.msgs.length === 2 && c.msgs[1].origem === 'app' && !c.rascunho && !JSON.parse(sp.get('indice.json').c).conversas[L.chave(B)].pendente);

  await posta(aviso(recebida(C, 'wamid.c1', '', Date.now(), 'image')));
  t('imagem é registrada sem rascunho automático', conv(C).msgs[0].texto.startsWith('[imagem]') && !conv(C).rascunho && chamadas.ia.length === nIA + 1);
  r = await chamar('descartar', { metodo: 'POST', cookie: RAFA, corpo: { c: L.chave(C) } });
  t('marcar como resolvida tira da fila', r.st === 200 && !JSON.parse(sp.get('indice.json').c).conversas[L.chave(C)].pendente);

  iaFalha = true;
  await posta(aviso(recebida(C, 'wamid.c2', 'E o valor do condomínio?')));
  iaFalha = false;
  t('falha da IA não perde a mensagem', conv(C).msgs.length === 2 && conv(C).rascunho.estado === 'erro');

  latencia = 25;
  await Promise.all([1, 2, 3, 4, 5, 6].map((i) => posta(aviso(recebida(i % 2 ? A : C, 'wamid.par' + i, 'simultânea ' + i)))));
  latencia = 0;
  const ix = JSON.parse(sp.get('indice.json').c).conversas;
  t('seis mensagens ao mesmo tempo: nenhuma se perde', conv(A).msgs.filter((m) => m.id.startsWith('wamid.par')).length === 3 && conv(C).msgs.filter((m) => m.id.startsWith('wamid.par')).length === 3 && ix[K].pendente && ix[L.chave(C)].pendente);

  r = await chamar('config', { cookie: RAFA });
  t('tela de conexão não expõe segredos', r.st === 200 && r.j.wa.conectado && !/TOKEN-DO-NEGOCIO|segredo-do-app|chave-ia-teste|seg-ms|verificacao-0123/.test(r.texto));
  r = await chamar('config', { metodo: 'POST', cookie: RAFA, corpo: { orientacoes: 'Atendimento de segunda a sexta.' } });
  await posta(aviso(recebida(A, 'wamid.o1', 'Vocês atendem sábado?')));
  t('orientações salvas chegam à IA', r.st === 200 && chamadas.ia[chamadas.ia.length - 1].system.includes('segunda a sexta'));
  r = await chamar('conectar', { metodo: 'POST', cookie: RAFA, corpo: { acao: 'sincronizar', tipo: 'contatos' } });
  t('pedido de sincronização vai à Meta', r.st === 200 && chamadas.meta.some((x) => x.caminho.endsWith('/5550001/smb_app_data') && x.corpo.sync_type === 'smb_app_state_sync'));
  r = await chamar('inicio', {});
  t('página sem sessão não leva dados da Meta', r.st === 200 && r.texto.includes('"email":null') && !r.texto.includes('"appId"'));

  console.log('\n' + ok + ' verificações passaram, ' + falhas + ' falharam.');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
