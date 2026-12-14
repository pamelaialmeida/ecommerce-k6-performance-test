import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { generateUser, generateCategory, generateProduct } from '../helpers/data-generator.js';
import { recordErrorRate, recordProductsFound, recordOrderCreationTime, recordSuccessfulOrder } from '../metrics/metrics.js';
import { register, login } from '../requests/auth.js';
import { createCategory } from '../requests/categories.js';
import { createProduct, getProducts, searchProducts } from '../requests/products.js';
import { addToCart } from '../requests/cart.js';
import { createOrder, getOrders } from '../requests/orders.js';
import { ADMIN } from '../config/config.js';

// Leitura de massa de dados de teste de arquivo externo atraves de shared array (Data Driven Test).
// A massa de dados é lida uma vez e compartilhada entre todos os Virtual Users.
const searchData = new SharedArray('search data', function () {
    return JSON.parse(open('../test-data/search-data.json'));
});

export const options = {
    // Modelo fechado: utilizacao de stages para simular ramp-up, steady state e ramp-down de carga.
    // Optei por fazer diferentes estagios, mantendo 3 situacoes: um com carga baixa, um com carga media e um com carga alta.
    // Fiz assim para poder analisar como a API se comporta em diferentes niveis de carga.
    stages: [
        { duration: '30s', target: 5 },   // estagio de ramp-up: vai de 0 a 5 VUs em 30 segundos
        { duration: '1m', target: 5 },    // estagio de steady state: mantem 5 VUs por 1 minuto -> mantendo carga baixa
        { duration: '30s', target: 50 },  // estagio de ramp-up para carga media: sobe para 50 VUs em 30 segundos
        { duration: '1m', target: 50 },   // estagio de steady state: mantem 50 VUs por 1 minuto -> mantendo carga media
        { duration: '30s', target: 120 }, // estagio de ramp-up para carga alta: sobe para 120 VUs em 30 segundos
        { duration: '2m', target: 120 },  // estagio de steady state: mantem 120 VUs por 2 minutos -> mantendo carga alta
        { duration: '30s', target: 0 },   // estagio de ramp-down: vai de 120 a 0 VUs em 30 segundos
    ],

    // Estabelecendo os Thresholds seguindo o SLO do enunciado para cada endpoint
    // Para poder analisar quais requests estao ou nao atendendo o SLO estabelecido, utilizei o recurso de tags do k6.
    // Nao coloquei thresholds para os endpoints que vao ser utilizados apenas no setup, pois nao fazem parte da jornada de compra do teste de carga.
    thresholds: {
        'http_req_duration{endpoint:register}': ['avg<400'],
        'http_req_duration{endpoint:login}': ['avg<400'],
        'http_req_duration{endpoint:get_products}': ['avg<400'],
        'http_req_duration{endpoint:search_products}': ['avg<400'],
        'http_req_duration{endpoint:add_to_cart}': ['avg<400'],
        'http_req_duration{endpoint:create_order}': ['avg<400'],
        'http_req_duration{endpoint:get_orders}': ['avg<400'],

        'error_rate{endpoint:register}': ['rate<0.01'],
        'error_rate{endpoint:login}': ['rate<0.01'],
        'error_rate{endpoint:get_products}': ['rate<0.01'],
        'error_rate{endpoint:search_products}': ['rate<0.01'],
        'error_rate{endpoint:add_to_cart}': ['rate<0.01'],
        'error_rate{endpoint:create_order}': ['rate<0.01'],
        'error_rate{endpoint:get_orders}': ['rate<0.01'],
    },
};

// Uso da funcao setup: durante o setup, faco o cadastro de uma categoria e de um produto que serao utilizados nos testes.
export function setup() {
    const adminLoginResponse = login(ADMIN.email, ADMIN.password);
    check(adminLoginResponse, { 'setup: login de admin realizado com sucesso -> statusCode 200': (r) => r.status === 200 });
    const adminToken = adminLoginResponse.json('token');

    const categoryResponse = createCategory(generateCategory(), adminToken);
    check(categoryResponse, { 'setup: categoria criada com sucesso -> statusCode 201': (r) => r.status === 201 });
    const categoryId = categoryResponse.json('id');

    // Alterei o stock do produto para um valor alto, para evitar que o teste de carga falhe por falta de estoque.
    const product = { ...generateProduct(categoryId), stock: 1000000 };
    const productResponse = createProduct(product, adminToken);
    check(productResponse, { 'setup: produto criado com sucesso -> statusCode 201': (r) => r.status === 201 });

    return productResponse.json('id');
}

