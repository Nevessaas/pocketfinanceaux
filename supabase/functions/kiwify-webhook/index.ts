import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const KIWIFY_SECRET = Deno.env.get('KIWIFY_SECRET');

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    
    console.log('=== Kiwify Webhook Received ===');
    console.log('Event type:', payload.webhook_event_type);
    console.log('Order ID:', payload.order_id);
    console.log('Customer email:', payload.Customer?.email);
    console.log('Product:', payload.Product?.product_name);
    console.log('Full payload:', JSON.stringify(payload, null, 2));

    // Validate the signature if provided
    const signature = req.headers.get('x-kiwify-signature');
    if (signature && KIWIFY_SECRET) {
      // Kiwify uses the secret for webhook validation
      // For now, we'll log if signature is present
      console.log('Signature received:', signature ? 'Yes' : 'No');
    }

    const eventType = payload.webhook_event_type;
    const customer = payload.Customer;
    const product = payload.Product;
    const subscription = payload.Subscription;

    // Handle different Kiwify events
    switch (eventType) {
      case 'order_approved':
        console.log(`✅ Nova venda aprovada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        console.log(`Produto: ${product?.product_name}`);
        const orderValue = payload.Commissions?.charge_amount || payload.order_value || 0;
        console.log(`Valor: R$ ${(orderValue / 100).toFixed(2)}`);
        break;

      case 'subscription_created':
        console.log(`🆕 Nova assinatura criada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        console.log(`Plano: ${subscription?.plan_name}`);
        break;

      case 'subscription_renewed':
        console.log(`🔄 Assinatura renovada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        break;

      case 'subscription_canceled':
        console.log(`❌ Assinatura cancelada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        console.log(`Motivo: ${subscription?.cancellation_reason || 'Não informado'}`);
        break;

      case 'subscription_expired':
        console.log(`⏰ Assinatura expirada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        break;

      case 'refund_requested':
        console.log(`💸 Reembolso solicitado!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        console.log(`Pedido: ${payload.order_id}`);
        break;

      case 'chargeback':
        console.log(`⚠️ Chargeback recebido!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        console.log(`Pedido: ${payload.order_id}`);
        break;

      default:
        console.log(`📋 Evento não tratado: ${eventType}`);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Evento ${eventType} processado com sucesso`,
        timestamp: new Date().toISOString()
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Erro no webhook Kiwify:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: errorMessage 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
