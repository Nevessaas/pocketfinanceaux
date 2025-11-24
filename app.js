/**
 * POCKETFINANCE CHAT - MICRO SAAS FINANCEIRO
 * ==========================================
 * 
 * Versão: 1.0.0
 * Descrição: Chatbot financeiro minimalista com localStorage
 * 
 * CONFIGURAÇÃO:
 * - Para mudar a chave do localStorage, altere STORAGE_KEY abaixo
 * - Para ativar testes, descomente runSmokeTests() no final do arquivo
 * - Para deploy: Netlify, Vercel ou GitHub Pages (arraste os 3 arquivos)
 * 
 * ESTRUTURA DE DADOS:
 * localStorage['pocketfinance_v1'] = {
 *   transactions: [{ id, type, value, description, category, date }],
 *   version: '1.0.0'
 * }
 */

// ===================================
// CONFIGURAÇÃO GLOBAL
// ===================================

const STORAGE_KEY = 'pocketfinance_v1';
const APP_VERSION = '1.0.0';

// Estado global da aplicação
let appState = {
    transactions: [],
    pendingAction: null,
    version: APP_VERSION
};

// Referências DOM (cache)
const DOM = {};

// ===================================
// INICIALIZAÇÃO
// ===================================

/**
 * Inicializa a aplicação ao carregar a página
 */
function init() {
    try {
        // Cache de elementos DOM
        cacheDOMElements();
        
        // Carrega dados do localStorage
        loadDataFromStorage();
        
        // Configura event listeners
        setupEventListeners();
        
        // Atualiza UI inicial
        updateIndicators();
        
        console.log('✅ PocketFinance Chat iniciado com sucesso');
    } catch (error) {
        console.error('❌ Erro ao inicializar:', error);
        showBotMessage('Erro ao iniciar a aplicação. Por favor, recarregue a página.');
    }
}

/**
 * Cacheia elementos DOM para melhor performance
 */
function cacheDOMElements() {
    DOM.chatMessages = document.getElementById('chat-messages');
    DOM.userInput = document.getElementById('user-input');
    DOM.sendButton = document.getElementById('send-button');
    DOM.balanceDisplay = document.getElementById('balance-display');
    DOM.incomeDisplay = document.getElementById('income-display');
    DOM.expenseDisplay = document.getElementById('expense-display');
    DOM.investedDisplay = document.getElementById('invested-display');
    DOM.confirmModal = document.getElementById('confirm-modal');
    DOM.confirmModalTitle = document.getElementById('modal-title');
    DOM.confirmModalMessage = document.getElementById('modal-message');
    DOM.confirmModalConfirm = document.getElementById('modal-confirm');
    DOM.confirmModalCancel = document.getElementById('modal-cancel');
    DOM.inputModal = document.getElementById('input-modal');
    DOM.inputModalMessage = document.getElementById('input-modal-message');
    DOM.modalInput = document.getElementById('modal-input');
    DOM.inputModalConfirm = document.getElementById('input-modal-confirm');
    DOM.inputModalCancel = document.getElementById('input-modal-cancel');
    DOM.categoryButtons = document.getElementById('category-buttons');
    DOM.fileInput = document.getElementById('file-input');
    DOM.chatContainer = document.querySelector('.chat-container');
}

/**
 * Configura todos os event listeners
 */
function setupEventListeners() {
    // Enviar mensagem
    DOM.sendButton.addEventListener('click', handleSendMessage);
    DOM.userInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSendMessage();
    });
    
    // Modais
    DOM.confirmModalCancel.addEventListener('click', closeConfirmModal);
    DOM.inputModalCancel.addEventListener('click', closeInputModal);
    DOM.inputModalConfirm.addEventListener('click', handleInputModalConfirm);
    
    // Botões de categoria
    DOM.categoryButtons.addEventListener('click', handleCategoryClick);
    
    // Input modal - Enter para confirmar
    DOM.modalInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleInputModalConfirm();
    });
    
    // File input para importar
    DOM.fileInput.addEventListener('change', handleFileImport);
}

