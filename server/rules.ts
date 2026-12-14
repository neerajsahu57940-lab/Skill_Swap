import crypto from "crypto";
import { db, runInTransaction } from "./db.ts";
import {
  ACADEMIC_YEARS,
  COLLEGE_COURSES,
  COLLEGE_DEPARTMENTS,
  INITIAL_MEMBER_CREDITS,
  MAX_ACTIVE_BOOKINGS,
  PRIMARY_COLLEGE,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
} from "../src/config/constants.ts";
import type {
  AvailabilitySlot,
  BookingRecord,
  BootstrapPayload,
  LeaderboardEntry,
  LedgerTransaction,
  NotificationItem,
  RecommendationItem,
  ReviewItem,
  SeniorityRelation,
  SkillLevel,
  SkillOffer,
  UserProfile,
  VerificationMethod,
  VerificationRequestItem,
  VerificationStatus,
  WalletSummary,
} from "../src/types/skillswap.ts";

export class AppRuleError extends Error {
  statusCode: number;
  code?: string;
  params?: Record<string, string | number>;
  constructor(
    message: string,
    statusCode = 400,
    code?: string,
    params?: Record<string, string | number>
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.params = params;
  }
}

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

function safeParseStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export interface EligibilityCheckResult {
  allowed: boolean;
  code?: string;
  reason?: string;
  seniorityBadge?: SeniorityRelation;
}

/**
 * Pure authoritative server-side mentor eligibility engine.
 * Calculates eligibility ONLY from verified college membership and
 * verified admission_year / graduation_year — never from user-editable labels.
 */
export function evaluateMentorEligibility(
  learner: {
    id: string;
    college_id: string;
    verification_status: string;
    verified_admission_year: number | null;
    verified_graduation_year: number | null;
  },
  mentor: {
    id: string;
    college_id: string;
    verification_status: string;
    verified_admission_year: number | null;
    verified_graduation_year: number | null;
  }
): EligibilityCheckResult {
  if (
    mentor.verification_status !== "verified" ||
    mentor.verified_admission_year == null ||
    mentor.verified_graduation_year == null
  ) {
    return {
      allowed: false,
      code: "UNVERIFIED_MENTOR",
      reason: "Mentor must be a verified college student before hosting sessions.",
    };
  }

  if (
    learner.verification_status !== "verified" ||
    learner.verified_admission_year == null ||
    learner.verified_graduation_year == null
  ) {
    return {
      allowed: false,
      code: "UNVERIFIED_LEARNER",
      reason: "Complete college student verification in your profile before booking peer mentors.",
    };
  }

  if (
    mentor.college_id !== PRIMARY_COLLEGE.id ||
    learner.college_id !== PRIMARY_COLLEGE.id ||
    mentor.college_id !== learner.college_id
  ) {
    return {
      allowed: false,
      code: "DIFFERENT_COLLEGE_MENTOR",
      reason: "Only verified students from the same registered college community can exchange skills.",
    };
  }

  const mentorAdm = Number(mentor.verified_admission_year);
  const learnerAdm = Number(learner.verified_admission_year);
  const mentorGrad = Number(mentor.verified_graduation_year);
  const learnerGrad = Number(learner.verified_graduation_year);

  // A mentor from a later admission year (e.g. 2027 vs learner 2026) is a junior -> NOT ALLOWED.
  if (mentorAdm > learnerAdm) {
    return {
      allowed: false,
      code: "JUNIOR_MENTOR_FORBIDDEN",
      reason: `Junior batch mentors (${mentorAdm}) cannot mentor senior batch students (${learnerAdm}).`,
    };
  }

  // Same verified admission batch -> SAME BATCH
  if (mentorAdm === learnerAdm) {
    return {
      allowed: true,
      seniorityBadge: "SAME BATCH",
    };
  }

  // Earlier admission batch with graduation <= learner graduation or earlier admission -> SENIOR
  if (mentorAdm < learnerAdm && mentorGrad <= learnerGrad + 1) {
    return {
      allowed: true,
      seniorityBadge: "SENIOR",
    };
  }

  return {
    allowed: true,
    seniorityBadge: "SENIOR",
  };
}

export function grantInitialSignupBonus(userId: string, createdAt?: string): void {
  const existing = db
    .prepare("SELECT id FROM transactions WHERE user_id = ? AND type = 'Signup Bonus'")
    .get(userId);
  if (existing) {
    throw new AppRuleError(
      `Initial ${INITIAL_MEMBER_CREDITS}-credit free starting bonus has already been granted.`,
      409,
      "DUPLICATE_SIGNUP_BONUS"
    );
  }

  db.prepare(
    `INSERT INTO transactions (id, user_id, booking_id, type, amount, description, created_at)
     VALUES (?, ?, NULL, 'Signup Bonus', ?, ?, ?)`
  ).run(
    makeId("TX"),
    userId,
    INITIAL_MEMBER_CREDITS,
    `Initial ${INITIAL_MEMBER_CREDITS} free starting skill credits`,
    createdAt ?? new Date().toISOString()
  );
}

export function syncWalletFromLedger(userId: string): WalletSummary {
  const walletRow = db
    .prepare("SELECT user_id, initial_credits, balance, updated_at FROM wallets WHERE user_id = ?")
    .get(userId) as
    | { user_id: string; initial_credits: number; balance: number; updated_at: string }
    | undefined;

  if (!walletRow) {
    throw new AppRuleError("Wallet not found for user.", 404);
  }

  const agg = db
    .prepare(
      `SELECT
        COALESCE(SUM(amount), 0) AS net_amount,
        COALESCE(SUM(CASE WHEN type = 'Signup Bonus' THEN 1 ELSE 0 END), 0) AS signup_bonus_count,
        COALESCE(SUM(CASE WHEN type = 'Mentor Earning' THEN amount ELSE 0 END), 0) AS total_earned,
        COALESCE(SUM(CASE WHEN type = 'Booking Deduction' THEN ABS(amount) ELSE 0 END), 0) AS total_spent,
        COALESCE(SUM(CASE WHEN type = 'Refund' THEN amount ELSE 0 END), 0) AS total_refunded
      FROM transactions
      WHERE user_id = ?`
    )
    .get(userId) as {
    net_amount: number;
    signup_bonus_count: number;
    total_earned: number;
    total_spent: number;
    total_refunded: number;
  };

  const computedBalance =
    Number(agg.signup_bonus_count) > 0
      ? Number(agg.net_amount)
      : Number(walletRow.initial_credits) + Number(agg.net_amount);
  const now = new Date().toISOString();

  if (computedBalance < 0) {
    throw new AppRuleError("Insufficient credits for this operation.", 400, "INSUFFICIENT_CREDITS");
  }

  if (computedBalance !== Number(walletRow.balance)) {
    db.prepare("UPDATE wallets SET balance = ?, updated_at = ? WHERE user_id = ?").run(
      computedBalance,
      now,
      userId
    );
  }

  return {
    userId,
    initialCredits: Number(walletRow.initial_credits),
    balance: computedBalance,
    totalEarned: Number(agg.total_earned),
    totalSpent: Number(agg.total_spent),
    totalRefunded: Number(agg.total_refunded),
    ledgerVerified: true,
    updatedAt: now,
  };
}

export function addNotification(params: {
  userId: string;
  type: string;
  title: string;
  message: string;
  relatedId?: string | null;
  createdAt?: string;
}): void {
  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title, message, related_id, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    makeId("NT"),
    params.userId,
    params.type,
    params.title,
    params.message,
    params.relatedId ?? null,
    params.createdAt ?? new Date().toISOString()
  );
}

export function ensureUpcomingReminders(userId: string): void {
  const nowMs = Date.now();
  const in24hMs = nowMs + 24 * 60 * 60 * 1000;

  const upcomingRows = db
    .prepare(
      `SELECT b.id, b.learner_id, b.mentor_id, s.start_time, o.title AS skill_title
       FROM bookings b
       JOIN availability_slots s ON s.id = b.slot_id
       JOIN skill_offers o ON o.id = b.offer_id
       WHERE b.status = 'Booked'
         AND (b.learner_id = ? OR b.mentor_id = ?)`
    )
    .all(userId, userId) as Array<{
    id: string;
    learner_id: string;
    mentor_id: string;
    start_time: string;
    skill_title: string;
  }>;

  for (const row of upcomingRows) {
    const startMs = new Date(row.start_time).getTime();
    if (startMs > nowMs && startMs <= in24hMs) {
      const existing = db
        .prepare(
          `SELECT id FROM notifications
           WHERE user_id = ? AND type = 'reminder' AND related_id = ?`
        )
        .get(userId, row.id);
      if (!existing) {
        const roleLabel = row.learner_id === userId ? "learning" : "teaching";
        const hoursLeft = Math.max(1, Math.round((startMs - nowMs) / (1000 * 60 * 60)));
        addNotification({
          userId,
          type: "reminder",
          title: "Upcoming Session Reminder",
          message: `Your ${roleLabel} session "${row.skill_title}" starts in ~${hoursLeft}h.`,
          relatedId: row.id,
        });
      }
    }
  }
}

