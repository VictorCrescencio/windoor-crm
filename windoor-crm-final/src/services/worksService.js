import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

/**
 * works
 *   id, opportunity_id, name, address, city, type, has_project, date, notes
 */

export async function createWork(opportunityId, work) {
  return wrap(
    supabase
      .from('works')
      .insert({
        opportunity_id: opportunityId,
        name: work.name || '',
        address: work.address || '',
        city: work.city || '',
        type: work.type || '',
        has_project: !!work.hasProject,
        date: work.date || null,
        notes: work.notes || '',
      })
      .select()
      .single(),
    'worksService.createWork'
  );
}

export async function updateWork(workId, patch) {
  return wrap(
    supabase.from('works').update(patch).eq('id', workId).select().single(),
    'worksService.updateWork'
  );
}

export async function getWorkByOpportunity(opportunityId) {
  return wrap(
    supabase.from('works').select('*').eq('opportunity_id', opportunityId).maybeSingle(),
    'worksService.getWorkByOpportunity'
  );
}
