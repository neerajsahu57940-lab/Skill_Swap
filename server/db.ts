import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import path from "path";

const defaultDbPath = process.env.VERCEL
  ? "/tmp/skillswap.db"
  : path.resolve(process.cwd(), "skillswap.db");

const DB_FILE = process.env.DB_PATH || defaultDbPath;

const dbDir = path.dirname(DB_FILE);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db = new DatabaseSync(DB_FILE);

db.exec("PRAGMA foreign_keys = ON;");
if (!process.env.VERCEL) {
  db.exec("PRAGMA journal_mode = WAL;");
}
db.exec("PRAGMA busy_timeout = 5000;");

export function initSchema(): void {
  const existingTxTable = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'transactions'")
    .get() as { sql?: string } | undefined;

  const existingUsersTable = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get() as { sql?: string } | undefined;

  const existingCollegesTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'colleges'")
    .get() as { name?: string } | undefined;

  let hasLegacyCollege = false;
  if (existingCollegesTable?.name) {
    const legacyRow = db
      .prepare("SELECT id FROM colleges WHERE id IN ('col_nitb', 'col_ext_dtu') LIMIT 1")
      .get();
    if (legacyRow) hasLegacyCollege = true;
  }

  const needsResetForUpgrade =
    hasLegacyCollege ||
    (existingTxTable?.sql && !existingTxTable.sql.includes("Signup Bonus")) ||
    (existingUsersTable?.sql && !existingUsersTable.sql.includes("verified_admission_year")) ||
    (existingUsersTable?.sql && !existingUsersTable.sql.includes("experience_level")) ||
    (existingUsersTable?.sql && !existingUsersTable.sql.includes("is_demo"));

  if (needsResetForUpgrade) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      DROP TABLE IF EXISTS verification_requests;
      DROP TABLE IF EXISTS notifications;
      DROP TABLE IF EXISTS reviews;
      DROP TABLE IF EXISTS transactions;
      DROP TABLE IF EXISTS bookings;
      DROP TABLE IF EXISTS availability_slots;
      DROP TABLE IF EXISTS skill_offers;
      DROP TABLE IF EXISTS user_interests;
      DROP TABLE IF EXISTS wallets;
      DROP TABLE IF EXISTS users;
      DROP TABLE IF EXISTS colleges;
      PRAGMA foreign_keys = ON;
    `);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS colleges (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      university_name TEXT NOT NULL,
      email_domain TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      avatar TEXT NOT NULL,
      title TEXT NOT NULL,
      location TEXT NOT NULL,
      bio TEXT NOT NULL,
      college_id TEXT NOT NULL,
      college_name TEXT NOT NULL,
      university_name TEXT NOT NULL,
      course TEXT NOT NULL,
      department TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      admission_year INTEGER NOT NULL,
      batch TEXT NOT NULL,
      graduation_year INTEGER NOT NULL,
      student_id TEXT NOT NULL,
      college_email TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK(verification_status IN ('verified', 'pending', 'unverified')),
      verification_method TEXT NOT NULL DEFAULT 'none' CHECK(verification_method IN ('college_email', 'admin_approved', 'none')),
      verified_admission_year INTEGER,
      verified_graduation_year INTEGER,
      is_mentor_registered INTEGER NOT NULL DEFAULT 0 CHECK(is_mentor_registered IN (0, 1)),
      experience_level TEXT NOT NULL DEFAULT 'Intermediate' CHECK(experience_level IN ('Beginner', 'Intermediate', 'Advanced')),
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0, 1)),
      email_verification_code TEXT,
      skills_known TEXT NOT NULL DEFAULT '[]',
      skills_interested TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verification_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      college_name TEXT NOT NULL,
      university_name TEXT NOT NULL,
      course TEXT NOT NULL,
      department TEXT NOT NULL,
      admission_year INTEGER NOT NULL,
      graduation_year INTEGER NOT NULL,
      student_id TEXT NOT NULL,
      college_email TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS wallets (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      initial_credits INTEGER NOT NULL DEFAULT 10 CHECK(initial_credits = 10),
      balance INTEGER NOT NULL DEFAULT 10 CHECK(balance >= 0),
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skill_offers (
      id TEXT PRIMARY KEY,
      mentor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      level TEXT NOT NULL CHECK(level IN ('Beginner', 'Intermediate', 'Advanced')),
      duration INTEGER NOT NULL CHECK(duration IN (30, 60)),
      credit_cost INTEGER NOT NULL CHECK(credit_cost BETWEEN 1 AND 5),
      avg_rating REAL NOT NULL DEFAULT 0,
      review_count INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0, 1)),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS availability_slots (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL REFERENCES skill_offers(id) ON DELETE CASCADE,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      is_booked INTEGER NOT NULL DEFAULT 0 CHECK(is_booked IN (0, 1)),
      UNIQUE(offer_id, start_time)
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL REFERENCES skill_offers(id) ON DELETE CASCADE,
      slot_id TEXT NOT NULL REFERENCES availability_slots(id) ON DELETE CASCADE,
      learner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK(status IN ('Booked', 'Completed', 'Cancelled')),
      credit_cost INTEGER NOT NULL CHECK(credit_cost BETWEEN 1 AND 5),
      refund_amount INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT,
      cancelled_at TEXT,
      CHECK(learner_id != mentor_id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_active_slot
      ON bookings(slot_id)
      WHERE status = 'Booked';

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
      type TEXT NOT NULL CHECK(type IN ('Signup Bonus', 'Booking Deduction', 'Refund', 'Mentor Earning')),
      amount INTEGER NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL,
      CHECK(type != 'Signup Bonus' OR amount = 10),
      UNIQUE(booking_id, user_id, type)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_signup_bonus
      ON transactions(user_id)
      WHERE type = 'Signup Bonus';

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
      offer_id TEXT NOT NULL REFERENCES skill_offers(id) ON DELETE CASCADE,
      learner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0, 1)),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      related_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0, 1)),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_interests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      interest_type TEXT NOT NULL CHECK(interest_type IN ('known', 'interested', 'topic')),
      UNIQUE(user_id, category, interest_type)
    );
  `);
}

export function runInTransaction<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result = fn();
    db.exec("COMMIT;");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK;");
    } catch {
      // Ignore rollback errors if transaction wasn't active
    }
    throw err;
  }
}
