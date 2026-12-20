const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

class ConferenceRepository {
    constructor(dbPath, schemaPath) {
        this.db = new DatabaseSync(dbPath);
        const schema = fs.readFileSync(schemaPath, 'utf8');
        this.db.exec(schema);
    }

    createUser({ login, password, fullname, phone, email }) {
        const stmt = this.db.prepare(
            'INSERT INTO users (login, password, fullname, phone, email) VALUES (?, ?, ?, ?, ?)'
        );
        return stmt.run(login, password, fullname, phone, email);
    }

    findUserByLogin(login) {
        return this.db.prepare('SELECT * FROM users WHERE login = ?').get(login);
    }

    createRequest({ userId, room, startDate, payment }) {
        const stmt = this.db.prepare(
            'INSERT INTO requests (user_id, room, start_date, payment, status) VALUES (?, ?, ?, ?, ?)'
        );
        return stmt.run(userId, room, startDate, payment, 'Новая');
    }

    getRequestsByUser(userId) {
        return this.db
            .prepare('SELECT * FROM requests WHERE user_id = ? ORDER BY id DESC')
            .all(userId);
    }

    saveReview(requestId, userId, review) {
        return this.db
            .prepare('UPDATE requests SET review = ? WHERE id = ? AND user_id = ?')
            .run(review, requestId, userId);
    }

    getAllRequests() {
        return this.db
            .prepare(
                `SELECT r.*, u.login, u.fullname
         FROM requests r
         JOIN users u ON u.id = r.user_id
         ORDER BY r.id DESC`
            )
            .all();
    }

    updateStatus(requestId, status) {
        return this.db
            .prepare('UPDATE requests SET status = ? WHERE id = ?')
            .run(status, requestId);
    }
}

module.exports = new ConferenceRepository(
    path.join(__dirname, 'conferences.sqlite'),
    path.join(__dirname, 'schema.sql')
);
