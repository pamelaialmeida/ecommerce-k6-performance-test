import http from 'k6/http';
import { BASE_URL } from '../config/config.js';

// Requests de categorias -> cadastro de categoria.

export function createCategory(categoryData, token) {
    return http.post(`${BASE_URL}/categories`,
        JSON.stringify(categoryData),
        {
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            tags: { endpoint: 'create_category' }
        }
    );
}