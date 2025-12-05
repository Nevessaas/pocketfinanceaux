-- Drop existing policies
DROP POLICY IF EXISTS "Service role full access" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can view own subscription" ON public.subscriptions;

-- Create proper PERMISSIVE policy for authenticated users only
CREATE POLICY "Authenticated users can view own subscription"
ON public.subscriptions
FOR SELECT
TO authenticated
USING (email = (auth.jwt() ->> 'email'::text));

-- Service role needs full access for webhooks (using service_role which bypasses RLS by default)
-- No explicit policy needed as service_role bypasses RLS

-- Ensure no public/anon access
REVOKE ALL ON public.subscriptions FROM anon;
REVOKE ALL ON public.subscriptions FROM public;