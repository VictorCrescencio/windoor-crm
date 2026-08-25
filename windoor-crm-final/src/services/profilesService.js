import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

/**
 * ASSUMPÇÃO DE SCHEMA (ajuste os nomes de coluna abaixo se o seu `profiles`
 * real usar nomes diferentes — não tive acesso ao DDL, apenas à lista de
 * tabelas/colunas citada no seu briefing):
 *
 * profiles
 *   id           uuid  (= auth.users.id)
 *   name         text
 *   email        text
 *   role         text   ('admin' | 'supervisor' | 'vendedor')
 *   meta         numeric
 *   active       boolean
 *   permissions  text[]  (ou jsonb — o código abaixo funciona com array)
 */

export async function getProfileById(userId) {
  return wrap(
    supabase.from('profiles').select('*').eq('id', userId).single(),
    'profilesService.getProfileById'
  );
}

export async function listProfiles() {
  return wrap(
    supabase.from('profiles').select('*').order('name', { ascending: true }),
    'profilesService.listProfiles'
  );
}

export async function updateProfile(userId, patch) {
  return wrap(
    supabase.from('profiles').update(patch).eq('id', userId).select().single(),
    'profilesService.updateProfile'
  );
}

export async function updateMeta(userId, meta) {
  return updateProfile(userId, { meta: Number(meta || 0) });
}

export async function setActive(userId, active) {
  return updateProfile(userId, { active });
}

export async function updatePermissions(userId, permissions) {
  return updateProfile(userId, { permissions });
}

/**
 * Criação de usuário: NÃO pode ser feita só com a anon key, pois exige
 * criar um registro em auth.users. Isso é delegado à Edge Function
 * `create-user` (ver supabase/functions/create-user). Esta função apenas
 * invoca a Edge Function autenticada com o token do usuário logado; a
 * função valida no servidor se quem está chamando tem `manage_users`.
 */
export async function createUserViaEdgeFunction({ name, email, password, role, meta, permissions }) {
  return wrap(
    supabase.functions.invoke('create-user', {
      body: { name, email, password, role, meta, permissions },
    }),
    'profilesService.createUserViaEdgeFunction'
  );
}

/**
 * Exclusão de usuário: assim como a criação, remover de auth.users exige
 * privilégio elevado. Recomenda-se uma segunda Edge Function `delete-user`
 * (mesmo padrão de auth da create-user) — não incluída por padrão para
 * evitar exclusões acidentais irreversíveis; adicione se necessário.
 * Aqui deixamos apenas a opção seleto-e-segura de desativar (soft) em vez
 * de excluir fisicamente, que é o que a maioria dos CRMs faz na prática.
 */
export async function deactivateUser(userId) {
  return setActive(userId, false);
}
