# Anamnese Massoterapia

App web para massoterapeutas. O profissional cria a conta, personaliza a ficha de anamnese e compartilha um link (ou QR code). O cliente preenche no celular, sem precisar de login, e a ficha chega no painel do profissional.

No ar em https://anamnese-massoterapia.web.app

Feito com Vite (JavaScript puro), Firebase Authentication, Cloud Firestore (São Paulo) e Firebase Hosting.

## O que tem

**Para o cliente** (`/f/<endereco>`)
- Página pública do profissional: nome do espaço, cidade, especialidades, bio, WhatsApp e Instagram.
- Ficha em etapas, letras grandes, rascunho salvo no próprio celular e autorização LGPD no final.

**Para o profissional** (`/`)
- Entrar com Google ou e-mail e senha, criar conta, esqueci minha senha.
- Início: total de fichas, novas, deste mês, gráfico dos últimos 6 meses, link, QR code (com download para imprimir), Instagram e WhatsApp.
- Fichas: busca pelo nome e filtros por status (nova, agendada, atendida, arquivada).
- Detalhe da ficha: alertas de saúde, resumo visual (onde dói, sono, rotina, água, exercício, o que busca), respostas completas, status, anotações privadas, WhatsApp do cliente, PDF e apagar.
- Personalizar: 10 paletas de cores; ligar, desligar, reordenar e editar perguntas; criar perguntas novas.
- Perfil: dados da página pública e troca do endereço do link.

## Rodar no computador (sem criar nada no Firebase)

Precisa de Node 20+ e Java 11+ (para os emuladores).

```bash
npm install
npm run emulators      # terminal 1: login e banco de dados de mentira
npm run dev:emu        # terminal 2: abre o app em http://localhost:5173
```

Crie uma conta qualquer em "Criar conta" e abra a ficha em `http://localhost:5173/f/<endereco>`. Para ver os dados gravados, acesse http://localhost:4000.

Testes das regras de segurança:

```bash
npm run test:rules
```

## Colocar no ar

### 1. Criar o projeto no Firebase

1. Acesse https://console.firebase.google.com e crie um projeto (o Google Analytics pode ficar desligado).
2. **Authentication > Começar > Método de login**: ative **Google** e **E-mail/senha**.
3. **Firestore Database > Criar banco de dados**: escolha o local **southamerica-east1 (São Paulo)** e o **modo de produção**. O local não pode ser trocado depois.
4. **Configurações do projeto > Seus apps > Web (`</>`)**: registre um app e copie o objeto `firebaseConfig`.

### 2. Ligar o código ao projeto

1. Cole a configuração em `src/firebase-config.js` (esses valores não são segredo; a proteção está em `firestore.rules`).
2. Troque `SEU-PROJETO-FIREBASE` pelo ID do projeto em `.firebaserc`.

### 3. Publicar

```bash
npx firebase login
npm run deploy         # gera o build e publica regras + site
```

O app fica em `https://<id-do-projeto>.web.app`. Se usar um domínio próprio, adicione-o em **Hosting > Adicionar domínio personalizado** e também em **Authentication > Configurações > Domínios autorizados** (senão o login com Google não abre).

Tudo cabe no plano gratuito (Spark).

**Deploy automático:** a cada push na `main`, o GitHub Actions (`.github/workflows/deploy.yml`) testa as regras, gera o build e publica site + regras. Ele precisa do segredo `FIREBASE_SERVICE_ACCOUNT` no repositório (Settings > Secrets and variables > Actions), com o JSON de uma conta de serviço do projeto (Console do Firebase > Configurações do projeto > Contas de serviço > Gerar nova chave privada).

### 4. GitHub

Crie um repositório **privado** vazio chamado `anamnese-massoterapia` e envie:

```bash
git remote add origin git@github.com:<seu-usuario>/anamnese-massoterapia.git
git push -u origin main
```

## Analytics (Google Analytics pelo Firebase)

O app mede só o **uso**: telas vistas, ficha iniciada, etapas, ficha enviada, erro no envio, login e cadastro, compartilhamento do link, mudança de status. **Nunca** envia respostas, nomes, telefones, e-mails nem ids de fichas (LGPD). O código fica em `src/shared/analytics.js`.

Fica desligado até existir `measurementId` em `src/firebase-config.js`. Para ligar: Console do Firebase > Configurações do projeto > **Integrações > Google Analytics > Ativar**, depois copie o `measurementId` (começa com `G-`) do app web para `src/firebase-config.js`. No Google Analytics, em Administrador > Coleta e retenção de dados, deixe os Indicadores do Google desligados e a retenção em 2 meses.

| Evento | Quando |
| --- | --- |
| `page_view` | cada tela (o id da ficha é cortado do endereço) |
| `ficha_iniciada`, `ficha_etapa` (`etapa`, `total_etapas`) | cliente avança na ficha |
| `ficha_retomada` | cliente volta e a ficha tinha rascunho salvo no aparelho |
| `ficha_enviada`, `ficha_erro_envio` (`codigo`) | envio da ficha |
| `ficha_aviso_whatsapp` | cliente toca em "Avisar pelo WhatsApp" |
| `pagina_nao_encontrada` | link `/f/...` que não existe |
| `login`, `sign_up` (`method`), `perfil_criado`, `logout` | conta do profissional |
| `share` (`method`) | copiar link, Instagram, WhatsApp, QR code |
| `ficha_status` (`status`), `ficha_pdf`, `ficha_apagada`, `ficha_personalizada` | ações do profissional |

## Por que Firebase Hosting e não Vercel

O app é estático (sem servidor próprio) e já depende do Firebase para login e banco. Com o Hosting fica tudo num projeto só: um comando publica site e regras, o domínio `*.web.app` já vem autorizado no login, e não há outra conta para administrar. A Vercel funcionaria, mas só acrescentaria uma peça.

## Estrutura

```
index.html, src/app/      área do profissional (rotas por #/inicio, #/fichas, #/ficha/<id>, #/personalizar, #/perfil)
f.html, src/ficha/        página pública e ficha do cliente
src/shared/               Firebase, perguntas padrão, paletas, alertas e resumo
src/firebase-config.js    configuração do seu projeto Firebase
firestore.rules           quem pode ler e gravar o quê
tests/                    testes das regras (emulador)
design/                   telas e paletas usadas como referência
```

## Dados

| Coleção | Conteúdo | Quem lê |
| --- | --- | --- |
| `slugs/{endereco}` | qual conta é dona do link | qualquer pessoa |
| `profiles/{uid}` | página pública, paleta e perguntas | qualquer pessoa (é a página pública) |
| `profiles/{uid}/fichas/{id}` | respostas do cliente, status e anotações | só o profissional dono |

O cliente só consegue **criar** uma ficha nova, com status "nova" e autorização marcada. Ele não lê nada depois de enviar. O profissional só pode mudar status e anotações; as respostas não podem ser alteradas.

## Dados de saúde (LGPD)

As fichas têm dados sensíveis de saúde. Ficam no Brasil (São Paulo), só a conta do profissional lê, e ele pode apagar uma ficha a qualquer momento (por exemplo, a pedido do cliente). A mensagem opcional de WhatsApp no final da ficha só avisa que ela foi enviada, sem dados de saúde.

## Fica para depois

- Foto do perfil (precisa do Cloud Storage, que hoje exige o plano pago Blaze).
- As melhorias desenhadas em `design/melhorias.html`: lembrete de rascunho, alerta antes da sessão, ficha de retorno, histórico do cliente, modelos de perguntas e termo LGPD editável.
