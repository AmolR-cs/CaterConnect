import mysql, { type RowDataPacket } from 'mysql2/promise';
import { env } from '../config/env.js';

async function main() {
  const db = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
  });

  const [users] = await db.query<RowDataPacket[]>('SELECT id, email, full_name, role, status FROM users ORDER BY id');
  console.log('\n=== USERS ===');
  for (const u of users) console.log(`  id=${u.id} role=${u.role} email=${u.email} name="${u.full_name}" active=${u.status}`);

  const [cats] = await db.query<RowDataPacket[]>(`
    SELECT cp.user_id, u.id as uid, cp.business_name, cp.base_city, cp.moderation_status, cp.image_path, u.email
    FROM caterer_profiles cp JOIN users u ON u.id = cp.user_id ORDER BY cp.user_id
  `);
  console.log('\n=== CATERER PROFILES (user_id = caterer\'s user account) ===');
  for (const c of cats) console.log(`  caterer_profile.user_id=${c.user_id}  business="${c.business_name}"  city=${c.base_city}  status=${c.moderation_status}  image=${c.image_path ?? 'NULL'}  owner_email=${c.email}`);

  const [enqs] = await db.query<RowDataPacket[]>('SELECT id, event_id, customer_id, caterer_id, status FROM enquiries ORDER BY id');
  console.log('\n=== ENQUIRIES ===');
  for (const e of enqs) console.log(`  enquiry.id=${e.id}  customer_id=${e.customer_id}  caterer_id=${e.caterer_id}  status=${e.status}`);

  // Key mapping check: caterer_id 8 details
  const [c8] = await db.query<RowDataPacket[]>('SELECT cp.user_id, cp.business_name, u.email, u.full_name FROM caterer_profiles cp JOIN users u ON u.id = cp.user_id WHERE cp.user_id = 8');
  console.log('\n=== CATERER ID 8 ===');
  console.log(JSON.stringify(c8[0] ?? 'NOT FOUND'));

  await db.end();
}
main().catch(e => { console.error(e.message); process.exit(1); });