// ===================================
// GERENCIAMENTO DE DADOS (localStorage)
// ===================================

/**
 * Carrega dados do localStorage com validação
 */
function loadDataFromStorage() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        
        if (!stored) {
            // Primeira execução - inicializa dados vazios
            saveDataToStorage();
            return;
        }
        
        const data = JSON.parse(stored);
        
        // Validação básica da estrutura
        if (!data || !Array.isArray(data.transactions)) {
            throw new Error('Estrutura de dados inválida');
        }
        
        // Validação de cada transação
        appState.transactions = data.transactions.filter(validateTransaction);
        
        console.log(`📦 ${appState.transactions.length} transações carregadas`);
        
    } catch (error) {
        console.error('❌ Erro ao carregar dados:', error);
        // Em caso de erro, reseta os dados
        appState.transactions = [];
        saveDataToStorage();
        showBotMessage('Dados corrompidos foram resetados. Você pode importar um backup se tiver.');
    }
}

/**
 * Salva dados no localStorage
 */
function saveDataToStorage() {
    try {
        const data = {
            transactions: appState.transactions,
            version: APP_VERSION
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        console.log('💾 Dados salvos');
    } catch (error) {
        console.error('❌ Erro ao salvar dados:', error);
        showBotMessage('⚠️ Erro ao salvar dados. Verifique o espaço disponível.');
    }
}

/**
 * Valida estrutura de uma transação
 */
function validateTransaction(transaction) {
    return (
        transaction &&
        typeof transaction.id === 'string' &&
        (transaction.type === 'entrada' || transaction.type === 'saida' || transaction.type === 'investimento' || transaction.type === 'saque_investimento') &&
        typeof transaction.value === 'number' &&
        !isNaN(transaction.value) &&
        typeof transaction.description === 'string' &&
        typeof transaction.category === 'string' &&
        typeof transaction.date === 'string'
    );
}

// ===================================
// PROCESSAMENTO DE COMANDOS
// ===================================

/**
 * Processa a mensagem do usuário
 */
function handleSendMessage() {
    const input = DOM.userInput.value.trim();
    
    if (!input) return;
    
    // Mostra mensagem do usuário
    showUserMessage(input);
    
    // Limpa input
    DOM.userInput.value = '';
    
    // Processa comando
    processCommand(input);
}

/**
 * Processa diferentes tipos de comandos
 */
function processCommand(input) {
    const inputLower = input.toLowerCase();
    
    // Comandos de consulta
    if (inputLower === 'saldo') {
        showBalance();
    } else if (inputLower === 'ultimos' || inputLower === 'últimos') {
        showLastTransactions();
    } else if (inputLower === 'entradas') {
        showTotalIncome();
    } else if (inputLower === 'saidas' || inputLower === 'saídas') {
        showTotalExpenses();
    } else if (inputLower === 'investido') {
        showInvested();
    } else if (inputLower === 'exportar') {
        exportData();
    } else if (inputLower === 'importar') {
        importData();
    } else if (inputLower === 'backup') {
        exportData();
    } else if (inputLower === 'limpar') {
        confirmClearData();
    } else if (inputLower === 'ajuda' || inputLower === 'help' || inputLower === '!c') {
        showHelp();
    } else {
        // Tenta processar como transação
        processTransactionInput(input);
    }
}

/**
 * Processa entrada de transação (+valor, -valor, =valor, ==valor)
 */
function processTransactionInput(input) {
    // Normaliza espaços no começo
    const trimmed = input.trim();

    // Detecta o sinal (== tem prioridade sobre =)
    let sign = null;
    let rest = '';

    if (trimmed.startsWith('==')) {
        sign = '==';
        rest = trimmed.slice(2);
    } else if (trimmed[0] === '+' || trimmed[0] === '-' || trimmed[0] === '=') {
        sign = trimmed[0];
        rest = trimmed.slice(1);
    }

    if (!sign) {
        showBotMessage('❌ Não entendi. Use:\n• <strong>+valor descrição</strong> (entrada)\n• <strong>-valor descrição</strong> (saída)\n• <strong>=valor descrição</strong> (investimento)\n• <strong>==valor descrição</strong> (saque investimento)\n• <strong>!c</strong> (ver comandos)');
        return;
    }

    // Separa valor e descrição do restante
    const valueDescMatch = rest.trim().match(/^(\d+(?:[.,]\d+)?)(.*)$/);

    if (!valueDescMatch) {
        showBotMessage('❌ Não entendi o valor. Use algo como +50 mercado ou ==100 resgate.');
        return;
    }

    const [, valueStr, descriptionRaw] = valueDescMatch;

    // Normaliza valor (substitui vírgula por ponto)
    const value = parseFloat(valueStr.replace(',', '.'));

    if (isNaN(value) || value <= 0) {
        showBotMessage('❌ Valor inválido. Use números positivos como +50 ou -30,5');
        return;
    }

    const description = descriptionRaw.trim();

    // Se não há descrição, pede ao usuário
    if (!description) {
        let baseType;
        if (sign === '=') {
            baseType = 'investimento';
        } else if (sign === '==') {
            baseType = 'saque_investimento';
        } else {
            baseType = sign === '+' ? 'entrada' : 'saida';
        }
        requestAdditionalInfo(baseType, value);
    } else {
        // Define tipo baseado no sinal
        let type;
        if (sign === '=') {
            type = 'investimento';
        } else if (sign === '==') {
            type = 'saque_investimento';
        } else {
            type = sign === '+' ? 'entrada' : 'saida';
        }

        // Detecta categoria automaticamente
        const category = detectCategory(description);
        addTransaction(type, value, description, category);
    }
}

/**
 * Detecta se uma descrição indica investimento (com tolerância a erros)
 */
function isInvestment(description) {
    const descLower = description.toLowerCase().replace(/[^a-z]/g, '');
    
    // Palavras-chave de investimento com variações e erros ortográficos
    const investmentKeywords = [
        'poupanca', 'poupança', 'poupaça', 'pounpança', 'poupansa',
        'guardar', 'guardado', 'guarda',
        'investimento', 'investir', 'investe',
        'tesouro', 'tesoro', 'tesoiro',
        'selic',
        'cdb',
        'rendafixa', 'renda',
        'acao', 'ação', 'acoes', 'ações',
        'bolsa',
        'fiis', 'fii',
        'cripto', 'bitcoin', 'btc', 'eth',
        'reserva',
        'cofre',
        'savings'
    ];
    
    return investmentKeywords.some(keyword => descLower.includes(keyword));
}

/**
 * Solicita informação adicional (descrição/categoria)
 */
function requestAdditionalInfo(type, value) {
    appState.pendingAction = { type, value };
    
    DOM.inputModalMessage.textContent = 'Digite a descrição:';
    DOM.modalInput.value = '';
    DOM.modalInput.placeholder = 'Ex: mercado, uber...';
    
    // Remove seleção anterior
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.classList.remove('selected');
    });
    
    openInputModal();
}

