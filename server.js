'use strict';

const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'tu_clave_secreta_super_segura_cambiala_en_produccion'; // ⚠️ Cambiar en producción
const SALT_ROUNDS = 10;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// Configuración de la base de datos
const dbConfig = {
  host: 'localhost',
  user: 'Admin',
  password: 'Ban250604*',
  database: 'company',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

// Pool de conexiones
const pool = mysql.createPool(dbConfig);

// ==================== MIDDLEWARE DE AUTENTICACIÓN ====================

/**
 * Middleware para verificar el token JWT
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Acceso denegado. Token no proporcionado.'
    });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: 'Token inválido o expirado'
      });
    }
    req.user = user;
    next();
  });
}

/**
 * Middleware para verificar rol de administrador
 */
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Acceso denegado. Se requieren privilegios de administrador.'
    });
  }
  next();
}

// ==================== ENDPOINTS DE AUTENTICACIÓN ====================

/**
 * POST /api/auth/register
 * Registrar nuevo usuario
 */
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, email, full_name, role } = req.body;

    // Validaciones
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Usuario y contraseña son requeridos'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'La contraseña debe tener al menos 6 caracteres'
      });
    }

    // Verificar si el usuario ya existe
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'El usuario ya existe'
      });
    }

    // Hashear contraseña
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    // Insertar usuario
    const [result] = await pool.query(
      'INSERT INTO users (username, password, email, full_name, role) VALUES (?, ?, ?, ?, ?)',
      [username, hashedPassword, email || null, full_name || null, role || 'user']
    );

    res.status(201).json({
      success: true,
      message: 'Usuario registrado exitosamente',
      data: {
        id: result.insertId,
        username
      }
    });
  } catch (error) {
    console.error('Error en registro:', error);
    res.status(500).json({
      success: false,
      message: 'Error al registrar usuario',
      error: error.message
    });
  }
});

/**
 * POST /api/auth/login
 * Iniciar sesión
 */
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validaciones
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Usuario y contraseña son requeridos'
      });
    }

    // Buscar usuario
    const [users] = await pool.query(
      'SELECT * FROM users WHERE username = ?',
      [username]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    const user = users[0];

    // Verificar contraseña
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    // Actualizar último login
    await pool.query(
      'UPDATE users SET last_login = NOW() WHERE id = ?',
      [user.id]
    );

    // Generar token JWT
    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      success: true,
      message: 'Login exitoso',
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          full_name: user.full_name,
          role: user.role
        }
      }
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({
      success: false,
      message: 'Error al iniciar sesión',
      error: error.message
    });
  }
});

/**
 * GET /api/auth/verify
 * Verificar token válido
 */
app.get('/api/auth/verify', authenticateToken, (req, res) => {
  res.json({
    success: true,
    data: {
      user: req.user
    }
  });
});

/**
 * POST /api/auth/logout
 * Cerrar sesión (del lado del cliente)
 */
app.post('/api/auth/logout', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'Sesión cerrada exitosamente'
  });
});

// ==================== ENDPOINTS DE EMPLEADOS (PROTEGIDOS) ====================

/**
 * GET /api/employees
 * Obtiene todos los empleados (requiere autenticación)
 */
