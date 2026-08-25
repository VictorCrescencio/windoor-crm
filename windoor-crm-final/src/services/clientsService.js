import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

/**
 * clients
 *   id, name, phone, whatsapp, email, city, state, type
 */

export async function createClient(clientData) {
  return wrap(
    supabase.from('clients').insert(clientData).select().single(),
    'clientsService.createClient'
  );
}

export async function updateClient(clientId, patch) {
  return wrap(
    supabase.from('clients').update(patch).eq('id', clientId).select().single(),
    'clientsService.updateClient'
  );
}

export async function findClientByPhone(phone) {
  return wrap(
    supabase.from('clients').select('*').eq('phone', phone).limit(1).maybeSingle(),
    'clientsService.findClientByPhone'
  );
}

/**
 * Cria o cliente ou reaproveita um existente com o mesmo telefone, para
 * evitar duplicidade — comportamento aditivo, não muda a UI do formulário.
 */
export async function upsertClientByPhone(clientData) {
  const existing = await findClientByPhone(clientData.phone);
  if (existing.data) {
    return updateClient(existing.data.id, clientData);
  }
  return createClient(clientData);
}
