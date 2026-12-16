require('dotenv').config();
const supabase = require('../supabaseClient');

const ANP_URL = 'https://revendedoresapi.anp.gov.br/v1/glp';
const PAUSA_ENTRE_REQUISICOES_MS = 1000;
const PAUSA_RATE_LIMIT_MS = 3000;
const MAX_TENTATIVAS = 5;

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function paraData(dataBr) {
  if (!dataBr) return null;
  const [dia, mes, ano] = dataBr.split('/');
  return `${ano}-${mes}-${dia}`;
}

function deduplicarPorCodigoSimp(registros) {
  const porCodigo = new Map();
  for (const registro of registros) {
    porCodigo.set(registro.codigo_simp, registro);
  }
  return [...porCodigo.values()];
}

function paraRegistro(item) {
  return {
    codigo_simp: item.codigoSIMP,
    autorizacao: item.autorizacao,
    data_publicacao: paraData(item.dataPublicacao),
    razao_social: item.razaoSocial,
    cnpj: item.cnpj,
    endereco: item.endereco,
    complemento: item.complemento,
    bairro: item.bairro,
    cep: item.cep,
    uf: item.uf,
    municipio: item.municipio,
    distribuidora: item.distribuidora,
    data_vinculacao: paraData(item.dataVinculacao),
    classe: item.classe,
    status_sigaf: item.statusSIGAF,
    opera_modalidade_autosservico: item.operaModalidadeAutosservico,
    modalidade_autosservico: item.modalidadeAutosservico,
  };
}

async function buscarPagina(uf, numeroPagina, tentativa = 1) {
  const url = `${ANP_URL}?uf=${uf}&numeropagina=${numeroPagina}`;
  const resposta = await fetch(url, { headers: { Accept: 'application/json' } });

  if (resposta.status === 429) {
    if (tentativa >= MAX_TENTATIVAS) {
      throw new Error(`Falha ao consultar ANP para ${uf} (página ${numeroPagina}): limite de requisições excedido`);
    }

    const espera = PAUSA_RATE_LIMIT_MS * tentativa;
    console.warn(`${uf}: limite de requisições (429), aguardando ${espera}ms (tentativa ${tentativa}/${MAX_TENTATIVAS})`);
    await esperar(espera);
    return buscarPagina(uf, numeroPagina, tentativa + 1);
  }

  if (!resposta.ok) {
    throw new Error(`Falha ao consultar ANP para ${uf} (página ${numeroPagina}): HTTP ${resposta.status}`);
  }

  return resposta.json();
}

async function buscarEstado(uf) {
  const registros = [];
  let numeroPagina = 1;
  let totalPagina = 1;

  do {
    const corpo = await buscarPagina(uf, numeroPagina);

    if (!corpo.succeeded) {
      throw new Error(`ANP retornou erro para ${uf}: ${corpo.title}`);
    }

    registros.push(...corpo.data.map(paraRegistro));
    totalPagina = corpo.searchPageFilter?.totalPagina ?? 1;
    numeroPagina += 1;

    if (numeroPagina <= totalPagina) {
      await esperar(PAUSA_ENTRE_REQUISICOES_MS);
    }
  } while (numeroPagina <= totalPagina);

  return deduplicarPorCodigoSimp(registros);
}

async function salvar(registros) {
  if (registros.length === 0) return;

  const { error } = await supabase
    .from('anp_revendedores_glp')
    .upsert(registros, { onConflict: 'codigo_simp' });

  if (error) {
    throw new Error(`Falha ao salvar no Supabase: ${error.message}`);
  }
}

async function main() {
  const ufsArgumento = process.argv.slice(2).map((uf) => uf.toUpperCase());
  const ufsParaImportar = ufsArgumento.length > 0 ? ufsArgumento : UFS;

  let total = 0;
  const falhas = [];

  for (const [index, uf] of ufsParaImportar.entries()) {
    try {
      const registros = await buscarEstado(uf);
      await salvar(registros);
      total += registros.length;
      console.log(`${uf}: ${registros.length} revendedores importados`);
    } catch (error) {
      console.error(`${uf}: falhou - ${error.message}`);
      falhas.push(uf);
    }

    if (index < ufsParaImportar.length - 1) {
      await esperar(PAUSA_ENTRE_REQUISICOES_MS);
    }
  }

  console.log(`Concluído. Total importado: ${total} revendedores.`);

  if (falhas.length > 0) {
    console.error(`Estados que falharam (rode novamente só para eles): ${falhas.join(', ')}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Erro na importação:', error);
  process.exit(1);
});
