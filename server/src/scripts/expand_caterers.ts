/**
 * expand_caterers.ts — Idempotent caterer expansion script.
 *
 * Adds ~40 new demo caterer accounts to bring the marketplace to 50+ listings.
 * NEVER truncates existing data. Uses INSERT IGNORE on users (email UNIQUE),
 * and skips caterer_profiles that already exist.
 *
 * Usage: npx tsx --env-file=server/.env server/src/scripts/expand_caterers.ts
 */
import type { PoolConnection, ResultSetHeader } from 'mysql2/promise';

import { hashPassword } from '../auth/password.js';
import { env } from '../config/env.js';
import { pool, withTransaction } from '../db/pool.js';

if (env.isProduction) {
  console.error('Refusing to run in production.');
  process.exit(1);
}

interface NewCaterer {
  email: string;
  fullName: string;
  businessName: string;
  tagline: string;
  intro: string;
  baseCity: string;
  capacityMin: number;
  capacityMax: number;
  priceMin: number | null;
  priceMax: number | null;
  noticeDays: number | null;
  areas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
  imagePath: string | null;
}

// Image pool — unique per caterer where possible
const IMAGES = {
  northIndian: '/images/caterers/north-indian.jpg',
  southIndian: '/images/caterers/south-indian.jpg',
  southIndian2: '/images/caterers/south-indian-2.jpg',
  mughlai: '/images/caterers/mughlai.jpg',
  wedding: '/images/caterers/wedding.jpg',
  corporate: '/images/caterers/corporate.jpg',
  maharashtrian: '/images/caterers/maharashtrian.jpg',
  gujarati: '/images/caterers/gujarati.jpg',
  bengali: '/images/caterers/bengali.jpg',
  rajasthani: '/images/caterers/rajasthani.jpg',
  continental: '/images/caterers/continental.jpg',
  punjabiWedding: '/images/caterers/punjabi-wedding.jpg',
};

