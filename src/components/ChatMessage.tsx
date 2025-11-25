import { cn } from '@/lib/utils';

interface ChatMessageProps {
  isUser?: boolean;
  children: React.ReactNode;
}

export const ChatMessage = ({ isUser = false, children }: ChatMessageProps) => {
  return (
    <div className={cn(
      "flex animate-in slide-in-from-bottom-2 duration-300",
      isUser ? "justify-end" : "justify-start"
    )}>
      <div className={cn(
        "max-w-[85%] p-4 rounded-lg leading-relaxed",
        isUser 
          ? "bg-primary text-primary-foreground shadow-md" 
          : "bg-card text-card-foreground border border-border shadow-sm"
      )}>
        {children}
      </div>
    </div>
  );
};
