-- Add restrictive RLS policies to block all client-side write operations
-- The service_role used by webhooks/edge functions bypasses RLS, so they can still write

-- Block all INSERT operations from clients
CREATE POLICY "Block client INSERT on subscriptions"
ON public.subscriptions
FOR INSERT
TO authenticated, anon
WITH CHECK (false);

-- Block all UPDATE operations from clients  
CREATE POLICY "Block client UPDATE on subscriptions"
ON public.subscriptions
FOR UPDATE
TO authenticated, anon
USING (false)
WITH CHECK (false);

-- Block all DELETE operations from clients
CREATE POLICY "Block client DELETE on subscriptions"
ON public.subscriptions
FOR DELETE
TO authenticated, anon
USING (false);