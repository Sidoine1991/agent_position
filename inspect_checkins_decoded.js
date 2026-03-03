
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();
const fs = require('fs');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Variables d\'environnement Supabase manquantes');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function inspectCheckins() {
    const agentId = 141; // ZAVINON Florice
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

    let log = `Found ${checkins.length} checkins.\n`;

    checkins.forEach(c => {
        const rawDate = c.start_time || c.created_at;
        const d = new Date(rawDate).toISOString().split('T')[0];
        log += `ID: ${c.id}\n`;
        log += `  CreatedAt: ${c.created_at}\n`;
        log += `  StartTime: ${c.start_time}\n`;
        log += `  UsedDay:   ${d}\n`;
    });

    console.log(log); // Also log to console
    fs.writeFileSync('d:\\Dev\\presence_ccrb\\checkins_output.txt', log);
    console.log('Done writing to file.');
}

inspectCheckins();
