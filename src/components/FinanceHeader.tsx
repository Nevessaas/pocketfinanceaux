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
    <header className="sticky top-0 z-10 bg-background">
      <div className="p-3 md:p-4">
        <div
          className="rounded-2xl p-4 md:p-5 shadow-xl text-primary-foreground"
          style={{ background: 'var(--gradient-primary)' }}
        >
          <div className="flex items-start justify-between mb-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium opacity-90">
                <Layers className="w-4 h-4" />
                <span>PocketFinance</span>
              </div>
              <p className="text-xs opacity-80 mt-2">💰 Saldo Disponível</p>
              <p className="text-3xl md:text-4xl font-extrabold mt-1 tracking-tight">
                {formatCurrency(balance)}
              </p>
            </div>
            <ThemeToggle />
          </div>

          <div className="grid grid-cols-3 gap-2 mt-4">
            <div className="bg-white/15 backdrop-blur-sm rounded-xl p-2.5">
              <p className="text-[11px] opacity-90">📈 Entradas</p>
              <p className="text-sm font-bold mt-0.5">{formatCurrency(income)}</p>
            </div>
            <div className="bg-white/15 backdrop-blur-sm rounded-xl p-2.5">
              <p className="text-[11px] opacity-90">📉 Saídas</p>
              <p className="text-sm font-bold mt-0.5">{formatCurrency(expenses)}</p>
            </div>
            <div className="bg-white/15 backdrop-blur-sm rounded-xl p-2.5">
              <p className="text-[11px] opacity-90">💎 Investido</p>
              <p className="text-sm font-bold mt-0.5">{formatCurrency(invested)}</p>
            </div>
          </div>
        </div>

        {/* Category tabs with horizontal scroll */}
        <div className="mt-3">
          <CategoryTabs categories={categories} transactions={transactions} />
        </div>
      </div>
    </header>
  );
};
