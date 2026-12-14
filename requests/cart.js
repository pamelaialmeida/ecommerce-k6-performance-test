import http from 'k6/http';
import { BASE_URL } from '../config/config.js'; 

// Requests de carrinho -> adicionar produto ao carrinho.

export function addToCart(productId, quantity, token) {
    return http.post(`${BASE_URL}/cart/items`, 
        JSON.stringify({
          productId: productId,
          quantity: quantity
        }), 
        { 
            headers: { 
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            tags: { endpoint: 'add_to_cart'}
        }
    );
}

