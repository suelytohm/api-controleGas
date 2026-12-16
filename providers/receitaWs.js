const BASE_URL = 'https://www.receitaws.com.br/v1/cnpj';

async function buscar(cnpj) {
  const resposta = await fetch(`${BASE_URL}/${cnpj}`, { headers: { Accept: 'application/json' } });

  if (resposta.status === 429) {
    return { limiteExcedido: true };
  }

  if (!resposta.ok) {
    throw new Error(`receitaws: HTTP ${resposta.status}`);
  }

  const corpo = await resposta.json();

  if (corpo.status === 'ERROR') {
    return { encontrado: false };
  }

  return {
    encontrado: true,
    telefone: corpo.telefone || null,
    email: corpo.email || null,
    nomeFantasia: corpo.fantasia || null,
  };
}

module.exports = { nome: 'receitaws', buscar };
