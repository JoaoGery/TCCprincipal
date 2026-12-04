# AssistTech - Sistema de Assistência Técnica

AssistTech é uma aplicação web para gestão de uma assistência técnica de computadores. Desenvolvido com Node.js, Express, EJS, Bootstrap 5 e MongoDB, o sistema organiza usuários, clientes, ordens de serviço, componentes de estoque e relatórios em uma interface responsiva.

O principal fluxo da aplicação é: cadastro do cliente, abertura da ordem de serviço, diagnóstico e orçamento, aprovação pública pelo cliente, início do reparo com baixa de estoque, conclusão e registro da entrega.

## Visão geral

- Painel administrativo protegido por login.
- Cadastro e consulta de clientes.
- Cadastro, busca, edição e controle de componentes em estoque.
- Criação e acompanhamento de ordens de serviço.
- Orçamento com peças, quantidades, preços unitários e mão de obra.
- Aprovação ou recusa pública do orçamento por um link individual.
- Controle de estoque durante o reparo.
- Histórico de alterações de cada ordem de serviço.
- Relatórios filtrados por período e status, com exportação CSV e impressão.
- Comunicação com o cliente pelos links de WhatsApp e Gmail.
- Impressão de duas vias da ordem de serviço: empresa e cliente.
- Recursos de acessibilidade no navegador.

## Funcionalidades detalhadas

### Autenticação e usuários

- Login com e-mail e senha.
- Senhas armazenadas em hash com bcryptjs.
- Sessões gerenciadas pelo `express-session`.
- Armazenamento das sessões no MongoDB quando o `connect-mongo` está disponível.
- Cadastro de usuários somente mediante um código de convite configurado em `REGISTRATION_CODE`.
- Usuário já autenticado não pode voltar às telas de login ou cadastro.
- Rotas administrativas protegidas por middleware de autenticação.
- Sessão com validade de um dia.

### Dashboard

- Total de clientes cadastrados.
- Quantidade de ordens de serviço.
- Ordens em análise.
- Ordens aguardando aprovação.
- Ordens em reparo.
- Ordens concluídas ou entregues.
- Quantidade de componentes cadastrados.
- Faturamento das ordens concluídas ou entregues.
- Lista dos componentes com cinco unidades ou menos em estoque.
- Lista das cinco ordens de serviço mais recentes.
- Atalhos para clientes, ordens de serviço e componentes.

### Gestão de clientes

- Campos disponíveis: nome, documento, e-mail, telefone, endereço, cidade, estado e CEP.
- Busca por nome, e-mail ou telefone.
- Listagem paginada.
- Cadastro, edição e exclusão.
- E-mail único por cliente.
- Nome, e-mail e telefone são obrigatórios no cadastro.
- Um cliente vinculado a pelo menos uma ordem de serviço não pode ser excluído.

### Gestão de componentes

Categorias disponíveis:

- Processador
- RAM
- SSD
- HDD
- Fonte
- Placa-Mãe
- Cooler
- Placa de Vídeo
- Outro

Cada componente possui nome, categoria, quantidade disponível, preço unitário, descrição e fornecedor.

- Busca por nome, fornecedor ou descrição.
- Filtro por categoria.
- Listagem paginada.
- Cadastro, edição, consulta e exclusão.
- Quantidade e preço unitário não podem ser negativos.
- Alerta visual para estoque igual ou inferior a cinco unidades.
- Componente vinculado a uma ordem de serviço não pode ser excluído.
- Dados da compra inicial e da nota fiscal ficam no próprio formulário de cadastro do componente; novas compras usam o mesmo formulário de entrada de estoque.
- Cada entrada mantém seu próprio lote, fornecedor, custo, número e data da nota fiscal e chave de acesso da NF-e.
- O saldo inicial ou antigo sem dados fiscais é identificado como sem rastreabilidade.
- O arquivo PDF/XML da nota não é armazenado pelo sistema; são guardados os dados de identificação da nota.

### Ordens de serviço

Uma OS contém:

- Número gerado automaticamente no formato `OS-AAAA-NNNN`.
- Cliente.
- Marca e modelo do computador.
- Descrição do problema.
- Tipo de serviço.
- Diagnóstico técnico.
- Observações.
- Data de entrada.
- Data de conclusão.
- Data de saída ou entrega.
- Status.
- Itens do orçamento.
- Valor da mão de obra.
- Valor total.
- Histórico de alterações.

