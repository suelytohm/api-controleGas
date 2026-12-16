require('dotenv').config();
const supabase = require('../supabaseClient');
const { PROVEDORES, esperar, INTERVALO_ENTRE_CONSULTAS_MS, buscarComRetentativa } = require('./enriquecerContatos');

function parseArgs() {
  const args = {};
  for (const arg of process.argv.slice(2)) {
    const [chave, valor] = arg.replace(/^--/, '').split('=');
    args[chave] = valor;
  }
  return args;
}

async function listarCnpjsDoUf(uf) {
  const cnpjs = [];
  let desde = 0;

  while (true) {
    const { data, error } = await supabase
      .from('anp_revendedores_glp')
      .select('cnpj')
      .eq('uf', uf)
      .range(desde, desde + 999);

    if (error) throw new Error(`Falha ao listar CNPJs da ANP: ${error.message}`);
    if (data.length === 0) break;

    cnpjs.push(...data.map((registro) => registro.cnpj));
    desde += 1000;
    if (data.length < 1000) break;
  }

  return [...new Set(cnpjs)];
}

async function listarPendentesNomeFantasia(uf) {
  let filtroSet = null;
  if (uf) {
    filtroSet = new Set(await listarCnpjsDoUf(uf));
  }

  const pendentes = [];
  let desde = 0;

  while (true) {
    const { data, error } = await supabase
      .from('contatos_cnpj')
      .select('cnpj')
      .eq('status', 'ok')
      .is('nome_fantasia', null)
      .range(desde, desde + 999);

    if (error) throw new Error(`Falha ao listar contatos pendentes de nome fantasia: ${error.message}`);
    if (data.length === 0) break;

    pendentes.push(...data.map((registro) => registro.cnpj));
    desde += 1000;
    if (data.length < 1000) break;
  }

  if (!filtroSet) return pendentes;
  return pendentes.filter((cnpj) => filtroSet.has(cnpj));
}

async function atualizarNomeFantasia(cnpj, nomeFantasia) {
  const { error } = await supabase.from('contatos_cnpj').update({ nome_fantasia: nomeFantasia }).eq('cnpj', cnpj);
  if (error) throw new Error(`Falha ao salvar nome fantasia de ${cnpj}: ${error.message}`);
}

async function processarComProvedor(provedor, cnpjs, contadores) {
  for (const [index, cnpj] of cnpjs.entries()) {
    try {
      const resultado = await buscarComRetentativa(provedor, cnpj);

      if (resultado.encontrado && resultado.nomeFantasia) {
        await atualizarNomeFantasia(cnpj, resultado.nomeFantasia);
        contadores.ok += 1;
        console.log(`${provedor.nome}: ${cnpj} -> nome fantasia "${resultado.nomeFantasia}"`);
      } else {
        contadores.semFantasia += 1;
        console.log(`${provedor.nome}: ${cnpj} -> sem nome fantasia`);
      }
    } catch (error) {
      contadores.erros += 1;
      console.error(`${provedor.nome}: ${cnpj} -> falhou - ${error.message}`);
    }

    if (index < cnpjs.length - 1) {
      await esperar(INTERVALO_ENTRE_CONSULTAS_MS);
    }
  }
}

async function main() {
  const { uf, limite } = parseArgs();
  const ufUpper = uf ? uf.toUpperCase() : null;

  let pendentes = await listarPendentesNomeFantasia(ufUpper);

  if (limite) {
    pendentes = pendentes.slice(0, Number(limite));
  }

  console.log(`BACKFILL_INICIO ${ufUpper ?? 'TODOS'} ${pendentes.length} CNPJs pendentes de nome fantasia`);

  if (pendentes.length === 0) {
    console.log(`BACKFILL_FIM ${ufUpper ?? 'TODOS'} - nada pendente`);
    return;
  }

  const cnpjsPorProvedor = PROVEDORES.map(() => []);
  pendentes.forEach((cnpj, index) => {
    cnpjsPorProvedor[index % PROVEDORES.length].push(cnpj);
  });

  const contadores = { ok: 0, semFantasia: 0, erros: 0 };

  await Promise.all(
    PROVEDORES.map((provedor, index) => processarComProvedor(provedor, cnpjsPorProvedor[index], contadores))
  );

  console.log(
    `BACKFILL_FIM ${ufUpper ?? 'TODOS'} | ok=${contadores.ok} semFantasia=${contadores.semFantasia} erros=${contadores.erros}`
  );
}

main().catch((error) => {
  console.error(`BACKFILL_ERRO: ${error.message}`);
  process.exit(1);
});
