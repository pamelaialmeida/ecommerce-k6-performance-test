# Projeto de testes de performance com k6 - API de eCommerce

## Sumário

1. [Sobre o Projeto](#sobre-o-projeto)
2. [Pré-requisitos e instalação](#pré-requisitos-e-instalação)
3. [Como subir a API](#como-subir-a-api)
4. [Estrutura do projeto](#estrutura-do-projeto)
5. [Como executar os testes](#como-executar-os-testes)
6. [Como avaliar os resultados](#como-avaliar-os-resultados)
7. [Aplicação dos conceitos solicitados no projeto](#aplicação-dos-conceitos-solicitados-no-projeto)

---

## Sobre o Projeto

Projeto de testes de performance da [API de eCommerce](https://github.com/tiagotaq/ecommerce_performance_lab_api), feito com [k6](https://grafana.com/docs/k6/latest/).

Os testes simulam a jornada de compra de um cliente na loja:

1. Cadastrar um usuário novo
2. Fazer login e obter o token de autenticação
3. Listar produtos de uma categoria
4. Buscar produtos por um termo
5. Adicionar um produto ao carrinho
6. Criar o pedido
7. Listar os pedidos do usuário

A mesma jornada é executada em dois testes, um para cada modelo de carga:

- **Modelo fechado** ([`tests/closed-model.js`](tests/closed-model.js)): a carga é definida pela quantidade de usuários virtuais (VUs).
- **Modelo aberto** ([`tests/open-model.js`](tests/open-model.js)): a carga é definida pelo throughput, ou seja, pela quantidade de novos usuários que iniciam a jornada a cada segundo.

Os dois testes avaliam cada endpoint contra o SLO definido para a API e mostram, através dos thresholds, quais endpoints deixam de atendê-lo quando a carga aumenta.

---

## Pré-requisitos e instalação

> [!NOTE]
> **Ambiente considerado**
>
> As instruções deste README consideram o uso do **Windows com Git Bash** para baixar a API e o projeto de testes, instalar as ferramentas necessárias e executar os testes.

| Ferramenta | Para que serve | Como instalar |
| --- | --- | --- |
| Node.js 18 ou superior | Rodar a API | [nodejs.org](https://nodejs.org/) |
| Git | Clonar os repositórios | [git-scm.com](https://git-scm.com/) |
| k6 1.2 ou superior | Rodar os testes | `winget install k6 --source winget` |
| Extensão faker do k6 | Gerar dados randômicos | Não precisa ser instalada: a partir da versão 1.2, o k6 baixa a extensão sozinho na primeira execução (é necessário estar conectado à internet). |

Para conferir a versão do k6:

```bash
k6 version
```

Para clonar este projeto:

```bash
git clone https://github.com/pamelaialmeida/ecommerce-k6-performance-test.git
cd ecommerce-k6-performance-test
```

---

## Como subir a API

A API fica em outro repositório e precisa estar rodando durante todo o teste.

Em um terminal separado:

```bash
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
cd ecommerce_performance_lab_api
npm install
npm start
```

A API fica disponível em `http://localhost:3000`.

Para conferir se está no ar, abra `http://localhost:3000/status` no navegador.

A documentação dos endpoints (Swagger) fica em `http://localhost:3000/api-docs`.

> [!WARNING]
> **Atenção!** **Reinicie a API antes de cada teste** (`Ctrl + C` e `npm start`)
> A API guarda todos os dados em memória, por isso é preciso reiniciar ela para que cada execução comece com os dados iniciais e os resultados não sejam influenciados por dados de execuções anteriores.

---

## Estrutura do projeto

```text
ecommerce-k6-performance-test/
├── config/
│   └── config.js              Configuração de variáveis de ambiente e credenciais do admin
├── documentacao/
│   └── relatorios/            Relatórios HTML e resultados do terminal das execuções dos testes
├── helpers/
│   └── data-generator.js      Funções helper para geração de dados únicos para os cadastros
├── metrics/
│   └── metrics.js             Métricas customizadas
├── requests/                  Requests da API
│   ├── auth.js                Requests de cadastro e login de usuário
│   ├── categories.js          Requests de cadastro de categoria
│   ├── products.js            Requests de cadastro, listagem e busca de produtos
│   ├── cart.js                Requests de adição ao carrinho
│   └── orders.js              Requests de criação e listagem de pedidos
├── test-data/
│   └── search-data.json       Arquivo com massa de dados utilizada para as buscas
├── tests/                     Testes da API
│   ├── closed-model.js        Teste com modelo fechado (por VUs)
│   └── open-model.js          Teste com modelo aberto (por throughput)
└── README.md
```

---

## Como executar os testes

Todos os comandos abaixo são executados na pasta deste projeto, com a API rodando em outro terminal.

Os testes são executados um de cada vez, reiniciando a API antes de cada um.

### Teste do modelo fechado

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=relatorio-closed-model.html k6 run tests/closed-model.js
```

### Teste do modelo aberto

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=relatorio-open-model.html k6 run tests/open-model.js
```

### O que as variáveis do comando fazem

| Variável | Função |
| --- | --- |
| `K6_WEB_DASHBOARD=true` | Liga o web dashboard do k6. Enquanto o teste roda, o painel pode ser acompanhado em `http://127.0.0.1:5665`. |
| `K6_WEB_DASHBOARD_EXPORT=arquivo.html` | Salva o relatório do dashboard em HTML na pasta do projeto quando o teste termina. O arquivo não abre sozinho: abra-o no navegador. |
| `BASE_URL` (opcional) | Muda o endereço da API sem alterar o código. Exemplo: `k6 run -e BASE_URL=http://localhost:4000 tests/closed-model.js` |

---

## Como avaliar os resultados

### SLO da API

Valores esperados para todos os endpoints da API:

- **Latência/duração média das requests de até 400 ms**
- **Até 1% de erros**, considerando apenas erros da aplicação (status 5xx ou sem resposta), e não erros causados pelo teste ao enviar uma requisição inválida

O SLO foi transformado em thresholds para cada endpoint da jornada:

| Threshold | Significado |
| --- | --- |
| `http_req_duration{endpoint:...}: avg<400` | A duração média das requests do endpoint deve ser menor que 400 ms |
| `error_rate{endpoint:...}: rate<0.01` | A taxa de erros da aplicação no endpoint deve ser menor que 1% |

### Onde olhar no resultado do terminal

Quando o teste termina, o k6 mostra um resumo no terminal:

| Seção | O que mostra |
| --- | --- |
| `THRESHOLDS` | Cada threshold com ✓ (atendeu o SLO) ou ✗ (não atendeu) e o valor medido. |
| `TOTAL RESULTS` | Os checks: quantas validações passaram e quantas falharam, por check. |
| `CUSTOM` | As métricas customizadas: `error_rate` (por endpoint), `order_creation_time`, `products_found` e `successful_orders`. |
| `HTTP` | Duração das requests de cada endpoint (`avg`, `min`, `med`, `max`, `p(90)`, `p(95)`) e total de requests. |
| `EXECUTION` | Quantidade de jornadas executadas, duração média de cada jornada e VUs utilizados. |

> [!TIP]
> **Como identificar falhas de SLO**
>
> Se algum threshold não for atendido, o k6 termina com a mensagem `thresholds on metrics '...' have been crossed`, listando as métricas que ficaram fora do SLO. Isso indica que o teste encontrou endpoints que **não atendem ao SLO** com a carga aplicada.

### Relatório HTML

Arquivos gerados pelo `K6_WEB_DASHBOARD_EXPORT`:

- [Relatório do modelo fechado](relatorio-closed-model.html)
- [Relatório do modelo aberto](relatorio-open-model.html)

---

## Aplicação dos conceitos solicitados no projeto

### Conceitos

1. [Ramp-up](#1-ramp-up)
2. [Ramp-down](#2-ramp-down)
3. [Think Time](#3-think-time)
4. [Checks](#4-checks)
5. [Thresholds](#5-thresholds)
6. [Geração dinâmica de dados únicos](#6-geração-dinâmica-de-dados-únicos)
7. [Reaproveitamento de dados de outra request](#7-reaproveitamento-de-dados-de-outra-request)
8. [Variáveis de ambiente](#8-variáveis-de-ambiente)
9. [Massa de dados externa com SharedArray (Data Driven Test)](#9-massa-de-dados-externa-com-sharedarray-data-driven-test)
10. [Função setup](#10-função-setup)
11. [Métricas customizadas](#11-métricas-customizadas)
12. [Modelo fechado](#12-modelo-fechado)
13. [Modelo aberto](#13-modelo-aberto)
14. [Modularização](#14-modularização)

---

### 1. Ramp-up

* **Explicação:** ramp-up é o período inicial do teste em que a carga é aumentada aos poucos, durante o tempo definido, até a quantidade de usuários virtuais estipulada (modelo fechado) ou até a quantidade de novos usuários por segundo estipulada (modelo aberto). É configurado com `stages`, onde `duration` define o tempo e `target` define o valor a ser atingido.
* **Onde foi utilizado:** [tests/closed-model.js](tests/closed-model.js#L22-L30) e [tests/open-model.js](tests/open-model.js#L30-L38)

```js
// closed-model.js
stages: [
    { duration: '30s', target: 5 },   // estagio de ramp-up: vai de 0 a 5 VUs em 30 segundos
    ...
    { duration: '30s', target: 50 },  // estagio de ramp-up para carga media: sobe para 50 VUs em 30 segundos
    ...
    { duration: '30s', target: 120 }, // estagio de ramp-up para carga alta: sobe para 120 VUs em 30 segundos
    ...
],
```

```js
// open-model.js
stages: [
    { duration: '30s', target: 1 },  // estagio de ramp-up: vai de 0 a 1 usuario iniciando a jornada a cada segundo, ao longo de 30 segundos
    ...
    { duration: '30s', target: 6 },  // estagio de ramp-up para carga media: sobe para 6 novos usuarios iniciando a jornada a cada segundo, ao longo de 30 segundos
    ...
    { duration: '30s', target: 12 }, // estagio de ramp-up para carga alta: sobe para 12 novos usuarios iniciando a jornada a cada segundo, ao longo de 30 segundos
    ...
],
```

### 2. Ramp-down

* **Explicação:** ramp-down é o período final do teste em que a carga é reduzida aos poucos, durante o tempo definido, até zero. Também é configurado com `stages`, usando `target: 0` no último estágio.
* **Onde foi utilizado:** [tests/closed-model.js](tests/closed-model.js#L29) e [tests/open-model.js](tests/open-model.js#L37)

```js
// closed-model.js
stages: [
    ...
    { duration: '30s', target: 0 },   // estagio de ramp-down: vai de 120 a 0 VUs em 30 segundos
],
```

```js
// open-model.js
stages: [
    ...
    { duration: '30s', target: 0 },  // estagio de ramp-down: vai de 12 a 0 novos usuarios iniciando a jornada a cada segundo, ao longo de 30 segundos
],
```

### 3. Think Time

* **Explicação:** é uma pausa entre uma ação e outra do usuário virtual, simulando o tempo que uma pessoa real leva para ler a tela e decidir o próximo passo. No k6, é feita com `sleep()`.
* **Onde foi utilizado:** [tests/closed-model.js](tests/closed-model.js#L73-L134), depois de cada step da jornada

```js
// closed-model.js
export default function (productId) {
    ...
    recordErrorRate(registerResponse, 'register');
    sleep(1); // utilizacao do conceito de think time como solicitado nos requisitos do projeto, para simular o tempo que um usuario leva para pensar antes de realizar a proxima acao.
    ...
```

### 4. Checks

* **Explicação:** são as validações feitas nas respostas das requests, os asserts dos testes, como conferir o status code. Um check que falha não interrompe o teste, pois o k6 registra quantas validações passaram e quantas falharam.
* **Onde foi utilizado:** [tests/closed-model.js](tests/closed-model.js#L55-L134) e [tests/open-model.js](tests/open-model.js#L65-L137), depois de cada request

```js
// closed-model.js
export default function (productId) {
    ...
    check(registerResponse, { 'post register: usuario criado com sucesso -> statusCode 201': (r) => r.status === 201 });
    ...
```

```js
// open-model.js
export default function (productId) {
    ...
    check(loginResponse, {
        'post login: login realizado com sucesso -> statusCode 200': (r) => r.status === 200,
        'post login: token retornado': (r) => r.status === 200 && r.json('token') !== undefined,
    });
    ...
```

### 5. Thresholds

* **Explicação:** são os critérios de aprovação do teste. Cada threshold define um limite para uma métrica e, no final, o k6 mostra se esse limite foi respeitado ou não. Foram usados para validar o SLO da API em cada endpoint da jornada.
* **Onde foi utilizado:** [tests/closed-model.js](tests/closed-model.js#L35-L51) e [tests/open-model.js](tests/open-model.js#L45-L61)

```js
// closed-model.js
thresholds: {
    'http_req_duration{endpoint:register}': ['avg<400'],
    'http_req_duration{endpoint:login}': ['avg<400'],
    ...
    'error_rate{endpoint:register}': ['rate<0.01'],
    'error_rate{endpoint:login}': ['rate<0.01'],
    ...
},
```

```js
// open-model.js
thresholds: {
    'http_req_duration{endpoint:register}': ['avg<400'],
    'http_req_duration{endpoint:login}': ['avg<400'],
    ...
    'error_rate{endpoint:register}': ['rate<0.01'],
    'error_rate{endpoint:login}': ['rate<0.01'],
    ...
},
```

### 6. Geração dinâmica de dados únicos

* **Explicação:** é a criação de dados novos a cada execução, para cadastros que não aceitam informações repetidas, como o e-mail do usuário.
* **Onde foi utilizado:** [helpers/data-generator.js](helpers/data-generator.js#L7-L21)

```js
// data-generator.js
// Metodo para gerar identificador unico
function generateUniqueId() {
  return `${Date.now()}_${exec.vu.idInTest}_${exec.vu.iterationInInstance}`;
}

// Metodo para gerar dados randomicos de usuario
export function generateUser() {
    const name = faker.person.firstName().toLowerCase();

    return {
        name: `${name}`,
        email: `${name}_${generateUniqueId()}@example.com`,
        password: '123456'
    }
}
```

### 7. Reaproveitamento de dados de outra request

* **Explicação:** é o uso de um dado retornado por uma request como entrada de outra request, como o token de autenticação ou o id de um registro criado.
* **Onde foi utilizado:** [tests/closed-model.js](tests/closed-model.js#L55-L134) e [tests/open-model.js](tests/open-model.js#L65-L137)

```js
// closed-model.js
export function setup() {
    ...
    const adminToken = adminLoginResponse.json('token');

    const categoryResponse = createCategory(generateCategory(), adminToken);
    ...
    const categoryId = categoryResponse.json('id');
    ...
    const product = { ...generateProduct(categoryId), stock: 1000000 };
    ...
    return productResponse.json('id');
}

export default function (productId) {
    ...
    const token = loginResponse.json('token');
    ...
    const cartResponse = addToCart(productId, 1, token);
    ...
    const orderResponse = createOrder(token);
    ...
    const ordersResponse = getOrders(token);
    ...
```

```js
// open-model.js
export function setup() {
    ...
    const adminToken = adminLoginResponse.json('token');

    const categoryResponse = createCategory(generateCategory(), adminToken);
    ...
    const categoryId = categoryResponse.json('id');
    ...
    const product = { ...generateProduct(categoryId), stock: 1000000 };
    ...
    return productResponse.json('id');
}

export default function (productId) {
    ...
    const token = loginResponse.json('token');
    ...
    const cartResponse = addToCart(productId, 1, token);
    ...
    const orderResponse = createOrder(token);
    ...
    const ordersResponse = getOrders(token);
    ...
```

### 8. Variáveis de ambiente

* **Explicação:** são valores informados na hora de executar o teste, sem precisar alterar o código. No k6, são lidas com `__ENV`.
* **Onde foi utilizado:** [config/config.js](config/config.js#L1-L2)

```js
// config.js
// Configuracao de base URL para atender o requisito de utilizar variaveis de ambiente no projeto.
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
```

### 9. Massa de dados externa com SharedArray (Data Driven Test)

* **Explicação:** os dados usados no teste ficam em um arquivo separado do código. O `SharedArray` lê esse arquivo uma única vez e compartilha os dados entre todos os usuários virtuais.
* **Onde foi utilizado:** [test-data/search-data.json](test-data/search-data.json), lido em [tests/closed-model.js](tests/closed-model.js#L14-L16) e [tests/open-model.js](tests/open-model.js#L14-L16)

```js
// closed-model.js
const searchData = new SharedArray('search data', function () {
    return JSON.parse(open('../test-data/search-data.json'));
});
...
const search = searchData[Math.floor(Math.random() * searchData.length)];
...
const productsResponse = getProducts(`category=${search.category}`);
...
const searchResponse = searchProducts(`q=${search.product}`);
```

```js
// open-model.js
const searchData = new SharedArray('search data', function () {
    return JSON.parse(open('../test-data/search-data.json'));
});
...
const search = searchData[Math.floor(Math.random() * searchData.length)];
...
const productsResponse = getProducts(`category=${search.category}`);
...
const searchResponse = searchProducts(`q=${search.product}`);
```

### 10. Função setup

* **Explicação:** é a função executada uma única vez, antes de a carga começar. O valor que ela retorna é passado como parâmetro para a função principal do teste.
* **Onde foi utilizado:** [tests/closed-model.js](tests/closed-model.js#L55-L70) e [tests/open-model.js](tests/open-model.js#L65-L80)

```js
// closed-model.js
export function setup() {
    const adminLoginResponse = login(ADMIN.email, ADMIN.password);
    ...
    const categoryResponse = createCategory(generateCategory(), adminToken);
    ...
    const productResponse = createProduct(product, adminToken);
    ...
    return productResponse.json('id');
}

export default function (productId) {
    ...
```

```js
// open-model.js
export function setup() {
    const adminLoginResponse = login(ADMIN.email, ADMIN.password);
    ...
    const categoryResponse = createCategory(generateCategory(), adminToken);
    ...
    const productResponse = createProduct(product, adminToken);
    ...
    return productResponse.json('id');
}

export default function (productId) {
    ...
```

### 11. Métricas customizadas

* **Explicação:** são métricas criadas além das que o k6 já mede. O k6 tem quatro tipos: Counter, Gauge, Rate e Trend.
* **Onde foi utilizado:** [metrics/metrics.js](metrics/metrics.js#L6-L23)

```js
// metrics.js
// Metrica do tipo COUNTER -> Contar quantidade de pedidos criados com sucesso
const successfulOrders = new Counter('successful_orders');
...

// Funcao para registrar metrica de pedidos criados com sucesso
export function recordSuccessfulOrder(response) {
    if (response.status === 201) {
        successfulOrders.add(1);
    }
}
```

### 12. Modelo fechado

* **Explicação:** a carga é definida pela quantidade de usuários virtuais (VUs). Cada VU só começa uma nova jornada depois de terminar a anterior.
* **Onde foi utilizado:** [tests/closed-model.js](tests/closed-model.js#L18-L30)

```js
// closed-model.js
export const options = {
    stages: [
        { duration: '30s', target: 5 },   // estagio de ramp-up: vai de 0 a 5 VUs em 30 segundos
        { duration: '1m', target: 5 },    // estagio de steady state: mantem 5 VUs por 1 minuto -> mantendo carga baixa
        { duration: '30s', target: 50 },  // estagio de ramp-up para carga media: sobe para 50 VUs em 30 segundos
        { duration: '1m', target: 50 },   // estagio de steady state: mantem 50 VUs por 1 minuto -> mantendo carga media
        { duration: '30s', target: 120 }, // estagio de ramp-up para carga alta: sobe para 120 VUs em 30 segundos
        { duration: '2m', target: 120 },  // estagio de steady state: mantem 120 VUs por 2 minutos -> mantendo carga alta
        { duration: '30s', target: 0 },   // estagio de ramp-down: vai de 120 a 0 VUs em 30 segundos
    ],
    ...
```

### 13. Modelo aberto

* **Explicação:** a carga é definida pelo throughput, ou seja, pela quantidade de novos usuários que iniciam a jornada a cada segundo, independentemente do tempo de resposta da API.
* **Onde foi utilizado:** [tests/open-model.js](tests/open-model.js#L18-L40)

```js
// open-model.js
scenarios: {
    open_model: {
        executor: 'ramping-arrival-rate',
        startRate: 0,         // iniciando o teste com 0 jornadas por segundo
        timeUnit: '1s',       // o ritmo eh contado por segundo
        preAllocatedVUs: 50,  // quantidade de VUs criados pelo k6 antes do teste comecar
        maxVUs: 300,          // quantidade maxima de VUs que o k6 pode criar para manter o ritmo
        stages: [
            ...
        ],
    },
},
```

### 14. Modularização

* **Explicação:** é a divisão do código em arquivos e pastas por responsabilidade, para reaproveitar código entre os testes e facilitar a manutenção.
* **Onde foi utilizado:** na [estrutura do projeto](#estrutura-do-projeto)

```text
ecommerce-k6-performance-test/
├── config/
│   └── config.js
├── helpers/
│   └── data-generator.js
├── metrics/
│   └── metrics.js
├── requests/
│   ├── auth.js
│   ├── categories.js
│   ├── products.js
│   ├── cart.js
│   └── orders.js
├── test-data/
│   └── search-data.json
└── tests/
    ├── closed-model.js
    └── open-model.js
```