Tipos de serviço:

- Diagnóstico
- Limpeza
- Formatação/reinstalação
- Instalação/configuração
- Reparo
- Troca de componente
- Manutenção preventiva
- Outro

A OS pode ser pesquisada pelo número, cliente, marca, modelo ou descrição do problema e filtrada pelo status. A listagem é paginada.

Status disponíveis:

1. `em_analise` - Em análise
2. `aguardando_aprovacao` - Aguardando aprovação
3. `orcamento_aprovado` - Orçamento aprovado
4. `orcamento_recusado` - Orçamento recusado
5. `em_reparo` - Em reparo
6. `concluido` - Concluído
7. `entregue` - Entregue

### Fluxo do orçamento

1. A OS é criada inicialmente em análise.
2. São selecionados componentes, quantidades e preços, além do valor da mão de obra.
3. O sistema calcula o valor total.
4. Apenas componentes e quantidades do orçamento são exibidos no fluxo; o estoque não é alterado nesse momento.
5. É gerado um link público contendo um token aleatório.
6. O link possui validade de sete dias.
7. Ao gerar um novo link, o link anterior é invalidado.
8. O cliente aprova ou recusa o orçamento sem precisar acessar o painel administrativo.
9. Uma aprovação muda o status para orçamento aprovado.
10. Uma recusa muda o status para orçamento recusado.
11. A alteração de peças, preços, mão de obra, marca, modelo ou problema invalida uma decisão de aprovação já registrada.

O link pode ser:

- `/orcamentos/:token`
- `/manutencoes/orcamento/:token`

### Controle de estoque e manutenção

- Nenhuma quantidade é baixada enquanto o orçamento aguarda aprovação.
- Ao iniciar o reparo, a quantidade prevista no orçamento é baixada do estoque, priorizando os lotes mais antigos.
- Cada peça baixada registra o lote, fornecedor, nota fiscal e chave de acesso usados na OS, quando esses dados existem.
- Ajustes de quantidade em uma OS em reparo conciliam o estoque e preservam a identificação dos lotes devolvidos ou consumidos.
- A mudança para reparo exige orçamento aprovado pelo cliente.
- O reparo só pode ser iniciado uma vez pela transição correspondente.
- Ao concluir, a data de conclusão é registrada automaticamente.
- Ao concluir, o valor total passa a integrar o faturamento.
- A conclusão exige que a OS já esteja em reparo.
- Uma OS concluída ou entregue não pode ser editada.
- O status entregue é registrado por meio da ação “Registrar retirada”.
- Ao registrar a retirada, a data de saída é registrada automaticamente.
- Ao excluir uma OS, componentes baixados anteriormente são devolvidos ao estoque.
- Peças de OS antigas, sem histórico de lote, são devolvidas como entrada sem rastreabilidade.
- A exclusão pode ser feita em qualquer status que permita a operação.

### Histórico e comunicação

Cada alteração relevante adiciona um evento ao histórico da OS, incluindo data, tipo, descrição e usuário responsável.

Na tela de detalhes é possível:

- Gerar ou copiar o link do orçamento.
- Preparar uma mensagem no WhatsApp.
- Preparar uma mensagem no Gmail.
- Enviar uma atualização geral sobre o status da OS.
- Registrar a entrega após a conclusão.
- Editar ordens ainda não concluídas.
- Excluir ordens.

As integrações de WhatsApp e Gmail não enviam mensagens automaticamente: elas apenas abrem o serviço externo com o texto preenchido para revisão do usuário.

### Impressão e relatórios

- Impressão da via da empresa.
- Impressão da via do cliente.
- Relatório de ordens por período de entrada.
- Filtro por status.
- Indicadores de quantidade de ordens, ordens concluídas, faturamento concluído e valor total.
- Distribuição das ordens por status.
- Exportação para CSV.
- Impressão do relatório.

### Acessibilidade e interface

- Layout responsivo com Bootstrap 5.
- Modal de opções de acessibilidade.
- Opção de alto contraste.
- Opção de modo escuro.
- Tamanhos de fonte padrão, médio e grande.
- Preferências armazenadas no navegador.
- Navegação responsiva para desktop e celular.

## Tecnologias utilizadas

