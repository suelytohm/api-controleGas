require('dotenv').config();
const supabase = require('../supabaseClient');
const cnpjWs = require('../providers/cnpjWs');
const receitaWs = require('../providers/receitaWs');

const PROVEDORES = [cnpjWs, receitaWs];
const INTERVALO_ENTRE_CONSULTAS_MS = 22000; // 3 por minuto por provedor, com folga de segurança
const PAUSA_RATE_LIMIT_MS = 22000;
const MAX_TENTATIVAS = 3;

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArgs() {
  const args = {};
  for (const arg of process.argv.slice(2)) {
    const [chave, valor] = arg.replace(/^--/, '').split('=');
    args[chave] = valor;
  }
  return args;
}

async function buscarCnpjsPendentes(uf, municipio) {
  let query = supabase.from('anp_revendedores_glp').select('cnpj').eq('uf', uf);
  if (municipio) {
    query = query.ilike('municipio', municipio);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Falha ao buscar CNPJs da ANP: ${error.message}`);

  const cnpjsDistintos = [...new Set(data.map((registro) => registro.cnpj))];
  if (cnpjsDistintos.length === 0) return [];

  const { data: jaConsultados, error: erroContatos } = await supabase
    .from('contatos_cnpj')
    .select('cnpj')
    .in('cnpj', cnpjsDistintos);

  if (erroContatos) throw new Error(`Falha ao verificar contatos existentes: ${erroContatos.message}`);

  const consultadosSet = new Set(jaConsultados.map((registro) => registro.cnpj));
  return cnpjsDistintos.filter((cnpj) => !consultadosSet.has(cnpj));
}

async function salvarContato(cnpj, resultado, fonte) {
  const { error } = await supabase.from('contatos_cnpj').upsert(
    {
      cnpj,
      telefone: resultado.telefone ?? null,
      email: resultado.email ?? null,
      nome_fantasia: resultado.nomeFantasia ?? null,
      fonte,
      status: resultado.encontrado ? 'ok' : 'nao_encontrado',
      consultado_em: new Date().toISOString(),
    },
    { onConflict: 'cnpj' }
  );

  if (error) throw new Error(`Falha ao salvar contato de ${cnpj}: ${error.message}`);
}

async function buscarComRetentativa(provedor, cnpj, tentativa = 1) {
  const resultado = await provedor.buscar(cnpj);

  if (resultado.limiteExcedido) {
    if (tentativa >= MAX_TENTATIVAS) {
      throw new Error(`${provedor.nome}: limite de requisições excedido repetidamente`);
    }

    console.warn(`${provedor.nome}: limite excedido para ${cnpj}, aguardando ${PAUSA_RATE_LIMIT_MS}ms (tentativa ${tentativa}/${MAX_TENTATIVAS})`);
    await esperar(PAUSA_RATE_LIMIT_MS);
    return buscarComRetentativa(provedor, cnpj, tentativa + 1);
  }

  return resultado;
}

async function processarComProvedor(provedor, cnpjs, contadores) {
  for (const [index, cnpj] of cnpjs.entries()) {
    try {
      const resultado = await buscarComRetentativa(provedor, cnpj);
      await salvarContato(cnpj, resultado, provedor.nome);

      if (resultado.encontrado) {
        contadores.ok += 1;
      } else {
        contadores.semContato += 1;
      }

      console.log(`${provedor.nome}: ${cnpj} -> ${resultado.encontrado ? 'contato encontrado' : 'sem contato'}`);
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
  const { uf, municipio, limite } = parseArgs();

  if (!uf) {
    console.error('Uso: node scripts/enriquecerContatos.js --uf=PE [--municipio=ARCOVERDE] [--limite=50]');
    process.exit(1);
  }

  let cnpjsPendentes = await buscarCnpjsPendentes(uf.toUpperCase(), municipio?.toUpperCase());

  if (limite) {
    cnpjsPendentes = cnpjsPendentes.slice(0, Number(limite));
  }

  console.log(`${cnpjsPendentes.length} CNPJs pendentes de contato em ${uf}${municipio ? '/' + municipio : ''}`);

  if (cnpjsPendentes.length === 0) {
    return;
  }

  const cnpjsPorProvedor = PROVEDORES.map(() => []);
  cnpjsPendentes.forEach((cnpj, index) => {
    cnpjsPorProvedor[index % PROVEDORES.length].push(cnpj);
  });

  const contadores = { ok: 0, semContato: 0, erros: 0 };

  await Promise.all(
    PROVEDORES.map((provedor, index) => processarComProvedor(provedor, cnpjsPorProvedor[index], contadores))
  );

  console.log(
    `Concluído. Contatos encontrados: ${contadores.ok}, sem contato: ${contadores.semContato}, erros: ${contadores.erros}.`
  );
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Erro na busca de contatos:', error);
    process.exit(1);
  });
}

module.exports = {
  PROVEDORES,
  INTERVALO_ENTRE_CONSULTAS_MS,
  esperar,
  buscarCnpjsPendentes,
  salvarContato,
  buscarComRetentativa,
  processarComProvedor,
};
