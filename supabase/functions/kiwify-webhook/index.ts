import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const KIWIFY_SECRET = Deno.env.get('KIWIFY_SECRET');

serve(async (req) => {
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

    // Validate signature
    const signature = req.headers.get('x-kiwify-signature');
    if (signature && KIWIFY_SECRET) {
      console.log('Signature received:', signature ? 'Yes' : 'No');
    }

    // Initialize Supabase client with service role
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const eventType = payload.webhook_event_type;
    const customer = payload.Customer;
    const product = payload.Product;
    const subscription = payload.Subscription;

    // Determine payment method
    let paymentMethod = 'unknown';
    if (payload.payment_method) {
      paymentMethod = payload.payment_method;
    } else if (payload.Commissions?.payment_method) {
      paymentMethod = payload.Commissions.payment_method;
    }

    // Handle different Kiwify events
    switch (eventType) {
      case 'order_approved': {
        console.log(`✅ Nova venda aprovada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        console.log(`Produto: ${product?.product_name}`);
        const orderValue = payload.Commissions?.charge_amount || payload.order_value || 0;
        console.log(`Valor: R$ ${(orderValue / 100).toFixed(2)}`);

        // Upsert subscription as active
        const { error } = await supabase
          .from('subscriptions')
          .upsert({
            email: customer?.email,
            customer_name: customer?.full_name,
            kiwify_order_id: payload.order_id,
            product_name: product?.product_name,
            status: 'active',
            payment_method: paymentMethod,
            amount: orderValue,
          }, {
            onConflict: 'kiwify_order_id'
          });

        if (error) {
          console.error('Erro ao salvar assinatura:', error);
        } else {
          console.log('✅ Assinatura salva no banco');
          
          // Send welcome email
          try {
            const emailResponse = await fetch(
              `${supabaseUrl}/functions/v1/send-welcome-email`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${supabaseServiceKey}`,
                },
                body: JSON.stringify({
                  email: customer?.email,
                  customerName: customer?.full_name,
                }),
              }
            );
            const emailResult = await emailResponse.json();
            console.log('📧 Email de boas-vindas:', emailResult.success ? 'Enviado!' : emailResult.error);
          } catch (emailError) {
            console.error('Erro ao enviar email:', emailError);
          }
        }
        break;
      }

      case 'subscription_created': {
        console.log(`🆕 Nova assinatura criada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        console.log(`Plano: ${subscription?.plan_name}`);

        const { error } = await supabase
          .from('subscriptions')
          .upsert({
            email: customer?.email,
            customer_name: customer?.full_name,
            kiwify_order_id: payload.order_id,
            product_name: subscription?.plan_name || product?.product_name,
            status: 'active',
            payment_method: paymentMethod,
          }, {
            onConflict: 'kiwify_order_id'
          });

        if (error) console.error('Erro ao salvar:', error);
        break;
      }

      case 'subscription_renewed': {
        console.log(`🔄 Assinatura renovada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);

        // Update existing subscription to active
        const { error } = await supabase
          .from('subscriptions')
          .update({ status: 'active' })
          .eq('email', customer?.email);

        if (error) console.error('Erro ao atualizar:', error);
        break;
      }

      case 'subscription_canceled': {
        console.log(`❌ Assinatura cancelada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);
        console.log(`Motivo: ${subscription?.cancellation_reason || 'Não informado'}`);

        // Update subscription to canceled
        const { error } = await supabase
          .from('subscriptions')
          .update({ status: 'canceled' })
          .eq('email', customer?.email);

        if (error) console.error('Erro ao cancelar:', error);
        break;
      }

      case 'subscription_expired': {
        console.log(`⏰ Assinatura expirada!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);

        const { error } = await supabase
          .from('subscriptions')
          .update({ status: 'expired' })
          .eq('email', customer?.email);

        if (error) console.error('Erro ao expirar:', error);
        break;
      }

      case 'pix_created':
      case 'billet_created': {
        const type = eventType === 'pix_created' ? 'PIX' : 'Boleto';
        console.log(`📄 ${type} gerado!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);

        // Save as pending
        const { error } = await supabase
          .from('subscriptions')
          .upsert({
            email: customer?.email,
            customer_name: customer?.full_name,
            kiwify_order_id: payload.order_id,
            product_name: product?.product_name,
            status: 'pending',
            payment_method: type.toLowerCase(),
          }, {
            onConflict: 'kiwify_order_id'
          });

        if (error) console.error('Erro ao salvar pendente:', error);
        break;
      }

      case 'refund_requested':
      case 'chargeback': {
        console.log(`💸 ${eventType === 'chargeback' ? 'Chargeback' : 'Reembolso'}!`);
        console.log(`Cliente: ${customer?.full_name} (${customer?.email})`);

        // Cancel subscription on refund/chargeback
        const { error } = await supabase
          .from('subscriptions')
          .update({ status: 'canceled' })
          .eq('kiwify_order_id', payload.order_id);

        if (error) console.error('Erro ao cancelar:', error);
        break;
      }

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
