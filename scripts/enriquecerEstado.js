require('dotenv').config();
const supabase = require('../supabaseClient');
const {
  PROVEDORES,
  esperar,
  buscarCnpjsPendentes,
  salvarContato,
  processarComProvedor,
} = require('./enriquecerContatos');

const GAP_ENTRE_CIDADES_MS = 23000;

function parseArgs() {
  const args = {};
  for (const arg of process.argv.slice(2)) {
    const [chave, valor] = arg.replace(/^--/, '').split('=');
    args[chave] = valor;
  }
  return args;
}

async function listarCidadesOrdenadas(uf) {
  const porCidade = new Map();
  let desde = 0;

  while (true) {
    const { data, error } = await supabase
      .from('anp_revendedores_glp')
      .select('municipio, cnpj')
      .eq('uf', uf)
      .range(desde, desde + 999);

    if (error) throw new Error(`Falha ao listar cidades: ${error.message}`);
    if (data.length === 0) break;

    for (const registro of data) {
      if (!porCidade.has(registro.municipio)) porCidade.set(registro.municipio, new Set());
      porCidade.get(registro.municipio).add(registro.cnpj);
    }

    desde += 1000;
    if (data.length < 1000) break;
  }

  return [...porCidade.entries()]
    .map(([cidade, cnpjs]) => ({ cidade, total: cnpjs.size }))
    .sort((a, b) => a.total - b.total);
}

async function processarCidade(uf, cidade) {
  const cnpjsPendentes = await buscarCnpjsPendentes(uf, cidade);

  if (cnpjsPendentes.length === 0) {
    return { ok: 0, semContato: 0, erros: 0 };
  }

  const cnpjsPorProvedor = PROVEDORES.map(() => []);
  cnpjsPendentes.forEach((cnpj, index) => {
    cnpjsPorProvedor[index % PROVEDORES.length].push(cnpj);
  });

  const contadores = { ok: 0, semContato: 0, erros: 0 };

  await Promise.all(
    PROVEDORES.map((provedor, index) => processarComProvedor(provedor, cnpjsPorProvedor[index], contadores))
  );

  return contadores;
}

async function main() {
  const { uf } = parseArgs();

  if (!uf) {
    console.error('Uso: node scripts/enriquecerEstado.js --uf=SE');
    process.exit(1);
  }

  const ufUpper = uf.toUpperCase();
  const cidades = await listarCidadesOrdenadas(ufUpper);

  console.log(`ESTADO_INICIO ${ufUpper} ${cidades.length} cidades, ${cidades.reduce((s, c) => s + c.total, 0)} CNPJs`);

  for (const [index, { cidade, total }] of cidades.entries()) {
    const contadores = await processarCidade(ufUpper, cidade);
    const faltam = cidades.length - index - 1;
    console.log(
      `CIDADE_FIM ${ufUpper} ${cidade} | total=${total} ok=${contadores.ok} semContato=${contadores.semContato} erros=${contadores.erros} | faltam=${faltam}`
    );

    const fezChamadasReais = contadores.ok + contadores.semContato + contadores.erros > 0;
    if (index < cidades.length - 1 && fezChamadasReais) {
      await esperar(GAP_ENTRE_CIDADES_MS);
    }
  }

  console.log(`ESTADO_FIM ${ufUpper}`);
}

main().catch((error) => {
  console.error(`ESTADO_ERRO: ${error.message}`);
  process.exit(1);
});
