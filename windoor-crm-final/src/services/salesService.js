import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

/**
 * sales
 *   id, opportunity_id, value, date, payment_terms, notes, responsible_id, created_at
 */

export async function upsertSale(opportunityId, { value, date, paymentTerms, notes, responsibleId }) {
  return wrap(
    supabase
      .from('sales')
      .upsert(
        {
          opportunity_id: opportunityId,
          value: Number(value),
          date,
          payment_terms: paymentTerms || '',
          notes: notes || '',
          responsible_id: responsibleId,
        },
        { onConflict: 'opportunity_id' }
      )
      .select()
      .single(),
    'salesService.upsertSale'
  );
}

export async function listSales() {
  return wrap(
    supabase.from('sales').select('*, opportunities(*, clients(*))'),
    'salesService.listSales'
  );
}
