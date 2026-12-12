const express = require('express');
const router = require('./router');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Rotas da API
app.use('/api', router);

// Rota raiz com um resumo de uso
app.get('/', (req, res) => {
  res.json({
    mensagem: 'API de produtos (DummyJSON)',
    endpoints: [
      'GET /api/produtos?page=1&limit=10&categoria=beauty&nome=lip&ordenar=preco&ordem=desc',
      'GET /api/produtos/:id',
      'GET /api/produtos/buscar?nome=phone',
      'GET /api/categorias',
    ],
  });
});

// 404 para rotas inexistentes
app.use((req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

// Tratamento de erros não previstos
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
