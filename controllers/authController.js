const authService = require('../services/authService');

exports.login = async (req, res) => {
    const { username, password } = req.body;
    try {
        const user = await authService.findUser(username);
        if (!user || !authService.verifyPassword(password, user.password)) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }
        // Guardar en sesión (sin la contraseña)
        req.session.user = { username: user.username, role: user.role };
        res.json({ success: true, user: req.session.user });
    } catch (error) {
        res.status(500).json({ error: 'Error interno en autenticación' });
    }
};

exports.logout = (req, res) => {
    req.session.destroy(err => {
        if (err) return res.status(500).json({ error: 'No se pudo cerrar sesión' });
        res.json({ success: true });
    });
};

exports.checkSession = (req, res) => {
    if (req.session.user) return res.json({ logged: true, user: req.session.user });
    res.json({ logged: false });
};