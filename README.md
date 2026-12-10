# WhatsApp Fort

Painel interno da Fort para responder o WhatsApp Business com ajuda da IA. As mensagens chegam pela API oficial da Meta, a IA escreve um rascunho de resposta e **uma pessoa aprova, edita ou descarta antes de qualquer envio**.

Piloto: o número do Rafael, ligado por coexistência (o app do celular continua funcionando no mesmo número).

## Como funciona

1. O cliente escreve. A Meta avisa `POST /api/webhook`, que confere a assinatura e guarda a mensagem no SharePoint.
2. Para mensagens de texto, a API da Anthropic escreve um rascunho (`api/_ia.js`).
3. No painel (`/`, login com a conta Microsoft da Fort), a pessoa revisa e clica em enviar. `POST /api/enviar` é o único caminho de envio.
4. Respostas dadas pelo app do celular chegam pelo aviso `smb_message_echoes` e tiram a conversa da fila.

Regras que o código garante: nada sai sem aprovação; fora das 24 horas desde a última mensagem do cliente o painel não envia (regra da Meta para texto livre); avisos sem a assinatura da Meta ou de outro número são ignorados; mídia não é baixada; histórico e contatos antigos do app não são guardados.

## Estrutura

- `api/webhook.js`: avisos da Meta. `api/conversas.js`, `conversa.js`, `rascunho.js`, `enviar.js`, `descartar.js`, `config.js`, `conectar.js`: rotas do painel (exigem sessão).
- `api/_wa.js` (Meta), `api/_ia.js` (rascunho), `api/_dados.js` (SharePoint com gravação segura), `api/_ms.js` (login e Graph), `api/_lib.js` (sessão).
- `fonte/`: partes da página. `node fonte/gerar.js` monta `paginas/painel.html`. A casca (`casca.css`, ícones, logo) é a do padrão `mkt-interface-sistemas`, sem alterações.
- `teste/teste.js`: 33 verificações com Meta, Microsoft, SharePoint e Anthropic simulados. Só dados fictícios. `npm test`.

## Variáveis na Vercel (coladas pelo Rafael, nunca em conversa)

| Variável | Para quê |
| --- | --- |
| `AUTH_SECRET` | Assina a sessão e cifra o token do WhatsApp (32+ caracteres, novo, só deste sistema) |
| `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET` | Login Microsoft e acesso ao SharePoint |
| `PUBLIC_URL` | Endereço de produção, sem barra no fim |
| `SP_DRIVE_ID`, `SP_PASTA_WHATSAPP` | Pasta do SharePoint onde ficam as conversas |
| `WA_APP_ID`, `WA_APP_SECRET` | Aplicativo da Meta |
| `WA_CONFIG_ID` | Configuração do Embedded Signup (coexistência) |
| `WA_VERIFY_TOKEN` | Texto aleatório (16+ caracteres) usado no cadastro do endereço de avisos |
| `ANTHROPIC_API_KEY` | Rascunhos. Sem ela o painel funciona sem rascunhos |
| `ADMINS` (opcional) | E-mails com acesso, separados por vírgula. Padrão: só rafael@ |
| `IA_MODELO`, `WA_VERSAO` (opcionais) | Padrões: `claude-sonnet-5-5` e `v27.0` |
| `WA_TOKEN`, `WA_PHONE_ID` (alternativa) | Conectam um número sem a tela de conexão (token de usuário do sistema) |

No aplicativo do Entra é preciso cadastrar o retorno `https://<endereço>/api/auth-ms/callback`.
No aplicativo da Meta: endereço de avisos `https://<endereço>/api/webhook`, campos `messages`, `smb_message_echoes`, `smb_app_state_sync`, `history` e `account_update`.

## Fluxo de trabalho

Branch `fase-1`, pull request e produção só com o ok do Rafael. Como o endereço de avisos da Meta é um só, o piloto com o número real roda em produção.

## Ainda não conferido em ambiente real

- A conexão por coexistência feita pela própria Fort (a Meta documenta o fluxo para parceiros Tech Provider).
- A leitura do corpo bruto do aviso na Vercel (necessária para a assinatura) e o `waitUntil` do rascunho.
- O formato real dos avisos `smb_message_echoes` (implementado conforme a documentação).