export function createBookingRule(params: {
  offerId: string;
  slotId: string;
  learnerId: string;
}): BookingRecord {
  const { offerId, slotId, learnerId } = params;

  const bookingId = runInTransaction(() => {
    const learner = db
      .prepare(
        `SELECT id, name, college_id, verification_status, verified_admission_year, verified_graduation_year
         FROM users WHERE id = ?`
      )
      .get(learnerId) as
      | {
          id: string;
          name: string;
          college_id: string;
          verification_status: string;
          verified_admission_year: number | null;
          verified_graduation_year: number | null;
        }
      | undefined;

    if (!learner) {
      throw new AppRuleError("Selected member does not exist.", 404);
    }

    const offer = db
      .prepare(
        `SELECT o.id, o.mentor_id, o.title, o.duration, o.credit_cost,
                u.name AS mentor_name, u.college_id AS mentor_college_id,
                u.verification_status AS mentor_verification_status,
                u.verified_admission_year AS mentor_verified_admission_year,
                u.verified_graduation_year AS mentor_verified_graduation_year
         FROM skill_offers o
         JOIN users u ON u.id = o.mentor_id
         WHERE o.id = ?`
      )
      .get(offerId) as
      | {
          id: string;
          mentor_id: string;
          title: string;
          duration: number;
          credit_cost: number;
          mentor_name: string;
          mentor_college_id: string;
          mentor_verification_status: string;
          mentor_verified_admission_year: number | null;
          mentor_verified_graduation_year: number | null;
        }
      | undefined;

    if (!offer) {
      throw new AppRuleError("Skill offer not found.", 404);
    }

    if (offer.mentor_id === learnerId) {
      throw new AppRuleError("You cannot book your own skill offer.", 400, "SELF_BOOKING");
    }

    // Strict College + Verified + Same-Batch / Senior Eligibility Enforcement
    const eligibility = evaluateMentorEligibility(learner, {
      id: offer.mentor_id,
      college_id: offer.mentor_college_id,
      verification_status: offer.mentor_verification_status,
      verified_admission_year: offer.mentor_verified_admission_year,
      verified_graduation_year: offer.mentor_verified_graduation_year,
    });

    if (!eligibility.allowed) {
      throw new AppRuleError(
        eligibility.reason ?? "Mentor is not eligible for your college or batch.",
        403,
        eligibility.code
      );
    }

    const slot = db
      .prepare(
        `SELECT id, offer_id, start_time, end_time, is_booked
         FROM availability_slots
         WHERE id = ? AND offer_id = ?`
      )
      .get(slotId, offerId) as
      | {
          id: string;
          offer_id: string;
          start_time: string;
          end_time: string;
          is_booked: number;
        }
      | undefined;

    if (!slot) {
      throw new AppRuleError("Selected time slot not found for this offer.", 404);
    }

    const nowMs = Date.now();
    if (new Date(slot.start_time).getTime() <= nowMs) {
      throw new AppRuleError("Past sessions cannot be booked.", 400, "PAST_SLOT");
    }

    const existingSlotBooking = db
      .prepare("SELECT id FROM bookings WHERE slot_id = ? AND status = 'Booked'")
      .get(slotId);
    if (Number(slot.is_booked) === 1 || existingSlotBooking) {
      throw new AppRuleError("This time slot is already booked.", 409, "SLOT_OCCUPIED");
    }

    const activeCountRow = db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM bookings WHERE learner_id = ? AND status = 'Booked'"
      )
      .get(learnerId) as { cnt: number };

    if (Number(activeCountRow.cnt) >= MAX_ACTIVE_BOOKINGS) {
      throw new AppRuleError(
        `You already have ${MAX_ACTIVE_BOOKINGS} active bookings. Complete or cancel one before booking another.`,
        400,
        "MAX_ACTIVE_BOOKINGS"
      );
    }

    const overlapRow = db
      .prepare(
        `SELECT b.id, o.title
         FROM bookings b
         JOIN availability_slots s ON s.id = b.slot_id
         JOIN skill_offers o ON o.id = b.offer_id
         WHERE b.status = 'Booked'
           AND (b.learner_id = ? OR b.mentor_id = ?)
           AND s.start_time < ?
           AND s.end_time > ?`
      )
      .get(learnerId, learnerId, slot.end_time, slot.start_time) as
      | { id: string; title: string }
      | undefined;

    if (overlapRow) {
      throw new AppRuleError(
        `Selected slot overlaps with your existing session "${overlapRow.title}".`,
        409,
        "OVERLAPPING_SESSION",
        { title: overlapRow.title }
      );
    }

    const wallet = syncWalletFromLedger(learnerId);
    if (wallet.balance < Number(offer.credit_cost)) {
      throw new AppRuleError(
        `Insufficient credits: "${offer.title}" requires ${offer.credit_cost} credits, but your balance is ${wallet.balance}.`,
        400,
        "INSUFFICIENT_CREDITS",
        { cost: Number(offer.credit_cost), balance: wallet.balance }
      );
    }

    const slotUpdate = db
      .prepare("UPDATE availability_slots SET is_booked = 1 WHERE id = ? AND is_booked = 0")
      .run(slotId);
    if (Number(slotUpdate.changes) !== 1) {
      throw new AppRuleError("Slot was just booked by another learner.", 409, "SLOT_OCCUPIED");
    }

    const newBookingId = makeId("BK");
    const nowIso = new Date().toISOString();

    db.prepare(
      `INSERT INTO bookings (id, offer_id, slot_id, learner_id, mentor_id, status, credit_cost, refund_amount, created_at)
       VALUES (?, ?, ?, ?, ?, 'Booked', ?, 0, ?)`
    ).run(
      newBookingId,
      offer.id,
      slot.id,
      learnerId,
      offer.mentor_id,
      offer.credit_cost,
      nowIso
    );

    db.prepare(
      `INSERT INTO transactions (id, user_id, booking_id, type, amount, description, created_at)
       VALUES (?, ?, ?, 'Booking Deduction', ?, ?, ?)`
    ).run(
      makeId("TX"),
      learnerId,
      newBookingId,
      -Number(offer.credit_cost),
      `Booked "${offer.title}" with ${offer.mentor_name}`,
      nowIso
    );

    syncWalletFromLedger(learnerId);

    addNotification({
      userId: learnerId,
      type: "booking_confirmed",
      title: "Booking Confirmed",
      message: `Booked "${offer.title}" with ${offer.mentor_name} for ${offer.credit_cost} credit${
        offer.credit_cost === 1 ? "" : "s"
      } (${newBookingId}).`,
      relatedId: newBookingId,
      createdAt: nowIso,
    });

    addNotification({
      userId: offer.mentor_id,
      type: "new_mentee_booking",
      title: "New Session Booked",
      message: `${learner.name} booked your "${offer.title}" session (${newBookingId}).`,
      relatedId: newBookingId,
      createdAt: nowIso,
    });

    return newBookingId;
  });

  const record = getBookingById(bookingId);
  if (!record) {
    throw new AppRuleError("Booking created but could not be loaded.", 500);
  }
  return record;
}

export function cancelBookingRule(params: {
  bookingId: string;
  actorUserId: string;
}): { booking: BookingRecord; refundAmount: number; refundPercent: number } {
  const { bookingId, actorUserId } = params;

  const result = runInTransaction(() => {
    const row = db
      .prepare(
        `SELECT b.*, s.start_time, o.title AS skill_title, u_l.name AS learner_name, u_m.name AS mentor_name
         FROM bookings b
         JOIN availability_slots s ON s.id = b.slot_id
         JOIN skill_offers o ON o.id = b.offer_id
         JOIN users u_l ON u_l.id = b.learner_id
         JOIN users u_m ON u_m.id = b.mentor_id
         WHERE b.id = ?`
      )
      .get(bookingId) as
      | {
          id: string;
          offer_id: string;
          slot_id: string;
          learner_id: string;
          mentor_id: string;
          status: string;
          credit_cost: number;
          start_time: string;
          skill_title: string;
          learner_name: string;
          mentor_name: string;
        }
      | undefined;

    if (!row) {
      throw new AppRuleError("Booking not found.", 404);
    }

    if (row.learner_id !== actorUserId) {
      throw new AppRuleError("Only the learner who booked this session can cancel it.", 403);
    }

    if (row.status === "Completed") {
      throw new AppRuleError("Completed sessions cannot be cancelled.", 400, "COMPLETED_CANCEL");
    }

    if (row.status === "Cancelled") {
      throw new AppRuleError("This session is already cancelled.", 400);
    }

    const nowMs = Date.now();
    const startMs = new Date(row.start_time).getTime();
    const hoursUntilStart = (startMs - nowMs) / (1000 * 60 * 60);

    const isFullRefund = hoursUntilStart >= 2;
    const refundAmount = isFullRefund
      ? Number(row.credit_cost)
      : Math.floor(Number(row.credit_cost) * 0.5);
    const refundPercent = isFullRefund ? 100 : 50;
    const nowIso = new Date().toISOString();

    const bookingUpdate = db
      .prepare(
        `UPDATE bookings
         SET status = 'Cancelled', refund_amount = ?, cancelled_at = ?
         WHERE id = ? AND status = 'Booked'`
      )
      .run(refundAmount, nowIso, bookingId);

    if (Number(bookingUpdate.changes) !== 1) {
      throw new AppRuleError("Session status changed concurrently; cancellation aborted.", 409);
    }

    db.prepare("UPDATE availability_slots SET is_booked = 0 WHERE id = ?").run(row.slot_id);

    db.prepare(
      `INSERT INTO transactions (id, user_id, booking_id, type, amount, description, created_at)
       VALUES (?, ?, ?, 'Refund', ?, ?, ?)`
    ).run(
      makeId("TX"),
      row.learner_id,
      bookingId,
      refundAmount,
      `${refundPercent}% refund for cancelling "${row.skill_title}" (${bookingId})`,
      nowIso
    );

    syncWalletFromLedger(row.learner_id);

    addNotification({
      userId: row.learner_id,
      type: "booking_cancelled",
      title: "Session Cancelled & Refunded",
      message: `Cancelled "${row.skill_title}". ${refundAmount} credit${
        refundAmount === 1 ? "" : "s"
      } (${refundPercent}% policy) refunded to your wallet.`,
      relatedId: bookingId,
      createdAt: nowIso,
    });

    addNotification({
      userId: row.mentor_id,
      type: "mentee_cancelled",
      title: "Session Cancelled by Learner",
      message: `${row.learner_name} cancelled "${row.skill_title}". The time slot is available again.`,
      relatedId: bookingId,
      createdAt: nowIso,
    });

    return { refundAmount, refundPercent };
  });

  const updated = getBookingById(bookingId);
  if (!updated) {
    throw new AppRuleError("Cancelled booking could not be loaded.", 500);
  }
  return { booking: updated, ...result };
}