// Durante o teste, cada VU executa uma jornada de compra
export default function (productId) {
    // Step 1 -> Cadastrar usuario com dados randomicos, e verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) para o endpoint de cadastro.
    const user = generateUser();
    const registerResponse = register(user);
    check(registerResponse, { 'post register: usuario criado com sucesso -> statusCode 201': (r) => r.status === 201 });
    recordErrorRate(registerResponse, 'register');
    sleep(1); // utilizacao do conceito de think time como solicitado nos requisitos do projeto, para simular o tempo que um usuario leva para pensar antes de realizar a proxima acao.

    // Step 2 -> Realizar login do usuario criado para obter token de autenticacao, verificar o status code da resposta e se o token foi retornado.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) para o endpoint de login.
    const loginResponse = login(user.email, user.password);
    check(loginResponse, {
        'post login: login realizado com sucesso -> statusCode 200': (r) => r.status === 200,
        'post login: token retornado': (r) => r.status === 200 && r.json('token') !== undefined,
    });
    recordErrorRate(loginResponse, 'login');
    // Extracao do token do usuario logado para ser utilizado nos proximos steps da jornada de compra, como solicitado nos requisitos do projeto.
    const token = loginResponse.json('token');
    sleep(1); // utilizacao do conceito de think time como solicitado nos requisitos do projeto, para simular o tempo que um usuario leva para pensar antes de realizar a proxima acao.

    // Utilizacao da massa de dados de arquivo externo para sortear uma linha com o termo de busca e a categoria usados nos proximos steps.
    const search = searchData[Math.floor(Math.random() * searchData.length)];

    // Step 3 -> Listar produtos filtrando pela categoria sorteada da massa de dados, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) para o endpoint de listagem de produtos.
    const productsResponse = getProducts(`category=${search.category}`);
    check(productsResponse, { 'get products: produtos listados com sucesso -> statusCode 200': (r) => r.status === 200 });
    recordErrorRate(productsResponse, 'get_products');
    sleep(1); // utilizacao do conceito de think time como solicitado nos requisitos do projeto, para simular o tempo que um usuario leva para pensar antes de realizar a proxima acao.

    // Step 4 -> Buscar produtos pelo termo sorteado da massa de dados, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) e quantidade de produtos encontrados na busca.
    const searchResponse = searchProducts(`q=${search.product}`);
    check(searchResponse, { 'get search/products: busca realizada com sucesso -> statusCode 200': (r) => r.status === 200 });
    recordErrorRate(searchResponse, 'search_products');
    recordProductsFound(searchResponse);
    sleep(1); // utilizacao do conceito de think time como solicitado nos requisitos do projeto, para simular o tempo que um usuario leva para pensar antes de realizar a proxima acao.

    // Step 5 -> Adicionar ao carrinho o produto criado no setup, utilizando o token obtido no login, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) para o endpoint de carrinho.
    const cartResponse = addToCart(productId, 1, token);
    check(cartResponse, { 'post cart/items: produto adicionado ao carrinho com sucesso -> statusCode 201': (r) => r.status === 201 });
    recordErrorRate(cartResponse, 'add_to_cart');
    sleep(1); // utilizacao do conceito de think time como solicitado nos requisitos do projeto, para simular o tempo que um usuario leva para pensar antes de realizar a proxima acao.

    // Step 6 -> Criar pedido com os itens do carrinho, utilizando o token obtido no login, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta), tempo de criacao do pedido e quantidade de pedidos criados com sucesso.
    const orderResponse = createOrder(token);
    check(orderResponse, { 'post orders: pedido criado com sucesso -> statusCode 201': (r) => r.status === 201 });
    recordErrorRate(orderResponse, 'create_order');
    recordOrderCreationTime(orderResponse);
    recordSuccessfulOrder(orderResponse);
    sleep(1); // utilizacao do conceito de think time como solicitado nos requisitos do projeto, para simular o tempo que um usuario leva para pensar antes de realizar a proxima acao.

    // Step 7 -> Listar os pedidos do usuario, utilizando o token obtido no login, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) para o endpoint de listagem de pedidos.
    const ordersResponse = getOrders(token);
    check(ordersResponse, { 'get orders: pedidos listados com sucesso -> statusCode 200': (r) => r.status === 200 });
    recordErrorRate(ordersResponse, 'get_orders');
    sleep(1); // utilizacao do conceito de think time como solicitado nos requisitos do projeto, para simular o tempo que um usuario leva para pensar antes de realizar a proxima acao.
}