const express = require('express');
const router = express.Router();

const BASE_URL = 'https://dummyjson.com';
// URL de produtos 
const URL_PRODUTOS = `${BASE_URL}/products?utm_source=chatgpt.com`;
const LIMIT_PADRAO = 10;
const LIMIT_MAXIMO = 100;
const CAMPOS_ORDENACAO = { titulo: 'titulo', preco: 'preco' };


// Erro com código HTTP associado
class ApiError extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

// Consome a API externa tratando response.ok e response.status
async function buscarDados(caminho) {
  let response;
  try {
    // aceita caminho relativo (/products/1) ou URL completa
    const url = caminho.startsWith('http') ? caminho : `${BASE_URL}${caminho}`;
    response = await fetch(url);
  } catch (err) {
    throw new ApiError(502, 'Não foi possível conectar à API externa.');
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new ApiError(404, 'Recurso não encontrado na API externa.');
    }
    throw new ApiError(502, `A API externa respondeu com status ${response.status}.`);
  }

  return await response.json();
}

// Mantém apenas os atributos pedidos
function mapearProduto(p) {
  return {
    id: p.id,
    titulo: p.title,
    descricao: p.description,
    preco: p.price,
    categoria: p.category,
    estoque: p.stock,
    imagem: p.thumbnail,
  };
}

// Valida inteiro positivo (retorna número ou lança 400)
function inteiroPositivo(valor, nomeParametro) {
  if (!/^\d+$/.test(String(valor)) || Number(valor) < 1) {
    throw new ApiError(400, `O parâmetro "${nomeParametro}" deve ser um número inteiro positivo.`);
  }
  return Number(valor);
}

// Valida string não vazia
function textoNaoVazio(valor, nomeParametro) {
  if (typeof valor !== 'string' || valor.trim() === '') {
    throw new ApiError(400, `O parâmetro "${nomeParametro}" deve ser um texto não vazio.`);
  }
  return valor.trim();
}


async function listarProdutos(query, nomeObrigatorio = false) {
  const { page, limit, categoria, nome, ordenar, ordem } = query;

  // --- validação dos parâmetros ---
  const pagina = page !== undefined ? inteiroPositivo(page, 'page') : 1;
  const porPagina = limit !== undefined ? inteiroPositivo(limit, 'limit') : LIMIT_PADRAO;
  if (porPagina > LIMIT_MAXIMO) {
    throw new ApiError(400, `O parâmetro "limit" deve ser no máximo ${LIMIT_MAXIMO}.`);
  }

  let termo = null;
  if (nome !== undefined || nomeObrigatorio) {
    termo = textoNaoVazio(nome, 'nome').toLowerCase();
  }

  let campo = null;
  if (ordenar !== undefined) {
    campo = CAMPOS_ORDENACAO[String(ordenar).toLowerCase()];
    if (!campo) {
      throw new ApiError(400, 'O parâmetro "ordenar" deve ser "titulo" ou "preco".');
    }
  }

  let direcao = 'asc';
  if (ordem !== undefined) {
    direcao = String(ordem).toLowerCase();
    if (direcao !== 'asc' && direcao !== 'desc') {
      throw new ApiError(400, 'O parâmetro "ordem" deve ser "asc" ou "desc".');
    }
  }

  // --- consumo da API externa ---
  let produtos;
  if (categoria !== undefined) {
    const cat = textoNaoVazio(categoria, 'categoria').toLowerCase();
    const slugs = await buscarDados('/products/category-list');
    if (!slugs.includes(cat)) {
      throw new ApiError(404, `Categoria "${cat}" não encontrada.`);
    }
    const dados = await buscarDados(`/products/category/${encodeURIComponent(cat)}?limit=0`);
    produtos = dados.products;
  } else {
    const dados = await buscarDados(`${URL_PRODUTOS}&limit=0`);
    produtos = dados.products;
  }

  // --- transformação ---
  let resultado = produtos.map(mapearProduto);

  // pesquisa por nome (título)
  if (termo) {
    resultado = resultado.filter((p) => p.titulo.toLowerCase().includes(termo));
  }

  // ordenação
  if (campo) {
    const fator = direcao === 'asc' ? 1 : -1;
    resultado.sort((a, b) => {
      if (campo === 'preco') return (a.preco - b.preco) * fator;
      return a.titulo.localeCompare(b.titulo, 'pt-BR', { sensitivity: 'base' }) * fator;
    });
  }

  // paginação
  const total = resultado.length;
  const totalPaginas = Math.ceil(total / porPagina);
  const inicio = (pagina - 1) * porPagina;
  const dadosPagina = resultado.slice(inicio, inicio + porPagina);

  return {
    paginacao: {
      total,
      page: pagina,
      limit: porPagina,
      totalPaginas,
      temProxima: pagina < totalPaginas,
      temAnterior: pagina > 1 && totalPaginas > 0,
    },
    filtros: {
      categoria: categoria ? String(categoria).toLowerCase() : null,
      nome: termo,
      ordenar: campo,
      ordem: campo ? direcao : null,
    },
    produtos: dadosPagina,
  };
}

// Encapsula try/catch comum a todas as rotas
function rota(handler) {
  return async (req, res) => {
    try {
      const corpo = await handler(req);
      res.status(200).json(corpo);
    } catch (err) {
      if (err instanceof ApiError) {
        return res.status(err.status).json({ erro: err.message });
      }
      console.error(err);
      res.status(500).json({ erro: 'Erro interno do servidor.' });
    }
  };
}


// GET /api/produtos
// GET /api/produtos?categoria=beauty&nome=lip&ordenar=preco&ordem=desc&page=1&limit=5
router.get('/produtos', rota((req) => listarProdutos(req.query)));

// GET /api/produtos/buscar?nome=phone  (deve vir ANTES de /produtos/:id)
router.get('/produtos/buscar', rota((req) => listarProdutos(req.query, true)));

// GET /api/produtos/:id
router.get(
  '/produtos/:id',
  rota(async (req) => {
    const id = inteiroPositivo(req.params.id, 'id');
    try {
      const produto = await buscarDados(`/products/${id}`);
      return mapearProduto(produto);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        throw new ApiError(404, `Produto com id ${id} não encontrado.`);
      }
      throw err;
    }
  })
);

// GET /api/categorias
router.get(
  '/categorias',
  rota(async () => {
    const categorias = await buscarDados('/products/categories');
    return {
      total: categorias.length,
      categorias: categorias.map((c) => ({ slug: c.slug, nome: c.name })),
    };
  })
);

module.exports = router;
