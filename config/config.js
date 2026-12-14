// Configuracao de base URL para atender o requisito de utilizar variaveis de ambiente no projeto.
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Dados de login do admin fixos so porque eles ja foram expostos no readme da API
// porem em um projeto real, esses dados deveriam ser variaveis de ambiente por exemplo, mas nunca estarem fixa em codigo.
export const ADMIN = {
    email: 'admin@ecommerce.local',
    password: '123456',
};