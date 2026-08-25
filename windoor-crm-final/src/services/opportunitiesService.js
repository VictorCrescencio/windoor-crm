import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

/**
 * opportunities
 *   id, client_id, responsible_id, partner_id, source, product,
 *   estimated_value, quote_number, quote_value, quote_date,
 *   expected_close_date, probability, temperature,
 *   last_contact, next_action, next_contact_date, notes,
 *   stage, entry_date, deleted, deleted_at, deleted_by_id,
 *   created_at, updated_at
 *
 * Select abaixo traz os relacionamentos já embutidos (clients, works,
 * quotes+quote_attachments, timeline, sales, losses) para popular a UI
 * com a mesma "forma" de objeto que o `opp` tinha na simulação antiga.
 */
const FULL_SELECT = `
  *,
  clients(*),
  works(*),
  quotes(*, quote_attachments(*)),
  timeline(*),
  sales(*),
  losses(*)
`;

export async function listOpportunities({ includeDeleted = false } = {}) {
  let query = supabase.from('opportunities').select(FULL_SELECT).order('created_at', { ascending: false });
  if (!includeDeleted) query = query.eq('deleted', false);
  return wrap(query, 'opportunitiesService.listOpportunities');
}

export async function getOpportunity(id) {
  return wrap(
    supabase.from('opportunities').select(FULL_SELECT).eq('id', id).single(),
    'opportunitiesService.getOpportunity'
  );
}

export async function createOpportunity(payload) {
  return wrap(
    supabase.from('opportunities').insert(payload).select(FULL_SELECT).single(),
    'opportunitiesService.createOpportunity'
  );
}

export async function updateOpportunity(id, patch) {
  return wrap(
    supabase
      .from('opportunities')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(FULL_SELECT)
      .single(),
    'opportunitiesService.updateOpportunity'
  );
}

/** Usado pelo drag-and-drop do Kanban para etapas "normais" (não venda/perda). */
export async function moveStage(id, stage) {
  return updateOpportunity(id, { stage });
}

export async function softDelete(id, deletedById) {
  return updateOpportunity(id, {
    deleted: true,
    deleted_at: new Date().toISOString(),
    deleted_by_id: deletedById,
  });
}

export async function restore(id) {
  return updateOpportunity(id, { deleted: false, deleted_at: null, deleted_by_id: null });
}

export async function hardDelete(id) {
  return wrap(
    supabase.from('opportunities').delete().eq('id', id),
    'opportunitiesService.hardDelete'
  );
}

/**
 * Fechamento de venda: chama a função de banco (RPC) `close_opportunity_as_sale`
 * definida em sql/schema_additions.sql, que faz update da oportunidade +
 * upsert em sales + insert na timeline em uma única transação — evita
 * estado parcial se algo falhar no meio do caminho.
 */
export async function closeAsSale({ opportunityId, value, date, paymentTerms, notes, userId }) {
  return wrap(
    supabase.rpc('close_opportunity_as_sale', {
      p_opportunity_id: opportunityId,
      p_value: Number(value),
      p_date: date,
      p_payment_terms: paymentTerms || '',
      p_notes: notes || '',
      p_user_id: userId,
    }),
    'opportunitiesService.closeAsSale'
  );
}

/** Idem para perda, via RPC `close_opportunity_as_loss`. */
export async function closeAsLoss({ opportunityId, reason, competitor, value, notes, userId }) {
  return wrap(
    supabase.rpc('close_opportunity_as_loss', {
      p_opportunity_id: opportunityId,
      p_reason: reason,
      p_competitor: competitor || '',
      p_value: Number(value || 0),
      p_notes: notes || '',
      p_user_id: userId,
    }),
    'opportunitiesService.closeAsLoss'
  );
}
