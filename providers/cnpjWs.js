const BASE_URL = 'https://publica.cnpj.ws/cnpj';

async function buscar(cnpj) {
  const resposta = await fetch(`${BASE_URL}/${cnpj}`, { headers: { Accept: 'application/json' } });

  if (resposta.status === 404) {
    return { encontrado: false };
  }

  if (resposta.status === 429) {
    return { limiteExcedido: true };
  }

  if (!resposta.ok) {
    throw new Error(`cnpj.ws: HTTP ${resposta.status}`);
  }

  const corpo = await resposta.json();
  const estabelecimento = corpo.estabelecimento ?? {};

  const telefone = estabelecimento.ddd1 && estabelecimento.telefone1
    ? `(${estabelecimento.ddd1}) ${estabelecimento.telefone1}`
    : null;

  return {
    encontrado: true,
    telefone,
    email: estabelecimento.email || null,
    nomeFantasia: estabelecimento.nome_fantasia || null,
  };
}

module.exports = { nome: 'cnpjws', buscar };
