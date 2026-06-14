-- ============================================================================
-- Aula Clínica - Usuarios de prueba
-- Ejecutar desde: Supabase Dashboard → SQL Editor
-- Contraseña de todos: 1234
-- ============================================================================

-- ----------------------------------------------------------------
-- A. Usuarios en auth.users
-- ----------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    'b1000000-0000-4000-8000-000000000001',
    'authenticated', 'authenticated',
    'siembrau@gmail.com',
    crypt('1234', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Administrador"}',
    now(), now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'b1000000-0000-4000-8000-000000000002',
    'authenticated', 'authenticated',
    'jjsprockel@fucsalud.edu.co',
    crypt('1234', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Profesor"}',
    now(), now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'b1000000-0000-4000-8000-000000000003',
    'authenticated', 'authenticated',
    'jjsprockel@hotmail.com',
    crypt('1234', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Estudiante"}',
    now(), now()
  )
on conflict (id) do nothing;

-- ----------------------------------------------------------------
-- B. Identidades (necesarias para el login por email)
-- ----------------------------------------------------------------
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values
  (
    gen_random_uuid(),
    'b1000000-0000-4000-8000-000000000001',
    'b1000000-0000-4000-8000-000000000001',
    '{"sub":"b1000000-0000-4000-8000-000000000001","email":"siembrau@gmail.com"}',
    'email', now(), now(), now()
  ),
  (
    gen_random_uuid(),
    'b1000000-0000-4000-8000-000000000002',
    'b1000000-0000-4000-8000-000000000002',
    '{"sub":"b1000000-0000-4000-8000-000000000002","email":"jjsprockel@fucsalud.edu.co"}',
    'email', now(), now(), now()
  ),
  (
    gen_random_uuid(),
    'b1000000-0000-4000-8000-000000000003',
    'b1000000-0000-4000-8000-000000000003',
    '{"sub":"b1000000-0000-4000-8000-000000000003","email":"jjsprockel@hotmail.com"}',
    'email', now(), now(), now()
  )
on conflict do nothing;

-- ----------------------------------------------------------------
-- C. Perfiles en public.profiles
-- ----------------------------------------------------------------
insert into public.profiles (id, full_name, email, role, institutional_code, status)
values
  (
    'b1000000-0000-4000-8000-000000000001',
    'Administrador',
    'siembrau@gmail.com',
    'admin',
    'ADM-001',
    'activo'
  ),
  (
    'b1000000-0000-4000-8000-000000000002',
    'Profesor',
    'jjsprockel@fucsalud.edu.co',
    'profesor',
    'PRF-001',
    'activo'
  ),
  (
    'b1000000-0000-4000-8000-000000000003',
    'Estudiante',
    'jjsprockel@hotmail.com',
    'estudiante',
    'EST-001',
    'activo'
  )
on conflict (id) do nothing;
