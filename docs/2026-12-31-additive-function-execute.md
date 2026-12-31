Date: 2026-12-31

# Additive GRANT EXECUTE on new functions

owner approved 2026-12-31

The additive SQL classifier rates GRANT EXECUTE on a function Low when that function is created (not replaced) in the same change and the grantee is not anon or public. REVOKE that closes EXECUTE, including FROM public or anon, stays Low. GRANT EXECUTE to anon or public, or on a function not created in the same change, stays not Low. SECURITY DEFINER stays not Low.