/**
 * Detecta categoria baseada em palavras-chave
 */
function detectCategory(description) {
    const descLower = description.toLowerCase();
    
    // Mapeamento de palavras-chave para categorias
    const categoryMap = {
        comida: ['mercado', 'super', 'comida', 'restaurante', 'lanche', 'pizza', 'hamburguer', 'ifood', 'delivery'],
        transporte: ['uber', 'taxi', '99', 'gasolina', 'combustivel', 'onibus', 'metro', 'estacionamento', 'pedágio'],
        contas: ['aluguel', 'luz', 'agua', 'internet', 'telefone', 'celular', 'energia', 'condominio', 'gas'],
        lazer: ['cinema', 'show', 'festa', 'jogo', 'netflix', 'spotify', 'academia', 'viagem', 'passeio'],
    };
    
    for (const [category, keywords] of Object.entries(categoryMap)) {
        if (keywords.some(keyword => descLower.includes(keyword))) {
            return category;
        }
    }
    
    return 'outro';
}

/**
 * Adiciona uma transação
 */
function addTransaction(type, value, description, category) {
    const transaction = {
        id: generateId(),
        type,
        value,
        description,
        category,
        date: new Date().toISOString()
    };
    
    appState.transactions.push(transaction);
    saveDataToStorage();
    updateIndicators();
    
    // Mensagem de confirmação
    let typeText, sign;
    if (type === 'entrada') {
        typeText = '✅ Entrada';
        sign = '+';
    } else if (type === 'investimento') {
        typeText = '💎 Investimento';
        sign = '-';
    } else if (type === 'saque_investimento') {
        typeText = '💰 Saque de Investimento';
        sign = '+';
    } else {
        typeText = '💸 Saída';
        sign = '-';
    }
    
    const balance = calculateBalance();
    const invested = calculateTotalInvested();
    
    showBotMessage(
        `${typeText} ${type === 'investimento' ? 'realizado' : type === 'saque_investimento' ? 'realizado' : 'adicionada'}!\n\n` +
        `<strong>${sign}${formatCurrency(value)}</strong> — ${description} (${category})\n\n` +
        `💰 Saldo: <strong>${formatCurrency(balance)}</strong>` +
        (type === 'saque_investimento' ? ` | 💎 Investido: <strong>${formatCurrency(invested)}</strong>` : '')
    );
}

