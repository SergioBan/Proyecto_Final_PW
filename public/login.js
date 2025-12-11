/**
 * Sistema de Login - Frontend
 * Proyecto Final - Ingeniería en Sistemas Computacionales
 */

'use strict';

(function () {
  const API_URL = 'http://localhost:3000/api';

  window.addEventListener('load', init);

  function init() {
    // Verificar si ya hay sesión activa
    if (localStorage.getItem('token')) {
      window.location.href = 'index.html';
      return;
    }

    setupEventListeners();
  }

  function setupEventListeners() {
    // Formulario de login
    document.getElementById('login-form')
            .addEventListener('submit', handleLogin);

    // Toggle password visibility
    document.getElementById('toggle-password')
            .addEventListener('click', togglePassword);

    // Enter en cualquier campo
    document.querySelectorAll('input').forEach(input => {
      input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          handleLogin(e);
        }
      });
    });
  }

  /**
   * Maneja el proceso de login
   */
  async function handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    // Validaciones básicas
    if (!username || !password) {
      showAlert('Por favor completa todos los campos', 'error');
      return;
    }

    const btnLogin = document.getElementById('btn-login');
    btnLogin.disabled = true;
    btnLogin.textContent = 'Iniciando sesión...';

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const result = await response.json();

      if (result.success) {
        // Guardar token y datos del usuario
        localStorage.setItem('token', result.data.token);
        localStorage.setItem('user', JSON.stringify(result.data.user));

        showAlert('¡Login exitoso! Redirigiendo...', 'success');

        setTimeout(() => {
          window.location.href = 'index.html';
        }, 1000);
      } else {
        showAlert(result.message || 'Credenciales inválidas', 'error');
        btnLogin.disabled = false;
        btnLogin.textContent = 'Iniciar Sesión';
      }

    } catch (error) {
      console.error('Error en login:', error);
      showAlert('Error al conectar con el servidor', 'error');
      btnLogin.disabled = false;
      btnLogin.textContent = 'Iniciar Sesión';
    }
  }

  /**
   * Toggle password visibility
   */
  function togglePassword() {
    const passwordInput = document.getElementById('password');
    const toggleBtn = document.getElementById('toggle-password');

    if (passwordInput.type === 'password') {
      passwordInput.type = 'text';
      toggleBtn.textContent = '🙈';
    } else {
      passwordInput.type = 'password';
      toggleBtn.textContent = '👁️';
    }
  }

  /**
   * Muestra alertas al usuario
   */
  function showAlert(message, type = 'error') {
    const container = document.getElementById('alert-container');
    container.innerHTML = `
      <div class="alert alert-${type}">
        ${message}
      </div>
    `;

    // Auto-ocultar después de 5 segundos
    setTimeout(() => {
      container.innerHTML = '';
    }, 5000);
  }

})();
