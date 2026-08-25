import { supabase } from '../lib/supabaseClient';
import { wrap } from './serviceUtils';

/**
 * timeline
 *   id, opportunity_id, event_date, user_id, type, text, created_at
 */

export async function addTimelineEvent(opportunityId, { userId, type, text, date }) {
  return wrap(
    supabase
      .from('timeline')
      .insert({
        opportunity_id: opportunityId,
        user_id: userId,
        type,
        text,
        event_date: date || new Date().toISOString().slice(0, 10),
      })
      .select()
      .single(),
    'timelineService.addTimelineEvent'
  );
}

export async function listTimeline(opportunityId) {
  return wrap(
    supabase
      .from('timeline')
      .select('*')
      .eq('opportunity_id', opportunityId)
      .order('created_at', { ascending: true }),
    'timelineService.listTimeline'
  );
}