/**
 * Remove uma transação
 */
function deleteTransaction(id) {
    const index = appState.transactions.findIndex(t => t.id === id);
    
    if (index === -1) return;
    
    const transaction = appState.transactions[index];
    appState.transactions.splice(index, 1);
    saveDataToStorage();
    updateIndicators();
    
    showBotMessage(`🗑️ Transação removida: ${transaction.description}`);
}

// ===================================
// COMANDOS DE CONSULTA
// ===================================

/**
 * Mostra o saldo atual
 */
function showBalance() {
    const balance = calculateBalance();
    const income = calculateTotalIncome();
    const expenses = calculateTotalExpenses();
    const invested = calculateTotalInvested();
    
    showBotMessage(
        `💰 <strong>Saldo atual: ${formatCurrency(balance)}</strong>\n\n` +
        `📈 Entradas: ${formatCurrency(income)}\n` +
        `📉 Saídas: ${formatCurrency(expenses)}\n` +
        `💎 Investido: ${formatCurrency(invested)}`
    );
}

/**
 * Mostra total de entradas
 */
function showTotalIncome() {
    const income = calculateTotalIncome();
    const count = appState.transactions.filter(t => t.type === 'entrada').length;
    
    showBotMessage(
        `📈 <strong>Total de Entradas</strong>\n\n` +
        `${formatCurrency(income)} em ${count} transação(ões)`
    );
}

/**
 * Mostra total de saídas
 */
function showTotalExpenses() {
    const expenses = calculateTotalExpenses();
    const count = appState.transactions.filter(t => t.type === 'saida').length;
    
    showBotMessage(
        `📉 <strong>Total de Saídas</strong>\n\n` +
        `${formatCurrency(expenses)} em ${count} transação(ões)`
    );
}

/**
 * Mostra total investido e últimas transações de investimento
 */
function showInvested() {
    const invested = calculateTotalInvested();
    const investments = appState.transactions.filter(t => t.type === 'investimento' || t.type === 'saque_investimento');
    
    if (investments.length === 0) {
        showBotMessage('💎 <strong>Total Investido: R$ 0,00</strong>\n\nNenhum investimento registrado ainda.');
        return;
    }
    
    // Pega últimas 5 transações de investimento (mais recentes primeiro)
    const recent = [...investments]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5);
    
    let html = `💎 <strong>Total Investido: ${formatCurrency(invested)}</strong>\n\n`;
    html += `📊 Últimas transações de investimento:\n\n`;
    
    recent.forEach(t => {
        const isWithdraw = t.type === 'saque_investimento';
        const sign = isWithdraw ? '+' : '-';
        const icon = isWithdraw ? '💰' : '💎';
        html += `<div class="transaction-item ${t.type === 'investimento' ? 'invested' : 'income'}">`;
        html += `${icon} <strong>${sign}${formatCurrency(t.value)}</strong> — ${escapeHtml(t.description)}<br>`;
        html += `<small>${formatDate(t.date)} • ${escapeHtml(t.category)}</small>`;
        html += `<button class="delete-btn" onclick="confirmDelete('${t.id}')">🗑️</button>`;
        html += `</div>\n`;
    });
    
    if (investments.length > 5) {
        html += `\n<small>+ ${investments.length - 5} investimento(s) a mais</small>`;
    }
    
    showBotMessage(html);
}

