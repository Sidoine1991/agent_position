
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Variables d\'environnement Supabase manquantes');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function inspectCheckins() {
    const agentId = 142; // AYAKA Barnabé
    const start = '2025-12-01T00:00:00.000Z';
    const end = '2025-12-31T23:59:59.999Z';

    console.log(`Inspecting checkins for Agent ${agentId} from ${start} to ${end}`);

    const { data: checkins, error } = await supabase
        .from('checkins')
        .select('id, created_at, user_id, start_time')
        .eq('user_id', agentId)
        .gte('created_at', start)
        .lte('created_at', end)
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error fetching checkins:', error);
        return;
    }

    console.log(`Found ${checkins.length} checkins.`);

    const days = new Set();
    checkins.forEach(c => {
        // Logic from summarizePresence
        const rawDate = c.created_at || c.start_time;
        if (!rawDate) return;
        const d = new Date(rawDate).toISOString().split('T')[0];
        days.add(d);
    });

    console.log(`Unique days calculated: ${days.size}`);
    console.log('Days:', Array.from(days).sort());
}

inspectCheckins();