const NEW_CATERERS: NewCaterer[] = [
  // ── MUMBAI ──────────────────────────────────────────────────────────────────
  {
    email: 'mumbai-mithai@demo.caterconnect.test',
    fullName: 'Priya Kapoor (Demo)',
    businessName: 'Mumbai Mithai House (Demo)',
    tagline: 'Festive sweets and snack counters for every occasion',
    intro: 'Specialising in live mithai stations, chaat bars, and boxed sweet hampers for weddings, pujas, and corporate gifting across Mumbai.',
    baseCity: 'Mumbai',
    capacityMin: 50,
    capacityMax: 1000,
    priceMin: 180,
    priceMax: 420,
    noticeDays: 3,
    areas: ['Mumbai', 'Pune', 'Thane'],
    cuisines: ['North Indian', 'Gujarati', 'Live Counters'],
    eventTypes: ['Wedding', 'Festival Celebration', 'Corporate Event', 'Birthday Party'],
    mealTypes: ['Vegetarian', 'Jain'],
    imagePath: IMAGES.gujarati,
  },
  {
    email: 'bandra-kitchen@demo.caterconnect.test',
    fullName: 'Rohan Nair (Demo)',
    businessName: 'Bandra Kitchen Catering (Demo)',
    tagline: 'Modern Indian-fusion menus for upscale events',
    intro: 'Award-winning chef-driven catering studio blending modern plating with Indian flavours. Known for signature grazing tables and cocktail party menus.',
    baseCity: 'Mumbai',
    capacityMin: 20,
    capacityMax: 200,
    priceMin: 600,
    priceMax: 1800,
    noticeDays: 7,
    areas: ['Mumbai'],
    cuisines: ['Continental', 'North Indian', 'Italian'],
    eventTypes: ['Corporate Event', 'Engagement', 'Anniversary', 'Birthday Party'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Vegan'],
    imagePath: IMAGES.continental,
  },
  {
    email: 'mumbai-dabbawala@demo.caterconnect.test',
    fullName: 'Sunil Pawar (Demo)',
    businessName: 'Mumbai Dabbawala Caterers (Demo)',
    tagline: 'Hot home-style tiffin boxes for corporate teams',
    intro: 'Providing fresh, homemade-style Indian meals delivered in bulk for offices, construction sites, and long-term corporate contracts across Greater Mumbai.',
    baseCity: 'Mumbai',
    capacityMin: 10,
    capacityMax: 500,
    priceMin: 120,
    priceMax: 280,
    noticeDays: 1,
    areas: ['Mumbai', 'Thane', 'Navi Mumbai'],
    cuisines: ['North Indian', 'South Indian'],
    eventTypes: ['Corporate Event'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.northIndian,
  },

  // ── PUNE ────────────────────────────────────────────────────────────────────
  {
    email: 'pune-party-caterers@demo.caterconnect.test',
    fullName: 'Kavita Deshpande (Demo)',
    businessName: 'Pune Party Caterers (Demo)',
    tagline: 'Full-service event catering from birthday to wedding',
    intro: 'Pune-based full-setup caterers handling crockery, service staff, live counters, and multi-cuisine menus for 30 to 800 guests.',
    baseCity: 'Pune',
    capacityMin: 30,
    capacityMax: 800,
    priceMin: 280,
    priceMax: 700,
    noticeDays: 3,
    areas: ['Pune', 'Mumbai', 'Nashik'],
    cuisines: ['North Indian', 'South Indian', 'Chinese', 'Continental'],
    eventTypes: ['Wedding', 'Birthday Party', 'Corporate Event', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Mixed'],
    imagePath: IMAGES.maharashtrian,
  },
  {
    email: 'veggie-delight-pune@demo.caterconnect.test',
    fullName: 'Santosh Kulkarni (Demo)',
    businessName: 'Veggie Delight Pune (Demo)',
    tagline: 'Pure-veg and Jain menus with traditional Maharashtrian warmth',
    intro: 'Specialist in Jain menus, satvik cooking, and no-onion-garlic preparations for religious functions, housewarmings, and temple events.',
    baseCity: 'Pune',
    capacityMin: 25,
    capacityMax: 350,
    priceMin: 200,
    priceMax: 450,
    noticeDays: 2,
    areas: ['Pune', 'Nashik'],
    cuisines: ['Gujarati', 'North Indian', 'South Indian'],
    eventTypes: ['Housewarming', 'Festival Celebration', 'Baby Shower', 'Birthday Party'],
    mealTypes: ['Vegetarian', 'Jain'],
    imagePath: IMAGES.gujarati,
  },

  // ── DELHI / NCR ──────────────────────────────────────────────────────────────
  {
    email: 'connaught-catering@demo.caterconnect.test',
    fullName: 'Vikas Chopra (Demo)',
    businessName: 'Connaught Catering Co. (Demo)',
    tagline: 'Premium Delhi-style banquets for discerning hosts',
    intro: 'Established Delhi caterers offering curated multi-course banquets, live pasta stations, kebab counters, and professional butler service for weddings and galas.',
    baseCity: 'Delhi',
    capacityMin: 100,
    capacityMax: 2000,
    priceMin: 500,
    priceMax: 1200,
    noticeDays: 5,
    areas: ['Delhi', 'Gurgaon', 'Noida'],
    cuisines: ['North Indian', 'Mughlai', 'Continental'],
    eventTypes: ['Wedding', 'Reception', 'Corporate Event', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Halal', 'Mixed'],
    imagePath: IMAGES.punjabiWedding,
  },
  {
    email: 'delhi-street-food@demo.caterconnect.test',
    fullName: 'Ravi Sharma (Demo)',
    businessName: 'Delhi Street Bites Catering (Demo)',
    tagline: 'Live chaat, pani puri and tikkis for fun events',
    intro: 'Bringing the energy of Old Delhi street food to your event \u2014 live chaat counters, pani puri stations, aloo tikki, chole bhature, and kulfi bars for parties and fairs.',
    baseCity: 'Delhi',
    capacityMin: 50,
    capacityMax: 1500,
    priceMin: 150,
    priceMax: 350,
    noticeDays: 2,
    areas: ['Delhi', 'Gurgaon', 'Noida', 'Faridabad'],
    cuisines: ['North Indian', 'Live Counters'],
    eventTypes: ['Birthday Party', 'Festival Celebration', 'Corporate Event', 'Wedding'],
    mealTypes: ['Vegetarian'],
    imagePath: IMAGES.northIndian,
  },
  {
    email: 'gurgaon-corporate-kitchen@demo.caterconnect.test',
    fullName: 'Anjali Singh (Demo)',
    businessName: 'Gurgaon Corporate Kitchen (Demo)',
    tagline: 'Reliable office catering for tech parks and enterprises',
    intro: 'Dedicated B2B caterer for corporate campuses, board meetings, and product launches. Offers pantry stocking, working lunch boxes, and gourmet conference catering.',
    baseCity: 'Delhi',
    capacityMin: 10,
    capacityMax: 1000,
    priceMin: 180,
    priceMax: 450,
    noticeDays: 1,
    areas: ['Delhi', 'Gurgaon', 'Noida'],
    cuisines: ['North Indian', 'Continental', 'South Indian'],
    eventTypes: ['Corporate Event'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.corporate,
  },

  // ── BENGALURU ───────────────────────────────────────────────────────────────
  {
    email: 'namma-kitchen@demo.caterconnect.test',
    fullName: 'Ranjith Gowda (Demo)',
    businessName: 'Namma Kitchen Catering (Demo)',
    tagline: 'Authentic Karnataka and Tamil feasts for every celebration',
    intro: 'Karnataka-rooted caterers offering authentic Udupi-style vegetarian meals, Coorgi non-veg spreads, and sadhya-style banana-leaf lunches for all occasions.',
    baseCity: 'Bengaluru',
    capacityMin: 15,
    capacityMax: 400,
    priceMin: 220,
    priceMax: 550,
    noticeDays: 2,
    areas: ['Bengaluru', 'Mysuru'],
    cuisines: ['South Indian'],
    eventTypes: ['Wedding', 'Birthday Party', 'Housewarming', 'Festival Celebration'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.southIndian2,
  },
  {
    email: 'silicon-bites@demo.caterconnect.test',
    fullName: 'Preethi Reddy (Demo)',
    businessName: 'Silicon Bites Catering (Demo)',
    tagline: 'Healthy, diverse catering for Bengaluru\u2019s tech workforce',
    intro: 'Multi-cuisine caterer trusted by 50+ Bengaluru startups for daily cafeteria, quarterly offsites, and team celebrations. Healthy options, dietary labels, and punctual delivery.',
    baseCity: 'Bengaluru',
    capacityMin: 20,
    capacityMax: 800,
    priceMin: 200,
    priceMax: 480,
    noticeDays: 1,
    areas: ['Bengaluru'],
    cuisines: ['South Indian', 'North Indian', 'Continental', 'Chinese'],
    eventTypes: ['Corporate Event'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Vegan'],
    imagePath: IMAGES.corporate,
  },
  {
    email: 'garden-city-feasts@demo.caterconnect.test',
    fullName: 'Arun Krishnamurthy (Demo)',
    businessName: 'Garden City Feasts (Demo)',
    tagline: 'Weddings and social events with a Bangalore touch',
    intro: 'Full-service social event caterer popular for Brahmin weddings, grihapravesham, birthday brunches, and office farewells across Bangalore and Mysore.',
    baseCity: 'Bengaluru',
    capacityMin: 25,
    capacityMax: 600,
    priceMin: 250,
    priceMax: 650,
    noticeDays: 3,
    areas: ['Bengaluru', 'Mysuru', 'Mangaluru'],
    cuisines: ['South Indian', 'North Indian'],
    eventTypes: ['Wedding', 'Housewarming', 'Birthday Party', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.southIndian,
  },

  // ── HYDERABAD ────────────────────────────────────────────────────────────────
  {
    email: 'charminar-caterers@demo.caterconnect.test',
    fullName: 'Mohammad Irfan (Demo)',
    businessName: 'Charminar Grand Caterers (Demo)',
    tagline: 'Authentic Hyderabadi cuisine for every celebration',
    intro: 'Multi-generational Hyderabadi catering house known for Kachchi dum biryani, Haleem, mutton marag, and qubani ka meetha dessert served at traditional gatherings.',
    baseCity: 'Hyderabad',
    capacityMin: 50,
    capacityMax: 1200,
    priceMin: 320,
    priceMax: 780,
    noticeDays: 3,
    areas: ['Hyderabad', 'Secunderabad', 'Bengaluru'],
    cuisines: ['Mughlai', 'South Indian', 'North Indian'],
    eventTypes: ['Wedding', 'Reception', 'Festival Celebration', 'Birthday Party'],
    mealTypes: ['Halal', 'Non-Vegetarian', 'Vegetarian'],
    imagePath: IMAGES.mughlai,
  },
  {
    email: 'techcity-catering-hyd@demo.caterconnect.test',
    fullName: 'Lakshmi Narayana (Demo)',
    businessName: 'TechCity Caterers Hyderabad (Demo)',
    tagline: 'Corporate and event catering for HITEC City clients',
    intro: 'Preferred catering partner for HITEC City corporate campuses. Offers hygienic bulk meals, working lunch boxes, and themed team-outing packages.',
    baseCity: 'Hyderabad',
    capacityMin: 30,
    capacityMax: 1000,
    priceMin: 190,
    priceMax: 420,
    noticeDays: 1,
    areas: ['Hyderabad', 'Secunderabad'],
    cuisines: ['South Indian', 'North Indian', 'Continental'],
    eventTypes: ['Corporate Event'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.corporate,
  },
  {
    email: 'golconda-feasts@demo.caterconnect.test',
    fullName: 'Surekha Rao (Demo)',
    businessName: 'Golconda Feasts (Demo)',
    tagline: 'Royal Telugu wedding feasts with modern execution',
    intro: 'South Indian wedding specialist with expertise in Telugu Brahmin menus, Andhra-style non-veg spreads, and sadhya-style feasts for large gatherings.',
    baseCity: 'Hyderabad',
    capacityMin: 100,
    capacityMax: 2000,
    priceMin: 250,
    priceMax: 600,
    noticeDays: 5,
    areas: ['Hyderabad', 'Vijayawada', 'Visakhapatnam'],
    cuisines: ['South Indian', 'Mughlai'],
    eventTypes: ['Wedding', 'Reception', 'Baby Shower'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Halal'],
    imagePath: IMAGES.southIndian2,
  },

  // ── CHENNAI ──────────────────────────────────────────────────────────────────
  {
    email: 'madras-kitchen@demo.caterconnect.test',
    fullName: 'Subramaniam Pillai (Demo)',
    businessName: 'Madras Kitchen Caterers (Demo)',
    tagline: 'Tamil Brahmin and Chettinad feasts across Chennai',
    intro: 'Highly rated for sadhya-style banana leaf meals, Chettinad non-veg specialities, Pongal festival catering, and corporate lunch boxes across Chennai.',
    baseCity: 'Chennai',
    capacityMin: 20,
    capacityMax: 500,
    priceMin: 200,
    priceMax: 520,
    noticeDays: 2,
    areas: ['Chennai'],
    cuisines: ['South Indian'],
    eventTypes: ['Wedding', 'Festival Celebration', 'Birthday Party', 'Housewarming'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.southIndian,
  },
  {
    email: 'ecr-catering-chennai@demo.caterconnect.test',
    fullName: 'Meenakshi Rajan (Demo)',
    businessName: 'ECR Catering & Events (Demo)',
    tagline: 'Beach-side and resort event catering specialists',
    intro: 'Chennai\u2019s go-to caterer for ECR resort events, poolside parties, rooftop sundowners, and intimate destination weddings with live seafood counters.',
    baseCity: 'Chennai',
    capacityMin: 15,
    capacityMax: 300,
    priceMin: 350,
    priceMax: 900,
    noticeDays: 5,
    areas: ['Chennai', 'Puducherry'],
    cuisines: ['South Indian', 'Continental', 'Live Counters'],
    eventTypes: ['Wedding', 'Anniversary', 'Birthday Party', 'Corporate Event'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Vegan'],
    imagePath: IMAGES.continental,
  },

  // ── KOLKATA ──────────────────────────────────────────────────────────────────
  {
    email: 'bengali-babu-caterers@demo.caterconnect.test',
    fullName: 'Debashish Ghosh (Demo)',
    businessName: 'Bengali Babu Caterers (Demo)',
    tagline: 'Authentic Bengali feasts for weddings and pujas',
    intro: 'Kolkata\u2019s beloved caterers for annaprasan, durga puja bhog, bibaher bhojon wedding feasts, and birthday parties with traditional kosha mangsho and mishti spreads.',
    baseCity: 'Kolkata',
    capacityMin: 30,
    capacityMax: 600,
    priceMin: 220,
    priceMax: 580,
    noticeDays: 3,
    areas: ['Kolkata', 'Howrah', 'Durgapur'],
    cuisines: ['North Indian', 'South Indian'],
    eventTypes: ['Wedding', 'Festival Celebration', 'Birthday Party', 'Baby Shower'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.bengali,
  },
  {
    email: 'parkstreet-catering@demo.caterconnect.test',
    fullName: 'Tanushree Bose (Demo)',
    businessName: 'Park Street Catering Co. (Demo)',
    tagline: 'Continental and Indian fusion for Kolkata\u2019s elite events',
    intro: 'High-end Kolkata caterer for corporate galas, school proms, club events, and wedding cocktail evenings with live pasta, sushi counters, and Bengali sweets.',
    baseCity: 'Kolkata',
    capacityMin: 25,
    capacityMax: 400,
    priceMin: 500,
    priceMax: 1400,
    noticeDays: 7,
    areas: ['Kolkata'],
    cuisines: ['Continental', 'North Indian'],
    eventTypes: ['Corporate Event', 'Anniversary', 'Birthday Party', 'Engagement'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Vegan'],
    imagePath: IMAGES.continental,
  },

  // ── AHMEDABAD ────────────────────────────────────────────────────────────────
  {
    email: 'gujarat-vaibhav@demo.caterconnect.test',
    fullName: 'Hitesh Shah (Demo)',
    businessName: 'Gujarat Vaibhav Caterers (Demo)',
    tagline: 'Traditional Gujarati thalis and Jain menus for all occasions',
    intro: 'Ahmedabad\u2019s leading pure-veg caterer specialising in Gujarati thali spreads, Jain no-root menus, and sweets for navratri, weddings, and business events.',
    baseCity: 'Ahmedabad',
    capacityMin: 50,
    capacityMax: 1500,
    priceMin: 180,
    priceMax: 480,
    noticeDays: 2,
    areas: ['Ahmedabad', 'Surat', 'Vadodara'],
    cuisines: ['Gujarati', 'North Indian'],
    eventTypes: ['Wedding', 'Festival Celebration', 'Birthday Party', 'Housewarming'],
    mealTypes: ['Vegetarian', 'Jain'],
    imagePath: IMAGES.gujarati,
  },
  {
    email: 'surat-swad@demo.caterconnect.test',
    fullName: 'Bhavesh Patel (Demo)',
    businessName: 'Surat Swad Caterers (Demo)',
    tagline: 'Famous Surti flavours \u2014 gathiyas, undhiyu and locho',
    intro: 'Bringing Surat\u2019s legendary food culture to events \u2014 live undhiyu counters, ponk vada stalls, and full Gujarati wedding feasts across South Gujarat.',
    baseCity: 'Ahmedabad',
    capacityMin: 40,
    capacityMax: 800,
    priceMin: 160,
    priceMax: 420,
    noticeDays: 3,
    areas: ['Ahmedabad', 'Surat', 'Vadodara', 'Bharuch'],
    cuisines: ['Gujarati'],
    eventTypes: ['Wedding', 'Birthday Party', 'Festival Celebration'],
    mealTypes: ['Vegetarian', 'Jain'],
    imagePath: IMAGES.gujarati,
  },

  // ── JAIPUR ───────────────────────────────────────────────────────────────────
  {
    email: 'rajputana-caterers@demo.caterconnect.test',
    fullName: 'Mahendra Singh Rathore (Demo)',
    businessName: 'Rajputana Caterers (Demo)',
    tagline: 'Royal Rajasthani feasts for palatial events',
    intro: 'Heritage catering service in Jaipur offering dal baati churma, laal maas, gatte ki sabzi, and ker sangri for destination weddings, heritage hotels, and festivals.',
    baseCity: 'Jaipur',
    capacityMin: 50,
    capacityMax: 1000,
    priceMin: 350,
    priceMax: 950,
    noticeDays: 5,
    areas: ['Jaipur', 'Udaipur', 'Jodhpur'],
    cuisines: ['North Indian'],
    eventTypes: ['Wedding', 'Festival Celebration', 'Corporate Event'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Mixed'],
    imagePath: IMAGES.rajasthani,
  },
  {
    email: 'pink-city-parties@demo.caterconnect.test',
    fullName: 'Pushpa Agarwal (Demo)',
    businessName: 'Pink City Party Caterers (Demo)',
    tagline: 'Birthday, sangeet and mehndi catering for Jaipur families',
    intro: 'Popular with Jaipur families for colourful sangeet nights, haldi ceremonies, birthday parties, and kitty parties with live kebab counters and chaat stations.',
    baseCity: 'Jaipur',
    capacityMin: 20,
    capacityMax: 400,
    priceMin: 220,
    priceMax: 560,
    noticeDays: 2,
    areas: ['Jaipur', 'Ajmer'],
    cuisines: ['North Indian', 'Live Counters'],
    eventTypes: ['Wedding', 'Birthday Party', 'Festival Celebration', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.rajasthani,
  },

  // ── NAGPUR ───────────────────────────────────────────────────────────────────
  {
    email: 'vidarbha-catering@demo.caterconnect.test',
    fullName: 'Prakash Nandurkar (Demo)',
    businessName: 'Vidarbha Catering Services (Demo)',
    tagline: 'Authentic Vidarbha cuisine for Orange City celebrations',
    intro: 'Nagpur-based caterers with deep expertise in Vidarbha saoji mutton, tarri poha, and satvik bhoj for weddings and temple functions across the region.',
    baseCity: 'Nagpur',
    capacityMin: 25,
    capacityMax: 600,
    priceMin: 180,
    priceMax: 480,
    noticeDays: 2,
    areas: ['Nagpur', 'Wardha', 'Amravati'],
    cuisines: ['North Indian', 'South Indian'],
    eventTypes: ['Wedding', 'Birthday Party', 'Festival Celebration', 'Housewarming'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.maharashtrian,
  },

  // ── NASHIK ───────────────────────────────────────────────────────────────────
  {
    email: 'vineyard-eats@demo.caterconnect.test',
    fullName: 'Sandesh Bagul (Demo)',
    businessName: 'Vineyard Eats Catering (Demo)',
    tagline: 'Wine-country catering for destination events near Nashik',
    intro: 'Nashik\u2019s destination catering specialists offering vineyard luncheons, farm-to-table menus, and outdoor event catering for corporate retreats and intimate weddings.',
    baseCity: 'Nashik',
    capacityMin: 15,
    capacityMax: 250,
    priceMin: 350,
    priceMax: 900,
    noticeDays: 5,
    areas: ['Nashik', 'Pune'],
    cuisines: ['Continental', 'North Indian', 'Live Counters'],
    eventTypes: ['Corporate Event', 'Wedding', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Vegan'],
    imagePath: IMAGES.continental,
  },

  // ── MYSURU ───────────────────────────────────────────────────────────────────
  {
    email: 'mysore-palace-caterers@demo.caterconnect.test',
    fullName: 'Girish Krishnaswamy (Demo)',
    businessName: 'Mysore Palace Caterers (Demo)',
    tagline: 'Royal Mysore style feasts for weddings and festivals',
    intro: 'Mysuru heritage caterers offering traditional Mysore sadhya, obbattu, payasa, and Mysore pak desserts for large Brahmin weddings and Dasara celebrations.',
    baseCity: 'Mysuru',
    capacityMin: 50,
    capacityMax: 800,
    priceMin: 220,
    priceMax: 580,
    noticeDays: 4,
    areas: ['Mysuru', 'Bengaluru', 'Mangaluru'],
    cuisines: ['South Indian'],
    eventTypes: ['Wedding', 'Festival Celebration', 'Birthday Party'],
    mealTypes: ['Vegetarian'],
    imagePath: IMAGES.southIndian2,
  },

  // ── MANGALURU ────────────────────────────────────────────────────────────────
  {
    email: 'coastal-konkani@demo.caterconnect.test',
    fullName: 'Anita Shenoy (Demo)',
    businessName: 'Coastal Konkani Catering (Demo)',
    tagline: 'Fresh seafood and Mangalorean cuisines for coastal celebrations',
    intro: 'Specialist in Mangalorean seafood feasts \u2014 neer dosa, kane rawa fry, crab masala, Malabar biryani, and coconut-based curries for weddings and festivals.',
    baseCity: 'Mangaluru',
    capacityMin: 20,
    capacityMax: 350,
    priceMin: 280,
    priceMax: 720,
    noticeDays: 3,
    areas: ['Mangaluru', 'Udupi', 'Bengaluru'],
    cuisines: ['South Indian', 'Live Counters'],
    eventTypes: ['Wedding', 'Birthday Party', 'Festival Celebration', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.southIndian,
  },

  // ── NOIDA / NCR ──────────────────────────────────────────────────────────────
  {
    email: 'sector-18-catering@demo.caterconnect.test',
    fullName: 'Kapil Verma (Demo)',
    businessName: 'Sector 18 Catering Co. (Demo)',
    tagline: 'Modern NCR catering for offices and social events',
    intro: 'Noida and Greater Noida caterer serving IT parks, residential societies, and wedding lawns. Known for consistent quality, timely delivery, and competitive pricing.',
    baseCity: 'Delhi',
    capacityMin: 20,
    capacityMax: 1000,
    priceMin: 200,
    priceMax: 550,
    noticeDays: 2,
    areas: ['Delhi', 'Noida', 'Gurgaon'],
    cuisines: ['North Indian', 'Chinese', 'Continental'],
    eventTypes: ['Corporate Event', 'Birthday Party', 'Wedding', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian'],
    imagePath: IMAGES.northIndian,
  },

  // ── THANE ────────────────────────────────────────────────────────────────────
  {
    email: 'thane-celebrations@demo.caterconnect.test',
    fullName: 'Nilesh More (Demo)',
    businessName: 'Thane Celebrations Catering (Demo)',
    tagline: 'Complete event catering for Thane and Kalyan families',
    intro: 'Thane-based all-occasion caterers covering everything from small birthday parties to large wedding receptions. Known for affordable complete packages with crockery included.',
    baseCity: 'Mumbai',
    capacityMin: 20,
    capacityMax: 500,
    priceMin: 220,
    priceMax: 580,
    noticeDays: 2,
    areas: ['Mumbai', 'Thane', 'Navi Mumbai'],
    cuisines: ['North Indian', 'South Indian', 'Gujarati'],
    eventTypes: ['Wedding', 'Birthday Party', 'Anniversary', 'Housewarming'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Mixed'],
    imagePath: IMAGES.maharashtrian,
  },

  // ── SMALLER CAPACITIES / SPECIALTY ──────────────────────────────────────────
  {
    email: 'micro-events-mumbai@demo.caterconnect.test',
    fullName: 'Sameera Iyer (Demo)',
    businessName: 'Micro Events Catering (Demo)',
    tagline: 'Intimate gatherings of 10\u201340 done beautifully',
    intro: 'Boutique caterer for small dinner parties, proposal setups, intimate anniversaries, and baby showers. Personalized menus, impeccable presentation, and no minimum quantity compromise.',
    baseCity: 'Mumbai',
    capacityMin: 8,
    capacityMax: 40,
    priceMin: 800,
    priceMax: 2200,
    noticeDays: 5,
    areas: ['Mumbai'],
    cuisines: ['Continental', 'North Indian', 'Italian'],
    eventTypes: ['Anniversary', 'Birthday Party', 'Engagement'],
    mealTypes: ['Vegetarian', 'Non-Vegetarian', 'Vegan'],
    imagePath: IMAGES.continental,
  },
  {
    email: 'farm-fresh-pune@demo.caterconnect.test',
    fullName: 'Vishal Tambe (Demo)',
    businessName: 'Farm Fresh Organic Catering (Demo)',
    tagline: 'Organic, pesticide-free meals for conscious celebrations',
    intro: 'Pune\u2019s first certified organic caterer. All produce sourced from verified organic farms near Pune. Ideal for health-conscious corporate events, yoga retreats, and wellness events.',
    baseCity: 'Pune',
    capacityMin: 10,
    capacityMax: 150,
    priceMin: 450,
    priceMax: 1100,
    noticeDays: 4,
    areas: ['Pune', 'Mumbai'],
    cuisines: ['North Indian', 'South Indian', 'Continental'],
    eventTypes: ['Corporate Event', 'Birthday Party', 'Anniversary'],
    mealTypes: ['Vegetarian', 'Vegan', 'Jain'],
    imagePath: IMAGES.gujarati,
  },
  {
    email: 'bbq-nation-caterers@demo.caterconnect.test',
    fullName: 'Amitabh Kashyap (Demo)',
    businessName: 'BBQ Nation Outdoor Catering (Demo)',
    tagline: 'Live grills and outdoor BBQ for parties and picnics',
    intro: 'Live outdoor barbecue catering for garden parties, rooftop events, college fests, and picnics. Chicken tikka, seekh kebabs, grilled fish, paneer tikka \u2014 cooked fresh at your venue.',
    baseCity: 'Bengaluru',
    capacityMin: 20,
    capacityMax: 300,
    priceMin: 350,
    priceMax: 800,
    noticeDays: 2,
    areas: ['Bengaluru', 'Mysuru'],
    cuisines: ['North Indian', 'Live Counters'],
    eventTypes: ['Birthday Party', 'Corporate Event', 'Anniversary'],
    mealTypes: ['Non-Vegetarian', 'Mixed'],
    imagePath: IMAGES.punjabiWedding,
  },
  {
    email: 'keto-cloud-kitchen@demo.caterconnect.test',
    fullName: 'Aarti Menon (Demo)',
    businessName: 'Keto Cloud Kitchen Catering (Demo)',
    tagline: 'Low-carb, keto, and diabetic-friendly event catering',
    intro: 'India\u2019s first keto-certified event catering service. Fully compliant menus for corporate wellness events, health retreats, and diabetic-friendly family gatherings.',
    baseCity: 'Mumbai',
    capacityMin: 10,
    capacityMax: 100,
    priceMin: 600,
    priceMax: 1500,
    noticeDays: 5,
    areas: ['Mumbai', 'Pune'],
    cuisines: ['Continental', 'North Indian'],
    eventTypes: ['Corporate Event', 'Birthday Party'],
    mealTypes: ['Non-Vegetarian', 'Vegetarian', 'Vegan'],
    imagePath: IMAGES.corporate,
  },
  {
    email: 'wedding-dessert-bar@demo.caterconnect.test',
    fullName: 'Nandini Sharma (Demo)',
    businessName: 'The Wedding Dessert Bar (Demo)',
    tagline: 'Premium dessert stations and mithai for weddings',
    intro: 'Specialist dessert caterer offering live gulab jamun counters, Belgian chocolate fountains, kulfi bars, and curated Indian-Western dessert stations for weddings and receptions.',
    baseCity: 'Delhi',
    capacityMin: 50,
    capacityMax: 2000,
    priceMin: 120,
    priceMax: 350,
    noticeDays: 3,
    areas: ['Delhi', 'Gurgaon', 'Noida', 'Jaipur'],
    cuisines: ['North Indian', 'Continental'],
    eventTypes: ['Wedding', 'Reception', 'Engagement', 'Birthday Party'],
    mealTypes: ['Vegetarian', 'Jain'],
    imagePath: IMAGES.wedding,
  },
];

async function insertJunctions(
  connection: PoolConnection,
  table: string,
  column: string,
  catererId: number,
  values: string[]
): Promise<void> {
  if (values.length === 0) return;
  const placeholders = values.map(() => '(?, ?)').join(', ');
  const params = values.flatMap((v) => [catererId, v]);
  await connection.query(
    `INSERT IGNORE INTO ${table} (caterer_id, ${column}) VALUES ${placeholders}`,
    params
  );
}

async function run(): Promise<void> {
  const catererHash = await hashPassword('Caterer@1234');
  let added = 0;
  let skipped = 0;

  for (const c of NEW_CATERERS) {
    await withTransaction(async (conn) => {
      // 1. Upsert user (email is UNIQUE — INSERT IGNORE skips if already exists)
      const [userResult] = await conn.query<ResultSetHeader>(
        `INSERT IGNORE INTO users (role, email, password_hash, full_name, phone)
         VALUES ('CATERER', ?, ?, ?, NULL)`,
        [c.email, catererHash, c.fullName]
      );

      let userId: number;
      if (userResult.insertId > 0) {
        userId = userResult.insertId;
      } else {
        // User exists — get their id
        const [rows] = await conn.query<Array<{ id: number } & import('mysql2').RowDataPacket>>(
          'SELECT id FROM users WHERE email = ? LIMIT 1',
          [c.email]
        );
        if (!rows[0]) { skipped++; return; }
        userId = rows[0].id;
      }

      // 2. Insert caterer_profile only if not already there
      const [profileCheck] = await conn.query<import('mysql2').RowDataPacket[]>(
        'SELECT user_id FROM caterer_profiles WHERE user_id = ? LIMIT 1',
        [userId]
      );
      if ((profileCheck as unknown[]).length > 0) {
        skipped++;
        return;
      }

      await conn.query(
        `INSERT INTO caterer_profiles
           (user_id, business_name, tagline, intro, base_city, capacity_min, capacity_max,
            price_min_pp, price_max_pp, advance_notice_days, moderation_status, image_path)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'APPROVED', ?)`,
        [
          userId, c.businessName, c.tagline, c.intro, c.baseCity,
          c.capacityMin, c.capacityMax, c.priceMin, c.priceMax, c.noticeDays, c.imagePath,
        ]
      );

      await insertJunctions(conn, 'caterer_service_areas', 'city', userId, c.areas);
      await insertJunctions(conn, 'caterer_cuisines', 'cuisine', userId, c.cuisines);
      await insertJunctions(conn, 'caterer_event_types', 'event_type', userId, c.eventTypes);
      await insertJunctions(conn, 'caterer_meal_types', 'meal_type', userId, c.mealTypes);

      console.log(`  ✓ ${c.businessName} [user_id=${userId}]`);
      added++;
    });
  }

  // Count totals
  const [countRows] = await pool.query<import('mysql2').RowDataPacket[]>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN moderation_status='APPROVED' THEN 1 ELSE 0 END) AS approved
       FROM caterer_profiles`
  );
  const totals = countRows[0] as { total: number; approved: number };

  console.log(`\nDone. Added: ${added}, Skipped (existing): ${skipped}`);
  console.log(`Total caterer profiles in DB: ${totals.total} (${totals.approved} APPROVED)`);
  await pool.end();
}

run().catch((err) => {
  console.error('Failed:', err);
  process.exit(1);
});
