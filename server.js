const express = require('express');
const session = require('express-session');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs/promises');

const apiRoutes = require('./routes/api');
const authRoutes = require('./routes/auth');
const { requireAuth } = require('./middlewares/authMiddleware');
const authService = require('./services/authService');
const storage = require('./services/jsonStorage');

const app = express();
const PORT = process.env.PORT || 3000;

// 1. Middlewares globales
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Configuración de Sesión
app.use(session({
    secret: 'clave-super-secreta-tecnicos-2024',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 3600000 } // 1 hora de inactividad
}));

// 2. Habilitar CORS simple para que otros frontends puedan consumir datos JSON
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
});

// 3. Archivos estáticos (públicos)
app.use(express.static(path.join(__dirname, 'public')));

// 4. Servir archivos JSON puros desde la carpeta data
app.use('/data', express.static(path.join(__dirname, 'data')));

// 5. Proteger la página principal
app.get('/', requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 4. Rutas
app.use('/api/auth', authRoutes);
app.use('/api', requireAuth, apiRoutes); // Proteger API de finanzas

// 5. Inicializar datos (Seed Admin User)
async function initServer() {
    try {
        await authService.seedAdminUser();
        await storage.seedDiaryFile();
        app.listen(PORT, () => {
            console.log(`✅ Servidor corriendo en http://localhost:${PORT}`);
            console.log(`🔒 Usuario Admin por defecto: admin / Contraseña: admin123`);
        });
    } catch (error) {
        console.error('❌ Error al iniciar el servidor:', error);
    }
}

initServer();