-- Drop existing problematic policies
DROP POLICY IF EXISTS "Service role full access" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can view own subscription" ON public.subscriptions;

-- Create proper PERMISSIVE policy for authenticated users only
CREATE POLICY "Users can view own subscription" 
ON public.subscriptions 
FOR SELECT 
TO authenticated
USING (email = (auth.jwt() ->> 'email'::text));

-- Service role access (for edge functions/webhooks)
CREATE POLICY "Service role full access" 
ON public.subscriptions 
FOR ALL 
TO service_role
USING (true)
WITH CHECK (true);