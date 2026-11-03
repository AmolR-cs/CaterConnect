import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

import { hashPassword } from '../auth/password.js';
import { env } from '../config/env.js';
import { withTransaction } from '../db/pool.js';

interface SeedCaterer {
  email: string;
  fullName: string;
  businessName: string;
  tagline: string | null;
  intro: string | null;
  baseCity: string;
  capacityMin: number;
  capacityMax: number;
  priceMin: number | null;
  priceMax: number | null;
  noticeDays: number | null;
  moderation: 'PENDING_REVIEW' | 'APPROVED' | 'SUSPENDED';
  areas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
  packages?: unknown;
}

const NEW_CATERERS: SeedCaterer[] = [
  {
    email: 'bengaluru-feast@demo.caterconnect.test',
    fullName: 'Suresh Kumar (Demo)',
    businessName: 'Bengaluru Feast Co. (Demo)',
    tagline: 'Multi-cuisine catering for celebrations and corporate summits',
    intro:
      'A versatile Bangalore kitchen preparing live dosa stations, North Indian buffets, and Asian starters for anniversaries, office events, and family milestones.',
    baseCity: 'Bengaluru',
    capacityMin: 10,
    capacityMax: 500,
    priceMin: 250,
    priceMax: 650,
    noticeDays: 2,
    moderation: 'APPROVED',
    areas: ['Bengaluru', 'Hyderabad'],
    cuisines: ['North Indian', 'South Indian', 'Chinese'],
    eventTypes: ['Anniversary', 'Birthday Party', 'Corporate Event', 'Wedding'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    packages: [
      { name: 'Celebration Feast', pricePerPlate: 350, highlights: ['3 starters', 'Main buffet', '2 desserts'] },
    ],
  },
  {
    email: 'delhi-darbar@demo.caterconnect.test',
    fullName: 'Rajesh Khanna (Demo)',
    businessName: 'Delhi Darbar Banquets (Demo)',
    tagline: 'Authentic Punjabi and North Indian spreads for all occasions',
    intro:
      'Known for rich gravies, tandoori specialties, and responsive event management for gatherings of 20 to 600 guests across NCR.',
    baseCity: 'Delhi',
    capacityMin: 20,
    capacityMax: 600,
    priceMin: 300,
    priceMax: 800,
    noticeDays: 3,
    moderation: 'APPROVED',
    areas: ['Delhi'],
    cuisines: ['North Indian', 'Punjabi', 'Mughlai'],
    eventTypes: ['Wedding', 'Birthday Party', 'Corporate Event', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Mixed'],
  },
  {
    email: 'nizam-royal@demo.caterconnect.test',
    fullName: 'Zaid Quadri (Demo)',
    businessName: 'Nizam Royal Catering (Demo)',
    tagline: 'Traditional Hyderabadi feasts with modern service standards',
    intro:
      'Signature biryanis, mirchi ka salan, and multi-cuisine spreads with verified halal preparations and reliable timeline execution.',
    baseCity: 'Hyderabad',
    capacityMin: 30,
    capacityMax: 800,
    priceMin: 300,
    priceMax: 750,
    noticeDays: 4,
    moderation: 'APPROVED',
    areas: ['Hyderabad', 'Bengaluru'],
    cuisines: ['Mughlai', 'North Indian', 'South Indian'],
    eventTypes: ['Wedding', 'Reception', 'Corporate Event', 'Birthday Party'],
    mealTypes: ['Halal', 'Non-Vegetarian', 'Vegetarian'],
  },
  {
    email: 'sahyadri-feasts@demo.caterconnect.test',
    fullName: 'Aniket Shinde (Demo)',
    businessName: 'Sahyadri Feasts (Demo)',
    tagline: 'Authentic Maharashtrian and North Indian cuisine for family milestones',
    intro:
      'Home-style flavors and generous hospitality, welcoming intimate groups from 10 to 400 across Western Maharashtra.',
    baseCity: 'Pune',
    capacityMin: 10,
    capacityMax: 400,
    priceMin: 200,
    priceMax: 500,
    noticeDays: 2,
    moderation: 'APPROVED',
    areas: ['Pune', 'Mumbai', 'Nashik'],
    cuisines: ['North Indian', 'South Indian', 'Gujarati'],
    eventTypes: ['Wedding', 'Anniversary', 'Birthday Party', 'Housewarming'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
  },
];

async function insertJunction(
  connection: PoolConnection,
  table: 'caterer_service_areas' | 'caterer_cuisines' | 'caterer_event_types' | 'caterer_meal_types',
  column: 'city' | 'cuisine' | 'event_type' | 'meal_type',
  catererId: number,
  values: string[]
): Promise<void> {
  for (const val of values) {
    const [exists] = await connection.query<RowDataPacket[]>(
      `SELECT 1 FROM ${table} WHERE caterer_id = ? AND ${column} = ?`,
      [catererId, val]
    );
    if (exists.length === 0) {
      await connection.query(
        `INSERT INTO ${table} (caterer_id, ${column}) VALUES (?, ?)`,
        [catererId, val]
      );
    }
  }
}

async function run(): Promise<void> {
  if (env.isProduction) {
    console.error('Refusing to seed in production.');
    process.exitCode = 1;
    return;
  }

  const catererHash = await hashPassword('Caterer@1234');

  await withTransaction(async (connection) => {
    // 1. Ensure Annapurna Bhavan has Mumbai area and Wedding event type
    const [annapurnaRows] = await connection.query<RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ?',
      ['annapurna-bhavan@demo.caterconnect.test']
    );
    if (annapurnaRows.length > 0) {
      const annapurnaId = annapurnaRows[0].id;
      await insertJunction(connection, 'caterer_service_areas', 'city', annapurnaId, ['Nagpur', 'Nashik', 'Mumbai']);
      await insertJunction(connection, 'caterer_event_types', 'event_type', annapurnaId, ['Festival Celebration', 'Birthday Party', 'Housewarming', 'Baby Shower', 'Wedding']);
    }

    // 2. Insert any missing new caterers
    for (const caterer of NEW_CATERERS) {
      const [existing] = await connection.query<RowDataPacket[]>(
        'SELECT id FROM users WHERE email = ?',
        [caterer.email]
      );

      let catererId: number;
      if (existing.length === 0) {
        const [result] = await connection.query<ResultSetHeader>(
          'INSERT INTO users (role, email, password_hash, full_name, phone) VALUES (?, ?, ?, ?, ?)',
          ['CATERER', caterer.email, catererHash, caterer.fullName, null]
        );
        catererId = result.insertId;

        await connection.query(
          `INSERT INTO caterer_profiles
             (user_id, business_name, tagline, intro, base_city, capacity_min, capacity_max,
              price_min_pp, price_max_pp, advance_notice_days, packages, moderation_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            catererId,
            caterer.businessName,
            caterer.tagline,
            caterer.intro,
            caterer.baseCity,
            caterer.capacityMin,
            caterer.capacityMax,
            caterer.priceMin,
            caterer.priceMax,
            caterer.noticeDays,
            caterer.packages ? JSON.stringify(caterer.packages) : null,
            caterer.moderation,
          ]
        );
        console.log(`Inserted caterer: ${caterer.businessName} (id: ${catererId})`);
      } else {
        catererId = existing[0].id;
        console.log(`Caterer already exists: ${caterer.businessName} (id: ${catererId})`);
      }

      await insertJunction(connection, 'caterer_service_areas', 'city', catererId, caterer.areas);
      await insertJunction(connection, 'caterer_cuisines', 'cuisine', catererId, caterer.cuisines);
      await insertJunction(connection, 'caterer_event_types', 'event_type', catererId, caterer.eventTypes);
      await insertJunction(connection, 'caterer_meal_types', 'meal_type', catererId, caterer.mealTypes);
    }
  });

  console.log('Idempotent caterer seed completed successfully.');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
