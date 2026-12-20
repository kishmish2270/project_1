const crypto = require('node:crypto');
const path = require('node:path');
const express = require('express');
const repo = require('../db/database');

const app = express();
const sessions = new Map();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '..', 'public')));

function parseCookies(req) {
    const header = req.headers.cookie || '';
    return Object.fromEntries(
        header
            .split(';')
            .map((part) => part.trim().split('='))
            .filter(([k]) => k)
            .map(([k, v]) => [k, decodeURIComponent(v || '')])
    );
}

function getSession(req) {
    const token = parseCookies(req).sid;
    return token ? sessions.get(token) : null;
}

function setSession(res, payload) {
    const token = crypto.randomBytes(16).toString('hex');
    sessions.set(token, payload);
    res.setHeader('Set-Cookie', `sid=${token}; Path=/; HttpOnly`);
}

app.get('/', (req, res) => res.redirect('/login.html'));

app.post('/api/register', (req, res) => {
    const { login = '', password = '', fullname = '', phone = '', email = '' } = req.body;
    const loginOk = /^[A-Za-z0-9]{6,}$/.test(login);
    const passOk = password.length >= 8;
    const nameOk = /^[А-Яа-яЁё\s]+$/.test(fullname.trim()) && fullname.trim().length > 0;
    const phoneOk = /^8\(\d{3}\)\d{3}-\d{2}-\d{2}$/.test(phone);
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (!loginOk || !passOk || !nameOk || !phoneOk || !emailOk) {
        return res.status(400).json({ error: 'Проверьте формат всех полей регистрации.' });
    }

    try {
        repo.createUser({
            login,
            password,
            fullname: fullname.trim(),
            phone,
            email
        });
        res.status(201).json({ ok: true });
    } catch {
        res.status(409).json({ error: 'Пользователь с таким логином уже существует.' });
    }
});

app.post('/api/login', (req, res) => {
    const { login = '', password = '' } = req.body;

    if (login === 'Conf2027' && password === 'Demo77') {
        setSession(res, { role: 'admin', login });
        return res.json({ ok: true, redirect: '/admin.html' });
    }

    const user = repo.findUserByLogin(login);
    if (!user || user.password !== password) {
        return res.status(401).json({ error: 'Неверный логин или пароль.' });
    }

    setSession(res, { role: 'user', userId: user.id, login: user.login });
    res.json({ ok: true, redirect: '/requests.html' });
});

app.get('/api/requests', (req, res) => {
    const session = getSession(req);
    if (!session || session.role !== 'user') {
        return res.status(401).json({ error: 'Требуется вход.' });
    }
    res.json(repo.getRequestsByUser(session.userId));
});

app.post('/api/requests', (req, res) => {
    const session = getSession(req);
    if (!session || session.role !== 'user') {
        return res.status(401).json({ error: 'Требуется вход.' });
    }
    const { room = '', start_date = '', payment = '' } = req.body;
    if (!room.trim() || !start_date.trim() || !payment.trim()) {
        return res.status(400).json({ error: 'Заполните все поля заявки.' });
    }
    repo.createRequest({
        userId: session.userId,
        room: room.trim(),
        startDate: start_date.trim(),
        payment: payment.trim()
    });
    res.status(201).json({ ok: true });
});

app.post('/api/requests/:id/review', (req, res) => {
    const session = getSession(req);
    if (!session || session.role !== 'user') {
        return res.status(401).json({ error: 'Требуется вход.' });
    }
    repo.saveReview(Number(req.params.id), session.userId, String(req.body.review || '').trim());
    res.json({ ok: true });
});

app.get('/api/admin/requests', (req, res) => {
    const session = getSession(req);
    if (!session || session.role !== 'admin') {
        return res.status(403).json({ error: 'Доступ только для администратора.' });
    }
    res.json(repo.getAllRequests());
});

app.post('/api/admin/requests/:id/status', (req, res) => {
    const session = getSession(req);
    if (!session || session.role !== 'admin') {
        return res.status(403).json({ error: 'Доступ только для администратора.' });
    }
    const allowed = ['Новая', 'Мероприятие назначено', 'Завершено'];
    const status = String(req.body.status || '');
    if (!allowed.includes(status)) {
        return res.status(400).json({ error: 'Недопустимый статус.' });
    }
    repo.updateStatus(Number(req.params.id), status);
    res.json({ ok: true });
});

app.listen(3000, () => {
    console.log('Server running on http://localhost:3000');
});
