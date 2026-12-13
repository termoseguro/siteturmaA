-- Papel "professor". Fica numa migration separada porque um valor novo de enum
-- só pode ser usado depois que a transação que o criou termina.
alter type public.user_role add value if not exists 'teacher';
