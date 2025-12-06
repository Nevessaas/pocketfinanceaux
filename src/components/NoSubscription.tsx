import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Lock, ExternalLink } from 'lucide-react';

interface NoSubscriptionProps {
  onSignOut: () => void;
}

const BUCKPAY_SUBSCRIPTION_URL = 'https://www.seguropagamentos.com.br/pocket-finance';

export function NoSubscription({ onSignOut }: NoSubscriptionProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="mx-auto w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center mb-4">
            <Lock className="h-6 w-6 text-destructive" />
          </div>
          <CardTitle className="text-xl">Acesso Restrito</CardTitle>
          <CardDescription>
            Você precisa de uma assinatura ativa para acessar o PocketFinance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Assine agora para ter acesso completo ao gerenciador financeiro pessoal.
          </p>
          
          <Button asChild className="w-full">
            <a href={BUCKPAY_SUBSCRIPTION_URL} target="_blank" rel="noopener noreferrer">
              Assinar agora
              <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
          
          <Button variant="ghost" onClick={onSignOut} className="w-full">
            Sair da conta
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
