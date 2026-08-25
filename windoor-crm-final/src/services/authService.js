import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

/** Login com e-mail/senha via Supabase Auth (nunca compara senha no React). */
export async function signIn(email, password) {
  return wrap(
    supabase.auth.signInWithPassword({ email: email.trim(), password }),
    'authService.signIn'
  );
}

export async function signOut() {
  return wrap(supabase.auth.signOut(), 'authService.signOut');
}

/** Sessão atual (usada no boot do app e após refresh de página). */
export async function getSession() {
  return wrap(supabase.auth.getSession(), 'authService.getSession');
}

/** Registra um listener de mudança de estado de auth. Retorna a subscription para cleanup. */
export function onAuthStateChange(callback) {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return data.subscription;
}
