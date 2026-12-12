# API de Produtos (DummyJSON)

## Rodar
```bash
npm install
npm start
```
Servidor em http://localhost:3000 (Node 18+).

## Endpoints
- GET /api/produtos
- GET /api/produtos/:id
- GET /api/produtos/buscar?nome=phone
- GET /api/produtos?categoria=beauty
- GET /api/categorias

Parâmetros da listagem: page, limit, categoria, nome, ordenar (titulo|preco), ordem (asc|desc).
