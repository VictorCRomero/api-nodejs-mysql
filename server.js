const express = require('express');
const cors = require('cors');
require('dotenv').config();

const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares essenciais
app.use(cors());
app.use(express.json());

// 1. Rota de verificação (Health Check)
app.get('/teste', (req, res) => {
  res.json({ mensagem: 'Servidor Node.js rodando com segurança!' });
});

// 2. LISTAR todos os usuários (GET)
app.get('/usuarios', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, nome, email, criado_em FROM usuarios');
    res.json(rows);
  } catch (err) {
    console.error('Erro ao buscar usuários:', err);
    res.status(500).json({ erro: 'Erro interno ao buscar usuários.' });
  }
});

// 3. CADASTRAR novo usuário (POST)
app.post('/usuarios', async (req, res) => {
  const { nome, email } = req.body;

  if (!nome || !email) {
    return res.status(400).json({ erro: 'Nome e email são obrigatórios.' });
  }

  try {
    const [result] = await db.query(
      'INSERT INTO usuarios (nome, email) VALUES (?, ?)',
      [nome, email]
    );
    res.status(201).json({
      id: result.insertId,
      nome,
      email
    });
  } catch (err) {
    console.error('Erro ao cadastrar usuário:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ erro: 'Este email já está cadastrado.' });
    }
    res.status(500).json({ erro: 'Erro interno ao cadastrar usuário.' });
  }
});

// 4. ATUALIZAR usuário existente (PUT)
app.put('/usuarios/:id', async (req, res) => {
  const { id } = req.params;
  const { nome, email } = req.body;

  if (!nome || !email) {
    return res.status(400).json({ erro: 'Nome e email são obrigatórios.' });
  }

  try {
    const [result] = await db.query(
      'UPDATE usuarios SET nome = ?, email = ? WHERE id = ?',
      [nome, email, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    res.json({ id: Number(id), nome, email });
  } catch (err) {
    console.error('Erro ao atualizar usuário:', err);
    res.status(500).json({ erro: 'Erro interno ao atualizar usuário.' });
  }
});

// 5. DELETAR usuário (DELETE)
app.delete('/usuarios/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM usuarios WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    res.status(204).send();
  } catch (err) {
    console.error('Erro ao deletar usuário:', err);
    res.status(500).json({ erro: 'Erro interno ao deletar usuário.' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});