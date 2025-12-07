import { Transaction } from '@/hooks/useFinanceData';
import { UserCategory } from '@/hooks/useCategories';
import { formatCurrency } from '@/lib/financeUtils';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

interface CategoryTabsProps {
  categories: UserCategory[];
  transactions: Transaction[];
}

interface CategorySummary {
  spent: number;
  earned: number;
}

function calculateCategorySummary(
  categoryName: string,
  transactions: Transaction[]
): CategorySummary {
  const categoryTransactions = transactions.filter(
    t => t.userCategory?.toLowerCase() === categoryName.toLowerCase()
  );

  const spent = categoryTransactions
    .filter(t => t.type === 'saida')
    .reduce((sum, t) => sum + t.value, 0);

  const earned = categoryTransactions
    .filter(t => t.type === 'entrada')
    .reduce((sum, t) => sum + t.value, 0);

  return { spent, earned };
}

export const CategoryTabs = ({ categories, transactions }: CategoryTabsProps) => {
  if (categories.length === 0) {
    return null;
  }

  return (
    <ScrollArea className="w-full whitespace-nowrap">
      <div className="flex gap-2 pb-2">
        {categories.map(category => {
          const summary = calculateCategorySummary(category.name, transactions);
          
          return (
            <div
              key={category.id}
              className="flex-shrink-0 flex flex-col p-2 md:p-3 rounded-xl bg-white/40 dark:bg-white/10 backdrop-blur-xl border border-white/50 dark:border-white/20 shadow-lg min-w-[120px]"
            >
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">
                {category.name}
              </span>
              <div className="mt-1 space-y-0.5">
                <p className="text-xs">
                  <span className="text-muted-foreground">Gasto: </span>
                  <span className="font-bold text-red-600">{formatCurrency(summary.spent)}</span>
                </p>
                <p className="text-xs">
                  <span className="text-muted-foreground">Entrada: </span>
                  <span className="font-bold text-green-600">{formatCurrency(summary.earned)}</span>
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
};
