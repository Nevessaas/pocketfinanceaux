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
        "max-w-[85%] px-4 py-3 leading-relaxed text-sm",
        isUser
          ? "bg-[hsl(var(--user-bubble)/0.15)] border border-[hsl(var(--user-bubble)/0.35)] text-foreground rounded-2xl rounded-br-md"
          : "bg-primary/10 border border-primary/25 text-foreground rounded-2xl rounded-bl-md"
      )}>
        {children}
      </div>
    </div>
  );
};