app.get('/api/employees', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        e.Ssn,
        e.Fname,
        e.Minit,
        e.Lname,
        e.Bdate,
        e.Address,
        e.Sex,
        e.Salary,
        e.Super_ssn,
        e.Dno,
        d.Dname as Department_name
      FROM employee e
      LEFT JOIN department d ON e.Dno = d.Dnumber
      ORDER BY e.Lname, e.Fname
    `);
    res.json({
      success: true,
      data: rows,
      count: rows.length
    });
  } catch (error) {
    console.error('Error al obtener empleados:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener los empleados',
      error: error.message
    });
  }
});

/**
 * GET /api/employees/:ssn
 * Obtiene un empleado específico (requiere autenticación)
 */
app.get('/api/employees/:ssn', authenticateToken, async (req, res) => {
  try {
    const { ssn } = req.params;
    const [rows] = await pool.query(`
      SELECT
        e.*,
        d.Dname as Department_name
      FROM employee e
      LEFT JOIN department d ON e.Dno = d.Dnumber
      WHERE e.Ssn = ?
    `, [ssn]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Empleado no encontrado'
      });
    }

    res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error('Error al obtener empleado:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener el empleado',
      error: error.message
    });
  }
});

/**
 * POST /api/employees
 * Crea un nuevo empleado (requiere autenticación y rol admin)
 */
app.post('/api/employees', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno } = req.body;

    // Validaciones básicas
    if (!Fname || !Lname || !Ssn || !Dno) {
      return res.status(400).json({
        success: false,
        message: 'Faltan campos requeridos: Fname, Lname, Ssn, Dno'
      });
    }

    // Verificar que el SSN tenga 9 caracteres
    if (Ssn.length !== 9) {
      return res.status(400).json({
        success: false,
        message: 'El SSN debe tener exactamente 9 caracteres'
      });
    }

    const [result] = await pool.query(`
      INSERT INTO employee
      (Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [Fname, Minit || null, Lname, Ssn, Bdate || null, Address || null,
        Sex || null, Salary || null, Super_ssn || null, Dno]);

    res.status(201).json({
      success: true,
      message: 'Empleado creado exitosamente',
      data: { Ssn }
    });
  } catch (error) {
    console.error('Error al crear empleado:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'Ya existe un empleado con ese SSN'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error al crear el empleado',
      error: error.message
    });
  }
});

/**
 * PUT /api/employees/:ssn
 * Actualiza un empleado (requiere autenticación y rol admin)
 */
app.put('/api/employees/:ssn', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { ssn } = req.params;
    const { Fname, Minit, Lname, Bdate, Address, Sex, Salary, Super_ssn, Dno } = req.body;

    const [existing] = await pool.query('SELECT Ssn FROM employee WHERE Ssn = ?', [ssn]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Empleado no encontrado'
      });
    }

    await pool.query(`
      UPDATE employee
      SET Fname = ?, Minit = ?, Lname = ?, Bdate = ?,
          Address = ?, Sex = ?, Salary = ?, Super_ssn = ?, Dno = ?
      WHERE Ssn = ?
    `, [Fname, Minit || null, Lname, Bdate || null, Address || null,
        Sex || null, Salary || null, Super_ssn || null, Dno, ssn]);

    res.json({
      success: true,
      message: 'Empleado actualizado exitosamente',
      data: { Ssn: ssn }
    });
  } catch (error) {
    console.error('Error al actualizar empleado:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar el empleado',
      error: error.message
    });
  }
});

/**
 * DELETE /api/employees/:ssn
 * Elimina un empleado (requiere autenticación y rol admin)
 */
app.delete('/api/employees/:ssn', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { ssn } = req.params;

    const [existing] = await pool.query('SELECT Ssn FROM employee WHERE Ssn = ?', [ssn]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Empleado no encontrado'
      });
    }

    await pool.query('DELETE FROM employee WHERE Ssn = ?', [ssn]);

    res.json({
      success: true,
      message: 'Empleado eliminado exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar empleado:', error);

    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        success: false,
        message: 'No se puede eliminar: el empleado tiene dependencias asociadas'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error al eliminar el empleado',
      error: error.message
    });
  }
});

/**
 * GET /api/departments
 * Obtiene todos los departamentos (requiere autenticación)
 */
app.get('/api/departments', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM department ORDER BY Dname');
    res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Error al obtener departamentos:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener los departamentos',
      error: error.message
    });
  }
});

// ==================== MANEJO DE ERRORES ====================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint no encontrado'
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`✅ Servidor RESTful corriendo en http://localhost:${PORT}`);
  console.log(`📊 API disponible en http://localhost:${PORT}/api`);
  console.log(`🔐 Sistema de autenticación JWT activo`);
});

// Manejo de cierre graceful
process.on('SIGINT', async () => {
  console.log('\n🛑 Cerrando servidor...');
  await pool.end();
  process.exit(0);
});