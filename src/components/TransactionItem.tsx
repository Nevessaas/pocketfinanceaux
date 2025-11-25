import { Transaction } from '@/hooks/useFinanceData';
import { formatCurrency, formatDate } from '@/lib/financeUtils';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface TransactionItemProps {
  transaction: Transaction;
  onDelete: (id: string) => void;
}

export const TransactionItem = ({ transaction, onDelete }: TransactionItemProps) => {
  const getTransactionStyle = () => {
    switch (transaction.type) {
      case 'entrada':
        return {
          borderColor: 'border-l-green-600',
          textColor: 'text-green-600',
          sign: '+',
          icon: '✅'
        };
      case 'investimento':
        return {
          borderColor: 'border-l-purple-600',
          textColor: 'text-purple-600',
          sign: '-',
          icon: '💎'
        };
      case 'saque_investimento':
        return {
          borderColor: 'border-l-green-600',
          textColor: 'text-green-600',
          sign: '+',
          icon: '💰'
        };
      case 'saida':
        return {
          borderColor: 'border-l-red-600',
          textColor: 'text-red-600',
          sign: '-',
          icon: '💸'
        };
      default:
        return {
          borderColor: 'border-l-border',
          textColor: 'text-foreground',
          sign: '',
          icon: '📝'
        };
    }
  };

  const style = getTransactionStyle();

  return (
    <div className={cn(
      "flex justify-between items-center p-2 bg-muted rounded-sm my-1 border-l-[3px]",
      style.borderColor
    )}>
      <div className="flex-1">
        <div className={cn("font-bold text-base", style.textColor)}>
          {style.icon} {style.sign}{formatCurrency(transaction.value)}
        </div>
        <div className="text-sm text-muted-foreground mt-0.5">
          {transaction.description} • {transaction.category}
        </div>
        <div className="text-xs text-muted-foreground">
          {formatDate(transaction.date)}
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onDelete(transaction.id)}
        className="border-red-600 text-red-600 hover:bg-red-600 hover:text-white text-xs"
      >
        Excluir
      </Button>
    </div>
  );
};
