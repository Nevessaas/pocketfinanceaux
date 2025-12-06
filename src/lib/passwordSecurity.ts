import { supabase } from '@/integrations/supabase/client';

interface PasswordSecurityResult {
  secure: boolean;
  reason?: 'weak' | 'pwned';
  errors?: string[];
  message?: string;
}

/**
 * Check password security via edge function
 * - Validates password strength (length, complexity)
 * - Checks against Have I Been Pwned database (k-anonymity)
 */
export async function checkPasswordSecurity(password: string): Promise<PasswordSecurityResult> {
  try {
    const { data, error } = await supabase.functions.invoke('check-password-security', {
      body: { password },
    });

    if (error) {
      console.error('Password security check failed:', error);
      // Fail open - don't block users if check fails
      return { secure: true };
    }

    return data as PasswordSecurityResult;
  } catch (error) {
    console.error('Password security check error:', error);
    // Fail open
    return { secure: true };
  }
}

/**
 * Validate password locally (basic checks without API call)
 */
export function validatePasswordLocal(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!password) {
    errors.push('Senha é obrigatória');
    return { valid: false, errors };
  }

  if (password.length < 8) {
    errors.push('A senha deve ter pelo menos 8 caracteres');
  }

  if (password.length > 128) {
    errors.push('A senha deve ter no máximo 128 caracteres');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Inclua pelo menos uma letra minúscula');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Inclua pelo menos uma letra maiúscula');
  }

  if (!/[0-9]/.test(password)) {
    errors.push('Inclua pelo menos um número');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Get password strength score (0-100)
 */
export function getPasswordStrength(password: string): number {
  if (!password) return 0;
  
  let score = 0;
  
  // Length score (up to 30 points)
  score += Math.min(password.length * 2, 30);
  
  // Complexity score (up to 40 points)
  if (/[a-z]/.test(password)) score += 10;
  if (/[A-Z]/.test(password)) score += 10;
  if (/[0-9]/.test(password)) score += 10;
  if (/[^a-zA-Z0-9]/.test(password)) score += 10;
  
  // Pattern diversity (up to 30 points)
  const uniqueChars = new Set(password).size;
  score += Math.min(uniqueChars * 2, 30);
  
  return Math.min(score, 100);
}

/**
 * Get strength label for display
 */
export function getPasswordStrengthLabel(score: number): { label: string; color: string } {
  if (score < 30) return { label: 'Muito fraca', color: 'destructive' };
  if (score < 50) return { label: 'Fraca', color: 'destructive' };
  if (score < 70) return { label: 'Razoável', color: 'warning' };
  if (score < 90) return { label: 'Forte', color: 'success' };
  return { label: 'Muito forte', color: 'success' };
}
