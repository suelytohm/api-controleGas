const express = require('express');
const supabase = require('./supabaseClient');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const formatoAntigo = (linha) => ({
  id: linha.id,
  nome: linha.nome,
  cnpj: linha.cnpj,
  cidade: linha.cidade,
  estado: linha.estado,
  whatsapp: linha.whatsapp,
  whatsappLink: linha.whatsapp_link,
});

app.get('/distribuidoras', async (req, res) => {
  const { data, error } = await supabase.from('distribuidoras').select('*').order('id');

  if (error) {
    // return res.status(500).json({ erro: error.message });

    catch (error) {
      console.error('Erro na requisição:', error);
      console.error('Causa original:', error.cause);
      console.error('Código:', error.cause?.code);

      return res.status(500).json({
        erro: error.message,
        causa: error.cause?.message,
        codigo: error.cause?.code
      });
    }
  }

  res.json(data.map(formatoAntigo));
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

app.post('/distribuidoras', async (req, res) => {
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
