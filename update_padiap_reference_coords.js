require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// ⚠️ Utilise la même configuration que les autres scripts temporaires.
// Si tu préfères utiliser les variables d'environnement, remplace ces deux constantes.
const SUPABASE_URL = 'https://eoamsmtdspedumjmmeui.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvYW1zbXRkc3BlZHVtam1tZXVpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1OTAyNzIzOSwiZXhwIjoyMDc0NjAzMjM5fQ.SrDG8nvNxALqUSqXw3tGWuv9hgLF-bSyUdNmxcoYm_Y';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Données fournies pour les agents PADIAP (coordonnées + rayon)
// Les valeurs "name" ci‑dessous doivent correspondre exactement à la colonne "name" dans la table `users`
// (c'est le cas pour les entrées déjà présentes dans le backup du 19/02/2026).
const agents = [
  // Djidja
  {
    label: 'KOTCHEDJO Lucien – CA Djidja',
    name: 'KOTCHEDJO AKPO LUCIEN ',
    commune_label: 'Djidja',
    reference_lat: 7.288328,
    reference_lon: 1.945623,
    tolerance_radius_meters: 10000,
  },
  {
    label: 'YEBADOKPO Adéchola – CA Djidja',
    name: 'Uriel Charbel A YEBADOKPO',
    commune_label: 'Djidja',
    reference_lat: 7.288328,
    reference_lon: 1.945623,
    tolerance_radius_meters: 10000,
  },
  {
    label: 'ASSOGBA H. Mireille – CA Djidja',
    name: 'ASSOGBA Mireille ',
    commune_label: 'Djidja',
    reference_lat: 7.288328,
    reference_lon: 1.945623,
    tolerance_radius_meters: 20000,
  },

  // Dassa-Zoumé
  {
    label: 'AHAMIDE Samson – CA Dassa-Zoumé',
    name: 'Ahamide samson',
    commune_label: 'Dassa-Zoumé',
    reference_lat: 7.6585242,
    reference_lon: 2.2480314,
    tolerance_radius_meters: 15000,
  },
  {
    label: 'DAHOU M. Gloria – CA Dassa-Zoumé',
    name: 'DAHOU MAHOUGNON GLORIA ',
    commune_label: 'Dassa-Zoumé',
    reference_lat: 7.760896,
    reference_lon: 2.294658,
    tolerance_radius_meters: 15000,
  },
  {
    label: 'DJEGO R. J. Noudéhouénou – CA Dassa-Zoumé',
    name: 'Roland Djego',
    commune_label: 'Dassa-Zoumé',
    reference_lat: 7.864294,
    reference_lon: 2.188432,
    tolerance_radius_meters: 45103,
  },
  {
    label: 'TAMEGNON Armand – CA Dassa-Zoumé',
    name: 'TAMEGNON NOUWAGNON ARMAND ',
    commune_label: 'Dassa-Zoumé',
    reference_lat: 7.777977,
    reference_lon: 2.295328,
    tolerance_radius_meters: 526,
  },
  {
    label: 'HOUNGNINOU K. Grâce – CA Dassa-Zoumé',
    name: 'Grâce HOUNGNINOU',
    commune_label: 'Dassa-Zoumé',
    reference_lat: 7.760896,
    reference_lon: 2.294658,
    tolerance_radius_meters: 15000,
  },

  // Glazoué
  {
    label: 'HOUNDETE Marc – CA Glazoué',
    name: 'HOUNDETE MARC ',
    commune_label: 'Glazoué',
    reference_lat: 8.012028,
    reference_lon: 2.193237,
    tolerance_radius_meters: 17235,
  },
  {
    label: 'ADIDEMIN T. Patrice – CA Glazoué',
    name: 'ADIDEMIN Patrice ',
    commune_label: 'Glazoué',
    reference_lat: 7.969145,
    reference_lon: 2.29237,
    tolerance_radius_meters: 24921,
  },
  {
    label: 'HOUEHOU T. Marcel – CA Glazoué',
    name: 'HOUEHOU Marcel ',
    commune_label: 'Glazoué',
    reference_lat: 7.985061,
    reference_lon: 2.226065,
    tolerance_radius_meters: 6492,
  },
  {
    label: 'HOUEHOU T. Marcel (deuxième compte) – CA Glazoué',
    name: 'HOUEHOU MARCEL ',
    commune_label: 'Glazoué',
    reference_lat: 7.985061,
    reference_lon: 2.226065,
    tolerance_radius_meters: 6492,
  },
  {
    label: 'DAGAN S. V. Solange – CA Glazoué',
    name: 'DAGAN SENANMI VICTOIRE SOLANGE ',
    commune_label: 'Glazoué',
    reference_lat: 7.869032,
    reference_lon: 2.218151,
    tolerance_radius_meters: 2438,
  },
  {
    label: 'DOSSA Sèminvo Jacques Martial – CA Glazoué',
    name: 'SEMINVO JACQUES MARTIAL DOSSA',
    commune_label: 'Glazoué',
    reference_lat: 8.326265,
    reference_lon: 2.128766,
    tolerance_radius_meters: 28566,
  },

  // Savè
  {
    label: 'LASSISSI Folakèmi Fassilath – CA Savè',
    name: 'Fassilath Lassissi',
    commune_label: 'Savè',
    reference_lat: 8.120614,
    reference_lon: 2.5358,
    tolerance_radius_meters: 33211,
  },
  {
    label: 'ASSOGBA Calvir – CA Savè',
    name: 'ASSOGBA Adéba Lucrèce Calvi ',
    commune_label: 'Savè',
    reference_lat: 7.971206,
    reference_lon: 2.433917,
    tolerance_radius_meters: 10000,
  },
  {
    label: 'BEHANZIN Emmanuel C. S. – CA Savè',
    name: 'BEHANZIN EMMANUEL CHANCEL SEGBEDJI',
    commune_label: 'Savè',
    reference_lat: 7.920955,
    reference_lon: 2.593685,
    tolerance_radius_meters: 20000,
  },

  // Ouèssè
  {
    label: 'TOSSA Darius – CA Ouèssè',
    name: 'TOSSA ICOSSIAYE DARIUS RICARDO ',
    commune_label: 'Ouèssè',
    reference_lat: 8.44146,
    reference_lon: 2.527376,
    tolerance_radius_meters: 15082,
  },
  {
    label: 'ADIKPETO M. K. Judicaël – CA Ouèssè',
    name: 'MEDESSE KADLEC JUDICAEL ADIKPETO',
    commune_label: 'Ouèssè',
    reference_lat: 8.4852719,
    reference_lon: 2.6478428,
    tolerance_radius_meters: 25500,
  },
  {
    label: 'ODAH C. C. Blanche – CA Ouèssè',
    name: 'ODAH C.C. BLANCHE',
    commune_label: 'Ouèssè',
    reference_lat: 8.3024875,
    reference_lon: 2.4107192,
    tolerance_radius_meters: 20000,
  },

  // Savalou
  {
    label: 'LAWIN Josiane – CA Savalou',
    name: 'LAWIN YÉTONDE JOSIANE ',
    commune_label: 'Savalou',
    reference_lat: 7.994273,
    reference_lon: 1.94723,
    tolerance_radius_meters: 15367,
  },
  {
    label: 'KOUTOULE A. Bertin – CA Savalou',
    name: 'KOUTOULE Bertin ',
    commune_label: 'Savalou',
    reference_lat: 7.940562,
    reference_lon: 1.776654,
    tolerance_radius_meters: 14881,
  },
  {
    label: 'EDAH E. Aubine – CA Savalou',
    name: 'Essoumba Aubine EDAH',
    commune_label: 'Savalou',
    reference_lat: 7.904874,
    reference_lon: 2.054366,
    tolerance_radius_meters: 33256,
  },
  {
    label: 'KPOSSOU Rène – CA Savalou',
    name: 'KPOSSOU Rène',
    commune_label: 'Savalou',
    reference_lat: 7.910323,
    reference_lon: 1.99268,
    tolerance_radius_meters: 15609,
  },

  // Bantè
  {
    label: 'AKOHONWE D. Jérôme – CA Bantè',
    name: 'AKOHONWE Dognon Jérôme ',
    commune_label: 'Bantè',
    reference_lat: 8.1492067,
    reference_lon: 1.842775,
    tolerance_radius_meters: 30600,
  },
  {
    label: "KASSO N'GOBI B. Marie – CA Bantè",
    name: "Bake Marie KASSO N'GOBI",
    commune_label: 'Bantè',
    reference_lat: 8.1561911,
    reference_lon: 1.9689566,
    tolerance_radius_meters: 26848,
  },
  {
    label: 'AKPO Kodjori Irénée – CA Bantè',
    name: 'AKPO Kodjori Irénée ',
    commune_label: 'Bantè',
    reference_lat: 8.401275,
    reference_lon: 1.8982956,
    tolerance_radius_meters: 20000,
  },
];

