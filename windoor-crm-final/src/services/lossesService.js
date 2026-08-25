import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

/**
 * losses
 *   id, opportunity_id, reason, competitor, value, notes, created_at
 */

export async function upsertLoss(opportunityId, { reason, competitor, value, notes }) {
  return wrap(
    supabase
      .from('losses')
      .upsert(
        {
          opportunity_id: opportunityId,
          reason,
          competitor: competitor || '',
          value: Number(value || 0),
          notes: notes || '',
        },
        { onConflict: 'opportunity_id' }
      )
      .select()
      .single(),
    'lossesService.upsertLoss'
  );
}

export async function listLosses() {
  return wrap(
    supabase.from('losses').select('*'),
    'lossesService.listLosses'
  );
}
