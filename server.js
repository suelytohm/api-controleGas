const express = require('express');
const swaggerUi = require('swagger-ui-express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const supabase = require('./supabaseClient');
const swaggerSpec = require('./swagger');
const { autenticar, exigirAdmin } = require('./middlewares/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

const formatoAntigo = (linha) => ({
  id: linha.id,
  nome: linha.nome,
  cnpj: linha.cnpj,
  cidade: linha.cidade,
  estado: linha.estado,
  whatsapp: linha.whatsapp,
  whatsappLink: linha.whatsapp_link,
});

/**
 * @openapi
 * /distribuidoras:
 *   get:
 *     summary: Lista todas as distribuidoras
 *     tags: [Distribuidoras]
 *     responses:
 *       200:
 *         description: Lista de distribuidoras
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Distribuidora'
 *             example:
 *               - id: 1
 *                 nome: Gás Rápido
 *                 cnpj: "12345678000199"
 *                 cidade: São Paulo
 *                 estado: SP
 *                 whatsapp: "5511999999999"
 *                 whatsappLink: https://wa.me/5511999999999
 *       500:
 *         description: Erro ao consultar as distribuidoras
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
app.get('/distribuidoras', async (req, res) => {

  const { data, error } = await supabase.from('distribuidoras').select('*').order('id');
    // return res.status(500).json({ erro: error.message });

    if (error) {
      console.error('Erro na requisição:', error);
      console.error('Causa original:', error.cause);
      console.error('Código:', error.cause?.code);

      return res.status(500).json({
        erro: error
      });
    } else {
      res.json(data.map(formatoAntigo));
    }
});

app.get('/distribuidoras/filtro', async (req, res) => {
  const { estado, cidade } = req.query;

  let query = supabase.from('distribuidoras').select('*').order('id');

  if (estado) {
    query = query.ilike('estado', estado);
  }
  if (cidade) {
    query = query.ilike('cidade', cidade);
  }

  const { data, error } = await query;

  if (error) {
    return res.status(500).json({ erro: error.message });
  }

  res.json(data.map(formatoAntigo));
});

/**
 * @openapi
 * /login:
 *   post:
 *     summary: Autentica um usuário e retorna um token JWT
 *     tags: [Autenticação]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 example: admin@exemplo.com
 *               password:
 *                 type: string
 *                 example: suaSenha123
 *     responses:
 *       200:
 *         description: Login realizado com sucesso
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *             example:
 *               token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *       400:
 *         description: Campos obrigatórios não informados
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       401:
 *         description: Credenciais inválidas
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ erro: 'Os campos email e password são obrigatórios.' });
  }

  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', email)
    .single();

  if (error || !user) {
    return res.status(401).json({ erro: 'Credenciais inválidas.' });
  }

  const senhaValida = await bcrypt.compare(password, user.password_hash);

  if (!senhaValida) {
    return res.status(401).json({ erro: 'Credenciais inválidas.' });
  }

  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1d',
  });

  res.json({ token });
});

/**
 * @openapi
 * /distribuidoras:
 *   post:
 *     summary: Cadastra uma nova distribuidora (requer autenticação de administrador)
 *     tags: [Distribuidoras]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nome, cnpj, cidade, estado, whatsapp]
 *             properties:
 *               nome:
 *                 type: string
 *                 example: Gás Rápido
 *               cnpj:
 *                 type: string
 *                 example: "12345678000199"
 *               cidade:
 *                 type: string
 *                 example: São Paulo
 *               estado:
 *                 type: string
 *                 example: SP
 *               whatsapp:
 *                 type: string
 *                 example: "5511999999999"
 *     responses:
 *       201:
 *         description: Distribuidora criada com sucesso
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Distribuidora'
 *       400:
 *         description: Campos obrigatórios não informados
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       401:
 *         description: Token não informado ou inválido
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       403:
 *         description: Usuário autenticado não é administrador
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       500:
 *         description: Erro ao cadastrar a distribuidora
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
app.post('/distribuidoras', autenticar, exigirAdmin, async (req, res) => {
  const { nome, cnpj, cidade, estado, whatsapp } = req.body;

  if (!nome || !cnpj || !cidade || !estado || !whatsapp) {
    return res.status(400).json({
      erro: 'Os campos nome, cnpj, cidade, estado e whatsapp são obrigatórios.',
    });
  }

  const whatsappLink = `https://wa.me/${whatsapp}`;

  const { data, error } = await supabase
    .from('distribuidoras')
    .insert([{ nome, cnpj, cidade, estado, whatsapp, whatsapp_link: whatsappLink }])
    .select()
    .single();

  if (error) {
    return res.status(500).json({ erro: error.message });
  }

  res.status(201).json(formatoAntigo(data));
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
