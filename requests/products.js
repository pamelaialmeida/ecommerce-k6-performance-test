import http from 'k6/http';
import { BASE_URL } from '../config/config.js'; 

// Requests de produtos -> cadastro, listagem e busca de produtos.

export function createProduct(productData, token) {
    return http.post(`${BASE_URL}/products`, 
        JSON.stringify(productData), 
        { 
            headers: { 
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            tags: { endpoint: 'create_product'}
        }
    );
}

export function getProducts(queryParams = '') {
  return http.get(`${BASE_URL}/products?${queryParams}`, {
    tags: { endpoint: 'get_products' }
  });
}

export function searchProducts(queryParams = '') {
  return http.get(`${BASE_URL}/search/products?${queryParams}`, {
    tags: { endpoint: 'search_products' }
  });
}



