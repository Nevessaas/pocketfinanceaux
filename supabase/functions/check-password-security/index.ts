// Password Security Check - Have I Been Pwned Integration
// Checks if password has been exposed in known data breaches

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import {
  corsHeaders,
  checkRateLimit,
  isIPBlocked,
  trackSuspiciousActivity,
  securityLog,
  safeErrorResponse,
  getClientIP,
} from '../_shared/security.ts';

// K-Anonymity: Only send first 5 chars of SHA-1 hash to HIBP API
async function checkPasswordPwned(password: string): Promise<{ pwned: boolean; count: number }> {
  try {
    // Hash password with SHA-1
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-1', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    
    // K-Anonymity: send only first 5 characters
    const prefix = hashHex.substring(0, 5);
    const suffix = hashHex.substring(5);
    
    // Query HIBP API
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: {
        'User-Agent': 'PocketFinance-Security-Check',
        'Add-Padding': 'true', // Adds padding to prevent response size analysis
      },
    });
    
    if (!response.ok) {
      securityLog('WARN', 'HIBP API error', { status: response.status });
      return { pwned: false, count: 0 }; // Fail open - don't block users if API is down
    }
    
    const text = await response.text();
    const lines = text.split('\n');
    
    for (const line of lines) {
      const [hashSuffix, count] = line.split(':');
      if (hashSuffix.trim() === suffix) {
        return { pwned: true, count: parseInt(count.trim(), 10) };
      }
    }
    
    return { pwned: false, count: 0 };
  } catch (error) {
    securityLog('ERROR', 'Password check failed', { error: String(error) });
    return { pwned: false, count: 0 }; // Fail open
  }
}

// Validate password strength
function validatePasswordStrength(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (password.length < 8) {
    errors.push('A senha deve ter pelo menos 8 caracteres');
  }
  
  if (password.length > 128) {
    errors.push('A senha deve ter no máximo 128 caracteres');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('A senha deve conter pelo menos uma letra minúscula');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('A senha deve conter pelo menos uma letra maiúscula');
  }
  
  if (!/[0-9]/.test(password)) {
    errors.push('A senha deve conter pelo menos um número');
  }
  
  // Check for common weak passwords
  const commonPasswords = [
    'password', '123456', '12345678', 'qwerty', 'abc123',
    'password1', 'password123', '111111', '1234567890',
    'letmein', 'welcome', 'admin', 'login', 'master',
  ];
  
  if (commonPasswords.some(common => password.toLowerCase().includes(common))) {
    errors.push('A senha é muito comum e fácil de adivinhar');
  }
  
  return { valid: errors.length === 0, errors };
}

serve(async (req) => {
  const clientIP = getClientIP(req);
  
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  
  // Only POST allowed
  if (req.method !== 'POST') {
    return safeErrorResponse(405, 'Method not allowed');
  }
  
  // IP blocking check
  if (isIPBlocked(clientIP)) {
    securityLog('CRITICAL', 'Blocked IP attempted password check', { ip: clientIP });
    return safeErrorResponse(403, 'Access denied');
  }
  
  // Strict rate limiting for password checks (prevent abuse)
  const rateLimit = checkRateLimit(`pwd-check:${clientIP}`);
  if (!rateLimit.allowed) {
    securityLog('WARN', 'Password check rate limit exceeded', { ip: clientIP });
    trackSuspiciousActivity(clientIP);
    return safeErrorResponse(429, 'Too many requests');
  }
  
  try {
    const { password } = await req.json();
    
    if (!password || typeof password !== 'string') {
      return safeErrorResponse(400, 'Password required');
    }
    
    // First check password strength
    const strengthCheck = validatePasswordStrength(password);
    if (!strengthCheck.valid) {
      return new Response(
        JSON.stringify({
          secure: false,
          reason: 'weak',
          errors: strengthCheck.errors,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }
    
    // Then check if password has been pwned
    const pwnedCheck = await checkPasswordPwned(password);
    
    if (pwnedCheck.pwned) {
      securityLog('INFO', 'Pwned password detected', { count: pwnedCheck.count });
      return new Response(
        JSON.stringify({
          secure: false,
          reason: 'pwned',
          message: `Esta senha apareceu em ${pwnedCheck.count.toLocaleString('pt-BR')} vazamentos de dados conhecidos. Por favor, escolha outra senha.`,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }
    
    return new Response(
      JSON.stringify({ secure: true }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
    
  } catch (error) {
    securityLog('ERROR', 'Password security check error', { error: String(error) });
    return safeErrorResponse(500, 'Internal error');
  }
});
