import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

/**
 * partners
 *   id, name, company, type, phone, whatsapp, email, city, potential,
 *   owner_id, last_contact, next_contact, deleted, deleted_at, deleted_by_id
 */

export async function listPartners({ includeDeleted = false } = {}) {
  let query = supabase.from('partners').select('*').order('name', { ascending: true });
  if (!includeDeleted) query = query.eq('deleted', false);
  return wrap(query, 'partnersService.listPartners');
}

export async function createPartner(payload) {
  return wrap(
    supabase.from('partners').insert(payload).select().single(),
    'partnersService.createPartner'
  );
}

export async function updatePartner(id, patch) {
  return wrap(
    supabase.from('partners').update(patch).eq('id', id).select().single(),
    'partnersService.updatePartner'
  );
}

export async function softDeletePartner(id, deletedById) {
  return updatePartner(id, { deleted: true, deleted_at: new Date().toISOString(), deleted_by_id: deletedById });
}

export async function restorePartner(id) {
  return updatePartner(id, { deleted: false, deleted_at: null, deleted_by_id: null });
}

export async function hardDeletePartner(id) {
  return wrap(supabase.from('partners').delete().eq('id', id), 'partnersService.hardDeletePartner');
}

/** Estatísticas de indicações — busca oportunidades vinculadas ao parceiro. */
export async function getPartnerStats(partnerId) {
  return wrap(
    supabase
      .from('opportunities')
      .select('id, stage, estimated_value, quotes(id), sales(value)')
      .eq('partner_id', partnerId),
    'partnersService.getPartnerStats'
  );
}
