import { Transaction } from '@/hooks/useFinanceData';
import { UserCategory } from '@/hooks/useCategories';
import { 
  calculateBalance, 
  calculateTotalIncome, 
  calculateTotalExpenses, 
  calculateTotalInvested,
  formatCurrency 
} from '@/lib/financeUtils';
import { Layers } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { CategoryTabs } from './CategoryTabs';

interface FinanceHeaderProps {
  transactions: Transaction[];
  categories: UserCategory[];
}

export const FinanceHeader = ({ transactions, categories }: FinanceHeaderProps) => {
  const balance = calculateBalance(transactions);
  const income = calculateTotalIncome(transactions);
  const expenses = calculateTotalExpenses(transactions);
  const invested = calculateTotalInvested(transactions);

  return (
    <header className="sticky top-0 z-10 bg-background border-b border-border">
      <div className="p-4">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h1 className="flex items-center gap-2 text-xl font-bold text-foreground">
              <Layers className="w-8 h-8 text-primary" />
              PocketFinance
            </h1>
            <ThemeToggle />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <div className="flex flex-col p-2 md:p-3 rounded-xl bg-white/40 dark:bg-white/10 backdrop-blur-xl border border-white/50 dark:border-white/20 shadow-lg">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Saldo</span>
              <span className="text-base md:text-lg font-bold mt-1 text-primary">{formatCurrency(balance)}</span>
            </div>
            <div className="flex flex-col p-2 md:p-3 rounded-xl bg-white/40 dark:bg-white/10 backdrop-blur-xl border border-white/50 dark:border-white/20 shadow-lg">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Entradas</span>
              <span className="text-base md:text-lg font-bold mt-1 text-green-600">{formatCurrency(income)}</span>
            </div>
            <div className="flex flex-col p-2 md:p-3 rounded-xl bg-white/40 dark:bg-white/10 backdrop-blur-xl border border-white/50 dark:border-white/20 shadow-lg">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Saídas</span>
              <span className="text-base md:text-lg font-bold mt-1 text-red-600">{formatCurrency(expenses)}</span>
            </div>
            <div className="flex flex-col p-2 md:p-3 rounded-xl bg-white/40 dark:bg-white/10 backdrop-blur-xl border border-white/50 dark:border-white/20 shadow-lg">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Investido</span>
              <span className="text-base md:text-lg font-bold mt-1 text-purple-600">{formatCurrency(invested)}</span>
            </div>
          </div>
          
          {/* Category tabs with horizontal scroll */}
          <CategoryTabs categories={categories} transactions={transactions} />
        </div>
      </div>
    </header>
  );
};
