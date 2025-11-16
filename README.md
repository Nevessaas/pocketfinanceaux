# 💰 PocketFinance Chat - Micro SaaS Financeiro

> Chatbot financeiro minimalista com localStorage - 100% offline, zero dependências

## 📋 Sobre o Projeto

PocketFinance Chat é um micro SaaS de controle financeiro pessoal via interface de chat. Totalmente gratuito, sem backend, sem APIs externas - apenas HTML, CSS e JavaScript puro.

### ✨ Funcionalidades

- ✅ Adicionar entradas e saídas via comandos de chat
- 📊 Visualizar saldo, entradas e saídas em tempo real
- 📝 Histórico de transações com categorização automática
- 💾 Exportar/Importar dados em JSON
- 🗑️ Excluir transações individuais
- 📱 Interface responsiva (mobile-first)
- 🎨 Design minimalista e clean

## 🚀 Como Usar Localmente

### 1. Instalação

Não é necessário instalar nada! Basta ter os 3 arquivos:
- `index.html`
- `styles.css`
- `app.js`

### 2. Executar

Abra o arquivo `index.html` diretamente no navegador (Chrome, Firefox, Safari, Edge).

**Ou use um servidor local:**

```bash
# Python 3
python -m http.server 8000

# Python 2
python -m SimpleHTTPServer 8000

# Node.js (npx)
npx http-server -p 8000
```

Depois acesse: `http://localhost:8000`

## 💬 Comandos Disponíveis

### Adicionar Transações
```
+300 salário          → Adiciona entrada de R$ 300
-45 mercado           → Adiciona saída de R$ 45
+1500                 → Pede descrição (abre modal)
-80,50 uber           → Aceita valores decimais
```

### Consultas
```
saldo                 → Mostra saldo, entradas e saídas
últimos               → Lista últimas 10 transações
entradas              → Total de entradas
saídas                → Total de saídas
ajuda                 → Lista de comandos
```

### Gerenciamento de Dados
```
exportar              → Baixa backup JSON
importar              → Importa backup JSON
backup                → Atalho para exportar
limpar                → Apaga todos os dados (pede confirmação)
```

## 🧪 Como Testar

O código inclui testes automatizados comentados.

### Para executar os testes:

1. Abra o navegador (F12 para abrir DevTools)
2. Vá para a aba **Console**
3. Digite:
```javascript
runSmokeTests()
```
4. Pressione Enter

Os testes vão:
- ✅ Criar 5 transações de exemplo
- ✅ Validar cálculos (saldo, entradas, saídas)
- ✅ Verificar localStorage
- ✅ Testar estruturas de dados
- ✅ Validar categorização automática

**IMPORTANTE:** Os testes são não-destrutivos - eles salvam seu estado atual e o restauram no final.

## 🎨 Personalização

### Mudar Chave do localStorage

Abra `app.js` e altere a linha 18:

```javascript
const STORAGE_KEY = 'pocketfinance_v1'; // Mude aqui
```

### Customizar Cores

Edite o arquivo `styles.css` na seção de tokens (linhas 8-30):

```css
:root {
    --color-info: #3b82f6;      /* Cor principal */
    --color-success: #10b981;   /* Cor de entradas */
    --color-danger: #ef4444;    /* Cor de saídas */
    /* ... */
}
```

### Alterar Título/Slogan

No `index.html`, linha 27:

```html
<h1 class="app-title">
    <!-- Ícone SVG -->
    PocketFinance  <!-- Mude aqui -->
</h1>
```

## 📦 Deploy / Hospedagem

### Opção 1: Netlify (Recomendado)

1. Acesse [netlify.com](https://netlify.com)
2. Arraste a pasta com os 3 arquivos para a área de drop
3. Pronto! URL gerada automaticamente

### Opção 2: Vercel

1. Instale Vercel CLI: `npm i -g vercel`
2. Na pasta do projeto: `vercel`
3. Siga as instruções

### Opção 3: GitHub Pages

1. Crie um repositório no GitHub
2. Faça upload dos 3 arquivos
3. Vá em Settings → Pages
4. Selecione branch `main` → Save
5. Acesse: `https://seu-usuario.github.io/nome-repo`

### Opção 4: Servidor Próprio

Basta fazer upload dos 3 arquivos via FTP para qualquer servidor web.

## ✅ Checklist Pré-Deploy

Antes de publicar, verifique:

1. ✅ **Testes passando**: Execute `runSmokeTests()` no console
2. ✅ **Sem erros no console**: Abra DevTools (F12) e verifique a aba Console
3. ✅ **Funcionalidades testadas**:
   - Adicionar entradas/saídas
   - Exportar/Importar dados
   - Excluir transações
   - Modais funcionando
   - Responsividade (teste em mobile)

## 📊 Estrutura de Dados

Os dados são salvos no `localStorage` com a seguinte estrutura:

```json
{
  "transactions": [
    {
      "id": "1234567890_abc123",
      "type": "entrada",
      "value": 3000,
      "description": "Salário",
      "category": "outro",
      "date": "2024-01-15T10:30:00.000Z"
    }
  ],
  "version": "1.0.0"
}
```

## 🔒 Segurança

- ✅ Sem backend = sem vazamento de dados
- ✅ Dados salvos apenas localmente (localStorage)
- ✅ Inputs sanitizados (prevenção XSS)
- ✅ Validação robusta de entrada
- ✅ Sem dependências externas = sem vulnerabilidades de libs

## 🐛 Troubleshooting

### Dados não salvam
- Verifique se o localStorage está habilitado no navegador
- Modo anônimo pode limitar o localStorage

### Backup não baixa
- Verifique permissões de download no navegador
- Alguns navegadores bloqueiam downloads automáticos

### Erro ao importar
- Verifique se o arquivo é JSON válido
- Use apenas backups gerados pelo próprio PocketFinance

## 📝 Notas Importantes

- **Backups regulares**: Recomendamos exportar seus dados semanalmente
- **localStorage limitado**: ~5-10MB de dados (suficiente para milhares de transações)
- **Sem sincronização**: Dados não são compartilhados entre dispositivos
- **Navegadores diferentes**: Cada navegador tem seu próprio localStorage

## 📄 Licença

Este projeto é livre para uso pessoal e comercial. Sinta-se à vontade para modificar e distribuir.

## 🤝 Contribuições

Pull requests são bem-vindos! Para mudanças grandes, abra uma issue primeiro.

---

## 📞 Suporte

Encontrou um bug? Tem uma sugestão?

1. Abra uma issue no repositório
2. Descreva o problema ou sugestão
3. Inclua prints se possível

---

**PROJETO ENTREGUE: PocketFinance Chat — SPA localStorage pronto para deploy** ✅

Desenvolvido com ❤️ usando apenas HTML, CSS e JavaScript puro.