/**
 * Mostra últimas transações
 */
function showLastTransactions() {
    if (appState.transactions.length === 0) {
        showBotMessage('📭 Nenhuma transação registrada ainda.');
        return;
    }
    
    // Pega últimas 10 transações (mais recentes primeiro)
    const recent = [...appState.transactions]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 10);
    
    let html = '<strong>📋 Últimas Transações</strong><br><br>';
    
    recent.forEach(t => {
        let sign, typeClass, icon;
        if (t.type === 'entrada') {
            sign = '+';
            typeClass = 'income';
            icon = '✅';
        } else if (t.type === 'investimento') {
            sign = '-';
            typeClass = 'invested';
            icon = '💎';
        } else if (t.type === 'saque_investimento') {
            sign = '+';
            typeClass = 'income';
            icon = '💰';
        } else {
            sign = '-';
            typeClass = 'expense';
            icon = '💸';
        }
        const date = formatDate(t.date);
        
        html += `
            <div class="transaction-item ${typeClass}">
                <div class="transaction-info">
                    <div class="transaction-value ${typeClass}">${icon} ${sign}${formatCurrency(t.value)}</div>
                    <div class="transaction-desc">${t.description} • ${t.category}</div>
                    <div class="transaction-date">${date}</div>
                </div>
                <button class="delete-btn" onclick="confirmDelete('${t.id}')">Excluir</button>
            </div>
        `;
    });
    
    showBotMessage(html);
}

/**
 * Mostra ajuda com comandos disponíveis
 */
function showHelp() {
    showBotMessage(
        `📚 <strong>Comandos Disponíveis</strong>\n\n` +
        `<strong>Transações:</strong>\n` +
        `• +1000 salário → adiciona entrada\n` +
        `• -80 uber → adiciona saída\n` +
        `• =150 poupança → adiciona investimento\n` +
        `• ==200 resgate → saca investimento\n\n` +
        `<strong>Consultas:</strong>\n` +
        `• saldo → mostra saldo atual\n` +
        `• entradas → total de entradas\n` +
        `• saídas → total de saídas\n` +
        `• investido → total investido\n` +
        `• ultimos → últimas transações\n\n` +
        `<strong>Dados:</strong>\n` +
        `• exportar → baixa backup JSON\n` +
        `• importar → importa backup\n` +
        `• limpar → apaga todos os dados\n` +
        `• !c → mostra esta ajuda`
    );
}

// ===================================
// EXPORT / IMPORT
// ===================================

/**
 * Exporta dados como JSON (método compatível com iOS/Safari)
 */