export function completeBookingRule(params: {
  bookingId: string;
  mentorId: string;
}): BookingRecord {
  const { bookingId, mentorId } = params;

  runInTransaction(() => {
    const row = db
      .prepare(
        `SELECT b.*, s.start_time, o.title AS skill_title, u_l.name AS learner_name
         FROM bookings b
         JOIN availability_slots s ON s.id = b.slot_id
         JOIN skill_offers o ON o.id = b.offer_id
         JOIN users u_l ON u_l.id = b.learner_id
         WHERE b.id = ?`
      )
      .get(bookingId) as
      | {
          id: string;
          offer_id: string;
          slot_id: string;
          learner_id: string;
          mentor_id: string;
          status: string;
          credit_cost: number;
          start_time: string;
          skill_title: string;
          learner_name: string;
        }
      | undefined;

    if (!row) {
      throw new AppRuleError("Booking not found.", 404);
    }

    if (row.mentor_id !== mentorId) {
      throw new AppRuleError("Only the offer mentor can mark this session complete.", 403);
    }

    if (row.status === "Cancelled") {
      throw new AppRuleError("Cancelled sessions cannot be completed.", 400, "CANCELLED_COMPLETION");
    }

    if (row.status === "Completed") {
      throw new AppRuleError(
        "This session is already completed. Duplicate earnings are blocked.",
        409,
        "ALREADY_COMPLETED"
      );
    }

    const startMs = new Date(row.start_time).getTime();
    if (Date.now() < startMs) {
      throw new AppRuleError(
        "Session cannot be completed before its scheduled start time.",
        400,
        "EARLY_COMPLETION"
      );
    }

    const nowIso = new Date().toISOString();
    const updateRes = db
      .prepare(
        `UPDATE bookings
         SET status = 'Completed', completed_at = ?
         WHERE id = ? AND status = 'Booked'`
      )
      .run(nowIso, bookingId);

    if (Number(updateRes.changes) !== 1) {
      throw new AppRuleError("Session could not be marked complete.", 409);
    }

    db.prepare(
      `INSERT INTO transactions (id, user_id, booking_id, type, amount, description, created_at)
       VALUES (?, ?, ?, 'Mentor Earning', ?, ?, ?)`
    ).run(
      makeId("TX"),
      row.mentor_id,
      bookingId,
      Number(row.credit_cost),
      `Earned from mentoring "${row.skill_title}" with ${row.learner_name}`,
      nowIso
    );

    syncWalletFromLedger(row.mentor_id);

    addNotification({
      userId: row.mentor_id,
      type: "credits_earned",
      title: "Credits Earned",
      message: `Completed "${row.skill_title}" with ${row.learner_name}. +${row.credit_cost} credit${
        row.credit_cost === 1 ? "" : "s"
      } added to your wallet.`,
      relatedId: bookingId,
      createdAt: nowIso,
    });

    addNotification({
      userId: row.learner_id,
      type: "session_completed",
      title: "Session Completed",
      message: `Your session "${row.skill_title}" was marked complete. Leave a 1–5 star rating in My Sessions.`,
      relatedId: bookingId,
      createdAt: nowIso,
    });
  });

  const updated = getBookingById(bookingId);
  if (!updated) {
    throw new AppRuleError("Completed booking could not be loaded.", 500);
  }
  return updated;
}

