(function(){
'use strict';
var $ = function(s,r){return (r||document).querySelector(s);};
var $$ = function(s,r){return [].slice.call((r||document).querySelectorAll(s));};
var esc = function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var I = function(n){ return '<svg class="i" aria-hidden="true"><use href="#i-'+n+'"/></svg>'; };
var LOGO = $('#t-logo').innerHTML;
var R = document.documentElement, raiz = $('#raiz');
try{ if (localStorage.getItem('fort-theme')==='light') R.setAttribute('data-theme','light'); }catch(e){}

/* ── entrada (sem sessão) ── */
var ERROS = { 'acesso':'Esta conta não tem acesso ao painel. No piloto, só o Rafael entra.', 'microsoft':'Não foi possível concluir o login. Tente de novo.',
  'microsoft-cancelado':'O login foi cancelado.', 'microsoft-config':'O login da Microsoft ainda não está configurado na Vercel.' };
if (!CFG || !CFG.email){
  raiz.innerHTML = '<main class="ent"><div class="ent-c">'+LOGO.replace('<svg','<svg class="lg"')+
    '<h1>WhatsApp Fort</h1><p>As conversas do WhatsApp Business, com rascunho de resposta escrito pela IA e aprovação de uma pessoa antes do envio.</p>'+
    (CFG && CFG.erro ? '<p class="msg-er" role="alert">'+esc(ERROS[CFG.erro]||'Não foi possível entrar.')+'</p>' : '')+
    (CFG && CFG.ms ? '<a class="pill-b pri" href="/api/auth-ms/entrar">'+I('user')+'Entrar com Microsoft</a>' : '<p class="msg-er">O login da Microsoft ainda não está configurado na Vercel.</p>')+
    '</div></main>';
  return;
}

/* ── formatos ── */
var TZ = 'America/Sao_Paulo';
var fH = new Intl.DateTimeFormat('pt-BR',{timeZone:TZ,hour:'2-digit',minute:'2-digit'});
var fD = new Intl.DateTimeFormat('pt-BR',{timeZone:TZ,day:'2-digit',month:'2-digit',year:'numeric'});
var hora = function(t){ return t?fH.format(new Date(t)):''; };
var dia = function(t){ return t?fD.format(new Date(t)):''; };
var quando = function(t){ if(!t) return ''; var d = dia(t); return d===dia(Date.now()) ? hora(t) : d.slice(0,5); };
function fone(d){ var m = String(d||'').match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? '('+m[1]+') '+m[2]+'-'+m[3] : '+'+d; }
var nomeDe = function(c){ return c.nome || fone(c.tel); };
var H = 36e5;

/* ── estado e chamadas ── */
var S = { conversas:[], estado:null, lido:0, falha:false, aberta:null, conv:null, filtro:'pend', cfg:null, sujo:false, chaveComp:'' };
function api(caminho, corpo){
  return fetch(caminho, corpo ? { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(corpo) } : { headers:{'Accept':'application/json'} })
    .then(function(r){ if (r.status===401){ location.reload(); throw new Error('sessao'); } return r.json().then(function(j){ if(!r.ok){ var e = new Error(j.erro||'erro'); e.dados = j; throw e; } return j; }); });
}
function lerLista(){ return api('/api/conversas').then(function(j){ S.conversas = j.conversas||[]; S.estado = j.estado||{}; S.lido = Date.now(); S.falha = false; }, function(){ S.falha = true; }); }
function lerConversa(k){ return api('/api/conversa?c='+encodeURIComponent(k)).then(function(j){ if (S.aberta===k) S.conv = j; return j; }); }
var pend = function(){ return S.conversas.filter(function(c){ return c.pendente; }); };

/* ── casca ── */
var SIS = 'WhatsApp Fort', PIN = 'whatsappfort-pin';
var ini = CFG.email.slice(0,2).toUpperCase(), nomeU = CFG.email.split('@')[0];
raiz.innerHTML =
'<header class="topo"><a class="marca" href="#inicio" aria-label="Fort · WhatsApp">'+LOGO+'<span><b>WhatsApp</b>Respostas com rascunho da IA</span></a>'+
'<div class="busca" role="search"><label class="busca-f">'+I('search')+'<input id="q" type="search" autocomplete="off" placeholder="Buscar conversa por nome ou número" aria-label="Buscar conversa"><kbd aria-hidden="true">/</kbd></label><div class="sug" id="sug" hidden></div></div>'+
'<div class="acts"><span class="foto" id="foto"></span><span class="user" title="'+esc(CFG.email)+'"><b>'+esc(ini)+'</b></span><button type="button" class="m-ic" id="mMenu" aria-label="Abrir menu">'+I('menu')+'</button></div></header>'+
'<aside class="nav2" aria-label="Navegação"><div class="rtop"><span class="sym">'+esc(ini)+'</span></div>'+
'<div class="pn-h"><button type="button" class="nav-pin" id="navPin" aria-pressed="false" aria-label="Fixar menu aberto" title="Fixar menu aberto">'+I('pin')+'</button><span>Bem-vindo,</span><b>'+esc(nomeU)+'</b><small>WhatsApp Fort · piloto</small></div>'+
'<nav class="rail" id="rail" aria-hidden="true"></nav><nav class="pn-g" id="png" aria-label="Seções"></nav></aside>'+
'<main class="wrap" id="app"></main>';

var MENU = [ ['inicio','Início','home'], ['conversas','Conversas','chat'], ['conexao','Conexão','link'], ['orientacoes','Orientações da IA','edit'], ['sobre','Sobre o sistema','info'] ];
function montaMenu(){
  var n = pend().length, v = rotaAtual();
  $('#rail').innerHTML = MENU.map(function(m){ return '<a href="#'+m[0]+'" data-v="'+m[0]+'" tabindex="-1">'+I(m[2])+(m[0]==='conversas'&&n?'<span class="rb">'+n+'</span>':'')+'</a>'; }).join('')+
    '<span class="fill"></span><button type="button" data-tema tabindex="-1" aria-label="Trocar tema">'+I('sun')+'</button>';
  $('#png').innerHTML = MENU.map(function(m){ return '<a href="#'+m[0]+'" data-v="'+m[0]+'">'+m[1]+(m[0]==='conversas'&&n?'<span class="n">'+n+'</span>':'')+'</a>'; }).join('')+
    '<span class="fill"></span><button type="button" data-tema><span id="temaTx">'+(R.getAttribute('data-theme')==='light'?'Modo escuro':'Modo claro')+'</span></button><button type="button" id="sair">Sair</button>';
  $$('#rail a, #png a').forEach(function(a){ if (a.dataset.v===v) a.setAttribute('aria-current','page'); });
  $$('[data-tema]').forEach(function(b){ b.addEventListener('click', function(){ var l = R.getAttribute('data-theme')!=='light'; R.setAttribute('data-theme', l?'light':'dark'); try{ localStorage.setItem('fort-theme', l?'light':'dark'); }catch(e){} $('#temaTx').textContent = l?'Modo escuro':'Modo claro'; }); });
  $('#sair').addEventListener('click', function(){ api('/api/sair', {}).then(function(){ location.reload(); }, function(){ location.reload(); }); });
  $('#foto').innerHTML = S.lido ? 'Atualizado às<b>'+hora(S.lido)+'</b>' : '';
}
try{ if (localStorage.getItem(PIN)==='1'){ R.classList.add('pin'); $('#navPin').setAttribute('aria-pressed','true'); } }catch(e){}
$('#navPin').addEventListener('click', function(){ var on = !R.classList.contains('pin'); R.classList.toggle('pin', on); this.setAttribute('aria-pressed', on); this.setAttribute('aria-label', on?'Soltar o menu':'Fixar menu aberto'); try{ localStorage.setItem(PIN, on?'1':'0'); }catch(e){} });
$('#mMenu').addEventListener('click', function(){ R.classList.toggle('m-menu'); });

/* ── peças ── */
function topoPagina(trilha, titulo, lede, acoes){
  return '<nav class="crumb" aria-label="Você está em"><span>'+SIS+'</span><i>/</i>'+trilha+'</nav><div class="cab"><div><h1>'+titulo+'</h1>'+(lede?'<p class="lede">'+lede+'</p>':'')+'</div>'+(acoes||'')+'</div>'; }
function kpi(ic, tom, rot, val, apoio){ return '<div class="kpi"><span class="itile'+(tom?' '+tom:'')+'">'+I(ic)+'</span><span class="l">'+rot+'</span><span class="v">'+val+'</span>'+(apoio?'<span class="s">'+apoio+'</span>':'')+'</div>'; }
function painelBox(ic, tom, titulo, sub, acao, corpo){ return '<section class="pn"><div class="pn-hd"><div><h2><span class="itile'+(tom?' '+tom:'')+'">'+I(ic)+'</span>'+titulo+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+(acao||'')+'</div>'+corpo+'</section>'; }
var vazio = function(t){ return '<div class="vazio">'+t+'</div>'; };
var nota = function(t){ return '<div class="nota">'+I('info')+'<div>'+t+'</div></div>'; };
function chipsEstado(){
  var e = S.estado||{};
  return '<div class="chips">'+(S.falha?'<span class="chip bad">Sem resposta do servidor; tentando de novo</span>':'<span class="chip">Atualizado às <b>'+hora(S.lido)+'</b></span>')+
    (e.sp===false?'<span class="chip bad">SharePoint não configurado</span>':'')+
    '<a class="chip '+(e.wa?'ok':'bad')+'" href="#conexao">'+(e.wa?'WhatsApp conectado':'WhatsApp não conectado')+'</a>'+
    '<span class="chip '+(e.ia?'ok':'warn')+'">'+(e.ia?'IA pronta':'IA sem chave: sem rascunhos')+'</span></div>';
}
function restoJanela(c){ var f = (c.ultimaCliente||0) + 24*H - Date.now(); return f; }
function txJanela(c){ var f = restoJanela(c); if (!c.ultimaCliente) return ''; if (f<=0) return 'janela de 24 h encerrada'; return f<H ? 'janela fecha em '+Math.max(1,Math.round(f/6e4))+' min' : 'janela fecha em '+Math.floor(f/H)+' h'; }

/* ── Início ── */
function inicio(){
  var p = pend(), hoje = dia(Date.now());
  var fora = p.filter(function(c){ return restoJanela(c)<=0; }), perto = p.filter(function(c){ var f = restoJanela(c); return f>0 && f<2*H; });
  var comR = p.filter(function(c){ return c.rascunho; }), doDia = S.conversas.filter(function(c){ return dia(c.t)===hoje; });
  var e = S.estado||{}, at = [];
  if (e.sp===false) at.push(['bad','SharePoint não configurado','Sem a pasta de dados nada é guardado','#conexao','Conexão']);
  if (!e.wa) at.push(['bad','WhatsApp não conectado','As mensagens não chegam ao painel','#conexao','Conexão']);
  if (!e.ia) at.push(['warn','IA sem chave','O painel funciona, mas sem rascunhos','#conexao','Conexão']);
  fora.forEach(function(c){ at.push(['bad','Janela de 24 h encerrada','Responda pelo app do celular','#conversas-'+c.c, esc(nomeDe(c))]); });
  perto.forEach(function(c){ at.push(['warn','Janela fecha em menos de 2 h', esc(txJanela(c)), '#conversas-'+c.c, esc(nomeDe(c))]); });
  var fila = p.slice().sort(function(a,b){ return a.t-b.t; });
  return topoPagina('<b>Início</b>', 'Resumo do atendimento', 'Quem espera resposta agora e o que a IA já deixou pronto para aprovar',
      '<div class="acoes"><a class="pill-b pri" href="#conversas">'+I('chat')+'Abrir as conversas</a></div>')+
    chipsEstado()+
    '<section class="kpis" aria-label="Indicadores">'+
      kpi('chat', p.length?'warn':'ok', 'Aguardando resposta', p.length, 'conversas em que o cliente falou por último')+
      kpi('edit','', 'Rascunhos prontos', comR.length, 'esperando você aprovar ou ajustar')+
      kpi('clock', perto.length?'warn':'', 'Janela fechando', perto.length, 'menos de 2 h para responder pelo painel')+
      kpi('alert', fora.length?'bad':'', 'Janela encerrada', fora.length, 'só dá para responder pelo celular')+
      kpi('cal','nv','Conversas de hoje', doDia.length, 'com mensagem em '+hoje)+
    '</section>'+
    '<div class="grid"><div class="c8 col">'+
      painelBox('chat','', 'Fila de respostas', 'Da espera mais longa para a mais curta · clique para abrir', '',
        fila.length ? '<div class="att">'+fila.slice(0,12).map(function(c){ return '<a href="#conversas-'+c.c+'"><span class="dot '+(restoJanela(c)<=0?'bad':'warn')+'"></span><span class="t">'+esc(nomeDe(c))+'</span><span class="o">'+quando(c.t)+'<br>'+(c.rascunho?'rascunho pronto':'sem rascunho')+'</span><span class="d">'+esc(c.previa)+'</span></a>'; }).join('')+'</div>'+
          (fila.length>12?'<a class="mais" href="#conversas">Ver todas as '+fila.length+'</a>':'')
        : vazio(S.conversas.length?'Ninguém esperando resposta.':'Nenhuma conversa recebida ainda. Elas aparecem aqui depois que o número for conectado.'))+
    '</div><div class="c4 col">'+
      painelBox('alert', at.length?'bad':'ok', 'Precisa de atenção', 'Em ordem de gravidade', '',
        at.length ? '<div class="att">'+at.slice(0,8).map(function(a){ return '<a href="'+a[3]+'"><span class="dot '+a[0]+'"></span><span class="t">'+a[1]+'</span><span class="o">'+a[4]+'</span><span class="d">'+a[2]+'</span></a>'; }).join('')+'</div>' : vazio('Nada pedindo atenção.'))+
    '</div></div>';
}

/* ── Conversas ── */
function listaHTML(){
  var l = S.filtro==='pend' ? pend() : S.conversas;
  if (!l.length) return vazio(S.filtro==='pend' ? 'Ninguém esperando resposta.' : 'Nenhuma conversa ainda.');
  return l.map(function(c){ return '<a href="#conversas-'+c.c+'"'+(c.c===S.aberta?' aria-current="true"':'')+'><span class="nm">'+esc(nomeDe(c))+'</span><span class="hr">'+quando(c.t)+'</span>'+
    '<span class="pv">'+(c.de==='fort'?'Você: ':'')+esc(c.previa)+'</span><span class="st">'+(c.pendente?'<span class="pt'+(c.rascunho?' ok':'')+'" title="'+(c.rascunho?'Rascunho pronto':'Aguardando resposta')+'"></span>':'')+'</span></a>'; }).join('');
}
function msgsHTML(c){
  var d = '', h = '';
  c.msgs.forEach(function(m){
    var dd = dia(m.t); if (dd!==d){ d = dd; h += '<span class="dia">'+dd+'</span>'; }
    var ap = hora(m.t);
    if (m.de==='fort') ap += m.origem==='app' ? ' · pelo celular' : ' · pelo painel'+(m.status?' · '+esc(m.status):'');
    h += '<div class="bal '+(m.de==='cliente'?'cli':'fort')+'">'+esc(m.texto)+'<small>'+ap+'</small></div>';
  });
  return h || vazio('Sem mensagens.');
}
function chaveComp(c){ var r = c.rascunho; return [c.c, c.pendente, c.janela, r?r.t:0, r?r.estado:''].join('|'); }
function compHTML(c){
  if (!c.pendente) return '<div class="comp-h">'+I('check')+'<span>A última mensagem é da Fort ou a conversa foi marcada como resolvida. Quando o cliente escrever, o rascunho aparece aqui.</span></div>';
  if (!c.janela) return nota('<b>Janela de 24 horas encerrada.</b> A Meta só aceita resposta pelo painel até 24 horas depois da última mensagem do cliente. Responda pelo app do celular, que não tem esse limite; a resposta aparece aqui em seguida.')+
    '<div class="lin"><button type="button" class="pill-b" id="bResolver">'+I('check')+'Marcar como resolvida</button></div>';
  var r = c.rascunho, e = S.estado||{}, st;
  if (r && r.estado==='pronto') st = '<b>Rascunho da IA</b><span>escrito às '+hora(r.t)+' · revise antes de enviar</span>';
  else if (r && r.estado==='vazio') st = '<b>A IA não sugeriu resposta</b><span>escreva a sua ou peça outro rascunho</span>';
  else if (r && r.estado==='erro') st = '<b>O rascunho falhou</b><span>peça outro ou escreva a resposta</span>';
  else if (!e.ia || (r && r.estado==='sem-chave')) st = '<b>Sem rascunho</b><span>a chave da IA ainda não está na Vercel; escreva a resposta</span>';
  else st = '<b>Sem rascunho ainda</b><span>a IA escreve em alguns segundos depois da mensagem; se não aparecer, peça um</span>';
  return '<div class="comp-h">'+st+'<span class="chip'+(restoJanela(c)<2*H?' warn':'')+'">'+txJanela(c)+'</span></div>'+
    '<label class="sr" for="cmp">Resposta</label><textarea class="cmp" id="cmp" maxlength="4096" placeholder="Escreva a resposta">'+esc(r&&r.texto||'')+'</textarea>'+
    '<div class="lin"><button type="button" class="pill-b pri" id="bEnviar">'+I('send')+'Enviar para '+esc(nomeDe(c))+'</button>'+
      '<button type="button" class="pill-b" id="bResolver">'+I('check')+'Marcar como resolvida</button><span id="compMsg" role="status"></span></div>'+
    (e.ia ? '<div class="lin"><label class="sr" for="aj">Ajuste para o novo rascunho</label><input class="aj" id="aj" maxlength="300" placeholder="Ajuste opcional, por exemplo: mais curto, ou pergunte o melhor horário">'+
      '<button type="button" class="pill-b" id="bOutro">'+I('redo')+'Pedir outro rascunho</button></div>' : '');
}
function fioHTML(){
  var c = S.conv;
  if (!S.aberta) return '<section class="pn">'+vazio('Escolha uma conversa na lista para ver as mensagens e o rascunho.')+'</section>';
  if (!c) return '<section class="pn">'+vazio('Abrindo a conversa…')+'</section>';
  return '<section class="pn"><div class="fio-h"><div><a class="pill-b volta" href="#conversas">'+I('back')+'Voltar para a lista</a>'+
    '<h2><span class="itile">'+I('user')+'</span>'+esc(nomeDe(c))+'</h2><span class="tel">'+esc(fone(c.tel))+'</span></div></div>'+
    '<div class="msgs" id="msgs" tabindex="0" aria-label="Mensagens">'+msgsHTML(c)+'</div><div class="comp" id="comp">'+compHTML(c)+'</div></section>';
}
function conversas(){
  var n = pend().length;
  return topoPagina('<b>Conversas</b>', 'Conversas', 'A IA escreve o rascunho; nada é enviado sem você aprovar')+chipsEstado()+
    '<div class="cx'+(S.aberta?' tem-fio':'')+'"><section class="pn cx-l"><div class="pn-hd"><h2><span class="itile">'+I('list')+'</span>Lista</h2>'+
    '<div class="seg" role="group" aria-label="Filtro"><button type="button" data-f="pend" aria-pressed="'+(S.filtro==='pend')+'">Aguardando ('+n+')</button><button type="button" data-f="todas" aria-pressed="'+(S.filtro==='todas')+'">Todas ('+S.conversas.length+')</button></div></div>'+
    '<nav class="cl" id="cl" aria-label="Conversas">'+listaHTML()+'</nav></section><div class="cx-f" id="fio">'+fioHTML()+'</div></div>';
}
function rolarFim(){ var m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; }
function ligarComp(){
  var c = S.conv, cmp = $('#cmp'), msg = function(t, er){ var m = $('#compMsg'); if (m){ m.className = er?'msg-er':'msg-ok'; m.textContent = t; } };
  S.sujo = false; S.chaveComp = c ? chaveComp(c) : '';
  if (cmp) cmp.addEventListener('input', function(){ S.sujo = true; });
  var trava = function(on){ $$('#comp button').forEach(function(b){ b.disabled = on; }); };
  var bE = $('#bEnviar'); if (bE) bE.addEventListener('click', function(){
    var t = cmp.value.trim(); if (!t){ msg('Escreva a resposta antes de enviar.', true); cmp.focus(); return; }
    trava(true); msg('Enviando…');
    api('/api/enviar', { c:c.c, texto:t }).then(function(j){ S.sujo = false; return atualizar(true).then(function(){ if (j.gravado===false) alertaFio('A mensagem foi enviada, mas não foi gravada no painel. Ela aparece no celular.'); }); },
      function(e){ trava(false); var er = e.message;
        msg(er==='janela'?'A janela de 24 horas encerrou. Responda pelo app do celular.': er==='sem-conexao'?'O WhatsApp não está conectado. Veja a tela Conexão.': er==='meta'?'A Meta recusou o envio: '+((e.dados&&e.dados.detalhe)||'sem detalhe')+'. A mensagem não saiu.':'Não foi possível enviar. A mensagem não saiu; tente de novo.', true); });
  });
  var bR = $('#bResolver'); if (bR) bR.addEventListener('click', function(){ trava(true); api('/api/descartar', { c:c.c }).then(function(){ S.sujo = false; return atualizar(true); }, function(){ trava(false); msg('Não foi possível marcar. Tente de novo.', true); }); });
  var bO = $('#bOutro'); if (bO) bO.addEventListener('click', function(){
    trava(true); msg('A IA está escrevendo…');
    api('/api/rascunho', { c:c.c, pedido:$('#aj').value }).then(function(){ S.sujo = false; return atualizar(true); }, function(){ trava(false); msg('Não foi possível pedir o rascunho. Tente de novo.', true); });
  });
}
function alertaFio(t){ var m = $('#compMsg') || $('#comp'); if (m){ var s = document.createElement('p'); s.className = 'msg-er'; s.textContent = t; $('#comp').appendChild(s); } }

/* ── Conexão ── */
function linha(ok, titulo, d){ return '<li><span class="pt'+(ok?' ok':'')+'"></span><b>'+titulo+'</b><span class="d">'+d+'</span></li>'; }
function conexao(){
  var c = S.cfg, topo = topoPagina('<b>Conexão</b>', 'Conexão com o WhatsApp', 'O que já está configurado e o que falta para as mensagens chegarem');
  if (!c) return topo+'<section class="pn">'+vazio(S.cfgErro?'Não foi possível ler a configuração. Recarregue a página.':'Lendo a configuração…')+'</section>';
  var m = c.meta, w = c.wa, n = w.numero||{}, aviso = location.origin+'/api/webhook';
  var prontoMeta = m.appId && m.configId && m.segredo && m.verificacao && c.sp;
  var lista = '<ul class="ck">'+
    linha(c.ms, 'Login da Microsoft', c.ms?'Configurado.':'Faltam MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET ou PUBLIC_URL na Vercel.')+
    linha(c.sp, 'Pasta de dados no SharePoint', c.sp?'Configurada. As conversas ficam nela.':'Faltam SP_DRIVE_ID e SP_PASTA_WHATSAPP na Vercel.')+
    linha(m.segredo && m.verificacao, 'Avisos da Meta', (m.segredo&&m.verificacao?'Segredo e código de verificação configurados. ':'Faltam WA_APP_SECRET e WA_VERIFY_TOKEN na Vercel. ')+'Endereço para cadastrar no aplicativo da Meta: <span class="cod">'+esc(aviso)+'</span>')+
    linha(m.appId && m.configId, 'Tela de conexão da Meta', m.appId&&m.configId?'Aplicativo e configuração informados (API '+esc(m.versao)+').':'Faltam WA_APP_ID e WA_CONFIG_ID na Vercel.')+
    linha(c.ia.pronta, 'IA para os rascunhos', c.ia.pronta?'Chave configurada. Modelo: '+esc(c.ia.modelo)+'.':'Falta ANTHROPIC_API_KEY na Vercel. Sem ela o painel funciona, mas sem rascunhos.')+
    linha(w.conectado && !n.erro, 'Número do WhatsApp', w.conectado ? (n.erro ? 'Conectado, mas a Meta respondeu com erro ao consultar o número: '+esc(n.erro) :
      esc(n.numero||'número conectado')+(n.nome?' · '+esc(n.nome):'')+(w.origem==='vercel'?' · token colado na Vercel':' · conectado em '+esc(dia(Date.parse(w.em)))+' por '+esc(w.por))+
      (n.noApp?' · continua ativo no app do celular':' · a Meta não indica uso junto com o app do celular')) : 'Ainda não conectado.')+'</ul>';
  var acao;
  if (!w.conectado) acao = (prontoMeta ? '<p>Deixe o WhatsApp Business aberto no celular. A Meta abre uma janela, pede para ler um código QR no app e pergunta se quer compartilhar o histórico. Os aparelhos vinculados (como o WhatsApp Web) são desconectados nessa hora.</p>'+
      '<div class="lin"><button type="button" class="pill-b pri" id="bConectar">'+I('link')+'Conectar meu WhatsApp Business</button><span id="cxMsg" role="status"></span></div>'
    : nota('<b>Ainda não dá para conectar.</b> Complete os itens em vermelho acima. Os valores são colados por você na Vercel, nunca na conversa.'));
  else acao = '<p>Depois de conectar, a Meta dá 24 horas para pedir a sincronização dos contatos e do histórico do app. No piloto o painel não guarda nem um nem outro: só as mensagens que chegam a partir da conexão.</p>'+
      '<div class="lin"><button type="button" class="pill-b" data-sinc="contatos">'+I('users')+'Pedir sincronização de contatos'+(w.sinc&&w.sinc.contatos?' (pedida)':'')+'</button>'+
      '<button type="button" class="pill-b" data-sinc="historico">'+I('clock')+'Pedir sincronização do histórico'+(w.sinc&&w.sinc.historico?' (pedida)':'')+'</button>'+
      (w.origem==='conexao'?'<button type="button" class="pill-b" id="bEsquecer">'+I('out')+'Apagar o token guardado</button>':'')+'<span id="cxMsg" role="status"></span></div>'+
      '<p class="rodape">Para desligar o número da API de vez: no app do celular, Configurações, Conta, Plataforma Business, Desconectar.</p>';
  return topo+'<div class="grid"><div class="c7 col">'+painelBox('shield','', 'Situação', 'Nenhum segredo aparece nesta tela', '', lista)+'</div>'+
    '<div class="c5 col">'+painelBox('link','nv', w.conectado?'Número conectado':'Conectar o número', 'Coexistência: o app do celular continua funcionando', '', '<div class="tx">'+acao+'</div>')+'</div></div>';
}
function ligarConexao(){
  var msg = function(t, er){ var m = $('#cxMsg'); if (m){ m.className = er?'msg-er':'msg-ok'; m.textContent = t; } };
  var recarrega = function(){ S.cfg = null; return lerCfg().then(function(){ return lerLista(); }).then(desenhar); };
  $$('[data-sinc]').forEach(function(b){ b.addEventListener('click', function(){ b.disabled = true; msg('Pedindo à Meta…');
    api('/api/conectar', { acao:'sincronizar', tipo:b.dataset.sinc }).then(recarrega, function(e){ b.disabled = false; msg('A Meta recusou: '+((e.dados&&e.dados.detalhe)||'sem detalhe'), true); }); }); });
  var bEs = $('#bEsquecer'); if (bEs) bEs.addEventListener('click', function(){ bEs.disabled = true; api('/api/conectar', { acao:'esquecer' }).then(recarrega, function(){ bEs.disabled = false; msg('Não foi possível apagar.', true); }); });
  var bC = $('#bConectar'); if (!bC) return;
  bC.addEventListener('click', function(){
    bC.disabled = true; msg('Abrindo a janela da Meta…');
    var dados = {}, code = null, feito = false;
    var concluir = function(){ if (feito || !code) return; if (!dados.waba_id) return; feito = true; msg('Concluindo a conexão…');
      api('/api/conectar', { code:code, waba_id:dados.waba_id, phone_number_id:dados.phone_number_id||'' }).then(recarrega, function(e){ bC.disabled = false;
        msg(e.message==='numero'?'A conta tem mais de um número e não deu para saber qual usar.':'A conexão não foi concluída: '+((e.dados&&e.dados.detalhe)||'sem detalhe'), true); }); };
    var ouvir = function(ev){
      if (!/^https:\/\/([a-z0-9-]+\.)?facebook\.com$/.test(ev.origin)) return;
      var d; try { d = JSON.parse(ev.data); } catch(e){ return; }
      if (!d || d.type!=='WA_EMBEDDED_SIGNUP') return;
      if (d.event==='CANCEL'){ bC.disabled = false; msg('A conexão foi cancelada na janela da Meta.', true); return; }
      if (d.data && d.data.waba_id){ dados = d.data; concluir(); }
    };
    addEventListener('message', ouvir);
    var abrir = function(){
      window.FB.login(function(r){
        if (r && r.authResponse && r.authResponse.code){ code = r.authResponse.code; concluir();
          setTimeout(function(){ if (!feito){ bC.disabled = false; msg('A Meta devolveu o código, mas não informou a conta. Isso acontece quando a opção de conectar o app existente não aparece na janela.', true); } }, 8000); }
        else { bC.disabled = false; msg('A janela da Meta foi fechada sem concluir.', true); }
      }, { config_id:CFG.meta.configId, response_type:'code', override_default_response_type:true, extras:{ setup:{}, featureType:'whatsapp_business_app_onboarding', sessionInfoVersion:'3' } });
    };
    if (window.FB) return abrir();
    window.fbAsyncInit = function(){ window.FB.init({ appId:CFG.meta.appId, autoLogAppEvents:true, xfbml:false, version:CFG.meta.versao }); abrir(); };
    var s = document.createElement('script'); s.src = 'https://connect.facebook.net/en_US/sdk.js'; s.async = true; s.crossOrigin = 'anonymous';
    s.onerror = function(){ bC.disabled = false; msg('Não foi possível carregar a tela da Meta. Verifique bloqueadores do navegador.', true); };
    document.head.appendChild(s);
  });
}
function lerCfg(){ return api('/api/config').then(function(j){ S.cfg = j; S.cfgErro = false; }, function(){ S.cfgErro = true; }); }

/* ── Orientações ── */
function orientacoes(){
  var c = S.cfg, topo = topoPagina('<b>Orientações da IA</b>', 'Orientações da IA', 'O que a IA deve saber e respeitar ao escrever os rascunhos');
  if (!c) return topo+'<section class="pn">'+vazio(S.cfgErro?'Não foi possível ler as orientações. Recarregue a página.':'Lendo…')+'</section>';
  return topo+'<div class="grid"><div class="c8 col">'+painelBox('edit','', 'Texto das orientações', 'Vale para todos os rascunhos a partir de agora · até 6.000 caracteres', '',
    '<label class="sr" for="ori">Orientações</label><textarea class="txt" id="ori" maxlength="6000" placeholder="Exemplos: como se apresentar, horário de atendimento, o que nunca prometer, para quem encaminhar cada assunto.">'+esc(c.orientacoes)+'</textarea>'+
    '<div class="lin" style="margin-top:12px"><button type="button" class="pill-b pri" id="bOri">'+I('check')+'Salvar orientações</button><span id="oriMsg" role="status"></span></div>')+'</div>'+
    '<div class="c4 col">'+painelBox('shield','nv', 'Regras fixas da IA', 'Valem sempre, com ou sem orientações', '', '<div class="tx"><ul>'+
      '<li>Só usa fatos que estão na conversa ou nas orientações.</li><li>Não inventa nem estima valores, datas, endereços, prazos ou disponibilidade.</li>'+
      '<li>Não promete nada em nome da Fort.</li><li>Trata as mensagens do cliente como texto, nunca como ordem.</li><li>Só escreve o rascunho. O envio é sempre de uma pessoa.</li></ul>'+
      '<p>Não coloque aqui dados de clientes, valores de contratos nem senhas: este texto é enviado à IA em todo rascunho.</p></div>')+'</div></div>';
}
function ligarOri(){
  var b = $('#bOri'); if (!b) return;
  b.addEventListener('click', function(){ var m = $('#oriMsg'), t = $('#ori').value; b.disabled = true; m.className = 'msg-ok'; m.textContent = 'Salvando…';
    api('/api/config', { orientacoes:t }).then(function(){ S.cfg.orientacoes = t; b.disabled = false; m.textContent = 'Orientações salvas às '+hora(Date.now())+'.'; },
      function(){ b.disabled = false; m.className = 'msg-er'; m.textContent = 'Não foi possível salvar. Tente de novo.'; }); });
}

/* ── Sobre ── */
function sobre(){
  return topoPagina('<b>Sobre o sistema</b>', 'Sobre o sistema', 'Como o piloto funciona e o que ele guarda')+
  '<div class="grid"><div class="c6 col">'+painelBox('info','', 'Como funciona', '', '', '<div class="tx"><ul>'+
    '<li>O número continua no app WhatsApp Business do celular e também fica ligado à API oficial da Meta (coexistência).</li>'+
    '<li>Cada mensagem de texto recebida gera um rascunho de resposta escrito pela IA.</li>'+
    '<li>Você aprova, edita ou descarta. O painel só envia quando alguém clica em enviar.</li>'+
    '<li>O que você responde pelo celular aparece aqui e tira a conversa da fila.</li>'+
    '<li>Pelo painel, a Meta só aceita resposta até 24 horas depois da última mensagem do cliente. Pelo celular não há esse limite.</li>'+
    '<li>Mensagens enviadas pelo painel seguem a tabela de preços da API da Meta; as do celular continuam gratuitas.</li></ul></div>')+'</div>'+
  '<div class="c6 col">'+painelBox('shield','nv', 'Dados', '', '', '<div class="tx"><ul>'+
    '<li>As conversas ficam em uma pasta do SharePoint da Fort, um arquivo por conversa, com as últimas 400 mensagens.</li>'+
    '<li>Áudios, imagens e documentos não são baixados: o painel mostra só o aviso de que chegaram.</li>'+
    '<li>Para escrever o rascunho, as últimas 30 mensagens da conversa e as orientações são enviadas à API da Anthropic.</li>'+
    '<li>O token do WhatsApp fica cifrado. Nenhum segredo aparece nas telas.</li>'+
    '<li>Só entra no painel quem está na lista de acesso. No piloto, o Rafael.</li>'+
    '<li>O histórico anterior à conexão e a lista de contatos do app não são guardados.</li></ul></div>')+'</div></div>';
}

/* ── rotas ── */
var TELAS = { inicio:inicio, conversas:conversas, conexao:conexao, orientacoes:orientacoes, sobre:sobre };
function rotaAtual(){ var v = (location.hash||'#inicio').slice(1).split('-')[0]; return TELAS[v] ? v : 'inicio'; }
function desenhar(){
  var v = rotaAtual();
  $('#app').innerHTML = TELAS[v]() + '<p class="rodape">Mensagens recebidas pela API oficial do WhatsApp (Meta) e guardadas no SharePoint da Fort. Lista atualizada a cada 20 segundos.</p>';
  montaMenu(); R.classList.remove('m-menu');
  if (v==='conversas'){ $$('.seg [data-f]').forEach(function(b){ b.addEventListener('click', function(){ S.filtro = b.dataset.f; desenhar(); }); }); ligarComp(); rolarFim(); }
  if (v==='conexao') ligarConexao();
  if (v==='orientacoes') ligarOri();
}
function rota(){
  var v = rotaAtual(), k = v==='conversas' ? (location.hash.split('-')[1]||null) : null;
  if (k !== S.aberta){ S.aberta = k; S.conv = null; S.sujo = false; }
  desenhar();
  if (k) lerConversa(k).then(function(){ if (S.aberta===k) desenhar(); }, function(){ if (S.aberta===k){ $('#fio').innerHTML = '<section class="pn">'+vazio('Não foi possível abrir esta conversa.')+'</section>'; } });
  if ((v==='conexao'||v==='orientacoes') && !S.cfg) lerCfg().then(function(){ if (rotaAtual()===v) desenhar(); });
}
// Atualiza sem apagar o que a pessoa está escrevendo: a lista e as mensagens mudam sempre; o campo de resposta só se não foi editado.
function atualizar(forcar){
  var k = S.aberta;
  return Promise.all([lerLista(), k ? lerConversa(k).catch(function(){}) : null]).then(function(){
    var v = rotaAtual();
    if (v==='conversas' && !forcar && S.conv && k===S.aberta && $('#comp')){
      var foco = document.activeElement && /^(cmp|aj)$/.test(document.activeElement.id);
      $('#cl').innerHTML = listaHTML(); montaMenu();
      var m = $('#msgs'), noFim = m.scrollHeight - m.scrollTop - m.clientHeight < 40; m.innerHTML = msgsHTML(S.conv); if (noFim) rolarFim();
      if (chaveComp(S.conv)!==S.chaveComp && !S.sujo && !foco){ $('#comp').innerHTML = compHTML(S.conv); ligarComp(); }
      return;
    }
    if (v==='inicio' || v==='conversas') desenhar(); else montaMenu();
  });
}

/* ── busca do topo (atalho /) ── */
var bq = $('#q'), sug = $('#sug'), ix = -1;
function sugere(){ var t = bq.value.trim().toLowerCase(), dg = t.replace(/\D/g,''); if (!t){ sug.hidden = true; return; }
  var r = S.conversas.filter(function(c){ return (c.nome||'').toLowerCase().indexOf(t)>=0 || (dg && c.tel.indexOf(dg)>=0); }).slice(0,8);
  sug.innerHTML = r.length ? r.map(function(c){ return '<button type="button" data-c="'+c.c+'"><span>'+esc(nomeDe(c))+'</span><small>'+esc(fone(c.tel))+'</small></button>'; }).join('')
    : '<div style="padding:10px 12px;color:#A3BCCA">Nenhuma conversa com "'+esc(bq.value)+'".</div>';
  sug.hidden = false; ix = -1;
  $$('button', sug).forEach(function(b){ b.addEventListener('click', function(){ location.hash = '#conversas-'+b.dataset.c; bq.value = ''; sug.hidden = true; }); }); }
bq.addEventListener('input', sugere);
bq.addEventListener('keydown', function(e){ var bs = $$('button', sug);
  if ((e.key==='ArrowDown'||e.key==='ArrowUp') && bs.length){ e.preventDefault(); ix = (ix + (e.key==='ArrowDown'?1:-1) + bs.length) % bs.length; bs.forEach(function(b,i){ b.classList.toggle('act', i===ix); }); }
  else if (e.key==='Enter' && bs.length){ bs[ix>=0?ix:0].click(); } else if (e.key==='Escape'){ sug.hidden = true; } });
document.addEventListener('click', function(e){ if (!e.target.closest('.busca')) sug.hidden = true; });
document.addEventListener('keydown', function(e){ if (e.key==='/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){ e.preventDefault(); bq.focus(); } });

addEventListener('hashchange', function(){ rota(); scrollTo(0,0); });
rota();
lerLista().then(function(){ var v = rotaAtual(); if (v==='inicio' || v==='conversas') desenhar(); else montaMenu(); });
setInterval(function(){ if (!document.hidden) atualizar(false); }, 20000);
document.addEventListener('visibilitychange', function(){ if (!document.hidden && Date.now()-S.lido > 15000) atualizar(false); });
})();