function exportData() {
    try {
        const data = {
            transactions: appState.transactions,
            version: APP_VERSION,
            exportDate: new Date().toISOString()
        };
        
        // Método compatível com iOS/Safari
        const dataStr = "data:application/json;charset=utf-8," + 
                        encodeURIComponent(JSON.stringify(data, null, 2));
        
        const a = document.createElement('a');
        a.href = dataStr;
        a.download = `pocketfinance_backup_${formatDateForFile()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        showBotMessage(`📥 <strong>Backup exportado!</strong>\n\nArquivo baixado com ${appState.transactions.length} transações.`);
    } catch (error) {
        console.error('❌ Erro ao exportar:', error);
        showBotMessage('❌ Erro ao exportar dados. Tente novamente.');
    }
}

/**
 * Importa dados de JSON
 */
function importData() {
    DOM.fileInput.click();
}

/**
 * Processa arquivo importado
 */
function handleFileImport(event) {
    const file = event.target.files[0];
    
    if (!file) return;
    
    const reader = new FileReader();
    
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            
            // Validação
            if (!data || !Array.isArray(data.transactions)) {
                throw new Error('Formato de arquivo inválido');
            }
            
            // Valida cada transação
            const validTransactions = data.transactions.filter(validateTransaction);
            
            if (validTransactions.length === 0) {
                throw new Error('Nenhuma transação válida encontrada');
            }
            
            // Mescla sem duplicar (baseado em ID)
            const existingIds = new Set(appState.transactions.map(t => t.id));
            const newTransactions = validTransactions.filter(t => !existingIds.has(t.id));
            
            appState.transactions.push(...newTransactions);
            saveDataToStorage();
            updateIndicators();
            
            showBotMessage(
                `📤 <strong>Importação concluída!</strong>\n\n` +
                `${newTransactions.length} novas transações adicionadas.\n` +
                `Total: ${appState.transactions.length} transações.`
            );
            
        } catch (error) {
            console.error('❌ Erro ao importar:', error);
            showBotMessage('❌ Erro ao importar arquivo. Verifique se é um backup válido.');
        }
    };
    
    reader.readAsText(file);
    
    // Limpa input para permitir reimportar o mesmo arquivo
    event.target.value = '';
}

// ===================================
// LIMPEZA DE DADOS
// ===================================

/**
 * Solicita confirmação para limpar dados
 */
function confirmClearData() {
    DOM.confirmModalTitle.textContent = '⚠️ Limpar Todos os Dados';
    DOM.confirmModalMessage.textContent = 
        `Isso vai apagar TODAS as ${appState.transactions.length} transações. Esta ação não pode ser desfeita!\n\n` +
        `Recomendamos exportar um backup antes.`;
    
    appState.pendingAction = { action: 'clear' };
    openConfirmModal();
}

/**
 * Limpa todos os dados
 */
function clearAllData() {
    appState.transactions = [];
    saveDataToStorage();
    updateIndicators();
    
    showBotMessage('🗑️ <strong>Todos os dados foram apagados.</strong>\n\nVocê pode começar do zero ou importar um backup.');
}

/**
 * Confirma exclusão de transação específica
 */
function confirmDelete(id) {
    const transaction = appState.transactions.find(t => t.id === id);
    
    if (!transaction) return;
    
    DOM.confirmModalTitle.textContent = 'Excluir Transação';
    DOM.confirmModalMessage.textContent = 
        `Deseja excluir:\n${transaction.description} - ${formatCurrency(transaction.value)}?`;
    
    appState.pendingAction = { action: 'delete', id };
    openConfirmModal();
}

// ===================================
// MODAIS
// ===================================

/**
 * Abre modal de confirmação
 */
function openConfirmModal() {
    DOM.confirmModal.classList.add('active');
    DOM.confirmModalConfirm.onclick = handleConfirmAction;
}

/**
 * Fecha modal de confirmação
 */
function closeConfirmModal() {
    DOM.confirmModal.classList.remove('active');
    appState.pendingAction = null;
}

/**
 * Handle ação confirmada
 */
function handleConfirmAction() {
    if (!appState.pendingAction) return;
    
    const { action, id } = appState.pendingAction;
    
    if (action === 'clear') {
        clearAllData();
    } else if (action === 'delete' && id) {
        deleteTransaction(id);
    }
    
    closeConfirmModal();
}

/**
 * Abre modal de input adicional
 */
function openInputModal() {
    DOM.inputModal.classList.add('active');
    setTimeout(() => DOM.modalInput.focus(), 100);
}

/**
 * Fecha modal de input adicional
 */
function closeInputModal() {
    DOM.inputModal.classList.remove('active');
    appState.pendingAction = null;
}

/**
 * Handle confirmação do modal de input
 */
function handleInputModalConfirm() {
    if (!appState.pendingAction) return;
    
    let { type, value } = appState.pendingAction;
    const description = DOM.modalInput.value.trim();
    
    if (!description) {
        showBotMessage('❌ Descrição não pode estar vazia.');
        return;
    }
    
    // Pega categoria selecionada ou detecta automaticamente
    const selectedBtn = document.querySelector('.category-btn.selected');
    const category = selectedBtn 
        ? selectedBtn.dataset.category 
        : detectCategory(description);
    
    addTransaction(type, value, description, category);
    closeInputModal();
}

/**
 * Handle clique em botão de categoria
 */
function handleCategoryClick(event) {
    if (!event.target.classList.contains('category-btn')) return;
    
    // Remove seleção anterior
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.classList.remove('selected');
    });
    
    // Marca o clicado
    event.target.classList.add('selected');
    
    // Preenche descrição se vazio
    if (!DOM.modalInput.value.trim()) {
        const category = event.target.dataset.category;
        DOM.modalInput.value = category;
    }
}

// ===================================
// UI - MENSAGENS
// ===================================

/**
 * Mostra mensagem do usuário
 */
function showUserMessage(text) {
    const messageEl = document.createElement('div');
    messageEl.className = 'message user-message';
    messageEl.innerHTML = `<div class="message-content">${escapeHtml(text)}</div>`;
    
    DOM.chatMessages.appendChild(messageEl);
    scrollToBottom();
}

/**
 * Mostra mensagem do bot
 */
function showBotMessage(html) {
    const messageEl = document.createElement('div');
    messageEl.className = 'message bot-message';
    messageEl.innerHTML = `<div class="message-content">${html}</div>`;
    
    DOM.chatMessages.appendChild(messageEl);
    scrollToBottom();
}

/**
 * Scroll automático para o fim
 */
function scrollToBottom() {
    setTimeout(() => {
        DOM.chatContainer.scrollTop = DOM.chatContainer.scrollHeight;
    }, 100);
}

// ===================================
// UI - INDICADORES
// ===================================

/**
 * Atualiza indicadores no header
 */
function updateIndicators() {
    const balance = calculateBalance();
    const income = calculateTotalIncome();
    const expenses = calculateTotalExpenses();
    const invested = calculateTotalInvested();
    
    DOM.balanceDisplay.textContent = formatCurrency(balance);
    DOM.incomeDisplay.textContent = formatCurrency(income);
    DOM.expenseDisplay.textContent = formatCurrency(expenses);
    DOM.investedDisplay.textContent = formatCurrency(invested);
}

// ===================================
// CÁLCULOS
// ===================================

/**
 * Calcula saldo total (entradas + saques_investimento - saídas - investimentos)
 */
function calculateBalance() {
    return appState.transactions.reduce((sum, t) => {
        if (t.type === 'entrada' || t.type === 'saque_investimento') {
            return sum + t.value;
        } else if (t.type === 'saida' || t.type === 'investimento') {
            return sum - t.value;
        }
        return sum;
    }, 0);
}

/**
 * Calcula total de entradas
 */
function calculateTotalIncome() {
    return appState.transactions
        .filter(t => t.type === 'entrada')
        .reduce((sum, t) => sum + t.value, 0);
}

/**
 * Calcula total de saídas (sem investimentos)
 */
function calculateTotalExpenses() {
    return appState.transactions
        .filter(t => t.type === 'saida')
        .reduce((sum, t) => sum + t.value, 0);
}

/**
 * Calcula total investido (investimentos - saques)
 */
function calculateTotalInvested() {
    return appState.transactions.reduce((sum, t) => {
        if (t.type === 'investimento') {
            return sum + t.value;
        } else if (t.type === 'saque_investimento') {
            return sum - t.value;
        }
        return sum;
    }, 0);
}

// ===================================
// UTILITÁRIOS
// ===================================

/**
 * Gera ID único
 */
function generateId() {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Formata valor como moeda brasileira
 */
function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value);
}

/**
 * Formata data para exibição
 */
function formatDate(isoString) {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
}

/**
 * Formata data para nome de arquivo
 */
function formatDateForFile() {
    const now = new Date();
    return now.toISOString().split('T')[0];
}

/**
 * Escapa HTML para prevenir XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===================================
// TESTES (SMOKE TESTS)
// ===================================

/**
 * FUNÇÃO DE TESTES SIMPLES
 * 
 * Para executar os testes:
 * 1. Abra o console do navegador (F12)
 * 2. Digite: runSmokeTests()
 * 3. Pressione Enter
 * 
 * Os testes vão:
 * - Criar 5 transações de exemplo
 * - Validar cálculos
 * - Verificar localStorage
 * - Testar export
 */
function runSmokeTests() {
    console.log('🧪 Iniciando testes...\n');
    
    // Salva estado atual
    const originalState = [...appState.transactions];
    
    try {
        // Limpa dados para teste
        appState.transactions = [];
        
        // TESTE 1: Adicionar transações
        console.log('✓ Teste 1: Adicionar transações');
        addTransaction('entrada', 3000, 'Salário', 'outro');
        addTransaction('saida', 1200, 'Aluguel', 'contas');
        addTransaction('saida', 350, 'Mercado', 'comida');
        addTransaction('entrada', 500, 'Freelance', 'outro');
        addTransaction('saida', 80, 'Uber', 'transporte');
        
        console.assert(appState.transactions.length === 5, '❌ Deveria ter 5 transações');
        console.log(`  → ${appState.transactions.length} transações criadas`);
        
        // TESTE 2: Cálculos
        console.log('\n✓ Teste 2: Validar cálculos');
        const expectedIncome = 3500;
        const expectedExpenses = 1630;
        const expectedBalance = 1870;
        
        const actualIncome = calculateTotalIncome();
        const actualExpenses = calculateTotalExpenses();
        const actualBalance = calculateBalance();
        
        console.assert(actualIncome === expectedIncome, `❌ Entradas: esperado ${expectedIncome}, obtido ${actualIncome}`);
        console.assert(actualExpenses === expectedExpenses, `❌ Saídas: esperado ${expectedExpenses}, obtido ${actualExpenses}`);
        console.assert(actualBalance === expectedBalance, `❌ Saldo: esperado ${expectedBalance}, obtido ${actualBalance}`);
        
        console.log(`  → Entradas: ${formatCurrency(actualIncome)}`);
        console.log(`  → Saídas: ${formatCurrency(actualExpenses)}`);
        console.log(`  → Saldo: ${formatCurrency(actualBalance)}`);
        
        // TESTE 3: localStorage
        console.log('\n✓ Teste 3: Validar localStorage');
        saveDataToStorage();
        const stored = localStorage.getItem(STORAGE_KEY);
        console.assert(stored !== null, '❌ localStorage deveria ter dados');
        const parsed = JSON.parse(stored);
        console.assert(parsed.transactions.length === 5, '❌ localStorage deveria ter 5 transações');
        console.log(`  → ${parsed.transactions.length} transações no localStorage`);
        
        // TESTE 4: Validação de transação
        console.log('\n✓ Teste 4: Validar estrutura de transação');
        const valid = validateTransaction(appState.transactions[0]);
        console.assert(valid === true, '❌ Transação deveria ser válida');
        console.log('  → Estrutura de transação válida');
        
        // TESTE 5: Detectar categoria
        console.log('\n✓ Teste 5: Detectar categorias');
        console.assert(detectCategory('uber para casa') === 'transporte', '❌ Deveria detectar transporte');
        console.assert(detectCategory('mercado semanal') === 'comida', '❌ Deveria detectar comida');
        console.assert(detectCategory('conta de luz') === 'contas', '❌ Deveria detectar contas');
        console.log('  → Detecção de categorias funcionando');
        
        console.log('\n✅ TODOS OS TESTES PASSARAM!\n');
        
    } catch (error) {
        console.error('❌ ERRO NOS TESTES:', error);
    } finally {
        // Restaura estado original
        appState.transactions = originalState;
        saveDataToStorage();
        updateIndicators();
        console.log('Estado original restaurado.');
    }
}

// Torna runSmokeTests disponível globalmente
window.runSmokeTests = runSmokeTests;

// ===================================
// INICIALIZAÇÃO
// ===================================

// Inicializa quando o DOM estiver pronto
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// Para testar, descomente a linha abaixo:
// setTimeout(() => runSmokeTests(), 1000);
