// BuckPay Webhook Handler - Maximum Security with Idempotency
// Handles payment events from BuckPay with full validation

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import {
  corsHeaders,
  checkRateLimit,
  isIPBlocked,
  trackSuspiciousActivity,
  validateHmacSignature,
  sanitizeInput,
  validateEmail,
  securityLog,
  createAdminClient,
  safeErrorResponse,
  successResponse,
  getClientIP,
} from '../_shared/security.ts';

// Event types supported by BuckPay
type BuckPayEvent = 
  | 'pix_gerado'
  | 'pagamento_aprovado'
  | 'pagamento_expirado'
  | 'pagamento_estornado'
  | 'pagamento_cancelado'
  | 'assinatura_ativa'
  | 'assinatura_cancelada';

interface BuckPayPayload {
  evento: BuckPayEvent;
  email: string;
  nome?: string;
  valor?: number;
  codigo_referencia?: string;
  produto?: string;
  metodo_pagamento?: string;
  data?: string;
  transacao_id?: string;
}

// In-memory idempotency cache (TTL: 24 hours)
const processedEvents = new Map<string, { timestamp: number; result: string }>();
const IDEMPOTENCY_TTL = 24 * 60 * 60 * 1000; // 24 hours

// Clean old entries periodically
function cleanIdempotencyCache() {
  const now = Date.now();
  for (const [key, value] of processedEvents.entries()) {
    if (now - value.timestamp > IDEMPOTENCY_TTL) {
      processedEvents.delete(key);
    }
  }
}

// Generate idempotency key from event
function generateIdempotencyKey(evento: string, email: string, transacaoId?: string, codigoRef?: string): string {
  const key = `${evento}:${email}:${transacaoId || codigoRef || Date.now()}`;
  return key;
}

