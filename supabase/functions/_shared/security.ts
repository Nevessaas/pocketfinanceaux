// Security utilities for PocketFinance Backend
// All security-related functions in one place

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ============================================
// CORS Headers
// ============================================
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-app-token, x-buckpay-signature',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

// ============================================
// Rate Limiting (In-Memory - resets on cold start)
// ============================================
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 60000; // 1 minute
const RATE_LIMIT_MAX = 30; // 30 requests per minute

export function checkRateLimit(identifier: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const record = rateLimitStore.get(identifier);

  if (!record || now > record.resetTime) {
    rateLimitStore.set(identifier, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return { allowed: true, remaining: RATE_LIMIT_MAX - 1 };
  }

  if (record.count >= RATE_LIMIT_MAX) {
    return { allowed: false, remaining: 0 };
  }

  record.count++;
  return { allowed: true, remaining: RATE_LIMIT_MAX - record.count };
}

// ============================================
// IP Blocking (Suspicious IPs)
// ============================================
const blockedIPs = new Set<string>();
const suspiciousActivity = new Map<string, number>();
const SUSPICIOUS_THRESHOLD = 10; // Block after 10 suspicious requests

export function trackSuspiciousActivity(ip: string): void {
  const count = (suspiciousActivity.get(ip) || 0) + 1;
  suspiciousActivity.set(ip, count);
  
  if (count >= SUSPICIOUS_THRESHOLD) {
    blockedIPs.add(ip);
    console.log(`[SECURITY] IP blocked due to suspicious activity: ${ip.substring(0, 8)}...`);
  }
}

export function isIPBlocked(ip: string): boolean {
  return blockedIPs.has(ip);
}

// ============================================
// HMAC Signature Validation
// ============================================
export async function validateHmacSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    if (!signature || !secret) return false;

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const signatureBuffer = await crypto.subtle.sign(
      'HMAC',
      key,
      encoder.encode(payload)
    );

    const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    // Constant-time comparison to prevent timing attacks
    if (signature.length !== expectedSignature.length) return false;
    
    let result = 0;
    for (let i = 0; i < signature.length; i++) {
      result |= signature.charCodeAt(i) ^ expectedSignature.charCodeAt(i);
    }
    return result === 0;
  } catch (error) {
    console.error('[SECURITY] HMAC validation error:', error);
    return false;
  }
}

// ============================================
// Input Sanitization
// ============================================
const ALLOWED_FIELDS_BUCKPAY = new Set([
  'evento', 'email', 'nome', 'valor', 'codigo_referencia', 
  'data', 'status', 'produto', 'metodo_pagamento', 'signature',
  'transaction_id', 'customer', 'payment', 'subscription'
]);

export function sanitizeInput(input: unknown, allowedFields?: Set<string>): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    return {};
  }

  const sanitized: Record<string, unknown> = {};
  const fields = allowedFields || ALLOWED_FIELDS_BUCKPAY;

  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    // Skip unknown fields
    if (!fields.has(key)) {
      console.log(`[SECURITY] Rejected unknown field: ${key}`);
      continue;
    }

    // Sanitize strings
    if (typeof value === 'string') {
      // Remove potential XSS and SQL injection patterns
      const cleaned = value
        .replace(/<[^>]*>/g, '') // Remove HTML tags
        .replace(/['"`;\\]/g, '') // Remove quotes and special chars
        .trim()
        .substring(0, 1000); // Limit length
      sanitized[key] = cleaned;
    } else if (typeof value === 'number') {
      sanitized[key] = value;
    } else if (typeof value === 'boolean') {
      sanitized[key] = value;
    } else if (value && typeof value === 'object') {
      // Recursively sanitize nested objects
      sanitized[key] = sanitizeInput(value, fields);
    }
  }

  return sanitized;
}

// ============================================
// Email Validation
// ============================================
export function validateEmail(email: unknown): string | null {
  if (typeof email !== 'string') return null;
  
  const cleaned = email.toLowerCase().trim();
  const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
  
  if (!emailRegex.test(cleaned) || cleaned.length > 255) {
    return null;
  }
  
  return cleaned;
}

// ============================================
// App Token Validation
// ============================================
export function validateAppToken(token: string | null): boolean {
  const appToken = Deno.env.get('APP_INTERNAL_TOKEN');
  if (!appToken || !token) return false;
  
  // Constant-time comparison
  if (token.length !== appToken.length) return false;
  
  let result = 0;
  for (let i = 0; i < token.length; i++) {
    result |= token.charCodeAt(i) ^ appToken.charCodeAt(i);
  }
  return result === 0;
}

// ============================================
// Security Logger
// ============================================
export function securityLog(
  level: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL',
  message: string,
  metadata?: Record<string, unknown>
): void {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level,
    message,
    ...metadata,
  };
  
  // In production, these logs go to Supabase edge function logs
  // accessible via dashboard - never exposed to frontend
  if (level === 'CRITICAL' || level === 'ERROR') {
    console.error(`[${level}] ${timestamp}: ${message}`, metadata || '');
  } else {
    console.log(`[${level}] ${timestamp}: ${message}`, metadata || '');
  }
}

// ============================================
// Create Supabase Admin Client
// ============================================
export function createAdminClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

// ============================================
// Safe Error Response
// ============================================
export function safeErrorResponse(
  statusCode: number,
  message: string
): Response {
  return new Response(
    JSON.stringify({
      success: false,
      message,
    }),
    {
      status: statusCode,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
}

// ============================================
// Success Response
// ============================================
export function successResponse(data?: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({
      success: true,
      ...data,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
}

// ============================================
// Get Client IP
// ============================================
export function getClientIP(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
         req.headers.get('x-real-ip') ||
         'unknown';
}
