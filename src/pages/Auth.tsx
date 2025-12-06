import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { Mail, Lock, Loader2, Eye, EyeOff, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { 
  checkPasswordSecurity, 
  validatePasswordLocal, 
  getPasswordStrength,
  getPasswordStrengthLabel 
} from '@/lib/passwordSecurity';
import { z } from 'zod';

// Email validation schema
const emailSchema = z.string().trim().email('Email inválido').max(255, 'Email muito longo');

export default function Auth() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkingPassword, setCheckingPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [passwordStrength, setPasswordStrength] = useState(0);
  
  const { user, loading, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (user && !loading) {
      navigate('/');
    }
  }, [user, loading, navigate]);

  // Validate password on change (only for signup)
  useEffect(() => {
    if (!isLogin && password) {
      const validation = validatePasswordLocal(password);
      setPasswordErrors(validation.errors);
      setPasswordStrength(getPasswordStrength(password));
    } else {
      setPasswordErrors([]);
      setPasswordStrength(0);
    }
  }, [password, isLogin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate email
    const emailValidation = emailSchema.safeParse(email);
    if (!emailValidation.success) {
      toast({
        title: 'Erro',
        description: emailValidation.error.errors[0].message,
        variant: 'destructive'
      });
      return;
    }

    // Validate password
    if (!password) {
      toast({
        title: 'Erro',
        description: 'Preencha a senha',
        variant: 'destructive'
      });
      return;
    }

    // For signup, perform full password security check
    if (!isLogin) {
      const localValidation = validatePasswordLocal(password);
      if (!localValidation.valid) {
        toast({
          title: 'Senha inválida',
          description: localValidation.errors[0],
          variant: 'destructive'
        });
        return;
      }

      // Check password against breach database
      setCheckingPassword(true);
      try {
        const securityCheck = await checkPasswordSecurity(password);
        if (!securityCheck.secure) {
          setCheckingPassword(false);
          if (securityCheck.reason === 'pwned') {
            toast({
              title: 'Senha comprometida',
              description: securityCheck.message || 'Esta senha apareceu em vazamentos de dados. Por favor, escolha outra.',
              variant: 'destructive'
            });
          } else if (securityCheck.errors) {
            toast({
              title: 'Senha fraca',
              description: securityCheck.errors[0],
              variant: 'destructive'
            });
          }
          return;
        }
      } catch (error) {
        // Fail open - don't block signup if check fails
        console.error('Password check failed:', error);
      }
      setCheckingPassword(false);
    }

    setSubmitting(true);

    const { error } = isLogin 
      ? await signIn(email.trim().toLowerCase(), password)
      : await signUp(email.trim().toLowerCase(), password);

    setSubmitting(false);

    if (error) {
      let message = error.message;
      if (error.message.includes('Invalid login credentials')) {
        message = 'Email ou senha incorretos';
      } else if (error.message.includes('User already registered')) {
        message = 'Este email já está cadastrado';
      } else if (error.message.includes('Password should be')) {
        message = 'A senha deve ter pelo menos 8 caracteres';
      }
      
      toast({
        title: 'Erro',
        description: message,
        variant: 'destructive'
      });
    } else if (!isLogin) {
      toast({
        title: 'Conta criada!',
        description: 'Você já pode fazer login',
      });
      setIsLogin(true);
      setPassword('');
    }
  };

  const strengthLabel = getPasswordStrengthLabel(passwordStrength);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">
            💰 PocketFinance
          </CardTitle>
          <CardDescription>
            {isLogin ? 'Entre na sua conta' : 'Crie sua conta'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  disabled={submitting || checkingPassword}
                  autoComplete="email"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Senha"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-10"
                  disabled={submitting || checkingPassword}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Password strength indicator (signup only) */}
              {!isLogin && password && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Força da senha</span>
                    <span className={`font-medium ${
                      strengthLabel.color === 'destructive' ? 'text-destructive' :
                      strengthLabel.color === 'warning' ? 'text-yellow-500' :
                      'text-green-500'
                    }`}>
                      {strengthLabel.label}
                    </span>
                  </div>
                  <Progress 
                    value={passwordStrength} 
                    className="h-1.5"
                  />
                  
                  {/* Password requirements */}
                  {passwordErrors.length > 0 && (
                    <div className="space-y-1 text-xs">
                      {passwordErrors.map((error, index) => (
                        <div key={index} className="flex items-center gap-1.5 text-destructive">
                          <AlertTriangle className="h-3 w-3 flex-shrink-0" />
                          <span>{error}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {passwordErrors.length === 0 && password.length >= 8 && (
                    <div className="flex items-center gap-1.5 text-xs text-green-500">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Senha atende aos requisitos</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <Button 
              type="submit" 
              className="w-full" 
              disabled={submitting || checkingPassword || (!isLogin && passwordErrors.length > 0)}
            >
              {(submitting || checkingPassword) ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              {checkingPassword ? 'Verificando segurança...' : (isLogin ? 'Entrar' : 'Criar conta')}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setPassword('');
                setPasswordErrors([]);
              }}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {isLogin 
                ? 'Não tem conta? Criar uma' 
                : 'Já tem conta? Entrar'}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
