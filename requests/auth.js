import http from 'k6/http';
import { BASE_URL } from '../config/config.js'; 

// Requests de autenticacao -> cadastro e login.

export function register(userData) {
    return http.post(`${BASE_URL}/auth/register`, 
        JSON.stringify(userData), 
        { 
            headers: { 'Content-Type': 'application/json'},
            tags: { endpoint: 'register'}
        }
    );
}

export function login(email, password) {
    return http.post(`${BASE_URL}/auth/login`, 
        JSON.stringify({
            email: email,
            password: password
        }), 
        { 
            headers: { 'Content-Type': 'application/json'},
            tags: { endpoint: 'login'}
        }
    );
}