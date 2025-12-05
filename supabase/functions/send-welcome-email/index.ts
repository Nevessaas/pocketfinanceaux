import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WelcomeEmailRequest {
  email: string;
  customerName: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("send-welcome-email function called");

  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, customerName }: WelcomeEmailRequest = await req.json();
    
    console.log(`Sending welcome email to: ${email}, name: ${customerName}`);

    const emailResponse = await resend.emails.send({
      from: "PocketFinance <onboarding@resend.dev>",
      to: [email],
      subject: "Bem-vindo ao PocketFinance! 🎉",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 28px;">PocketFinance</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">Seu gerenciador financeiro pessoal</p>
          </div>
          
          <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px;">
            <h2 style="color: #1f2937; margin-top: 0;">Olá${customerName ? `, ${customerName}` : ''}! 👋</h2>
            
            <p>Sua compra foi confirmada com sucesso! Agora você tem acesso completo ao PocketFinance.</p>
            
            <div style="background: #fff3cd; border: 1px solid #ffc107; border-radius: 8px; padding: 15px; margin: 20px 0;">
              <strong style="color: #856404;">⚠️ Importante:</strong>
              <p style="color: #856404; margin: 10px 0 0 0;">
                Para acessar o app, você deve criar uma conta ou fazer login usando <strong>este mesmo email</strong>: <strong>${email}</strong>
              </p>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://lovable.dev/projects/9bb19bdb-23c4-401b-8782-5bb1c66ccf43" 
                 style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 30px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
                Acessar PocketFinance
              </a>
            </div>
            
            <h3 style="color: #1f2937;">Como usar:</h3>
            <ul style="color: #4b5563;">
              <li><strong>+100 salário</strong> - Adiciona uma entrada de R$100</li>
              <li><strong>-50 mercado</strong> - Registra uma saída de R$50</li>
              <li><strong>=200 poupança</strong> - Investe R$200</li>
              <li><strong>saldo</strong> - Mostra seu saldo atual</li>
              <li><strong>!c</strong> - Lista todos os comandos</li>
            </ul>
            
            <p style="color: #6b7280; font-size: 14px; margin-top: 30px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
              Dúvidas? Responda este email que teremos prazer em ajudar!
            </p>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ success: true, data: emailResponse }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending welcome email:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
