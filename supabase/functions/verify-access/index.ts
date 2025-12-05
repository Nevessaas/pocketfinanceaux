// Verify Access Endpoint - Secure Access Check
// Returns only { acesso: true/false } - no sensitive data exposed

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import {
  corsHeaders,
  checkRateLimit,
  isIPBlocked,
  trackSuspiciousActivity,
  validateEmail,
  validateAppToken,
  securityLog,
  createAdminClient,
  safeErrorResponse,
  getClientIP,
} from '../_shared/security.ts';

serve(async (req) => {
  const clientIP = getClientIP(req);

  // ============================================
  // Pre-flight CORS
  // ============================================
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // ============================================
  // Security Checks
  // ============================================

  // 1. Method validation - only GET allowed
  if (req.method !== 'GET') {
    securityLog('WARN', 'Invalid method on verify-access', { ip: clientIP, method: req.method });
    trackSuspiciousActivity(clientIP);
    return safeErrorResponse(405, 'Method not allowed');
  }

  // 2. IP blocking check
  if (isIPBlocked(clientIP)) {
    securityLog('CRITICAL', 'Blocked IP attempted verify-access', { ip: clientIP });
    return safeErrorResponse(403, 'Access denied');
  }

  // 3. Rate limiting (stricter for this endpoint)
  const rateLimit = checkRateLimit(`verify-${clientIP}`);
  if (!rateLimit.allowed) {
    securityLog('WARN', 'Rate limit exceeded on verify-access', { ip: clientIP });
    trackSuspiciousActivity(clientIP);
    return safeErrorResponse(429, 'Too many requests');
  }

  // 4. App token validation
  const appToken = req.headers.get('x-app-token');
  if (!validateAppToken(appToken)) {
    securityLog('WARN', 'Invalid app token on verify-access', { ip: clientIP });
    trackSuspiciousActivity(clientIP);
    return safeErrorResponse(401, 'Unauthorized');
  }

  try {
    // ============================================
    // Extract and Validate Email
    // ============================================
    const url = new URL(req.url);
    const emailParam = url.searchParams.get('email');
    
    const validEmail = validateEmail(emailParam);
    if (!validEmail) {
      // Don't reveal that email was invalid
      return new Response(
        JSON.stringify({ acesso: false }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // ============================================
    // Check Subscription Status
    // ============================================
    const supabase = createAdminClient();
    
    const { data, error } = await supabase
      .from('subscriptions')
      .select('status')
      .eq('email', validEmail)
      .eq('status', 'active')
      .maybeSingle();

    if (error) {
      securityLog('ERROR', 'Database error on verify-access', { error: error.message });
      // Don't reveal database errors
      return new Response(
        JSON.stringify({ acesso: false }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const hasAccess = !!data;
    
    securityLog('INFO', 'Access check completed', {
      email: validEmail.substring(0, 3) + '***',
      hasAccess,
    });

    // ============================================
    // Return Minimal Response
    // ============================================
    return new Response(
      JSON.stringify({ acesso: hasAccess }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    securityLog('CRITICAL', 'Unexpected error on verify-access', {
      error: error instanceof Error ? error.message : 'Unknown error',
      ip: clientIP,
    });

    // Always return false on errors - never expose internals
    return new Response(
      JSON.stringify({ acesso: false }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
