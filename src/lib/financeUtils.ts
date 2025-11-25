import { Transaction } from '@/hooks/useFinanceData';

export function calculateBalance(transactions: Transaction[]): number {
  return transactions.reduce((sum, t) => {
    if (t.type === 'entrada' || t.type === 'saque_investimento') {
      return sum + t.value;
    } else if (t.type === 'saida' || t.type === 'investimento') {
      return sum - t.value;
    }
    return sum;
  }, 0);
}

export function calculateTotalIncome(transactions: Transaction[]): number {
  return transactions
    .filter(t => t.type === 'entrada')
    .reduce((sum, t) => sum + t.value, 0);
}

export function calculateTotalExpenses(transactions: Transaction[]): number {
  return transactions
    .filter(t => t.type === 'saida')
    .reduce((sum, t) => sum + t.value, 0);
}

export function calculateTotalInvested(transactions: Transaction[]): number {
  return transactions.reduce((sum, t) => {
    if (t.type === 'investimento') {
      return sum + t.value;
    } else if (t.type === 'saque_investimento') {
      return sum - t.value;
    }
    return sum;
  }, 0);
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
}

export function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

export function detectCategory(description: string): string {
  const descLower = description.toLowerCase();
  
  const categoryMap: Record<string, string[]> = {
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