export function rateBookingRule(params: {
  bookingId: string;
  learnerId: string;
  rating: number;
  comment: string;
}): ReviewItem {
  const { bookingId, learnerId, rating, comment } = params;
  const cleanRating = Math.round(Number(rating));
  if (!Number.isInteger(cleanRating) || cleanRating < 1 || cleanRating > 5) {
    throw new AppRuleError("Rating must be an integer between 1 and 5 stars.", 400);
  }

  const reviewId = runInTransaction(() => {
    const booking = db
      .prepare(
        `SELECT b.*, o.title AS skill_title, u_l.name AS learner_name
         FROM bookings b
         JOIN skill_offers o ON o.id = b.offer_id
         JOIN users u_l ON u_l.id = b.learner_id
         WHERE b.id = ?`
      )
      .get(bookingId) as
      | {
          id: string;
          offer_id: string;
          learner_id: string;
          mentor_id: string;
          status: string;
          skill_title: string;
          learner_name: string;
        }
      | undefined;

    if (!booking) {
      throw new AppRuleError("Session booking not found.", 404);
    }

    if (booking.learner_id !== learnerId) {
      throw new AppRuleError("Only the session learner can submit a rating.", 403);
    }

    if (booking.status !== "Completed") {
      throw new AppRuleError("You can only rate sessions after they are completed.", 400);
    }

    const existingReview = db
      .prepare("SELECT id FROM reviews WHERE booking_id = ?")
      .get(bookingId);
    if (existingReview) {
      throw new AppRuleError("You have already rated this session.", 409, "DUPLICATE_RATING");
    }

    const id = makeId("RV");
    const nowIso = new Date().toISOString();

    db.prepare(
      `INSERT INTO reviews (id, booking_id, offer_id, learner_id, mentor_id, rating, comment, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      id,
      bookingId,
      booking.offer_id,
      learnerId,
      booking.mentor_id,
      cleanRating,
      comment.trim(),
      nowIso
    );

    const stats = db
      .prepare(
        `SELECT AVG(rating) AS avg_rating, COUNT(*) AS cnt
         FROM reviews
         WHERE offer_id = ?`
      )
      .get(booking.offer_id) as { avg_rating: number; cnt: number };

    db.prepare("UPDATE skill_offers SET avg_rating = ?, review_count = ? WHERE id = ?").run(
      Number(Number(stats.avg_rating || 0).toFixed(2)),
      Number(stats.cnt || 0),
      booking.offer_id
    );

    addNotification({
      userId: booking.mentor_id,
      type: "review_received",
      title: "New Session Review",
      message: `${booking.learner_name} rated "${booking.skill_title}" ${cleanRating}/5 stars.`,
      relatedId: booking.offer_id,
      createdAt: nowIso,
    });

    return id;
  });

  const reviewRow = db
    .prepare(
      `SELECT r.*, u.name AS learner_name, u.avatar AS learner_avatar
       FROM reviews r
       JOIN users u ON u.id = r.learner_id
       WHERE r.id = ?`
    )
    .get(reviewId) as Record<string, unknown>;

  return mapReview(reviewRow);
}

export function assertMentorCanPublish(
  userId: string,
  targetCohort: "same_and_juniors" | "include_seniors" = "same_and_juniors"
): void {
  const mentor = db
    .prepare(
      `SELECT id, college_id, college_name, verification_status, verified_admission_year, verified_graduation_year
       FROM users WHERE id = ?`
    )
    .get(userId) as
    | {
        id: string;
        college_id: string;
        college_name: string;
        verification_status: string;
        verified_admission_year: number | null;
        verified_graduation_year: number | null;
      }
    | undefined;

  if (!mentor) {
    throw new AppRuleError("Mentor profile not found.", 404);
  }

  if (mentor.college_id !== PRIMARY_COLLEGE.id) {
    throw new AppRuleError(
      `Only verified students of ${PRIMARY_COLLEGE.name} can publish mentor offers in this college community.`,
      403,
      "DIFFERENT_COLLEGE_MENTOR"
    );
  }

  if (
    mentor.verification_status !== "verified" ||
    mentor.verified_admission_year == null ||
    mentor.verified_graduation_year == null
  ) {
    throw new AppRuleError(
      "You must complete student college verification before registering as a mentor.",
      403,
      "UNVERIFIED_MENTOR"
    );
  }

  if (targetCohort === "include_seniors") {
    throw new AppRuleError(
      "Junior or same-batch students cannot register to mentor senior batches. Mentors can only teach their own batch or junior batches.",
      403,
      "JUNIOR_MENTOR_FORBIDDEN"
    );
  }

  // If the student belongs to the most recent incoming junior batch (e.g. 2027) and attempts to mentor senior batches
  const latestJuniorAdm = db
    .prepare(
      "SELECT MAX(verified_admission_year) AS max_adm FROM users WHERE college_id = ? AND verification_status = 'verified'"
    )
    .get(PRIMARY_COLLEGE.id) as { max_adm: number | null } | undefined;

  const hasJuniorBatches =
    latestJuniorAdm?.max_adm != null &&
    Number(mentor.verified_admission_year) < Number(latestJuniorAdm.max_adm);

  if (!hasJuniorBatches && targetCohort !== "same_and_juniors") {
    throw new AppRuleError(
      "Junior batch students cannot mentor senior batch students.",
      403,
      "JUNIOR_MENTOR_FORBIDDEN"
    );
  }
}

export function registerMentorRule(params: {
  userId: string;
  collegeName: string;
  universityName: string;
  course: string;
  department: string;
  academicYear: string;
  admissionYear: number;
  graduationYear: number;
  studentId: string;
  collegeEmail: string;
  targetCohort: "same_and_juniors" | "include_seniors";
}): UserProfile {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(params.userId) as
    | Record<string, unknown>
    | undefined;
  if (!user) {
    throw new AppRuleError("Student profile not found.", 404);
  }

  const submittedCollege = params.collegeName.trim();
  if (submittedCollege.toLowerCase() !== PRIMARY_COLLEGE.name.toLowerCase()) {
    throw new AppRuleError(
      `Mentor registration rejected: "${submittedCollege}" is outside ${PRIMARY_COLLEGE.name}. External tutors and other college students are excluded.`,
      403,
      "DIFFERENT_COLLEGE_MENTOR"
    );
  }

  if (params.targetCohort === "include_seniors") {
    throw new AppRuleError(
      "Junior batch students cannot become mentors for senior students.",
      403,
      "JUNIOR_MENTOR_FORBIDDEN"
    );
  }

  // Must rely on server-verified admission/graduation year, never spoofed input!
  assertMentorCanPublish(params.userId, params.targetCohort);

  runInTransaction(() => {
    db.prepare(
      `UPDATE users
       SET university_name = ?, course = ?, department = ?, academic_year = ?, student_id = ?, is_mentor_registered = 1
       WHERE id = ?`
    ).run(
      params.universityName.trim() || PRIMARY_COLLEGE.universityName,
      params.course.trim() || String(user.course),
      params.department.trim() || String(user.department),
      params.academicYear.trim() || String(user.academic_year),
      params.studentId.trim() || String(user.student_id),
      params.userId
    );
  });

  return getUserProfile(params.userId);
}

export function createOfferRule(params: {
  mentorId: string;
  title: string;
  description: string;
  category: string;
  level: string;
  duration: number;
  creditCost: number;
  targetCohort?: "same_and_juniors" | "include_seniors";
  slots: Array<{ startTime: string }>;
}): SkillOffer {
  const title = params.title.trim();
  const description = params.description.trim();
  const category = params.category.trim();
  const level = params.level as SkillLevel;
  const duration = Number(params.duration);
  const creditCost = Number(params.creditCost);

  if (title.length < 4) {
    throw new AppRuleError("Skill title must be at least 4 characters.", 400);
  }
  if (description.length < 15) {
    throw new AppRuleError("Description must be at least 15 characters.", 400);
  }
  if (!SKILL_CATEGORIES.includes(category as (typeof SKILL_CATEGORIES)[number])) {
    throw new AppRuleError("Please choose a valid skill category.", 400);
  }
  if (!SKILL_LEVELS.includes(level)) {
    throw new AppRuleError("Skill level must be Beginner, Intermediate, or Advanced.", 400);
  }
  if (duration !== 30 && duration !== 60) {
    throw new AppRuleError("Session duration must be 30 or 60 minutes.", 400);
  }
  if (!Number.isInteger(creditCost) || creditCost < 1 || creditCost > 5) {
    throw new AppRuleError("Credit cost must be between 1 and 5 credits.", 400);
  }
  if (!Array.isArray(params.slots) || params.slots.length === 0) {
    throw new AppRuleError("At least one future availability time slot is required.", 400);
  }

  assertMentorCanPublish(params.mentorId, params.targetCohort ?? "same_and_juniors");

  const nowMs = Date.now();
  const normalizedSlots: Array<{ startTime: string; endTime: string }> = [];
  const seenTimes = new Set<string>();

  for (const s of params.slots) {
    const startMs = new Date(s.startTime).getTime();
    if (Number.isNaN(startMs)) {
      throw new AppRuleError("Invalid slot date/time format.", 400);
    }
    if (startMs <= nowMs) {
      throw new AppRuleError("All initial availability slots must be in the future.", 400);
    }
    const isoStart = new Date(startMs).toISOString();
    if (seenTimes.has(isoStart)) continue;
    seenTimes.add(isoStart);
    const isoEnd = new Date(startMs + duration * 60 * 1000).toISOString();
    normalizedSlots.push({ startTime: isoStart, endTime: isoEnd });
  }

  if (normalizedSlots.length === 0) {
    throw new AppRuleError("At least one valid future time slot is required.", 400);
  }

  const offerId = runInTransaction(() => {
    const id = makeId("OFR");
    const nowIso = new Date().toISOString();

    db.prepare(
      `INSERT INTO skill_offers (id, mentor_id, title, description, category, level, duration, credit_cost, avg_rating, review_count, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)`
    ).run(id, params.mentorId, title, description, category, level, duration, creditCost, nowIso);

    db.prepare("UPDATE users SET is_mentor_registered = 1 WHERE id = ?").run(params.mentorId);

    for (const slot of normalizedSlots) {
      db.prepare(
        `INSERT INTO availability_slots (id, offer_id, start_time, end_time, is_booked)
         VALUES (?, ?, ?, ?, 0)`
      ).run(makeId("SLT"), id, slot.startTime, slot.endTime);
    }

    return id;
  });

  const offer = getOfferById(offerId, params.mentorId);
  if (!offer) {
    throw new AppRuleError("Offer created but could not be loaded.", 500);
  }
  return offer;
}

export function updateOfferRule(params: {
  offerId: string;
  mentorId: string;
  title: string;
  description: string;
  category: string;
  level: string;
  duration: number;
  creditCost: number;
}): SkillOffer {
  const title = params.title.trim();
  const description = params.description.trim();
  const category = params.category.trim();
  const level = params.level as SkillLevel;
  const duration = Number(params.duration);
  const creditCost = Number(params.creditCost);

  if (title.length < 4) throw new AppRuleError("Title must be at least 4 characters.", 400);
  if (description.length < 15) {
    throw new AppRuleError("Description must be at least 15 characters.", 400);
  }
  if (!SKILL_CATEGORIES.includes(category as (typeof SKILL_CATEGORIES)[number])) {
    throw new AppRuleError("Invalid category.", 400);
  }
  if (!SKILL_LEVELS.includes(level)) {
    throw new AppRuleError("Invalid skill level.", 400);
  }
  if (duration !== 30 && duration !== 60) {
    throw new AppRuleError("Duration must be 30 or 60 minutes.", 400);
  }
  if (!Number.isInteger(creditCost) || creditCost < 1 || creditCost > 5) {
    throw new AppRuleError("Credit cost must be between 1 and 5 credits.", 400);
  }

  assertMentorCanPublish(params.mentorId);

  runInTransaction(() => {
    const existing = db
      .prepare("SELECT id, mentor_id FROM skill_offers WHERE id = ?")
      .get(params.offerId) as { id: string; mentor_id: string } | undefined;

    if (!existing) throw new AppRuleError("Skill offer not found.", 404);
    if (existing.mentor_id !== params.mentorId) {
      throw new AppRuleError("Only the offer mentor can edit this offer.", 403);
    }

    db.prepare(
      `UPDATE skill_offers
       SET title = ?, description = ?, category = ?, level = ?, duration = ?, credit_cost = ?
       WHERE id = ?`
    ).run(title, description, category, level, duration, creditCost, params.offerId);

    const unbookedSlots = db
      .prepare("SELECT id, start_time FROM availability_slots WHERE offer_id = ? AND is_booked = 0")
      .all(params.offerId) as Array<{ id: string; start_time: string }>;

    for (const sl of unbookedSlots) {
      const endIso = new Date(
        new Date(sl.start_time).getTime() + duration * 60 * 1000
      ).toISOString();
      db.prepare("UPDATE availability_slots SET end_time = ? WHERE id = ?").run(endIso, sl.id);
    }
  });

  const updated = getOfferById(params.offerId, params.mentorId);
  if (!updated) throw new AppRuleError("Offer not found after update.", 500);
  return updated;
}

export function addOfferSlotRule(params: {
  offerId: string;
  mentorId: string;
  startTime: string;
}): AvailabilitySlot {
  assertMentorCanPublish(params.mentorId);

  const startMs = new Date(params.startTime).getTime();
  if (Number.isNaN(startMs)) {
    throw new AppRuleError("Invalid slot date/time.", 400);
  }
  if (startMs <= Date.now()) {
    throw new AppRuleError("New availability slots must be in the future.", 400);
  }

  const slotId = runInTransaction(() => {
    const offer = db
      .prepare("SELECT id, mentor_id, duration FROM skill_offers WHERE id = ?")
      .get(params.offerId) as { id: string; mentor_id: string; duration: number } | undefined;

    if (!offer) throw new AppRuleError("Skill offer not found.", 404);
    if (offer.mentor_id !== params.mentorId) {
      throw new AppRuleError("Only the offer mentor can add slots.", 403);
    }

    const isoStart = new Date(startMs).toISOString();
    const isoEnd = new Date(startMs + Number(offer.duration) * 60 * 1000).toISOString();

    const duplicate = db
      .prepare("SELECT id FROM availability_slots WHERE offer_id = ? AND start_time = ?")
      .get(params.offerId, isoStart);
    if (duplicate) {
      throw new AppRuleError("This exact time slot already exists for this offer.", 409);
    }

    const id = makeId("SLT");
    db.prepare(
      `INSERT INTO availability_slots (id, offer_id, start_time, end_time, is_booked)
       VALUES (?, ?, ?, ?, 0)`
    ).run(id, params.offerId, isoStart, isoEnd);
    return id;
  });

  const row = db
    .prepare("SELECT * FROM availability_slots WHERE id = ?")
    .get(slotId) as Record<string, unknown>;
  return mapSlot(row);
}

export function removeOfferSlotRule(params: {
  slotId: string;
  mentorId: string;
}): void {
  runInTransaction(() => {
    const slot = db
      .prepare(
        `SELECT s.id, s.is_booked, o.mentor_id
         FROM availability_slots s
         JOIN skill_offers o ON o.id = s.offer_id
         WHERE s.id = ?`
      )
      .get(params.slotId) as
      | { id: string; is_booked: number; mentor_id: string }
      | undefined;

    if (!slot) throw new AppRuleError("Time slot not found.", 404);
    if (slot.mentor_id !== params.mentorId) {
      throw new AppRuleError("Only the offer mentor can remove this slot.", 403);
    }
    if (Number(slot.is_booked) === 1) {
      throw new AppRuleError("Cannot remove a slot that currently has an active booking.", 400);
    }
    db.prepare("DELETE FROM availability_slots WHERE id = ?").run(params.slotId);
  });
}

export function createMemberRule(params: {
  name: string;
  email: string;
  title: string;
  location: string;
  bio: string;
  collegeName?: string;
  universityName?: string;
  course?: string;
  department?: string;
  academicYear?: string;
  admissionYear?: number;
  graduationYear?: number;
  studentId?: string;
  collegeEmail?: string;
}): UserProfile {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const title = params.title.trim() || "PWIOI Student";
  const location = params.location.trim() || "PWIOI Bengaluru Campus";
  const bio = params.bio.trim() || "Exploring peer mentorship and skill exchange on SkillSwap at PWIOI.";

  const collegeName = params.collegeName?.trim() || PRIMARY_COLLEGE.name;
  const isPrimaryCollege = collegeName.toLowerCase() === PRIMARY_COLLEGE.name.toLowerCase();
  const collegeId = isPrimaryCollege
    ? PRIMARY_COLLEGE.id
    : `col_ext_${collegeName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
  const universityName = params.universityName?.trim() || PRIMARY_COLLEGE.universityName;
  const course = params.course?.trim() || COLLEGE_COURSES[0];
  const department = params.department?.trim() || COLLEGE_DEPARTMENTS[0];
  const academicYear = params.academicYear?.trim() || ACADEMIC_YEARS[0];
  const admissionYear = Math.min(2030, Math.max(2018, Number(params.admissionYear || 2026)));
  const graduationYear = Math.max(
    admissionYear + 2,
    Math.min(2035, Number(params.graduationYear || admissionYear + 4))
  );
  const batch = String(admissionYear);
  const studentId = params.studentId?.trim() || makeId("STU");
  const collegeEmail = (params.collegeEmail ?? email).trim().toLowerCase();

  // Only automatic institutional email verification grants verified status on creation.
  // Simply entering a college name does NOT verify a student!
  const hasInstitutionalEmail =
    isPrimaryCollege && collegeEmail.endsWith(`@${PRIMARY_COLLEGE.emailDomain}`);

  const verificationStatus: VerificationStatus = hasInstitutionalEmail
    ? "verified"
    : "unverified";
  const verificationMethod: VerificationMethod = hasInstitutionalEmail
    ? "college_email"
    : "none";

  if (name.length < 2) throw new AppRuleError("Name must be at least 2 characters.", 400);
  if (!email.includes("@")) throw new AppRuleError("Please enter a valid email address.", 400);

  const userId = runInTransaction(() => {
    const dup = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (dup) throw new AppRuleError("A member with this email already exists.", 409);

    const id = makeId("USR").toLowerCase();
    const nowIso = new Date().toISOString();
    const avatarPool = [
      "/src/assets/images/avatar_aarav_1797243212561.jpg",
      "/src/assets/images/avatar_priya_1797243211754.jpg",
      "/src/assets/images/avatar_marcus_1797243213363.jpg",
      "/src/assets/images/avatar_elena_1797243212651.jpg",
      "/src/assets/images/avatar_kenji_1797243212511.jpg",
      "/src/assets/images/avatar_sofia_1797243213617.jpg",
    ];
    const avatar = avatarPool[Math.floor(Math.random() * avatarPool.length)];

    db.prepare(
      `INSERT INTO users (
        id, name, email, avatar, title, location, bio,
        college_id, college_name, university_name, course, department, academic_year,
        admission_year, batch, graduation_year, student_id, college_email,
        verification_status, verification_method, verified_admission_year, verified_graduation_year,
        is_mentor_registered, experience_level, is_demo, skills_known, skills_interested, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Intermediate', 0, '[]', '[]', ?)`
    ).run(
      id,
      name,
      email,
      avatar,
      title,
      location,
      bio,
      collegeId,
      collegeName,
      universityName,
      course,
      department,
      academicYear,
      admissionYear,
      batch,
      graduationYear,
      studentId,
      collegeEmail,
      verificationStatus,
      verificationMethod,
      hasInstitutionalEmail ? admissionYear : null,
      hasInstitutionalEmail ? graduationYear : null,
      nowIso
    );

    db.prepare(
      `INSERT INTO wallets (user_id, initial_credits, balance, updated_at)
       VALUES (?, ?, ?, ?)`
    ).run(id, INITIAL_MEMBER_CREDITS, INITIAL_MEMBER_CREDITS, nowIso);

    grantInitialSignupBonus(id, nowIso);
    syncWalletFromLedger(id);

    addNotification({
      userId: id,
      type: "welcome",
      title: "Welcome to SkillSwap",
      message: hasInstitutionalEmail
        ? `Your college email verified your ${batch} batch membership and unlocked ${INITIAL_MEMBER_CREDITS} free starting credits.`
        : `Your account started with ${INITIAL_MEMBER_CREDITS} free credits. Complete college student verification in Profile to exchange skills.`,
      createdAt: nowIso,
    });

    return id;
  });

  return getUserProfile(userId);
}

export function requestCollegeEmailVerificationRule(
  userId: string,
  collegeEmailRaw: string
): { codePreview: string; collegeEmail: string } {
  const collegeEmail = collegeEmailRaw.trim().toLowerCase();
  if (!collegeEmail.endsWith(`@${PRIMARY_COLLEGE.emailDomain}`)) {
    throw new AppRuleError(
      `Institutional email must end with @${PRIMARY_COLLEGE.emailDomain}. Use Admin Verification if your college does not issue institutional emails.`,
      400,
      "INVALID_COLLEGE_EMAIL"
    );
  }

  const user = db.prepare("SELECT id FROM users WHERE id = ?").get(userId);
  if (!user) throw new AppRuleError("Member not found.", 404);

  const code = String(Math.floor(100000 + Math.random() * 900000));
  db.prepare(
    `UPDATE users
     SET college_email = ?, email_verification_code = ?, college_id = ?, college_name = ?, university_name = ?
     WHERE id = ?`
  ).run(
    collegeEmail,
    code,
    PRIMARY_COLLEGE.id,
    PRIMARY_COLLEGE.name,
    PRIMARY_COLLEGE.universityName,
    userId
  );

  return { codePreview: code, collegeEmail };
}

export function confirmCollegeEmailVerificationRule(
  userId: string,
  codeRaw: string
): UserProfile {
  const code = codeRaw.trim();
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!user) throw new AppRuleError("Member not found.", 404);

  if (!user.email_verification_code || String(user.email_verification_code) !== code) {
    throw new AppRuleError("Invalid college verification code.", 400, "INVALID_VERIFICATION_CODE");
  }

  const admYear = Number(user.admission_year);
  const gradYear = Number(user.graduation_year);

  db.prepare(
    `UPDATE users
     SET verification_status = 'verified',
         verification_method = 'college_email',
         verified_admission_year = ?,
         verified_graduation_year = ?,
         email_verification_code = NULL
     WHERE id = ?`
  ).run(admYear, gradYear, userId);

  addNotification({
    userId,
    type: "verification",
    title: "College Student Verified",
    message: `Verified ${PRIMARY_COLLEGE.name} student (${admYear} batch) via institutional email.`,
  });

  return getUserProfile(userId);
}

export function submitAdminVerificationRule(params: {
  userId: string;
  collegeName: string;
  universityName: string;
  course: string;
  department: string;
  admissionYear: number;
  graduationYear: number;
  studentId: string;
  collegeEmail: string;
}): VerificationRequestItem {
  const user = db.prepare("SELECT id, name FROM users WHERE id = ?").get(params.userId) as
    | { id: string; name: string }
    | undefined;
  if (!user) throw new AppRuleError("Member not found.", 404);

  const collegeName = params.collegeName.trim();
  const studentId = params.studentId.trim();
  if (!collegeName || !studentId) {
    throw new AppRuleError("College name and student ID are required for verification.", 400);
  }

  const id = makeId("VR");
  const nowIso = new Date().toISOString();

  runInTransaction(() => {
    db.prepare(
      `INSERT INTO verification_requests (
        id, user_id, college_name, university_name, course, department,
        admission_year, graduation_year, student_id, college_email, status, notes, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', ?)`
    ).run(
      id,
      params.userId,
      collegeName,
      params.universityName.trim() || PRIMARY_COLLEGE.universityName,
      params.course.trim() || COLLEGE_COURSES[0],
      params.department.trim() || COLLEGE_DEPARTMENTS[0],
      Number(params.admissionYear),
      Number(params.graduationYear),
      studentId,
      params.collegeEmail.trim(),
      nowIso
    );

    db.prepare(
      `UPDATE users
       SET verification_status = CASE WHEN verification_status = 'verified' THEN 'verified' ELSE 'pending' END
       WHERE id = ?`
    ).run(params.userId);
  });

  return getVerificationRequests().find((r) => r.id === id)!;
}

export function reviewVerificationRequestRule(params: {
  requestId: string;
  action: "approve" | "reject";
  notes?: string;
}): VerificationRequestItem {
  const reqRow = db
    .prepare("SELECT * FROM verification_requests WHERE id = ?")
    .get(params.requestId) as Record<string, unknown> | undefined;
  if (!reqRow) throw new AppRuleError("Verification request not found.", 404);

  const nowIso = new Date().toISOString();
  const isSamePrimaryCollege =
    String(reqRow.college_name).trim().toLowerCase() === PRIMARY_COLLEGE.name.toLowerCase();

  if (params.action === "approve" && !isSamePrimaryCollege) {
    throw new AppRuleError(
      `Cannot approve "${String(reqRow.college_name)}" for the ${PRIMARY_COLLEGE.name} campus exchange.`,
      403,
      "DIFFERENT_COLLEGE_MENTOR"
    );
  }

  runInTransaction(() => {
    const newStatus = params.action === "approve" ? "approved" : "rejected";
    db.prepare(
      `UPDATE verification_requests
       SET status = ?, notes = ?, reviewed_at = ?
       WHERE id = ?`
    ).run(newStatus, params.notes?.trim() ?? "", nowIso, params.requestId);

    if (params.action === "approve") {
      const adm = Number(reqRow.admission_year);
      const grad = Number(reqRow.graduation_year);
      db.prepare(
        `UPDATE users
         SET college_id = ?,
             college_name = ?,
             university_name = ?,
             course = ?,
             department = ?,
             admission_year = ?,
             batch = ?,
             graduation_year = ?,
             student_id = ?,
             verification_status = 'verified',
             verification_method = 'admin_approved',
             verified_admission_year = ?,
             verified_graduation_year = ?
         WHERE id = ?`
      ).run(
        PRIMARY_COLLEGE.id,
        PRIMARY_COLLEGE.name,
        String(reqRow.university_name),
        String(reqRow.course),
        String(reqRow.department),
        adm,
        String(adm),
        grad,
        String(reqRow.student_id),
        adm,
        grad,
        String(reqRow.user_id)
      );

      addNotification({
        userId: String(reqRow.user_id),
        type: "verification",
        title: "Admin Approved Student Verification",
        message: `Your ${PRIMARY_COLLEGE.name} (${adm} batch) academic profile is now verified.`,
        relatedId: params.requestId,
        createdAt: nowIso,
      });
    } else {
      db.prepare(
        `UPDATE users
         SET verification_status = CASE WHEN verification_status = 'verified' THEN 'verified' ELSE 'unverified' END
         WHERE id = ?`
      ).run(String(reqRow.user_id));
    }
  });

  return getVerificationRequests().find((r) => r.id === params.requestId)!;
}

export function claimSignupBonusRule(userId: string): WalletSummary {
  return runInTransaction(() => {
    const user = db.prepare("SELECT id FROM users WHERE id = ?").get(userId);
    if (!user) throw new AppRuleError("Member not found.", 404, "USER_NOT_FOUND");
    grantInitialSignupBonus(userId);
    return syncWalletFromLedger(userId);
  });
}

export function updateProfileRule(params: {
  userId: string;
  name: string;
  title: string;
  location: string;
  bio: string;
  course?: string;
  department?: string;
  academicYear?: string;
  studentId?: string;
  experienceLevel?: SkillLevel;
  skillsKnown: string[];
  skillsInterested: string[];
  interestCategories: string[];
}): UserProfile {
  const name = params.name.trim();
  if (name.length < 2) throw new AppRuleError("Display name must be at least 2 characters.", 400);

  runInTransaction(() => {
    const existing = db
      .prepare("SELECT id, course, department, academic_year, student_id, experience_level FROM users WHERE id = ?")
      .get(params.userId) as
      | {
          id: string;
          course: string;
          department: string;
          academic_year: string;
          student_id: string;
          experience_level: SkillLevel;
        }
      | undefined;
    if (!existing) throw new AppRuleError("Member not found.", 404);

    const nextExp =
      params.experienceLevel && SKILL_LEVELS.includes(params.experienceLevel)
        ? params.experienceLevel
        : existing.experience_level;

    // Deliberately does NOT update verified_admission_year, verified_graduation_year, college_id, or verification_status!
    db.prepare(
      `UPDATE users
       SET name = ?, title = ?, location = ?, bio = ?, course = ?, department = ?, academic_year = ?, student_id = ?, experience_level = ?, skills_known = ?, skills_interested = ?
       WHERE id = ?`
    ).run(
      name,
      params.title.trim(),
      params.location.trim(),
      params.bio.trim(),
      params.course?.trim() || existing.course,
      params.department?.trim() || existing.department,
      params.academicYear?.trim() || existing.academic_year,
      params.studentId?.trim() || existing.student_id,
      nextExp,
      JSON.stringify(params.skillsKnown.map((s) => s.trim()).filter(Boolean)),
      JSON.stringify(params.skillsInterested.map((s) => s.trim()).filter(Boolean)),
      params.userId
    );

    db.prepare("DELETE FROM user_interests WHERE user_id = ? AND interest_type = 'topic'").run(
      params.userId
    );

    for (const cat of params.interestCategories) {
      if (SKILL_CATEGORIES.includes(cat as (typeof SKILL_CATEGORIES)[number])) {
        db.prepare(
          `INSERT OR IGNORE INTO user_interests (id, user_id, category, interest_type)
           VALUES (?, ?, ?, 'topic')`
        ).run(makeId("INT"), params.userId, cat);
      }
    }
  });

  return getUserProfile(params.userId);
}

function mapSlot(row: Record<string, unknown>): AvailabilitySlot {
  return {
    id: String(row.id),
    offerId: String(row.offer_id),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    isBooked: Number(row.is_booked) === 1,
  };
}

function mapReview(row: Record<string, unknown>): ReviewItem {
  return {
    id: String(row.id),
    bookingId: String(row.booking_id),
    offerId: String(row.offer_id),
    learnerId: String(row.learner_id),
    learnerName: String(row.learner_name),
    learnerAvatar: String(row.learner_avatar),
    mentorId: String(row.mentor_id),
    rating: Number(row.rating),
    comment: String(row.comment ?? ""),
    isDemo: Number(row.is_demo) === 1,
    createdAt: String(row.created_at),
  };
}

export function getUserProfile(userId: string): UserProfile {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!row) throw new AppRuleError("Member not found.", 404);

  const interestRows = db
    .prepare("SELECT * FROM user_interests WHERE user_id = ?")
    .all(userId) as Array<Record<string, unknown>>;

  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    avatar: String(row.avatar),
    title: String(row.title),
    location: String(row.location),
    bio: String(row.bio),
    collegeId: String(row.college_id),
    collegeName: String(row.college_name),
    universityName: String(row.university_name),
    course: String(row.course),
    department: String(row.department),
    academicYear: String(row.academic_year),
    admissionYear: Number(row.admission_year),
    batch: String(row.verified_admission_year ?? row.admission_year),
    graduationYear: Number(row.graduation_year),
    studentId: String(row.student_id),
    collegeEmail: String(row.college_email ?? ""),
    verificationStatus: row.verification_status as VerificationStatus,
    verificationMethod: row.verification_method as VerificationMethod,
    verifiedAdmissionYear:
      row.verified_admission_year != null ? Number(row.verified_admission_year) : null,
    verifiedGraduationYear:
      row.verified_graduation_year != null ? Number(row.verified_graduation_year) : null,
    isMentorRegistered: Number(row.is_mentor_registered) === 1,
    experienceLevel: (row.experience_level as SkillLevel) || "Intermediate",
    isDemo: Number(row.is_demo) === 1,
    skillsKnown: safeParseStringArray(row.skills_known),
    skillsInterested: safeParseStringArray(row.skills_interested),
    interests: interestRows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      category: String(r.category),
      interestType: r.interest_type as "known" | "interested" | "topic",
    })),
    createdAt: String(row.created_at),
  };
}

