/**
 * fix_image_assignments.ts — Deduplicate image assignments for existing APPROVED caterers
 * and assign unique images to all caterers so every approved caterer has a unique, valid image.
 */
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

const db = await mysql.createConnection({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
});

const TARGETED_FIXES: Array<[number, string]> = [
  // Preserved originals
  [3,  '/images/caterers/north-indian.jpg'],
  [4,  '/images/caterers/gujarati.jpg'],
  [6,  '/images/caterers/mughlai.jpg'],
  [7,  '/images/caterers/corporate.jpg'],
  [8,  '/images/caterers/south-indian-2.jpg'],
  [22, '/images/caterers/south-indian.jpg'],
  [23, '/images/caterers/punjabi-wedding.jpg'],
  [25, '/images/caterers/maharashtrian.jpg'],
  [33, '/images/caterers/continental.jpg'],
  [48, '/images/caterers/bengali.jpg'],
  [52, '/images/caterers/rajasthani.jpg'],
  [64, '/images/caterers/wedding.jpg'],

  // Unique new catering food photography assignments
  [9,  '/images/caterers/deccan-biryani.jpg'],
  [10, '/images/caterers/nashik-farm-kitchen.jpg'],
  [24, '/images/caterers/nizami-shahi.jpg'],
  [32, '/images/caterers/mumbai-mithai.jpg'],
  [34, '/images/caterers/mumbai-dabbawala.jpg'],
  [35, '/images/caterers/pune-party.jpg'],
  [36, '/images/caterers/pune-veggie.jpg'],
  [37, '/images/caterers/connaught-tea.jpg'],
  [38, '/images/caterers/delhi-chaat.jpg'],
  [39, '/images/caterers/gurgaon-corporate.jpg'],
  [40, '/images/caterers/namma-dosa.jpg'],
  [41, '/images/caterers/silicon-bites.jpg'],
  [42, '/images/caterers/garden-city.jpg'],
  [43, '/images/caterers/charminar-kebabs.jpg'],
  [44, '/images/caterers/techcity-canapes.jpg'],
  [45, '/images/caterers/golconda-curry.jpg'],
  [46, '/images/caterers/madras-banana-leaf.jpg'],
  [47, '/images/caterers/ecr-seafood.jpg'],
  [49, '/images/caterers/park-street-bistro.jpg'],
  [50, '/images/caterers/gujarat-vaibhav.jpg'],
  [51, '/images/caterers/surat-swad.jpg'],
  [53, '/images/caterers/pink-city-thali.jpg'],
  [54, '/images/caterers/vidarbha-saoji.jpg'],
  [55, '/images/caterers/vineyard-eats.jpg'],
  [56, '/images/caterers/mysore-palace.jpg'],
  [57, '/images/caterers/coastal-konkani.jpg'],
  [58, '/images/caterers/sector-18-tandoori.jpg'],
  [59, '/images/caterers/thane-wedding.jpg'],
  [60, '/images/caterers/micro-events.jpg'],
  [61, '/images/caterers/farm-fresh-organic.jpg'],
  [62, '/images/caterers/bbq-skewers.jpg'],
  [63, '/images/caterers/keto-cloud.jpg'],
  [69, '/images/caterers/wedding-dessert-bar.jpg'],
  [74, '/images/caterers/pune-party-caterers.jpg'],
  [77, '/images/caterers/pune-royal-banquet.jpg'],
  [5,  '/images/caterers/coastal-breeze.jpg']
];

for (const [uid, img] of TARGETED_FIXES) {
  await db.execute('UPDATE caterer_profiles SET image_path = ? WHERE user_id = ?', [img, uid]);
  console.log(`  user_id=${uid} → ${img}`);
}

// Verify remaining duplicates among approved active caterers
const [dupeRows] = await db.query<mysql.RowDataPacket[]>(`
  SELECT cp.image_path,
         GROUP_CONCAT(cp.business_name ORDER BY cp.user_id SEPARATOR ' | ') AS businesses,
         COUNT(*) AS cnt
    FROM caterer_profiles cp
    JOIN users u ON u.id = cp.user_id
   WHERE cp.image_path IS NOT NULL
     AND cp.moderation_status = 'APPROVED'
     AND u.status = 'ACTIVE'
   GROUP BY cp.image_path
   HAVING cnt > 1
`);

if (dupeRows.length === 0) {
  console.log('\n✅ No duplicate images among APPROVED active caterers.');
} else {
  console.log(`\n⚠️  ${dupeRows.length} image(s) still shared by multiple APPROVED caterers:`);
  for (const row of dupeRows) {
    console.log(`  ${row.image_path} (${row.cnt}) → ${row.businesses}`);
  }
}

// Summary
const [summary] = await db.query<mysql.RowDataPacket[]>(`
  SELECT moderation_status, COUNT(*) AS cnt FROM caterer_profiles GROUP BY moderation_status
`);
console.log('\nCaterer profile counts:');
for (const row of summary) console.log(`  ${row.moderation_status}: ${row.cnt}`);

await db.end();
console.log('\nDone.');
