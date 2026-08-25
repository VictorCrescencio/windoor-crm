// supabase/functions/create-user/index.ts
//
// Cria um usuário em auth.users + o registro correspondente em profiles.
// Roda no servidor (Edge Function), então pode usar SERVICE_ROLE_KEY com
// segurança — essa chave NUNCA deve existir no código do React.
//
// Segurança:
//  1. Exige um Authorization: Bearer <access_token> válido do chamador.
//  2. Verifica no banco se o chamador tem a permissão 'manage_users'.
//  3. Só então cria o usuário.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const callerToken = authHeader.replace('Bearer ', '');
    if (!callerToken) {
      return json({ error: 'Não autenticado.' }, 401);
    }

    // Cliente "anon" para validar o token do chamador
    const anonClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: callerData, error: callerErr } = await anonClient.auth.getUser(callerToken);
    if (callerErr || !callerData?.user) {
      return json({ error: 'Token inválido.' }, 401);
    }

    // Cliente com service_role para checar permissão e criar o usuário
    const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    const { data: callerProfile, error: profileErr } = await adminClient
      .from('profiles')
      .select('permissions, role')
      .eq('id', callerData.user.id)
      .single();

    if (profileErr || !callerProfile) {
      return json({ error: 'Perfil do usuário chamador não encontrado.' }, 403);
    }

    const perms: string[] = callerProfile.permissions || [];
    if (callerProfile.role !== 'admin' && !perms.includes('manage_users')) {
      return json({ error: 'Você não tem permissão para gerenciar usuários.' }, 403);
    }

    const body = await req.json();
    const { name, email, password, role, meta, permissions } = body;

    if (!name || !email || !password || !role) {
      return json({ error: 'Campos obrigatórios: name, email, password, role.' }, 400);
    }

    // 1) cria em auth.users
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createErr || !created?.user) {
      return json({ error: createErr?.message || 'Falha ao criar usuário no Auth.' }, 400);
    }

    // 2) cria o profile correspondente
    const { data: profile, error: insertErr } = await adminClient
      .from('profiles')
      .insert({
        id: created.user.id,
        name,
        email,
        role,
        meta: Number(meta || 0),
        active: true,
        permissions: permissions || [],
      })
      .select()
      .single();

    if (insertErr) {
      // rollback best-effort: remove o usuário de auth se o profile falhar
      await adminClient.auth.admin.deleteUser(created.user.id);
      return json({ error: insertErr.message }, 400);
    }

    return json({ data: profile }, 200);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