export function getVerificationRequests(): VerificationRequestItem[] {
  const rows = db
    .prepare(
      `SELECT vr.*, u.name AS user_name
       FROM verification_requests vr
       JOIN users u ON u.id = vr.user_id
       ORDER BY CASE WHEN vr.status = 'pending' THEN 0 ELSE 1 END, vr.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    userName: String(r.user_name),
    collegeName: String(r.college_name),
    universityName: String(r.university_name),
    course: String(r.course),
    department: String(r.department),
    admissionYear: Number(r.admission_year),
    graduationYear: Number(r.graduation_year),
    studentId: String(r.student_id),
    collegeEmail: String(r.college_email ?? ""),
    status: r.status as "pending" | "approved" | "rejected",
    notes: String(r.notes ?? ""),
    createdAt: String(r.created_at),
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
  }));
}

export function getAllOffers(viewerUserId?: string): SkillOffer[] {
  const viewer = viewerUserId
    ? (db
        .prepare(
          `SELECT id, college_id, verification_status, verified_admission_year, verified_graduation_year
           FROM users WHERE id = ?`
        )
        .get(viewerUserId) as
        | {
            id: string;
            college_id: string;
            verification_status: string;
            verified_admission_year: number | null;
            verified_graduation_year: number | null;
          }
        | undefined)
    : undefined;

  const rows = db
    .prepare(
      `SELECT o.*,
              u.name AS mentor_name,
              u.avatar AS mentor_avatar,
              u.title AS mentor_title,
              u.bio AS mentor_bio,
              u.skills_known AS mentor_skills_known,
              u.experience_level AS mentor_experience_level,
              u.is_demo AS mentor_is_demo,
              u.college_id AS mentor_college_id,
              u.college_name AS mentor_college_name,
              u.university_name AS mentor_university_name,
              u.course AS mentor_course,
              u.department AS mentor_department,
              u.academic_year AS mentor_academic_year,
              u.admission_year AS mentor_admission_year,
              u.graduation_year AS mentor_graduation_year,
              u.verification_status AS mentor_verification_status,
              u.verified_admission_year AS mentor_verified_admission_year,
              u.verified_graduation_year AS mentor_verified_graduation_year,
              EXISTS(SELECT 1 FROM reviews r WHERE r.offer_id = o.id AND r.is_demo = 1) AS has_demo_reviews
       FROM skill_offers o
       JOIN users u ON u.id = o.mentor_id
       ORDER BY o.avg_rating DESC, o.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const allSlots = db
    .prepare("SELECT * FROM availability_slots ORDER BY start_time ASC")
    .all() as Array<Record<string, unknown>>;

  const slotsByOffer = new Map<string, AvailabilitySlot[]>();
  for (const s of allSlots) {
    const mapped = mapSlot(s);
    const list = slotsByOffer.get(mapped.offerId) ?? [];
    list.push(mapped);
    slotsByOffer.set(mapped.offerId, list);
  }

  const nowMs = Date.now();
  const result: SkillOffer[] = [];

  for (const row of rows) {
    let seniorityBadge: SeniorityRelation = "SAME BATCH";

    if (viewer) {
      const eligibility = evaluateMentorEligibility(viewer, {
        id: String(row.mentor_id),
        college_id: String(row.mentor_college_id),
        verification_status: String(row.mentor_verification_status),
        verified_admission_year:
          row.mentor_verified_admission_year != null
            ? Number(row.mentor_verified_admission_year)
            : null,
        verified_graduation_year:
          row.mentor_verified_graduation_year != null
            ? Number(row.mentor_verified_graduation_year)
            : null,
      });

      if (!eligibility.allowed) {
        continue;
      }
      seniorityBadge = eligibility.seniorityBadge ?? "SAME BATCH";
    }

    const offerSlots = slotsByOffer.get(String(row.id)) ?? [];
    const futureAvailable = offerSlots.filter(
      (s) => !s.isBooked && new Date(s.startTime).getTime() > nowMs
    );
    const verifiedAdm = Number(row.mentor_verified_admission_year ?? row.mentor_admission_year);
    const verifiedGrad = Number(row.mentor_verified_graduation_year ?? row.mentor_graduation_year);

    result.push({
      id: String(row.id),
      mentorId: String(row.mentor_id),
      mentorName: String(row.mentor_name),
      mentorAvatar: String(row.mentor_avatar),
      mentorTitle: String(row.mentor_title),
      mentorBio: String(row.mentor_bio ?? ""),
      mentorSkills: safeParseStringArray(row.mentor_skills_known),
      mentorExperienceLevel: (row.mentor_experience_level as SkillLevel) || "Intermediate",
      mentorIsDemo: Number(row.mentor_is_demo) === 1,
      mentorCollegeId: String(row.mentor_college_id),
      mentorCollegeName: String(row.mentor_college_name),
      mentorUniversityName: String(row.mentor_university_name),
      mentorCourse: String(row.mentor_course),
      mentorDepartment: String(row.mentor_department),
      mentorAcademicYear: String(row.mentor_academic_year),
      mentorBatch: String(verifiedAdm),
      mentorAdmissionYear: verifiedAdm,
      mentorGraduationYear: verifiedGrad,
      mentorVerificationStatus: row.mentor_verification_status as VerificationStatus,
      seniorityBadge,
      title: String(row.title),
      description: String(row.description),
      category: String(row.category),
      level: row.level as SkillLevel,
      duration: Number(row.duration) as 30 | 60,
      creditCost: Number(row.credit_cost),
      avgRating: Number(row.avg_rating),
      reviewCount: Number(row.review_count),
      isDemo: Number(row.is_demo) === 1,
      hasDemoReviews: Number(row.has_demo_reviews) === 1,
      createdAt: String(row.created_at),
      slots: offerSlots,
      availableSlotCount: futureAvailable.length,
      isFullyBooked: futureAvailable.length === 0,
    });
  }

  return result;
}

export function getOfferById(offerId: string, viewerUserId?: string): SkillOffer | null {
  const all = getAllOffers(viewerUserId);
  return all.find((o) => o.id === offerId) ?? null;
}

function hydrateBookings(whereClause: string, param: string): BookingRecord[] {
  const rows = db
    .prepare(
      `SELECT
        b.*,
        s.start_time,
        s.end_time,
        o.duration,
        o.title AS skill_title,
        o.category AS skill_category,
        o.level AS skill_level,
        um.name AS mentor_name,
        um.avatar AS mentor_avatar,
        um.title AS mentor_title,
        ul.name AS learner_name,
        ul.avatar AS learner_avatar,
        ul.title AS learner_title
      FROM bookings b
      JOIN availability_slots s ON s.id = b.slot_id
      JOIN skill_offers o ON o.id = b.offer_id
      JOIN users um ON um.id = b.mentor_id
      JOIN users ul ON ul.id = b.learner_id
      WHERE ${whereClause}
      ORDER BY s.start_time ASC`
    )
    .all(param) as Array<Record<string, unknown>>;

  const reviews = db
    .prepare(
      `SELECT r.*, u.name AS learner_name, u.avatar AS learner_avatar
       FROM reviews r
       JOIN users u ON u.id = r.learner_id`
    )
    .all() as Array<Record<string, unknown>>;

  const reviewByBooking = new Map<string, ReviewItem>();
  for (const r of reviews) {
    const mapped = mapReview(r);
    reviewByBooking.set(mapped.bookingId, mapped);
  }

  return rows.map((row) => ({
    id: String(row.id),
    offerId: String(row.offer_id),
    slotId: String(row.slot_id),
    learnerId: String(row.learner_id),
    mentorId: String(row.mentor_id),
    status: row.status as "Booked" | "Completed" | "Cancelled",
    creditCost: Number(row.credit_cost),
    refundAmount: Number(row.refund_amount),
    createdAt: String(row.created_at),
    completedAt: row.completed_at ? String(row.completed_at) : null,
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : null,
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    duration: Number(row.duration) as 30 | 60,
    skillTitle: String(row.skill_title),
    skillCategory: String(row.skill_category),
    skillLevel: row.skill_level as SkillLevel,
    mentorName: String(row.mentor_name),
    mentorAvatar: String(row.mentor_avatar),
    mentorTitle: String(row.mentor_title),
    learnerName: String(row.learner_name),
    learnerAvatar: String(row.learner_avatar),
    learnerTitle: String(row.learner_title),
    review: reviewByBooking.get(String(row.id)) ?? null,
  }));
}

export function getBookingById(bookingId: string): BookingRecord | null {
  const list = hydrateBookings("b.id = ?", bookingId);
  return list[0] ?? null;
}

export function getLeaderboard(viewerUserId?: string): LeaderboardEntry[] {
  const viewer = viewerUserId
    ? (db
        .prepare(
          `SELECT id, college_id, verification_status, verified_admission_year, verified_graduation_year
           FROM users WHERE id = ?`
        )
        .get(viewerUserId) as
        | {
            id: string;
            college_id: string;
            verification_status: string;
            verified_admission_year: number | null;
            verified_graduation_year: number | null;
          }
        | undefined)
    : undefined;

  const rows = db
    .prepare(
      `SELECT
        u.id AS mentor_id,
        u.name AS mentor_name,
        u.avatar AS mentor_avatar,
        u.title AS mentor_title,
        u.college_id AS mentor_college_id,
        u.college_name AS mentor_college_name,
        u.department AS mentor_department,
        u.course AS mentor_course,
        u.admission_year AS mentor_admission_year,
        u.verification_status AS mentor_verification_status,
        u.experience_level AS mentor_experience_level,
        u.is_demo AS mentor_is_demo,
        u.verified_admission_year AS mentor_verified_admission_year,
        u.verified_graduation_year AS mentor_verified_graduation_year,
        COUNT(DISTINCT CASE WHEN b.status = 'Completed' THEN b.id END) AS completed_sessions,
        COALESCE(
          (SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = u.id AND t.type = 'Mentor Earning'),
          0
        ) AS total_credits_earned,
        COALESCE(
          (SELECT AVG(r.rating) FROM reviews r WHERE r.mentor_id = u.id),
          0
        ) AS avg_rating,
        COALESCE(
          (SELECT COUNT(*) FROM reviews r WHERE r.mentor_id = u.id),
          0
        ) AS review_count,
        (SELECT COUNT(*) FROM skill_offers o WHERE o.mentor_id = u.id) AS active_offer_count
      FROM users u
      LEFT JOIN bookings b ON b.mentor_id = u.id
      WHERE u.college_id = ?
        AND u.verification_status = 'verified'
      GROUP BY u.id
      ORDER BY completed_sessions DESC, avg_rating DESC, total_credits_earned DESC, u.name ASC`
    )
    .all(PRIMARY_COLLEGE.id) as Array<Record<string, unknown>>;

  return rows
    .filter((r) => {
      if (!viewer) return true;
      if (viewer.college_id !== PRIMARY_COLLEGE.id) return false;
      const eligibility = evaluateMentorEligibility(viewer, {
        id: String(r.mentor_id),
        college_id: String(r.mentor_college_id),
        verification_status: String(r.mentor_verification_status),
        verified_admission_year:
          r.mentor_verified_admission_year != null
            ? Number(r.mentor_verified_admission_year)
            : null,
        verified_graduation_year:
          r.mentor_verified_graduation_year != null
            ? Number(r.mentor_verified_graduation_year)
            : null,
      });
      return eligibility.allowed;
    })
    .map((r) => {
      let seniorityBadge: SeniorityRelation | null = null;
      if (viewer && viewer.verified_admission_year != null && r.mentor_verified_admission_year != null) {
        seniorityBadge =
          Number(r.mentor_verified_admission_year) === Number(viewer.verified_admission_year)
            ? "SAME BATCH"
            : "SENIOR";
      }
      const isDemo = Number(r.mentor_is_demo) === 1;
      return {
        mentorId: String(r.mentor_id),
        mentorName: String(r.mentor_name),
        mentorAvatar: String(r.mentor_avatar),
        mentorTitle: String(r.mentor_title),
        mentorBatch: String(r.mentor_verified_admission_year ?? r.mentor_admission_year),
        mentorDepartment: String(r.mentor_department),
        mentorCourse: String(r.mentor_course),
        mentorVerificationStatus: r.mentor_verification_status as VerificationStatus,
        mentorCollegeName: String(r.mentor_college_name),
        mentorExperienceLevel: (r.mentor_experience_level as SkillLevel) || "Intermediate",
        mentorIsDemo: isDemo,
        isDemoStats: isDemo,
        seniorityBadge,
        completedSessions: Number(r.completed_sessions),
        avgRating: Number(Number(r.avg_rating || 0).toFixed(2)),
        reviewCount: Number(r.review_count),
        totalCreditsEarned: Number(r.total_credits_earned),
        activeOfferCount: Number(r.active_offer_count),
      };
    });
}

export function getRecommendationsForUser(
  userId: string,
  offers: SkillOffer[],
  userProfile: UserProfile
): RecommendationItem[] {
  const bookedCatRows = db
    .prepare(
      `SELECT o.category, COUNT(*) AS cnt
       FROM bookings b
       JOIN skill_offers o ON o.id = b.offer_id
       WHERE b.learner_id = ?
       GROUP BY o.category
       ORDER BY cnt DESC`
    )
    .all(userId) as Array<{ category: string; cnt: number }>;

  const bookedCategoryCounts = new Map<string, number>();
  for (const r of bookedCatRows) {
    bookedCategoryCounts.set(r.category, Number(r.cnt));
  }

  const interestCats = new Set(userProfile.interests.map((i) => i.category));

  const alreadyBookedOfferIds = new Set(
    (
      db
        .prepare("SELECT offer_id FROM bookings WHERE learner_id = ? AND status = 'Booked'")
        .all(userId) as Array<{ offer_id: string }>
    ).map((r) => r.offer_id)
  );

  // Only eligible offers (same college, same batch or senior) are already passed in `offers`
  const candidates = offers.filter(
    (o) => o.mentorId !== userId && !o.isFullyBooked && !alreadyBookedOfferIds.has(o.id)
  );

  const scored: RecommendationItem[] = candidates.map((offer) => {
    const bookedCount = bookedCategoryCounts.get(offer.category) ?? 0;
    let score = offer.avgRating * 2 + (offer.reviewCount > 0 ? 1 : 0);
    let reason = `${offer.seniorityBadge === "SENIOR" ? "Senior Mentor" : "Same Batch"} · ${offer.category}`;

    if (bookedCount > 0) {
      score += 50 + bookedCount * 10;
      reason = `Based on your ${bookedCount} previous ${offer.category} booking${
        bookedCount > 1 ? "s" : ""
      }`;
    } else if (interestCats.has(offer.category)) {
      score += 25;
      reason = `Matches your ${offer.category} learning interest`;
    }

    return { offer, reason, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 4);
}

export function getBootstrapData(userId?: string): BootstrapPayload {
  const memberRows = db
    .prepare("SELECT id FROM users ORDER BY created_at ASC, name ASC")
    .all() as Array<{ id: string }>;

  if (memberRows.length === 0) {
    throw new AppRuleError("No members exist in database.", 500);
  }

  const resolvedUserId =
    userId && memberRows.some((m) => m.id === userId) ? userId : memberRows[0].id;

  ensureUpcomingReminders(resolvedUserId);

  const members = memberRows.map((m) => getUserProfile(m.id));
  const currentUser = members.find((m) => m.id === resolvedUserId) ?? members[0];
  const wallet = syncWalletFromLedger(currentUser.id);

  const txRows = db
    .prepare(
      `SELECT t.*, o.title AS offer_title
       FROM transactions t
       LEFT JOIN bookings b ON b.id = t.booking_id
       LEFT JOIN skill_offers o ON o.id = b.offer_id
       WHERE t.user_id = ?
       ORDER BY t.created_at DESC`
    )
    .all(currentUser.id) as Array<Record<string, unknown>>;

  const transactions: LedgerTransaction[] = txRows.map((t) => ({
    id: String(t.id),
    userId: String(t.user_id),
    bookingId: t.booking_id ? String(t.booking_id) : null,
    type: t.type as LedgerTransaction["type"],
    amount: Number(t.amount),
    description: String(t.description),
    createdAt: String(t.created_at),
    offerTitle: t.offer_title ? String(t.offer_title) : null,
  }));

  const offers = getAllOffers(currentUser.id);
  const myBookings = hydrateBookings("b.learner_id = ?", currentUser.id);
  const mentorBookings = hydrateBookings("b.mentor_id = ?", currentUser.id);

  const notifRows = db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40")
    .all(currentUser.id) as Array<Record<string, unknown>>;

  const notifications: NotificationItem[] = notifRows.map((n) => ({
    id: String(n.id),
    userId: String(n.user_id),
    type: String(n.type),
    title: String(n.title),
    message: String(n.message),
    relatedId: n.related_id ? String(n.related_id) : null,
    isRead: Number(n.is_read) === 1,
    createdAt: String(n.created_at),
  }));

  const allReviews = db
    .prepare(
      `SELECT r.*, u.name AS learner_name, u.avatar AS learner_avatar
       FROM reviews r
       JOIN users u ON u.id = r.learner_id
       ORDER BY r.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const reviewsByOffer: Record<string, ReviewItem[]> = {};
  for (const r of allReviews) {
    const mapped = mapReview(r);
    if (!reviewsByOffer[mapped.offerId]) reviewsByOffer[mapped.offerId] = [];
    reviewsByOffer[mapped.offerId].push(mapped);
  }

  const leaderboard = getLeaderboard(currentUser.id);
  const recommendations = getRecommendationsForUser(currentUser.id, offers, currentUser);
  const verificationRequests = getVerificationRequests();

  return {
    members,
    currentUser,
    wallet,
    transactions,
    offers,
    myBookings,
    mentorBookings,
    notifications,
    leaderboard,
    recommendations,
    reviewsByOffer,
    verificationRequests,
  };
}
