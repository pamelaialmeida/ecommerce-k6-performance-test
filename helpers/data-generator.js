import faker from 'k6/x/faker';
import exec from 'k6/execution'; 

// Metodos helpers para gerar dados randomicos para serem utilizados nos testes
// de performance e atender o requisito de geracao dinamica de dados para cadastros sem repetir informacoes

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

// Metodo para gerar dados randomicos de categoria
export function generateCategory() {
  return {
    name: `${faker.product.productCategory()} ${generateUniqueId()}`,
  };
}

// Metodo para gerar dados randomicos de produto
export function generateProduct(categoryId) {
    return {
        name: `${faker.product.productName()} ${generateUniqueId()}`,
        description: faker.product.productDescription(),
        categoryId: categoryId,
        price: faker.payment.price(10, 1000),
        stock: faker.numbers.intRange(1, 100)
    }
}
