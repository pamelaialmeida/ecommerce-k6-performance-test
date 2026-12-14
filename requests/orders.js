import http from 'k6/http';
import { BASE_URL } from '../config/config.js'; 

// Requests de pedidos -> criacao e listagem.

export function createOrder(token) {
    return http.post(`${BASE_URL}/orders`, 
        null, 
        { 
            headers: { Authorization: `Bearer ${token}` },
            tags: { endpoint: 'create_order'}
        }
    );
}

export function getOrders(token, queryParams = '') {
  return http.get(`${BASE_URL}/orders?${queryParams}`, 
    {
      headers: { Authorization: `Bearer ${token}` },
      tags: { endpoint: 'get_orders' }
    }
  );
}

