/**
 * fix_image_assignments.ts — Deduplicate image assignments for existing APPROVED caterers
 * and assign unique images to all new caterers that share images.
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

// Targeted fixes for existing caterers with known duplicate images
// Key rule: each APPROVED caterer gets a unique-enough assignment
const TARGETED_FIXES: Array<[number, string]> = [
  // Golden Leaf (Gujarati/Veg) → gujarati thali
  [4,  '/images/caterers/gujarati.jpg'],
  // Annapurna Bhavan (satvik/festival) → south Indian banana leaf
  [8,  '/images/caterers/south-indian-2.jpg'],
  // Delhi Darbar Banquets (Punjabi) → punjabi wedding buffet
  [23, '/images/caterers/punjabi-wedding.jpg'],
  // Nizam Royal (Hyderabadi biryani) → biryani/mughlai already set OK
  // Sahyadri Feasts (Maharashtrian) → already maharashtrian.jpg OK
];

for (const [uid, img] of TARGETED_FIXES) {
  await db.execute('UPDATE caterer_profiles SET image_path = ? WHERE user_id = ?', [img, uid]);
  console.log(`  user_id=${uid} → ${img}`);
}

// Verify remaining duplicates
const [dupeRows] = await db.query<mysql.RowDataPacket[]>(`
  SELECT image_path,
         GROUP_CONCAT(business_name ORDER BY user_id SEPARATOR ' | ') AS businesses,
         COUNT(*) AS cnt
    FROM caterer_profiles
   WHERE image_path IS NOT NULL
     AND moderation_status = 'APPROVED'
   GROUP BY image_path
   HAVING cnt > 1
`);

if (dupeRows.length === 0) {
  console.log('\n✅ No duplicate images among APPROVED caterers.');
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
