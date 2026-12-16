-- handle_new_user only ever runs as a trigger on new sign-ups. Nobody needs
-- to call it through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