- Node.js
- Express.js
- EJS
- MongoDB
- Mongoose
- Bootstrap 5
- bcryptjs
- express-session
- connect-mongo
- Helmet
- dotenv
- Nodemailer: declarado no projeto, mas o fluxo atual gera links externos para Gmail em vez de enviar e-mails pelo servidor

## Estrutura principal

```text
api/
  index.js             Entrada serverless para deploy na Vercel

config/
  app.js               Configuração do Express, sessões, banco e rotas

controllers/
  auth.js              Login, cadastro e logout
  cliente.js           Regras de clientes
  componente.js        Regras dos componentes
  manutencao.js        Regras das ordens de serviço e orçamento
  relatorio.js         Consulta e exportação de relatórios
  controller.js        Dashboard e página institucional

middlewares/
  auth.js              Proteção das rotas administrativas

models/
  Usuario.js           Usuários e hash das senhas
  cliente.js           Clientes
  componente.js        Componentes
  manutencao.js        Ordens de serviço e histórico
  contador.js          Contador sequencial das ordens

routes/
  auth.js              Rotas de autenticação
  clienteRoutes.js     Rotas de clientes
  componenteRoutes.js  Rotas de componentes
  manutencaoRoutes.js  Rotas administrativas de ordens
  relatorioRoutes.js   Rotas de relatórios
  route.js             Dashboard e páginas principais

views/
  auth/                Telas de login e cadastro
  cliente/             Cadastro e listagem de clientes
  componente/          Cadastro e listagem de componentes
  manutencao/          OS, detalhes e aprovação pública
  relatorio/           Relatórios
  partials/            Cabeçalho, rodapé e recursos visuais

public/
  css/                 Estilos da aplicação
  js/                  Recursos de acessibilidade e interface

index.js               Entrada HTTP usada localmente e no Render
vercel.json            Configuração de implantação na Vercel
package.json           Dependências e scripts
```

## Pré-requisitos

- Node.js instalado.
- npm.
- MongoDB local ou MongoDB Atlas.
- Porta disponível, normalmente `3001`.

## Variáveis de ambiente

Crie o arquivo `.env` a partir do [.env.example](.env.example):

```bash
cp .env.example .env
```

No Windows, caso `cp` não esteja disponível, use:

```powershell
Copy-Item .env.example .env
```

