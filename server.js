const express = require('express');
const cors = require('cors');
require('dotenv').config();

const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares essenciais
app.use(cors());
app.use(express.json({ limit: '10kb' })); // Limita o tamanho do body para evitar sobrecarga

// Função centralizada de validação e sanitização
function validarDadosUsuario(nome, email) {
  if (typeof nome !== 'string' || typeof email !== 'string') {
    return { erro: 'Nome e email devem ser textos válidos.' };
  }

  const nomeLimpo = nome.trim();
  const emailLimpo = email.trim().toLowerCase();

  if (nomeLimpo.length < 2 || nomeLimpo.length > 100) {
    return { erro: 'O nome deve ter entre 2 e 100 caracteres.' };
  }

  // Bloqueia tentativas de inserir tags HTML/Scripts no banco (Anti-XSS)
  if (/[<>]/.test(nomeLimpo)) {
    return { erro: 'O nome não pode conter caracteres < ou >.' };
  }

  // Valida formato básico de e-mail
  const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!regexEmail.test(emailLimpo) || emailLimpo.length > 150) {
    return { erro: 'Formato de e-mail inválido.' };
  }

  return { nomeLimpo, emailLimpo };
}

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

  // Valida antes de tocar no banco de dados
  const validacao = validarDadosUsuario(nome, email);
  if (validacao.erro) {
    return res.status(400).json({ erro: validacao.erro });
  }

  const { nomeLimpo, emailLimpo } = validacao;

  try {
    const [result] = await db.query(
      'INSERT INTO usuarios (nome, email) VALUES (?, ?)',
      [nomeLimpo, emailLimpo]
    );
    res.status(201).json({
      id: result.insertId,
      nome: nomeLimpo,
      email: emailLimpo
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

  // Garante que o ID da URL é um número inteiro positivo válido (>= 1)
  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({ erro: 'ID de usuário inválido.' });
  }

  // Valida e limpa os dados antes do UPDATE
  const validacao = validarDadosUsuario(nome, email);
  if (validacao.erro) {
    return res.status(400).json({ erro: validacao.erro });
  }

  const { nomeLimpo, emailLimpo } = validacao;

  try {
    const [result] = await db.query(
      'UPDATE usuarios SET nome = ?, email = ? WHERE id = ?',
      [nomeLimpo, emailLimpo, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    res.json({ id: Number(id), nome: nomeLimpo, email: emailLimpo });
  } catch (err) {
    console.error('Erro ao atualizar usuário:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ erro: 'Este email já está em uso por outro usuário.' });
    }
    res.status(500).json({ erro: 'Erro interno ao atualizar usuário.' });
  }
});

// 5. DELETAR usuário (DELETE)
app.delete('/usuarios/:id', async (req, res) => {
  const { id } = req.params;

  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({ erro: 'ID de usuário inválido.' });
  }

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