/**
 * Sistema de Gestión de Empleados - Frontend con Autenticación
 * Proyecto Final - Ingeniería en Sistemas Computacionales
 */

'use strict';

(function () {
  const API_URL = 'http://localhost:3000/api';

  let currentEditSsn = null;
  let employeesData = [];
  let currentUser = null;

  window.addEventListener('load', init);

  function init() {
    if (!checkAuth()) {
      window.location.href = 'login.html';
      return;
    }

    setupEventListeners();
    loadUserInfo();
    loadEmployees();
    loadDepartments();
  }

  function checkAuth() {
    const token = localStorage.getItem('token');
    if (!token) return false;

    currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    return true;
  }

  function getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
  }

  function loadUserInfo() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    const userInfo = document.createElement('div');
    userInfo.className = 'user-info';
    userInfo.innerHTML = `
      <span class="user-name">👤 ${user.full_name || user.username}</span>
      <span class="user-role">${user.role === 'admin' ? '🔑 Admin' : '👨‍💼 Usuario'}</span>
      <button id="btn-logout" class="btn btn-secondary">🚪 Cerrar Sesión</button>
    `;

    document.querySelector('.controls-section').prepend(userInfo);
    document.getElementById('btn-logout').addEventListener('click', handleLogout);

    if (user.role !== 'admin') {
      document.getElementById('btn-add').style.display = 'none';
    }
  }

  async function handleLogout() {
    if (!confirm('¿Estás seguro de cerrar sesión?')) return;

    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
    } catch (err) {
      console.error('Error logout:', err);
    }

    localStorage.clear();
    window.location.href = 'login.html';
  }

  function setupEventListeners() {
    document.getElementById('btn-add').addEventListener('click', openAddModal);
    document.getElementById('btn-refresh').addEventListener('click', loadEmployees);
    document.getElementById('btn-close-modal').addEventListener('click', closeModal);
    document.getElementById('btn-cancel').addEventListener('click', closeModal);
    document.getElementById('employee-form').addEventListener('submit', handleFormSubmit);
    document.getElementById('search-input').addEventListener('input', handleSearch);

    document.getElementById('modal').addEventListener('click', e => {
      if (e.target === e.currentTarget) closeModal();
    });
  }

  // ==================== CRUD ====================

  async function loadEmployees() {
    try {
      showMessage('Cargando empleados...', 'info');

      const response = await fetch(`${API_URL}/employees`, {
        headers: getAuthHeaders()
      });

      await statusCheck(response);
      const result = await response.json();

      employeesData = result.data;
      displayEmployees(employeesData);
      updateEmployeeCount(result.count);

      showMessage(`✅ ${result.count} empleados cargados`, 'success');
    } catch (err) {
      console.error('Error loadEmployees:', err);
      showMessage('❌ No se pudieron cargar los empleados', 'error');
      displayError();
    }
  }

  async function createEmployee(data) {
    const response = await fetch(`${API_URL}/employees`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });

    await statusCheck(response);
    const result = await response.json();

    showMessage('✅ Empleado creado', 'success');
    closeModal();
    loadEmployees();
  }

  async function updateEmployee(ssn, data) {
    const response = await fetch(`${API_URL}/employees/${ssn}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });

    await statusCheck(response);
    const result = await response.json();

    showMessage('✅ Empleado actualizado', 'success');
    closeModal();
    loadEmployees();
  }

  async function deleteEmployee(ssn, name) {
    if (!confirm(`¿Eliminar a ${name}?`)) return;

    const response = await fetch(`${API_URL}/employees/${ssn}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });

    await statusCheck(response);
    showMessage('🗑️ Empleado eliminado', 'success');
    loadEmployees();
  }

  // ==================== FORMULARIOS ====================

  async function handleFormSubmit(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const data = Object.fromEntries([...formData.entries()].map(([k, v]) => [k, v.trim() || null]));

    if (data.Ssn && data.Ssn.length !== 9) {
      showMessage('❌ El SSN debe tener 9 dígitos', 'error');
      return;
    }

    const btn = document.getElementById('btn-submit');
    btn.disabled = true;
    btn.textContent = 'Guardando...';

    try {
      if (currentEditSsn) {
        await updateEmployee(currentEditSsn, data);
      } else {
        await createEmployee(data);
      }
    } catch (err) {
      showMessage('❌ Error al guardar', 'error');
    }

    btn.disabled = false;
    btn.innerHTML = '<span class="icon">💾</span> Guardar';
  }

  // ==================== MODAL ====================

  function openAddModal() {
    currentEditSsn = null;
    document.getElementById('modal-title').textContent = 'Agregar Nuevo Empleado';
    document.getElementById('employee-form').reset();
    document.getElementById('ssn').disabled = false;
    document.getElementById('modal').classList.remove('hidden');
  }

  async function openEditModal(ssn) {
    currentEditSsn = ssn;
    document.getElementById('modal-title').textContent = 'Editar Empleado';
    document.getElementById('ssn').disabled = true;

    try {
      const response = await fetch(`${API_URL}/employees/${ssn}`, {
        headers: getAuthHeaders()
      });

      await statusCheck(response);
      const { data } = await response.json();

      document.getElementById('fname').value = data.Fname || '';
      document.getElementById('minit').value = data.Minit || '';
      document.getElementById('lname').value = data.Lname || '';
      document.getElementById('ssn').value = data.Ssn;
      document.getElementById('bdate').value = data.Bdate ? data.Bdate.split('T')[0] : '';
      document.getElementById('sex').value = data.Sex || '';
      document.getElementById('address').value = data.Address || '';
      document.getElementById('salary').value = data.Salary || '';
      document.getElementById('dno').value = data.Dno || '';
      document.getElementById('super_ssn').value = data.Super_ssn || '';

      document.getElementById('modal').classList.remove('hidden');
    } catch (err) {
      showMessage('❌ Error al cargar empleado', 'error');
    }
  }

  function closeModal() {
    document.getElementById('modal').classList.add('hidden');
    document.getElementById('employee-form').reset();
    currentEditSsn = null;
  }

  // ==================== VISUALIZACIÓN ====================

  function displayEmployees(list) {
    const tbody = document.getElementById('employees-tbody');
    tbody.innerHTML = '';

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="no-data">No hay empleados registrados</td></tr>';
      return;
    }

    const isAdmin = currentUser?.role === 'admin';

    list.forEach(emp => {
      const tr = document.createElement('tr');
      const fullName = `${emp.Fname} ${emp.Minit || ''} ${emp.Lname}`.trim();
      const birth = emp.Bdate ? new Date(emp.Bdate).toLocaleDateString('es-MX') : 'N/A';
      const salary = emp.Salary
        ? `$${parseFloat(emp.Salary).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`
        : 'N/A';

      tr.innerHTML = `
        <td>${emp.Ssn}</td>
        <td><strong>${fullName}</strong></td>
        <td>${birth}</td>
        <td>${emp.Sex || 'N/A'}</td>
        <td>${emp.Department_name || 'Sin departamento'}</td>
        <td class="salary">${salary}</td>
        <td>
          ${
            isAdmin
              ? `
            <button class="btn-icon btn-edit" data-ssn="${emp.Ssn}">✏️</button>
            <button class="btn-icon btn-delete" data-ssn="${emp.Ssn}" data-name="${fullName}">🗑️</button>`
              : '<span style="color:#999">-</span>'
          }
        </td>
      `;

      tbody.appendChild(tr);
    });

    if (isAdmin) {
      document.querySelectorAll('.btn-edit').forEach(btn =>
        btn.addEventListener('click', () => openEditModal(btn.dataset.ssn))
      );

      document.querySelectorAll('.btn-delete').forEach(btn =>
        btn.addEventListener('click', () => deleteEmployee(btn.dataset.ssn, btn.dataset.name))
      );
    }
  }

  function updateEmployeeCount(count) {
    document.getElementById('employee-count').textContent =
      `${count} empleado${count !== 1 ? 's' : ''}`;
  }

  function handleSearch(e) {
    const term = e.target.value.toLowerCase();

    if (!term) {
      displayEmployees(employeesData);
      updateEmployeeCount(employeesData.length);
      return;
    }

    const filtered = employeesData.filter(emp => {
      const full = `${emp.Fname} ${emp.Minit || ''} ${emp.Lname}`.toLowerCase();
      return full.includes(term) || emp.Ssn.toLowerCase().includes(term);
    });

    displayEmployees(filtered);
    updateEmployeeCount(filtered.length);
  }

  async function loadDepartments() {
    try {
      const res = await fetch(`${API_URL}/departments`, {
        headers: getAuthHeaders()
      });

      await statusCheck(res);
      const { data } = await res.json();

      const select = document.getElementById('dno');
      select.innerHTML = '<option value="">Seleccionar departamento</option>';

      data.forEach(d => {
        const option = document.createElement('option');
        option.value = d.Dnumber;
        option.textContent = `${d.Dname} (${d.Dnumber})`;
        select.appendChild(option);
      });

    } catch (err) {
      console.error('Error loadDepartments:', err);
    }
  }

  function showMessage(msg, type = 'info') {
    const box = document.getElementById('message-container');
    box.textContent = msg;
    box.className = `message-container message-${type}`;
    box.classList.remove('hidden');

    setTimeout(() => box.classList.add('hidden'), 4000);
  }

  async function statusCheck(res) {
    if (!res.ok) {
      let errorMsg = 'Error en la petición';
      try {
        const err = await res.json();
        errorMsg = err.message || errorMsg;
      } catch {}
      throw new Error(errorMsg);
    }
    return res;
  }

})();