async function run() {
  console.log('🚀 Mise à jour des coordonnées de référence PADIAP dans la table `users`…\n');

  for (const agent of agents) {
    console.log(`➡️  ${agent.label}`);

    const updatePayload = {
      reference_lat: agent.reference_lat,
      reference_lon: agent.reference_lon,
      tolerance_radius_meters: agent.tolerance_radius_meters,
      custom_tolerance_applied: true,
      tolerance_source: 'PADIAP',
      tolerance_commune: agent.commune_label,
    };

    const { data, error } = await supabase
      .from('users')
      .update(updatePayload)
      .eq('name', agent.name)
      .select('id, name, reference_lat, reference_lon, tolerance_radius_meters');

    if (error) {
      console.error(`   ❌ Erreur pour ${agent.label}:`, error.message);
      continue;
    }

    if (!data || data.length === 0) {
      console.warn(`   ⚠️ Aucun utilisateur trouvé avec name="${agent.name}". Vérifie l'orthographe dans Supabase.`);
      continue;
    }

    data.forEach((row) => {
      console.log(
        `   ✅ Utilisateur ID=${row.id} mis à jour: ` +
          `lat=${row.reference_lat}, lon=${row.reference_lon}, rayon=${row.tolerance_radius_meters}m`
      );
    });

    console.log('');
  }

  console.log('✅ Terminé.');
}

run().catch((err) => {
  console.error('❌ Erreur inattendue:', err);
  process.exit(1);
});

