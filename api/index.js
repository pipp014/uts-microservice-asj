const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const Minio = require('minio');
const multer = require('multer');
const app = express();
const port = 8080;

app.use(cors());
app.use(express.json());

// Konfigurasi Database PostgreSQL [cite: 38]
const pool = new Pool({
  host: process.env.DB_HOST || 'postgres',
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASS || 'admin123',
  database: process.env.DB_NAME || 'ats',
  port: 5432,
});

// Auto-migrate tabel [cite: 54]
pool.query(`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    photo VARCHAR(255)
  );
`).then(() => console.log("Tabel users siap!")).catch(console.error);

// Konfigurasi MinIO [cite: 39]
const minioClient = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT || 'minio',
  port: 9000,
  useSSL: false,
  accessKey: process.env.MINIO_ACCESS_KEY || 'admin',
  secretKey: process.env.MINIO_SECRET_KEY || 'admin123'
});

const bucketName = 'uploads';
// Buat bucket otomatis jika belum ada [cite: 54]
minioClient.bucketExists(bucketName, function(err, exists) {
  if (err) return console.log(err)
  if (!exists) {
    minioClient.makeBucket(bucketName, '', function(err) {
      if (err) return console.log('Error create bucket.', err)
      console.log('Bucket created successfully.')
    })
  }
});

// Konfigurasi Multer (Validasi Max 5MB) [cite: 44, 54]
const upload = multer({ 
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

// Endpoint CRUD [cite: 29]

// 1. CREATE [cite: 24, 25]
app.post('/users', upload.single('photo'), async (req, res) => {
    try {
        const { name, email } = req.body;
        if (!name || !email) return res.status(400).json({ error: "Name dan Email wajib diisi" });
        
        // Email format validation [cite: 54]
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) return res.status(400).json({ error: "Format email tidak valid" });

        let photoUrl = null;
        if (req.file) {
            const fileName = `${Date.now()}-${req.file.originalname}`;
            await minioClient.putObject(bucketName, fileName, req.file.buffer);
            photoUrl = `http://192.168.43.131:9000/${bucketName}/${fileName}`; // Sesuaikan host IP jika deploy
        }

        const result = await pool.query(
            'INSERT INTO users (name, email, photo) VALUES ($1, $2, $3) RETURNING *',
            [name, email, photoUrl]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. READ ALL [cite: 26]
app.get('/users', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM users ORDER BY id DESC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 3. UPDATE [cite: 27]
app.put('/users/:id', upload.single('photo'), async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email } = req.body;
        let query = 'UPDATE users SET name = $1, email = $2 WHERE id = $3 RETURNING *';
        let values = [name, email, id];

        if (req.file) {
            const fileName = `${Date.now()}-${req.file.originalname}`;
            await minioClient.putObject(bucketName, fileName, req.file.buffer);
            const photoUrl = `http://192.168.43.131:9000/${bucketName}/${fileName}`;
            query = 'UPDATE users SET name = $1, email = $2, photo = $3 WHERE id = $4 RETURNING *';
            values = [name, email, photoUrl, id];
        }

        const result = await pool.query(query, values);
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 4. DELETE [cite: 28]
app.delete('/users/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const user = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
        
        if (user.rows.length > 0 && user.rows[0].photo) {
            const fileName = user.rows[0].photo.split('/').pop();
            await minioClient.removeObject(bucketName, fileName); // Hapus foto di MinIO [cite: 54]
        }
        
        await pool.query('DELETE FROM users WHERE id = $1', [id]); // Hapus dari PG [cite: 54]
        res.json({ message: 'User deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(port, () => console.log(`API running on port ${port}`));
