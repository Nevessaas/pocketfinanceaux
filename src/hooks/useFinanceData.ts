import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'pocketfinance_v1';
const APP_VERSION = '1.0.0';

export type TransactionType = 'entrada' | 'saida' | 'investimento' | 'saque_investimento';

export interface Transaction {
  id: string;
  type: TransactionType;
  value: number;
  description: string;
  category: string;
  userCategory?: string; // User-created category
  date: string;
}

interface FinanceData {
  transactions: Transaction[];
  version: string;
}

export const useFinanceData = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const data: FinanceData = JSON.parse(stored);
        if (data?.transactions && Array.isArray(data.transactions)) {
          setTransactions(data.transactions.filter(validateTransaction));
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  }, []);

  // Save to localStorage whenever transactions change
  useEffect(() => {
    try {
      const data: FinanceData = {
        transactions,
        version: APP_VERSION
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Error saving data:', error);
    }
  }, [transactions]);

  const addTransaction = useCallback((
    type: TransactionType,
    value: number,
    description: string,
    category: string,
    userCategory?: string
  ) => {
    const transaction: Transaction = {
      id: generateId(),
      type,
      value,
      description,
      category,
      userCategory,
      date: new Date().toISOString()
    };
    setTransactions(prev => [...prev, transaction]);
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setTransactions(prev => prev.filter(t => t.id !== id));
  }, []);

  const clearAllData = useCallback(() => {
    setTransactions([]);
  }, []);

  const importData = useCallback((file: File) => {
    return new Promise<number>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target?.result as string);
          if (!data?.transactions || !Array.isArray(data.transactions)) {
            throw new Error('Invalid file format');
          }
          const validTransactions = data.transactions.filter(validateTransaction);
          const existingIds = new Set(transactions.map(t => t.id));
          const newTransactions = validTransactions.filter((t: Transaction) => !existingIds.has(t.id));
          setTransactions(prev => [...prev, ...newTransactions]);
          resolve(newTransactions.length);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error('File read error'));
      reader.readAsText(file);
    });
  }, [transactions]);

  const exportData = useCallback(() => {
    const data = {
      transactions,
      version: APP_VERSION,
      exportDate: new Date().toISOString()
    };
    const dataStr = "data:application/json;charset=utf-8," + 
                    encodeURIComponent(JSON.stringify(data, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `pocketfinance_backup_${formatDateForFile()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [transactions]);

  return {
    transactions,
    addTransaction,
    deleteTransaction,
    clearAllData,
    importData,
    exportData
  };
};

function validateTransaction(transaction: any): transaction is Transaction {
  return (
    transaction &&
    typeof transaction.id === 'string' &&
    ['entrada', 'saida', 'investimento', 'saque_investimento'].includes(transaction.type) &&
    typeof transaction.value === 'number' &&
    !isNaN(transaction.value) &&
    typeof transaction.description === 'string' &&
    typeof transaction.category === 'string' &&
    typeof transaction.date === 'string' &&
    (transaction.userCategory === undefined || typeof transaction.userCategory === 'string')
  );
}

function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function formatDateForFile(): string {
  return new Date().toISOString().split('T')[0];
}