Exemplo:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/manutencao_computadores
SESSION_SECRET=
REGISTRATION_CODE=
PORT=3001
NODE_ENV=development
PUBLIC_BASE_URL=http://localhost:3001
```

Descrição das variáveis:

- `MONGODB_URI`: obrigatório. URI de conexão com o MongoDB.
- `SESSION_SECRET`: obrigatório. Segredo usado para assinar as sessões.
- `REGISTRATION_CODE`: código necessário para criar uma conta. Quando vazio, o cadastro é desativado.
- `PORT`: porta local opcional. O padrão da aplicação é `3001`.
- `NODE_ENV`: use `development` localmente e `production` em hospedagem HTTPS.
- `PUBLIC_BASE_URL`: URL pública usada para montar os links de aprovação.

Gere uma chave com:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use essa geração separadamente para `SESSION_SECRET` e `REGISTRATION_CODE`. A aplicação não inicia sem `SESSION_SECRET` e `MONGODB_URI`.

## Instalação e execução local

1. Instale as dependências:

```bash
npm install
```

2. Configure o MongoDB e o arquivo `.env`.

3. Inicie o servidor:

```bash
npm start
```

4. Para desenvolvimento com reinicialização automática:

```bash
npm run dev
```

5. Acesse:

```text
http://localhost:3001
```

Se `PORT` estiver definido com outro valor, use a porta configurada.

Para verificar a sintaxe dos arquivos de entrada:

```bash
npm run check
```

## Primeiro acesso

1. Configure `REGISTRATION_CODE` no `.env`.
2. Inicie o sistema.
3. Acesse `/auth/login`.
4. Escolha a opção de criar conta.
5. Informe nome, e-mail, senha e o código de convite.
6. A senha deve possuir pelo menos seis caracteres.
7. Entre no sistema com o e-mail e a senha cadastrados.

Para fechar novos cadastros, deixe `REGISTRATION_CODE` vazio ou remova a variável.

## Rotas principais

Rotas protegidas por login:

| Caminho | Função |
|---|---|
| `/` | Dashboard |
| `/cliente` ou `/clientes` | Lista e gestão de clientes |
| `/cliente/novo` | Novo cliente |
| `/componentes` | Lista e gestão de componentes |
| `/manutencoes` | Lista e gestão das ordens de serviço |
| `/manutencoes/novo` | Nova ordem de serviço |
| `/relatorios` | Relatórios e filtros |
| `/relatorios/exportar.csv` | Exportação CSV |
| `/site` | Página institucional |

Rotas públicas ou de autenticação:

| Caminho | Função |
|---|---|
| `/auth/login` | Login |
| `/auth/register` | Cadastro por convite |
| `/auth/logout` | Logout, via POST |
| `/orcamentos/:token` | Aprovação pública do orçamento |
| `/manutencoes/orcamento/:token` | Rota alternativa pública |

Visitantes não autenticados são encaminhados para `/auth/login`. A página institucional também é protegida na configuração atual.

## Regras de negócio importantes

- A baixa de estoque ocorre ao iniciar o reparo, não na abertura da OS nem na criação do orçamento.
- O estoque não é alterado enquanto o orçamento aguarda decisão.
- O reparo depende da aprovação pública do orçamento.
- A conclusão depende do reparo iniciado.
- A entrega só pode ser registrada após a conclusão.
- A aprovação pública é válida por sete dias.
- Alterações em um orçamento já aprovado invalidam a decisão anterior.
- O faturamento considera ordens com status concluído ou entregue.
- Clientes vinculados a OS não podem ser excluídos.
- Componentes vinculados a OS não podem ser excluídos.
- A exclusão de uma OS devolve ao estoque as quantidades que haviam sido baixadas.
- Uma OS concluída ou entregue não pode ser editada.
- Uma OS entregue mantém a data de conclusão e registra a data de saída.

## Deploy no Render

1. Crie um **Web Service** no Render conectado ao repositório.
2. Configure:

- Build Command: `npm install`
- Start Command: `npm start`

3. Configure as variáveis de ambiente:

- `MONGODB_URI`
- `SESSION_SECRET`
- `REGISTRATION_CODE`
- `PUBLIC_BASE_URL`
- `NODE_ENV=production`

`PORT` é fornecido pelo Render e não precisa ser definido manualmente.

No MongoDB Atlas:

- autorize o acesso à rede do Render;
- configure um usuário com acesso ao banco;
- informe a URI completa em `MONGODB_URI`;
- mantenha o segredo da sessão fora do repositório.

O cookie de sessão usa HTTPS seguro quando `NODE_ENV=production`.

## Deploy na Vercel

O repositório possui uma entrada serverless em `api/index.js` e a configuração em `vercel.json`.

Configure na Vercel:

- `MONGODB_URI`
- `SESSION_SECRET`
- `REGISTRATION_CODE`
- `NODE_ENV=production`
- `PUBLIC_BASE_URL=https://seu-dominio.vercel.app`

Como o MongoDB controla o armazenamento das sessões, o uso do projeto em ambiente serverless depende de uma instância MongoDB acessível pela aplicação.

## Preparação para apresentação do TCC

Sugestão de demonstração:

1. Criar ou informar o acesso de um usuário.
2. Cadastrar pelo menos três clientes.
3. Cadastrar componentes em várias categorias.
4. Deixar pelo menos um componente com estoque baixo.
5. Abrir uma nova OS para um cliente.
6. Selecionar componentes e informar a mão de obra.
7. Gerar o link de aprovação.
8. Abrir o link público em outra aba ou dispositivo.
9. Aprovar ou recusar o orçamento.
10. Iniciar o reparo e demonstrar a baixa de estoque.
11. Concluir a OS e mostrar o faturamento no dashboard.
12. Registrar a retirada e mostrar o status entregue.
13. Gerar um relatório com filtros e exportar o CSV.
14. Demonstrar a impressão da via da empresa e do cliente.
15. Mostrar modo escuro, alto contraste e tamanhos de fonte.

## Observações de segurança

- Não enviar `.env`, senhas ou códigos de convite ao repositório.
- O `.gitignore` está configurado para ignorar arquivos `.env`.
- Use códigos e segredos diferentes em produção.
- Configure HTTPS em produção.
- Restrinja o acesso ao banco MongoDB com usuário e lista de redes permitidas.
- Compartilhe `REGISTRATION_CODE` somente com usuários autorizados.
