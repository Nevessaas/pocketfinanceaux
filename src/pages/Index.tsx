import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFinanceData, TransactionType } from '@/hooks/useFinanceData';
import { useCategories } from '@/hooks/useCategories';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { FinanceHeader } from '@/components/FinanceHeader';
import { ChatMessage } from '@/components/ChatMessage';
import { TransactionItem } from '@/components/TransactionItem';
import { NoSubscription } from '@/components/NoSubscription';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from '@/hooks/use-toast';
import {
  calculateBalance,
  calculateTotalIncome,
  calculateTotalExpenses,
  calculateTotalInvested,
  formatCurrency,
  detectCategory
} from '@/lib/financeUtils';

const Index = () => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Array<{ isUser: boolean; content: React.ReactNode }>>([]);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
  }>({ open: false, title: '', description: '', onConfirm: () => {} });
  const [showDescriptionDialog, setShowDescriptionDialog] = useState(false);
  const [pendingTransaction, setPendingTransaction] = useState<{
    type: TransactionType;
    value: number;
    sign: string;
  } | null>(null);
  const [customDescription, setCustomDescription] = useState('');
  
  const navigate = useNavigate();
  const { user, loading: authLoading, signOut } = useAuth();
  const { hasAccess, loading: subLoading } = useSubscription(user?.email ?? undefined);
  
  const { transactions, addTransaction, deleteTransaction, clearAllData, importData, exportData } = useFinanceData();
  const { categories, addCategory, categoryExists } = useCategories();
  const { toast } = useToast();
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  const isLoading = authLoading || subLoading;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const addBotMessage = (content: React.ReactNode) => {
    setMessages(prev => [...prev, { isUser: false, content }]);
  };

  const addUserMessage = (text: string) => {
    setMessages(prev => [...prev, { isUser: true, content: text }]);
  };

  const processCommand = (input: string) => {
    const inputLower = input.toLowerCase();

    // Check for category creation command !cc
    if (inputLower.startsWith('!cc ')) {
      const categoryName = input.slice(4).trim();
      handleCreateCategory(categoryName);
      return;
    }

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
      handleExport();
    } else if (inputLower === 'importar') {
      fileInputRef.current?.click();
    } else if (inputLower === 'limpar') {
      confirmClear();
    } else if (inputLower === 'ajuda' || inputLower === 'help' || inputLower === '!c') {
      showHelp();
    } else if (inputLower === 'categorias') {
      showCategories();
    } else {
      processTransactionInput(input);
    }
  };

  const handleCreateCategory = (name: string) => {
    const result = addCategory(name);
    if (result.success) {
      addBotMessage(
        <div>
          <p>✅ Categoria <strong>"{name}"</strong> criada com sucesso!</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Agora você pode usar essa categoria ao registrar transações adicionando "{name}" no final.
          </p>
        </div>
      );
    } else {
      addBotMessage(`❌ ${result.error}`);
    }
  };

  const showCategories = () => {
    if (categories.length === 0) {
      addBotMessage(
        <div>
          <p>📁 <strong>Nenhuma categoria criada ainda.</strong></p>
          <p className="mt-2">Use <strong>!cc nome</strong> para criar uma categoria.</p>
        </div>
      );
      return;
    }

    addBotMessage(
      <div>
        <p className="font-bold mb-2">📁 Suas Categorias</p>
        <ul className="list-disc ml-4">
          {categories.map(cat => (
            <li key={cat.id}>{cat.name}</li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-muted-foreground">
          Use o nome da categoria no final da transação para atribuí-la.
        </p>
      </div>
    );
  };

  const extractUserCategory = (description: string): { cleanDescription: string; userCategory?: string } => {
    const words = description.trim().split(/\s+/);
    if (words.length < 1) {
      return { cleanDescription: description };
    }

    const lastWord = words[words.length - 1];
    
    // Check if last word is a user-created category
    if (categoryExists(lastWord)) {
      const cleanDescription = words.slice(0, -1).join(' ').trim() || lastWord;
      return {
        cleanDescription: words.length > 1 ? cleanDescription : lastWord,
        userCategory: lastWord
      };
    }

    return { cleanDescription: description };
  };

  const processTransactionInput = (input: string) => {
    const trimmed = input.trim();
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
      addBotMessage(
        <div>
          <p>❌ Não entendi. Use:</p>
          <ul className="list-disc ml-4 mt-2">
            <li><strong>+valor descrição</strong> (entrada)</li>
            <li><strong>-valor descrição</strong> (saída)</li>
            <li><strong>=valor descrição</strong> (investimento)</li>
            <li><strong>==valor descrição</strong> (saque investimento)</li>
            <li><strong>!cc nome</strong> (criar categoria)</li>
            <li><strong>!c</strong> (ver comandos)</li>
          </ul>
        </div>
      );
      return;
    }

    const valueDescMatch = rest.trim().match(/^(\d+(?:[.,]\d+)?)(.*)$/);
    if (!valueDescMatch) {
      addBotMessage('❌ Não entendi o valor. Use algo como +50 mercado ou ==100 resgate.');
      return;
    }

    const [, valueStr, descriptionRaw] = valueDescMatch;
    const value = parseFloat(valueStr.replace(',', '.'));

    if (isNaN(value) || value <= 0) {
      addBotMessage('❌ Valor inválido. Use números positivos como +50 ou -30,5');
      return;
    }

    const description = descriptionRaw.trim();
    if (!description) {
      // Abre o dialog para escolher descrição
      let type: TransactionType;
      if (sign === '=') {
        type = 'investimento';
      } else if (sign === '==') {
        type = 'saque_investimento';
      } else {
        type = sign === '+' ? 'entrada' : 'saida';
      }
      
      setPendingTransaction({ type, value, sign });
      setShowDescriptionDialog(true);
      return;
    }

    let type: TransactionType;
    if (sign === '=') {
      type = 'investimento';
    } else if (sign === '==') {
      type = 'saque_investimento';
    } else {
      type = sign === '+' ? 'entrada' : 'saida';
    }

    completeTransaction(type, value, description);
  };

  const completeTransaction = (type: TransactionType, value: number, description: string) => {
    // Extract user category from description (only for + and - transactions)
    let userCategory: string | undefined;
    let finalDescription = description;

    if (type === 'entrada' || type === 'saida') {
      const extracted = extractUserCategory(description);
      finalDescription = extracted.cleanDescription;
      userCategory = extracted.userCategory;
    }

    const category = detectCategory(finalDescription);
    
    // Adiciona a transação
    addTransaction(type, value, finalDescription, category, userCategory);

    const typeText = {
      entrada: '✅ Entrada',
      saida: '💸 Saída',
      investimento: '💎 Investimento',
      saque_investimento: '💰 Saque de Investimento'
    }[type];

    const signDisplay = type === 'entrada' || type === 'saque_investimento' ? '+' : '-';
    
    // Calcula o novo saldo APÓS adicionar a transação
    const newTransaction = {
      id: Date.now().toString(),
      type,
      value,
      description: finalDescription,
      category,
      userCategory,
      date: new Date().toISOString()
    };
    const updatedTransactions = [...transactions, newTransaction];
    const balance = calculateBalance(updatedTransactions);
    const invested = calculateTotalInvested(updatedTransactions);

    addBotMessage(
      <div>
        <p>{typeText} adicionado!</p>
        <p className="font-bold mt-2">
          {signDisplay}{formatCurrency(value)} — {finalDescription} ({category})
          {userCategory && <span className="text-purple-600"> [{userCategory}]</span>}
        </p>
        <p className="mt-2">💰 Saldo: <strong>{formatCurrency(balance)}</strong></p>
        {(type === 'investimento' || type === 'saque_investimento') && (
          <p>💎 Investido: <strong>{formatCurrency(invested)}</strong></p>
        )}
      </div>
    );
  };

  const showBalance = () => {
    const balance = calculateBalance(transactions);
    const income = calculateTotalIncome(transactions);
    const expenses = calculateTotalExpenses(transactions);
    const invested = calculateTotalInvested(transactions);

    addBotMessage(
      <div>
        <p>💰 <strong>Saldo atual: {formatCurrency(balance)}</strong></p>
        <p className="mt-2">📈 Entradas: {formatCurrency(income)}</p>
        <p>📉 Saídas: {formatCurrency(expenses)}</p>
        <p>💎 Investido: {formatCurrency(invested)}</p>
      </div>
    );
  };

  const showTotalIncome = () => {
    const income = calculateTotalIncome(transactions);
    const count = transactions.filter(t => t.type === 'entrada').length;
    addBotMessage(
      <div>
        <p>📈 <strong>Total de Entradas</strong></p>
        <p className="mt-2">{formatCurrency(income)} em {count} transação(ões)</p>
      </div>
    );
  };

  const showTotalExpenses = () => {
    const expenses = calculateTotalExpenses(transactions);
    const count = transactions.filter(t => t.type === 'saida').length;
    addBotMessage(
      <div>
        <p>📉 <strong>Total de Saídas</strong></p>
        <p className="mt-2">{formatCurrency(expenses)} em {count} transação(ões)</p>
      </div>
    );
  };

  const showInvested = () => {
    const invested = calculateTotalInvested(transactions);
    const investments = transactions.filter(t => t.type === 'investimento' || t.type === 'saque_investimento');

    if (investments.length === 0) {
      addBotMessage(
        <div>
          <p>💎 <strong>Total Investido: R$ 0,00</strong></p>
          <p className="mt-2">Nenhum investimento registrado ainda.</p>
        </div>
      );
      return;
    }

    const recent = [...investments]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);

    addBotMessage(
      <div>
        <p>💎 <strong>Total Investido: {formatCurrency(invested)}</strong></p>
        <p className="mt-2 mb-2">📊 Últimas transações de investimento:</p>
        <div className="space-y-1">
          {recent.map(t => (
            <TransactionItem key={t.id} transaction={t} onDelete={handleDeleteTransaction} />
          ))}
        </div>
        {investments.length > 5 && (
          <p className="text-xs mt-2">+ {investments.length - 5} investimento(s) a mais</p>
        )}
      </div>
    );
  };

  const showLastTransactions = () => {
    if (transactions.length === 0) {
      addBotMessage('📭 Nenhuma transação registrada ainda.');
      return;
    }

    const recent = [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10);

    addBotMessage(
      <div>
        <p className="font-bold mb-2">📋 Últimas Transações</p>
        <div className="space-y-1">
          {recent.map(t => (
            <TransactionItem key={t.id} transaction={t} onDelete={handleDeleteTransaction} />
          ))}
        </div>
      </div>
    );
  };

  const showHelp = () => {
    addBotMessage(
      <div>
        <p className="font-bold">📚 Comandos Disponíveis</p>
        <div className="mt-2 space-y-2">
          <div>
            <p className="font-semibold">Transações:</p>
            <ul className="list-disc ml-4 text-sm">
              <li>+1000 salário → adiciona entrada</li>
              <li>-80 uber → adiciona saída</li>
              <li>=150 poupança → adiciona investimento</li>
              <li>==200 resgate → saca investimento</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold">Categorias:</p>
            <ul className="list-disc ml-4 text-sm">
              <li>!cc nome → cria categoria</li>
              <li>categorias → lista categorias</li>
              <li>-300 manutenção carro → atribui à categoria "carro"</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold">Consultas:</p>
            <ul className="list-disc ml-4 text-sm">
              <li>saldo → mostra saldo atual</li>
              <li>entradas → total de entradas</li>
              <li>saídas → total de saídas</li>
              <li>investido → total investido</li>
              <li>ultimos → últimas transações</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold">Dados:</p>
            <ul className="list-disc ml-4 text-sm">
              <li>exportar → baixa backup JSON</li>
              <li>importar → importa backup</li>
              <li>limpar → apaga todos os dados</li>
              <li>!c → mostra esta ajuda</li>
            </ul>
          </div>
        </div>
      </div>
    );
  };

  const handleExport = () => {
    exportData();
    toast({
      title: "Backup exportado!",
      description: `Arquivo baixado com ${transactions.length} transações.`,
    });
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const newCount = await importData(file);
      toast({
        title: "Importação concluída!",
        description: `${newCount} novas transações adicionadas.`,
      });
      addBotMessage(
        <div>
          <p>📤 <strong>Importação concluída!</strong></p>
          <p className="mt-2">{newCount} novas transações adicionadas.</p>
          <p>Total: {transactions.length} transações.</p>
        </div>
      );
    } catch (error) {
      toast({
        title: "Erro ao importar",
        description: "Verifique se é um backup válido.",
        variant: "destructive",
      });
    }
    e.target.value = '';
  };

  const confirmClear = () => {
    setConfirmDialog({
      open: true,
      title: '⚠️ Limpar Todos os Dados',
      description: `Isso vai apagar TODAS as ${transactions.length} transações. Esta ação não pode ser desfeita! Recomendamos exportar um backup antes.`,
      onConfirm: () => {
        clearAllData();
        addBotMessage('🗑️ Todos os dados foram apagados. Você pode começar do zero ou importar um backup.');
        setConfirmDialog({ ...confirmDialog, open: false });
      }
    });
  };

  const handleDeleteTransaction = (id: string) => {
    const transaction = transactions.find(t => t.id === id);
    if (!transaction) return;

    setConfirmDialog({
      open: true,
      title: 'Excluir Transação',
      description: `Deseja excluir: ${transaction.description} - ${formatCurrency(transaction.value)}?`,
      onConfirm: () => {
        deleteTransaction(id);
        addBotMessage(`🗑️ Transação removida: ${transaction.description}`);
        setConfirmDialog({ ...confirmDialog, open: false });
      }
    });
  };

  const handleSendMessage = () => {
    const trimmedInput = input.trim();
    if (!trimmedInput) return;
    addUserMessage(trimmedInput);
    processCommand(trimmedInput);
    setInput('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // TEMPORARY: Bypass subscription check for test account
  const TEST_EMAIL = 'guilhermegpn.neves@gmail.com';
  const isTestAccount = user?.email === TEST_EMAIL;
  
  if (!hasAccess && !isTestAccount) {
    return <NoSubscription onSignOut={signOut} />;
  }

  return (
    <div className="flex flex-col h-screen max-w-3xl mx-auto bg-background shadow-lg">
      <FinanceHeader transactions={transactions} categories={categories} />

      <main className="flex-1 overflow-y-auto p-6 bg-muted">
        <div className="flex flex-col gap-4">
          <ChatMessage>
            <div>
              <p>Bem-vindo ao PocketFinance 🤍</p>
              <p className="mt-2">Use comandos como:</p>
              <ul className="list-disc ml-4 mt-2">
                <li><strong>+1000 salário</strong> (entrada)</li>
                <li><strong>-80 uber</strong> (saída)</li>
                <li><strong>=150 poupança</strong> (investimento)</li>
                <li><strong>==200 resgate</strong> (saque investimento)</li>
                <li><strong>!cc carro</strong> (criar categoria)</li>
                <li><strong>!c</strong> (ver todos os comandos)</li>
              </ul>
              <p className="mt-2">Pode começar.</p>
            </div>
          </ChatMessage>
          {messages.map((msg, idx) => (
            <ChatMessage key={idx} isUser={msg.isUser}>
              {msg.content}
            </ChatMessage>
          ))}
          <div ref={chatEndRef} />
        </div>
      </main>

      <footer className="bg-background border-t border-border p-4">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ex.: +300 salário, -45 mercado carro, !cc nome, !c"
            className="flex-1"
          />
          <Button onClick={handleSendMessage} size="icon">
            <Send className="w-5 h-5" />
          </Button>
        </div>
      </footer>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleImport}
        className="hidden"
      />

      <AlertDialog open={confirmDialog.open} onOpenChange={(open) => setConfirmDialog({ ...confirmDialog, open })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirmDialog.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDialog.onConfirm}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showDescriptionDialog} onOpenChange={setShowDescriptionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar descrição</DialogTitle>
            <DialogDescription>
              Escolha uma categoria ou escreva uma descrição personalizada
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-4">
            <Button
              variant="outline"
              onClick={() => {
                if (pendingTransaction) {
                  completeTransaction(pendingTransaction.type, pendingTransaction.value, 'Mercado');
                  setShowDescriptionDialog(false);
                  setPendingTransaction(null);
                }
              }}
            >
              🛒 Mercado
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (pendingTransaction) {
                  completeTransaction(pendingTransaction.type, pendingTransaction.value, 'Transporte');
                  setShowDescriptionDialog(false);
                  setPendingTransaction(null);
                }
              }}
            >
              🚗 Transporte
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (pendingTransaction) {
                  completeTransaction(pendingTransaction.type, pendingTransaction.value, 'Alimentação');
                  setShowDescriptionDialog(false);
                  setPendingTransaction(null);
                }
              }}
            >
              🍔 Alimentação
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (pendingTransaction) {
                  completeTransaction(pendingTransaction.type, pendingTransaction.value, 'Lazer');
                  setShowDescriptionDialog(false);
                  setPendingTransaction(null);
                }
              }}
            >
              🎮 Lazer
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (pendingTransaction) {
                  completeTransaction(pendingTransaction.type, pendingTransaction.value, 'Salário');
                  setShowDescriptionDialog(false);
                  setPendingTransaction(null);
                }
              }}
            >
              💰 Salário
            </Button>
            <div className="flex gap-2 pt-2 border-t">
              <Input
                placeholder="Ou escreva uma descrição..."
                autoFocus
                value={customDescription}
                onChange={(e) => setCustomDescription(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.currentTarget.value.trim() && pendingTransaction) {
                    completeTransaction(
                      pendingTransaction.type,
                      pendingTransaction.value,
                      e.currentTarget.value.trim()
                    );
                    setShowDescriptionDialog(false);
                    setPendingTransaction(null);
                    setCustomDescription('');
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter className="flex-row gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setShowDescriptionDialog(false);
                setPendingTransaction(null);
                setCustomDescription('');
              }}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button 
              onClick={() => {
                if (customDescription.trim() && pendingTransaction) {
                  completeTransaction(
                    pendingTransaction.type,
                    pendingTransaction.value,
                    customDescription.trim()
                  );
                  setShowDescriptionDialog(false);
                  setPendingTransaction(null);
                  setCustomDescription('');
                }
              }}
              disabled={!customDescription.trim()}
              className="flex-1"
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Index;
