/**
 * Idempotent script to set image_path for existing caterer profiles.
 * Maps each demo caterer email to a locally-hosted image.
 * Never truncates or removes data — only sets image_path WHERE it is NULL or already set.
 *
 * Usage: npx tsx server/src/scripts/update-caterer-images.ts
 */

import { env } from '../config/env.js';
import { pool } from '../db/pool.js';

if (env.nodeEnv === 'production') {
  console.error('This script must not run in production.');
  process.exit(1);
}

const IMAGE_MAP: Record<string, string> = {
  'spice-route@demo.caterconnect.test':      '/images/caterers/north-indian.jpg',
  'golden-leaf@demo.caterconnect.test':      '/images/caterers/maharashtrian.jpg',
  'coastal-breeze@demo.caterconnect.test':   '/images/caterers/south-indian.jpg',
  'royal-mughlai@demo.caterconnect.test':    '/images/caterers/mughlai.jpg',
  'urban-platter@demo.caterconnect.test':    '/images/caterers/corporate.jpg',
  'annapurna-bhavan@demo.caterconnect.test': '/images/caterers/maharashtrian.jpg',
  'bengaluru-feast@demo.caterconnect.test':  '/images/caterers/south-indian.jpg',
  'delhi-darbar@demo.caterconnect.test':     '/images/caterers/north-indian.jpg',
  'nizam-royal@demo.caterconnect.test':      '/images/caterers/mughlai.jpg',
  'sahyadri-feasts@demo.caterconnect.test':  '/images/caterers/maharashtrian.jpg',
  'deccan-delights@demo.caterconnect.test':  '/images/caterers/mughlai.jpg',
};

async function run() {
  let updated = 0;
  for (const [email, imagePath] of Object.entries(IMAGE_MAP)) {
    const [result] = await pool.execute(
      `UPDATE caterer_profiles cp
         JOIN users u ON u.id = cp.user_id
        SET cp.image_path = ?
       WHERE u.email = ?`,
      [imagePath, email]
    );
    const affected = (result as { affectedRows: number }).affectedRows;
    if (affected > 0) {
      console.log(`  ✓ ${email} → ${imagePath}`);
      updated += affected;
    } else {
      console.log(`  - ${email} (not found or already set)`);
    }
  }
  console.log(`\nDone. Updated ${updated} caterer image path(s).`);
  await pool.end();
}

run().catch((err) => {
  console.error('Failed:', err);
  process.exit(1);
});