serve(async (req) => {
  const clientIP = getClientIP(req);
  
  // Clean old cache entries
  cleanIdempotencyCache();
  
  // ============================================
  // Pre-flight CORS
  // ============================================
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // ============================================
  // Security Checks
  // ============================================
  
  // 1. Method validation
  if (req.method !== 'POST') {
    securityLog('WARN', 'Invalid method attempt', { ip: clientIP, method: req.method });
    trackSuspiciousActivity(clientIP);
    return safeErrorResponse(405, 'Method not allowed');
  }

  // 2. IP blocking check
  if (isIPBlocked(clientIP)) {
    securityLog('CRITICAL', 'Blocked IP attempted access', { ip: clientIP });
    return safeErrorResponse(403, 'Access denied');
  }

  // 3. Rate limiting (stricter for webhooks)
  const rateLimit = checkRateLimit(`webhook:${clientIP}`);
  if (!rateLimit.allowed) {
    securityLog('WARN', 'Rate limit exceeded', { ip: clientIP });
    trackSuspiciousActivity(clientIP);
    return safeErrorResponse(429, 'Too many requests');
  }

  try {
    // ============================================
    // Signature Validation (Anti-Spoofing)
    // ============================================
    const signature = req.headers.get('x-buckpay-signature') || 
                      req.headers.get('x-webhook-signature') ||
                      req.headers.get('authorization');
    
    const webhookSecret = Deno.env.get('BUCKPAY_WEBHOOK_SECRET');
    
    if (!webhookSecret) {
      securityLog('CRITICAL', 'Webhook secret not configured');
      return safeErrorResponse(500, 'Server configuration error');
    }

    // Get raw body for signature validation
    const rawBody = await req.text();
    
    if (!rawBody) {
      securityLog('WARN', 'Empty request body', { ip: clientIP });
      trackSuspiciousActivity(clientIP);
      return safeErrorResponse(400, 'Invalid request');
    }

    // Validate signature (supports multiple formats)
    let isValidSignature = false;
    
    if (signature) {
      // Try HMAC validation
      isValidSignature = await validateHmacSignature(rawBody, signature, webhookSecret);
      
      // Fallback: direct token comparison (some webhooks use simple tokens)
      if (!isValidSignature && signature === webhookSecret) {
        isValidSignature = true;
      }
      
      // Fallback: Bearer token format
      if (!isValidSignature && signature === `Bearer ${webhookSecret}`) {
        isValidSignature = true;
      }
    }

    if (!isValidSignature) {
      securityLog('CRITICAL', 'Invalid webhook signature', { 
        ip: clientIP,
        hasSignature: !!signature,
      });
      trackSuspiciousActivity(clientIP);
      return safeErrorResponse(401, 'Invalid signature');
    }

    // ============================================
    // Parse and Sanitize Payload
    // ============================================
    let payload: BuckPayPayload;
    
    try {
      const parsed = JSON.parse(rawBody);
      const sanitized = sanitizeInput(parsed);
      
      if (!sanitized.evento || !sanitized.email) {
        throw new Error('Missing required fields');
      }
      
      payload = {
        evento: sanitized.evento as BuckPayEvent,
        email: sanitized.email as string,
        nome: sanitized.nome as string | undefined,
        valor: sanitized.valor as number | undefined,
        codigo_referencia: sanitized.codigo_referencia as string | undefined,
        produto: sanitized.produto as string | undefined,
        metodo_pagamento: sanitized.metodo_pagamento as string | undefined,
        data: sanitized.data as string | undefined,
        transacao_id: sanitized.transacao_id as string | undefined,
      };
    } catch (parseError) {
      securityLog('WARN', 'Invalid payload format', { ip: clientIP });
      trackSuspiciousActivity(clientIP);
      return safeErrorResponse(400, 'Invalid payload');
    }

    // ============================================
    // Validate Email
    // ============================================
    const validEmail = validateEmail(payload.email);
    if (!validEmail) {
      securityLog('WARN', 'Invalid email in payload', { ip: clientIP });
      return safeErrorResponse(400, 'Invalid email');
    }

    // ============================================
    // Idempotency Check
    // ============================================
    const idempotencyKey = generateIdempotencyKey(
      payload.evento, 
      validEmail, 
      payload.transacao_id, 
      payload.codigo_referencia
    );
    
    const existingEvent = processedEvents.get(idempotencyKey);
    if (existingEvent) {
      securityLog('INFO', 'Duplicate event detected, returning cached result', {
        idempotencyKey,
        originalTimestamp: existingEvent.timestamp,
      });
      return successResponse({ processed: true, cached: true });
    }

    // ============================================
    // Process Event
    // ============================================
    const supabase = createAdminClient();
    const evento = payload.evento;
    
    securityLog('INFO', 'Processing webhook event', {
      evento,
      email: validEmail.substring(0, 3) + '***', // Mask email in logs
      ip: clientIP,
    });

    switch (evento) {
      case 'pix_gerado': {
        // PIX generated - create pending subscription
        const { error } = await supabase
          .from('subscriptions')
          .upsert({
            email: validEmail,
            customer_name: payload.nome || null,
            status: 'pending',
            amount: payload.valor || null,
            kiwify_order_id: payload.codigo_referencia || payload.transacao_id || null,
            product_name: payload.produto || 'PocketFinance',
            payment_method: payload.metodo_pagamento || 'pix',
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'email',
          });

        if (error) {
          securityLog('ERROR', 'Database error on pix_gerado', { error: error.message });
          return safeErrorResponse(500, 'Processing error');
        }

        securityLog('INFO', 'PIX generated, subscription pending', { email: validEmail.substring(0, 3) + '***' });
        break;
      }

      case 'pagamento_aprovado':
      case 'assinatura_ativa': {
        // Activate or create subscription
        const { error } = await supabase
          .from('subscriptions')
          .upsert({
            email: validEmail,
            customer_name: payload.nome || null,
            status: 'active',
            amount: payload.valor || null,
            kiwify_order_id: payload.codigo_referencia || payload.transacao_id || null,
            product_name: payload.produto || 'PocketFinance',
            payment_method: payload.metodo_pagamento || null,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'email',
          });

        if (error) {
          securityLog('ERROR', 'Database error on activation', { error: error.message });
          return safeErrorResponse(500, 'Processing error');
        }

        securityLog('INFO', 'Subscription activated', { email: validEmail.substring(0, 3) + '***' });
        
        // Trigger welcome email
        try {
          await supabase.functions.invoke('send-welcome-email', {
            body: { email: validEmail, name: payload.nome || 'Cliente' },
          });
        } catch (emailError) {
          securityLog('WARN', 'Welcome email failed', { error: String(emailError) });
        }
        
        break;
      }

      case 'pagamento_expirado': {
        // Payment expired
        const { error } = await supabase
          .from('subscriptions')
          .update({
            status: 'expired',
            updated_at: new Date().toISOString(),
          })
          .eq('email', validEmail);

        if (error) {
          securityLog('ERROR', 'Database error on expiration', { error: error.message });
          return safeErrorResponse(500, 'Processing error');
        }

        securityLog('INFO', 'Subscription expired', { email: validEmail.substring(0, 3) + '***' });
        break;
      }

      case 'pagamento_estornado':
      case 'pagamento_cancelado':
      case 'assinatura_cancelada': {
        // Deactivate subscription
        const { error } = await supabase
          .from('subscriptions')
          .update({
            status: 'canceled',
            updated_at: new Date().toISOString(),
          })
          .eq('email', validEmail);

        if (error) {
          securityLog('ERROR', 'Database error on cancellation', { error: error.message });
          return safeErrorResponse(500, 'Processing error');
        }

        securityLog('INFO', 'Subscription canceled', { email: validEmail.substring(0, 3) + '***' });
        break;
      }

      default:
        securityLog('WARN', 'Unknown event type', { evento });
        // Don't fail on unknown events - might be new webhook types
        break;
    }

    // Store in idempotency cache
    processedEvents.set(idempotencyKey, {
      timestamp: Date.now(),
      result: 'success',
    });

    return successResponse({ processed: true });

  } catch (error) {
    securityLog('CRITICAL', 'Unexpected webhook error', { 
      error: error instanceof Error ? error.message : 'Unknown error',
      ip: clientIP,
    });
    
    // Never expose internal errors
    return safeErrorResponse(500, 'Internal error');
  }
});
