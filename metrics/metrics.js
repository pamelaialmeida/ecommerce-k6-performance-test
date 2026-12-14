import { Counter, Gauge, Rate, Trend } from 'k6/metrics';

// Criacao de metricas customizadas para atender requisito do projeto final.
// Criei em arquivo separado visto que serao usadas tanto nos testes de close modal quanto nos de open model.

// Metrica do tipo COUNTER -> Contar quantidade de pedidos criados com sucesso
const successfulOrders = new Counter('successful_orders');

// Metrica do tipo GAUGE -> Contar quantidade de produtos encontrados na busca
const productsFound = new Gauge('products_found');

// Metrica do tipo RATE -> Medir a porcentagem de erros da aplicacao, sendo considerados status 5xx ou sem resposta
const errorRate = new Rate('error_rate');

// Metrica do tipo TREND -> Medir o tempo de resposta da criacao de pedidos
const orderCreationTime = new Trend('order_creation_time', true);

// Funcao para registrar metrica de pedidos criados com sucesso
export function recordSuccessfulOrder(response) {
    if (response.status === 201) {
        successfulOrders.add(1);
    }
}

// Funcao para registrar metrica de produtos encontrados na busca
export function recordProductsFound(response) {
    if (response.status === 200) {
        productsFound.add(response.json('total'));
    }
}

// Funcao para registrar metrica de taxa de erros
export function recordErrorRate(response, endpoint) {
    errorRate.add(response.status >= 500 || response.status === 0, { endpoint: endpoint });
}

// Funcao para registrar metrica de tempo de resposta da criacao de pedidos
export function recordOrderCreationTime(response) {
    orderCreationTime.add(response.timings.duration);
}