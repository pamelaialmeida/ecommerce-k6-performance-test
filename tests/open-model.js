import { check } from 'k6';
import { SharedArray } from 'k6/data';
import { generateUser, generateCategory, generateProduct } from '../helpers/data-generator.js';
import { recordErrorRate, recordProductsFound, recordOrderCreationTime, recordSuccessfulOrder } from '../metrics/metrics.js';
import { register, login } from '../requests/auth.js';
import { createCategory } from '../requests/categories.js';
import { createProduct, getProducts, searchProducts } from '../requests/products.js';
import { addToCart } from '../requests/cart.js';
import { createOrder, getOrders } from '../requests/orders.js';
import { ADMIN } from '../config/config.js';

// Leitura de massa de dados de teste de arquivo externo através de shared array (Data Driven Test).
// A massa de dados é lida uma vez e compartilhada entre todos os Virtual Users.
const searchData = new SharedArray('search data', function () {
    return JSON.parse(open('../test-data/search-data.json'));
});

export const options = {
    // Modelo aberto: utilizacao de scenarios com o executor ramping-arrival-rate, pois a carga eh baseada em throughput
    // (quantidade de jornadas iniciadas por segundo) e nao na quantidade de VUs. Esse executor so pode ser configurado dentro de scenarios.
    // O k6 inicia as jornadas no ritmo definido, independente do tempo de resposta da API, e cria mais VUs se precisar para manter o ritmo.
    // Mantive as mesmas 3 situacoes do modelo fechado: um estagio com carga baixa, um com carga media e um com carga alta.
    scenarios: {
        open_model: {
            executor: 'ramping-arrival-rate',
            startRate: 0,         // iniciando o teste com 0 jornadas por segundo
            timeUnit: '1s',       // o ritmo eh contado por segundo
            preAllocatedVUs: 50,  // quantidade de VUs criados pelo k6 antes do teste comecar
            maxVUs: 300,          // quantidade maxima de VUs que o k6 pode criar para manter o ritmo
            stages: [
                { duration: '30s', target: 1 },  // estagio de ramp-up: vai de 0 a 1 usuario iniciando a jornada a cada segundo, ao longo de 30 segundos
                { duration: '1m', target: 1 },   // estagio de steady state: mantem 1 novo usuario iniciando a jornada a cada segundo, por 1 minuto
                { duration: '30s', target: 6 },  // estagio de ramp-up para carga media: sobe para 6 novos usuarios iniciando a jornada a cada segundo, ao longo de 30 segundos
                { duration: '1m', target: 6 },   // estagio de steady state: mantem 6 novos usuarios iniciando a jornada a cada segundo, por 1 minuto
                { duration: '30s', target: 12 }, // estagio de ramp-up para carga alta: sobe para 12 novos usuarios iniciando a jornada a cada segundo, ao longo de 30 segundos
                { duration: '2m', target: 12 },  // estagio de steady state: mantem 12 novos usuarios iniciando a jornada a cada segundo, por 2 minutos
                { duration: '30s', target: 0 },  // estagio de ramp-down: vai de 12 a 0 novos usuarios iniciando a jornada a cada segundo, ao longo de 30 segundos
            ],
        },
    },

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

// Durante o teste, o k6 inicia uma jornada de compra no ritmo definido no scenario
export default function (productId) {
    // Step 1 -> Cadastrar usuario com dados randomicos, e verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) para o endpoint de cadastro.
    const user = generateUser();
    const registerResponse = register(user);
    check(registerResponse, { 'post register: usuario criado com sucesso -> statusCode 201': (r) => r.status === 201 });
    recordErrorRate(registerResponse, 'register');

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

    // Utilizacao da massa de dados de arquivo externo para sortear uma linha com o termo de busca e a categoria usados nos proximos steps.
    const search = searchData[Math.floor(Math.random() * searchData.length)];

    // Step 3 -> Listar produtos filtrando pela categoria sorteada da massa de dados, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) para o endpoint de listagem de produtos.
    const productsResponse = getProducts(`category=${search.category}`);
    check(productsResponse, { 'get products: produtos listados com sucesso -> statusCode 200': (r) => r.status === 200 });
    recordErrorRate(productsResponse, 'get_products');

    // Step 4 -> Buscar produtos pelo termo sorteado da massa de dados, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) e quantidade de produtos encontrados na busca.
    const searchResponse = searchProducts(`q=${search.product}`);
    check(searchResponse, { 'get search/products: busca realizada com sucesso -> statusCode 200': (r) => r.status === 200 });
    recordErrorRate(searchResponse, 'search_products');
    recordProductsFound(searchResponse);

    // Step 5 -> Adicionar ao carrinho o produto criado no setup, utilizando o token obtido no login, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) para o endpoint de carrinho.
    const cartResponse = addToCart(productId, 1, token);
    check(cartResponse, { 'post cart/items: produto adicionado ao carrinho com sucesso -> statusCode 201': (r) => r.status === 201 });
    recordErrorRate(cartResponse, 'add_to_cart');

    // Step 6 -> Criar pedido com os itens do carrinho, utilizando o token obtido no login, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta), tempo de criacao do pedido e quantidade de pedidos criados com sucesso.
    const orderResponse = createOrder(token);
    check(orderResponse, { 'post orders: pedido criado com sucesso -> statusCode 201': (r) => r.status === 201 });
    recordErrorRate(orderResponse, 'create_order');
    recordOrderCreationTime(orderResponse);
    recordSuccessfulOrder(orderResponse);

    // Step 7 -> Listar os pedidos do usuario, utilizando o token obtido no login, verificar o status code da resposta.
    // Registrar taxa de erro da aplicacao (status 5xx ou sem resposta) para o endpoint de listagem de pedidos.
    const ordersResponse = getOrders(token);
    check(ordersResponse, { 'get orders: pedidos listados com sucesso -> statusCode 200': (r) => r.status === 200 });
    recordErrorRate(ordersResponse, 'get_orders');
}