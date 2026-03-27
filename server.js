const express = require('express');
const path = require('path');
const app = express();

// Servir arquivos estáticos do Vite (build)
app.use(express.static(path.join(__dirname, 'dist')));

// ✅ ADICIONE ISSO - Servir imagens públicas
if (process.env.IMAGES_PUBLIC === 'true') {
  app.use('/uploads', express.static('/app/uploads'));
  console.log('✅ Imagens públicas ativadas!');
}

// Rota para a API (se tiver)
app.get('/api/imagens', (req, res) => {
  res.json({ imagens: [] });
});

// Servir index.html para rotas do React
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});