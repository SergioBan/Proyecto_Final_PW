/**
 * Script para inicializar usuarios en el sistema
 * Ejecutar con: node init_users.js
 */

const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;

const dbConfig = {
  host: 'localhost',
  user: 'Admin',
  password: 'Ban250604*',
  database: 'company'
};

const initialUsers = [
  {
    username: 'admin',
    password: 'admin123',
    email: 'admin@company.com',
    full_name: 'Administrador del Sistema',
    role: 'admin'
  },
  {
    username: 'usuario1',
    password: 'user123',
    email: 'user1@company.com',
    full_name: 'Usuario de Prueba 1',
    role: 'user'
  },
  {
    username: 'jsmith',
    password: 'john123',
    email: 'jsmith@company.com',
    full_name: 'John Smith',
    role: 'user'
  }
];

async function initializeUsers() {
  let connection;

  try {
    console.log('🔌 Conectando a la base de datos...');
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Conectado\n');

    // Crear tabla usuarios
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        email VARCHAR(100),
        full_name VARCHAR(100),
        role ENUM('admin','user') DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_login TIMESTAMP NULL
      ) ENGINE=InnoDB;
    `);

    console.log('📦 Tabla lista\n');

    // Insertar usuarios iniciales
    for (const user of initialUsers) {
      try {
        const hashed = await bcrypt.hash(user.password, SALT_ROUNDS);

        await connection.query(
          'INSERT INTO users (username, password, email, full_name, role) VALUES (?, ?, ?, ?, ?)',
          [user.username, hashed, user.email, user.full_name, user.role]
        );

        console.log(`✅ Usuario creado: ${user.username}`);

      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          console.log(`⚠️  Usuario ya existe: ${user.username}`);
        } else {
          console.error(`❌ Error creando ${user.username}: ${err.message}`);
        }
      }
    }

    // Mostrar resumen final
    const [users] = await connection.query(
      'SELECT username, email, role FROM users ORDER BY id'
    );

    console.log('\n📊 Usuarios en el sistema:');
    console.table(users);

    console.log('\n🔑 Credenciales iniciales:');
    console.log('Admin → admin / admin123');
    console.log('Usuario → usuario1 / user123');

  } catch (err) {
    console.error('❌ Error fatal:', err.message);

  } finally {
    if (connection) {
      await connection.end();
      console.log('\n🔌 Conexión cerrada');
    }
  }
}

initializeUsers();
