# Anamnese Massoterapia

Ficha de anamnese para massoterapeutas: o cliente preenche no celular antes da primeira sessão e o profissional recebe as respostas. Cada profissional configura a ficha do seu jeito.

## Configurar

Edite `public/config.js`:

| Campo | Para que serve |
| --- | --- |
| `nome` e `artigo` | Como o cliente chama você nas frases ("autorizo a Ana...") |
| `marca` | Nome que aparece no topo da ficha e na mensagem do WhatsApp |
| `whatsapp` | Número com 55 + DDD; o botão final abre a conversa com você |

## Estrutura

- `public/index.html`: a ficha (6 etapas, pt-BR, letras grandes, envio pelo WhatsApp).
- `public/config.js`: configuração do profissional.
- `design/`: propostas de estilo e paletas (paleta escolhida: Eucalipto).
- `legacy/`: script de planilha Google, alternativa descartada.

## Próximos passos

- Gravar as fichas no Firestore (região `southamerica-east1`), com regras que só permitem criar fichas publicamente e ler/editar pela conta do profissional.
- Login e painel do profissional (Firebase Authentication): busca, status, anotações, exportar e apagar.
- Publicação no Firebase Hosting.

## Dados de saúde (LGPD)

As fichas contêm dados sensíveis de saúde. Só a conta do profissional pode lê-las, e o cliente pode pedir correção ou exclusão a qualquer momento.
