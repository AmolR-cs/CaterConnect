import type { PoolConnection, ResultSetHeader } from 'mysql2/promise';

import { hashPassword } from '../auth/password.js';
import { env } from '../config/env.js';
import { runMigrations } from '../db/migrator.js';
import { pool, withTransaction } from '../db/pool.js';
import { truncateAllTables } from '../db/tables.js';

/**
 * Development/demo seed. Refuses to run in production.
 * All accounts use documented dev-only passwords and "(Demo)" names — they are
 * not valid production accounts and must never be created outside development.
 */

const DEMO_PASSWORDS = {
  admin: 'Admin@1234',
  customer: 'Customer@1234',
  caterer: 'Caterer@1234',
};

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

const CATERERS: SeedCaterer[] = [
  {
    email: 'spice-route@demo.caterconnect.test',
    fullName: 'Arjun Mehta (Demo)',
    businessName: 'Spice Route Kitchen (Demo)',
    tagline: 'Heirloom North Indian menus for grand celebrations',
    intro:
      'A full-service catering team known for slow-cooked Mughlai and North Indian menus, live counters, and coordinated service staff for large weddings and receptions.',
    baseCity: 'Mumbai',
    capacityMin: 100,
    capacityMax: 1000,
    priceMin: 400,
    priceMax: 900,
    noticeDays: 7,
    moderation: 'APPROVED',
    areas: ['Mumbai', 'Pune'],
    cuisines: ['North Indian', 'Mughlai', 'Chinese'],
    eventTypes: ['Wedding', 'Reception', 'Engagement'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Mixed'],
    packages: [
      { name: 'Silver', pricePerPlate: 450, highlights: ['4 starters', 'Main course buffet', 'Dessert counter'] },
      { name: 'Gold', pricePerPlate: 700, highlights: ['6 starters', 'Live counters', 'Premium desserts'] },
    ],
  },
  {
    email: 'golden-leaf@demo.caterconnect.test',
    fullName: 'Nisha Patel (Demo)',
    businessName: 'Golden Leaf Hospitality (Demo)',
    tagline: 'Pure-vegetarian Gujarati and South Indian spreads',
    intro:
      'Family-run vegetarian caterers specialising in Gujarati thalis, South Indian breakfast counters, and Jain-friendly menus for intimate home celebrations.',
    baseCity: 'Pune',
    capacityMin: 50,
    capacityMax: 300,
    priceMin: 250,
    priceMax: 600,
    noticeDays: 3,
    moderation: 'APPROVED',
    areas: ['Pune', 'Mumbai', 'Nashik'],
    cuisines: ['Gujarati', 'North Indian', 'South Indian'],
    eventTypes: ['Birthday Party', 'Housewarming', 'Festival Celebration'],
    mealTypes: ['Vegetarian', 'Jain'],
  },
  {
    email: 'coastal-breeze@demo.caterconnect.test',
    fullName: 'Karthik Rao (Demo)',
    businessName: 'Coastal Breeze Caterers (Demo)',
    tagline: 'Corporate lunches and coastal South Indian favourites',
    intro:
      'Reliable office and offsite catering with boxed meals, coffee breaks, and South Indian coastal menus, used to tight corporate timelines.',
    baseCity: 'Bengaluru',
    capacityMin: 20,
    capacityMax: 200,
    priceMin: 300,
    priceMax: 700,
    noticeDays: 2,
    moderation: 'APPROVED',
    areas: ['Bengaluru', 'Hyderabad'],
    cuisines: ['South Indian', 'Continental'],
    eventTypes: ['Corporate Event', 'Farewell Party', 'Birthday Party'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    packages: [
      { name: 'Working Lunch', pricePerPlate: 320, highlights: ['2 items + rice', 'Beverage', 'Biodegradable packaging'] },
    ],
  },
  {
    email: 'royal-mughlai@demo.caterconnect.test',
    fullName: 'Imran Sheikh (Demo)',
    businessName: 'Royal Mughlai Feast (Demo)',
    tagline: 'Dum-cooked Mughlai banquets for very large weddings',
    intro:
      'Specialists in dum-style biryanis, kebab counters, and Halal menus for 500+ guest weddings, with dedicated brigade and service crews.',
    baseCity: 'Delhi',
    capacityMin: 200,
    capacityMax: 2000,
    priceMin: 700,
    priceMax: 1500,
    noticeDays: null,
    moderation: 'APPROVED',
    areas: ['Delhi'],
    cuisines: ['Mughlai', 'North Indian'],
    eventTypes: ['Wedding', 'Reception'],
    mealTypes: ['Non-Vegetarian', 'Halal', 'Mixed'],
  },
  {
    email: 'urban-platter@demo.caterconnect.test',
    fullName: 'Sana Kulkarni (Demo)',
    businessName: 'Urban Platter Co. (Demo)',
    tagline: 'Continental small plates and patisserie for upscale events',
    intro:
      'A boutique studio plating Continental and Italian small plates, grazing tables, and dessert bars for engagements, anniversaries, and product launches.',
    baseCity: 'Mumbai',
    capacityMin: 30,
    capacityMax: 150,
    priceMin: null,
    priceMax: null,
    noticeDays: 5,
    moderation: 'APPROVED',
    areas: ['Mumbai'],
    cuisines: ['Continental', 'Italian', 'Desserts & Baking'],
    eventTypes: ['Corporate Event', 'Engagement', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Vegan'],
  },
  {
    email: 'annapurna-bhavan@demo.caterconnect.test',
    fullName: 'Vivek Deshmukh (Demo)',
    businessName: 'Annapurna Bhavan (Demo)',
    tagline: 'Satvik mahaprasad for festivals and family functions',
    intro:
      'A traditional satvik kitchen serving festival bhandaras, housewarmings, and baby showers across Vidarbha, with strict Jain and no-onion-garlic options.',
    baseCity: 'Nagpur',
    capacityMin: 40,
    capacityMax: 400,
    priceMin: 200,
    priceMax: 500,
    noticeDays: 2,
    moderation: 'APPROVED',
    areas: ['Nagpur', 'Nashik', 'Mumbai'],
    cuisines: ['South Indian', 'North Indian', 'Gujarati'],
    eventTypes: ['Festival Celebration', 'Birthday Party', 'Housewarming', 'Baby Shower', 'Wedding'],
    mealTypes: ['Vegetarian', 'Jain'],
  },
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
  {
    email: 'deccan-delights@demo.caterconnect.test',
    fullName: 'Farhan Ahmed (Demo)',
    businessName: 'Deccan Delights (Demo)',
    tagline: 'Hyderabadi dum biryanis and kebab counters',
    intro:
      'Large-format Hyderabadi catering with signature dum biryanis, pathar ka gosht, and Halal-certified operations for weddings and corporate galas.',
    baseCity: 'Hyderabad',
    capacityMin: 100,
    capacityMax: 1500,
    priceMin: 350,
    priceMax: 800,
    noticeDays: 7,
    moderation: 'SUSPENDED',
    areas: ['Hyderabad', 'Bengaluru'],
    cuisines: ['Mughlai', 'North Indian', 'Chinese'],
    eventTypes: ['Wedding', 'Reception', 'Corporate Event'],
    mealTypes: ['Non-Vegetarian', 'Halal'],
  },
  {
    email: 'nashik-farm-kitchen@demo.caterconnect.test',
    fullName: 'Meera Joshi (Demo)',
    businessName: 'Nashik Farm Kitchen (Demo)',
    tagline: 'Farm-to-table Maharashtrian-style spreads and live counters',
    intro:
      'A new listing awaiting platform review: vineyard-side catering with seasonal produce, live chaat and counter service, and budget-friendly wedding menus.',
    baseCity: 'Nashik',
    capacityMin: 50,
    capacityMax: 500,
    priceMin: 150,
    priceMax: 450,
    noticeDays: 4,
    moderation: 'PENDING_REVIEW',
    areas: ['Nashik', 'Pune'],
    cuisines: ['North Indian', 'South Indian', 'Live Counters'],
    eventTypes: ['Wedding', 'Housewarming', 'Festival Celebration'],
    mealTypes: ['Vegetarian', 'Mixed'],
  },
];

async function insertUser(
  connection: PoolConnection,
  data: { role: 'CUSTOMER' | 'CATERER' | 'ADMIN'; email: string; passwordHash: string; fullName: string; phone: string | null }
): Promise<number> {
  const [result] = await connection.query<ResultSetHeader>(
    'INSERT INTO users (role, email, password_hash, full_name, phone) VALUES (?, ?, ?, ?, ?)',
    [data.role, data.email, data.passwordHash, data.fullName, data.phone]
  );
  return result.insertId;
}

async function insertJunction(
  connection: PoolConnection,
  table: 'caterer_service_areas' | 'caterer_cuisines' | 'caterer_event_types' | 'caterer_meal_types',
  column: 'city' | 'cuisine' | 'event_type' | 'meal_type',
  catererId: number,
  values: string[]
): Promise<void> {
  if (values.length === 0) return;
  const placeholders = values.map(() => '(?, ?)').join(', ');
  const params = values.flatMap((value) => [catererId, value]);
  await connection.query(`INSERT INTO ${table} (caterer_id, ${column}) VALUES ${placeholders}`, params);
}

async function seed(): Promise<void> {
  if (env.isProduction) {
    console.error('Refusing to seed a production database.');
    process.exitCode = 1;
    return;
  }

  await runMigrations(env.db.database);
  await truncateAllTables(pool);

  const [adminHash, customerHash, catererHash] = await Promise.all([
    hashPassword(DEMO_PASSWORDS.admin),
    hashPassword(DEMO_PASSWORDS.customer),
    hashPassword(DEMO_PASSWORDS.caterer),
  ]);

  await withTransaction(async (connection) => {
    await insertUser(connection, {
      role: 'ADMIN',
      email: 'admin@demo.caterconnect.test',
      passwordHash: adminHash,
      fullName: 'Platform Admin (Demo)',
      phone: null,
    });

    const customerId = await insertUser(connection, {
      role: 'CUSTOMER',
      email: 'customer@demo.caterconnect.test',
      passwordHash: customerHash,
      fullName: 'Riya Sharma (Demo)',
      phone: '+91 98200 00000',
    });
    await connection.query('INSERT INTO customer_profiles (user_id, city) VALUES (?, ?)', [
      customerId,
      'Mumbai',
    ]);

    for (const caterer of CATERERS) {
      const id = await insertUser(connection, {
        role: 'CATERER',
        email: caterer.email,
        passwordHash: catererHash,
        fullName: caterer.fullName,
        phone: null,
      });
      await connection.query(
        `INSERT INTO caterer_profiles
           (user_id, business_name, tagline, intro, base_city, capacity_min, capacity_max,
            price_min_pp, price_max_pp, advance_notice_days, packages, moderation_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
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
      await insertJunction(connection, 'caterer_service_areas', 'city', id, caterer.areas);
      await insertJunction(connection, 'caterer_cuisines', 'cuisine', id, caterer.cuisines);
      await insertJunction(connection, 'caterer_event_types', 'event_type', id, caterer.eventTypes);
      await insertJunction(connection, 'caterer_meal_types', 'meal_type', id, caterer.mealTypes);
    }
  });

  console.log('Seed complete. Development-only demo accounts:');
  console.log(`  ADMIN    admin@demo.caterconnect.test      ${DEMO_PASSWORDS.admin}`);
  console.log(`  CUSTOMER customer@demo.caterconnect.test   ${DEMO_PASSWORDS.customer}`);
  console.log(`  CATERER  ${CATERERS[0].email}  ${DEMO_PASSWORDS.caterer}  (all ${CATERERS.length} caterers)`);
  console.log('These credentials are for development demonstrations only.');
}

seed()
  .then(() => pool.end())
  .catch((error) => {
    console.error('Seed failed:', error);
    return pool.end().then(() => {
      process.exitCode = 1;
    });
  });
