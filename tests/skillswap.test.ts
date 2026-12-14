import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import {
  INITIAL_MEMBER_CREDITS,
  PRIMARY_COLLEGE,
  ROLL_NUMBER,
  SKILL_CATEGORIES,
} from "../src/config/constants.ts";
import { SUPPORTED_LANGUAGES, detectBrowserLanguage, getLanguageMeta } from "../src/i18n/languages.ts";
import i18n from "../src/i18n/index.ts";
import { ErrorBoundary } from "../src/components/ErrorBoundary.tsx";
import { OverviewView } from "../src/components/OverviewView.tsx";
import { MarketplaceView } from "../src/components/MarketplaceView.tsx";
import { BookingModal } from "../src/components/BookingModal.tsx";
import { MySessionsView } from "../src/components/MySessionsView.tsx";
import { WalletView } from "../src/components/WalletView.tsx";
import { CalendarView } from "../src/components/CalendarView.tsx";
import { MentorDeskView } from "../src/components/MentorDeskView.tsx";
import { LeaderboardView } from "../src/components/LeaderboardView.tsx";
import { ProfileView } from "../src/components/ProfileView.tsx";
import type { BootstrapPayload } from "../src/types/skillswap.ts";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "skillswap-pwioi-test-"));
const tempDbPath = path.join(tempDir, "test.db");

process.env.DB_PATH = tempDbPath;
process.env.SKILLSWAP_NO_LISTEN = "1";

let server: http.Server;
let baseUrl = "";
let seedDbFn: (force?: boolean) => void;
let grantBonusFn: (userId: string) => void;

async function jsonReq<T = unknown>(
  urlPath: string,
  init?: RequestInit
): Promise<{ status: number; data: T }> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

before(async () => {
  const { app } = await import("../server.ts");
  const { seedDatabase } = await import("../server/seed.ts");
  const { grantInitialSignupBonus } = await import("../server/rules.ts");
  seedDbFn = seedDatabase;
  grantBonusFn = grantInitialSignupBonus;

  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("Failed to bind ephemeral test port");
  }
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("Health endpoint and JSON 404 for unknown API routes", async () => {
  const health = await jsonReq<{ ok: boolean; users: number }>("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  assert.equal(health.data.users, 7);

  const missing = await jsonReq<{ error: string }>("/api/does-not-exist");
  assert.equal(missing.status, 404);
  assert.ok(missing.data.error);
});

test("Free credit starting limit is strictly 10 credits and duplicate bonus is blocked", async () => {
  assert.equal(INITIAL_MEMBER_CREDITS, 10);

  const created = await jsonReq<{
    member: { id: string; verificationStatus: string; isDemo: boolean };
  }>("/api/users", {
    method: "POST",
    body: JSON.stringify({
      name: "Test PWIOI Fresher",
      email: "fresher.test@gmail.com",
      title: "PWIOI Student",
      location: "PWIOI Bengaluru Campus",
      bio: "Testing initial balance",
      collegeName: PRIMARY_COLLEGE.name,
      universityName: PRIMARY_COLLEGE.universityName,
      course: "B.Tech (SOT)",
      department: "Web & Full-Stack Engineering",
      academicYear: "1st Year",
      admissionYear: 2026,
      graduationYear: 2030,
      studentId: "2601040099",
    }),
  });
  assert.equal(created.status, 201);
  // Manual college name entry must NEVER auto-verify!
  assert.equal(created.data.member.verificationStatus, "unverified");
  assert.equal(created.data.member.isDemo, false);

  const boot = await jsonReq<BootstrapPayload>(`/api/bootstrap?userId=${created.data.member.id}`);
  assert.equal(boot.status, 200);
  assert.equal(boot.data.wallet.initialCredits, 10);
  assert.equal(boot.data.wallet.balance, 10);

  // Duplicate signup bonus must be rejected cleanly
  assert.throws(() => grantBonusFn(created.data.member.id), /already been granted/i);
});

test("All seeded mentors belong strictly to PWIOI across all 10 domains and enforce batch seniority", async () => {
  seedDbFn(true);

  const aaravBoot = await jsonReq<BootstrapPayload>("/api/bootstrap?userId=usr_aarav");
  assert.equal(aaravBoot.status, 200);

  // Every seeded member must belong strictly to PW Institute of Innovation (PWIOI)
  assert.ok(
    aaravBoot.data.members.every(
      (m) =>
        m.collegeId === PRIMARY_COLLEGE.id &&
        m.collegeName === "PW Institute of Innovation (PWIOI)" &&
        m.isDemo === true
    )
  );

  const offers = aaravBoot.data.offers;
  // 17 eligible PWIOI campus offers (ofr_01..ofr_17), junior ofr_18 excluded
  assert.equal(offers.length, 17);
  assert.ok(!offers.some((o) => o.id === "ofr_18"), "2027 Junior offer ofr_18 must be hidden");
  assert.ok(offers.every((o) => o.mentorCollegeId === PRIMARY_COLLEGE.id));
  assert.ok(offers.every((o) => o.mentorCollegeName === "PW Institute of Innovation (PWIOI)"));
  assert.ok(offers.every((o) => o.mentorBio.length > 10 && o.mentorSkills.length > 0));
  assert.ok(offers.every((o) => o.mentorIsDemo === true));
  assert.ok(offers.every((o) => o.seniorityBadge === "SAME BATCH" || o.seniorityBadge === "SENIOR"));

  // Verify ALL 10 requested PWIOI skill domains are present in eligible offers
  const presentCategories = new Set(offers.map((o) => o.category));
  for (const domain of SKILL_CATEGORIES) {
    assert.ok(presentCategories.has(domain), `Missing PWIOI domain offer: ${domain}`);
  }

  // Junior student (2027) sees all 18 PWIOI offers
  const juniorBoot = await jsonReq<BootstrapPayload>("/api/bootstrap?userId=usr_ananya");
  assert.equal(juniorBoot.data.offers.length, 18);
});

test("Booking API enforces Junior exclusion, External College exclusion, Self-booking, Wallet deduction & Refunds", async () => {
  seedDbFn(true);

  const juniorBoot = await jsonReq<BootstrapPayload>("/api/bootstrap?userId=usr_ananya");
  const juniorOffer = juniorBoot.data.offers.find((o) => o.id === "ofr_18");
  assert.ok(juniorOffer && juniorOffer.slots[0], "Expected ofr_18 slot in seed");

  // 1. 2026 senior booking 2027 junior mentor -> 403 JUNIOR_MENTOR_FORBIDDEN
  const juniorAttempt = await jsonReq<{ errorCode?: string }>("/api/bookings", {
    method: "POST",
    body: JSON.stringify({
      offerId: "ofr_18",
      slotId: juniorOffer.slots[0].id,
      learnerId: "usr_aarav",
    }),
  });
  assert.equal(juniorAttempt.status, 403);
  assert.equal(juniorAttempt.data.errorCode, "JUNIOR_MENTOR_FORBIDDEN");

  // 2. Dynamically create an outside-college student -> sees 0 PWIOI offers and cannot book
  const extStudent = await jsonReq<{ member: { id: string } }>("/api/users", {
    method: "POST",
    body: JSON.stringify({
      name: "Outside Student",
      email: "outside@othercollege.edu",
      collegeName: "Other College",
      course: "B.Tech (SOT)",
      department: "Web & Full-Stack Engineering",
      academicYear: "2nd Year",
      admissionYear: 2026,
      graduationYear: 2030,
      studentId: "EXT-01",
    }),
  });
  const extBoot = await jsonReq<BootstrapPayload>(`/api/bootstrap?userId=${extStudent.data.member.id}`);
  assert.equal(extBoot.data.offers.length, 0);

  // 3. Valid booking of PWIOI Senior mentor offer (mentorId !== usr_aarav) by usr_aarav
  const aaravBoot = await jsonReq<BootstrapPayload>("/api/bootstrap?userId=usr_aarav");
  const seniorOffer = aaravBoot.data.offers.find(
    (o) => o.mentorId !== "usr_aarav" && !o.isFullyBooked && o.slots.some((s) => !s.isBooked)
  );
  assert.ok(seniorOffer);
  const freeSlot = seniorOffer.slots.find((s) => !s.isBooked);
  assert.ok(freeSlot);
  const startBalance = aaravBoot.data.wallet.balance;

  const created = await jsonReq<{ booking: { id: string; creditCost: number } }>("/api/bookings", {
    method: "POST",
    body: JSON.stringify({
      offerId: seniorOffer.id,
      slotId: freeSlot.id,
      learnerId: "usr_aarav",
    }),
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.booking.creditCost, seniorOffer.creditCost);

  const afterBook = await jsonReq<BootstrapPayload>("/api/bootstrap?userId=usr_aarav");
  assert.equal(afterBook.data.wallet.balance, startBalance - seniorOffer.creditCost);

  // 4. Cancel booking -> refund applied
  const cancelRes = await jsonReq<{ refundPercent: number; refundAmount: number }>(
    `/api/bookings/${created.data.booking.id}/cancel`,
    {
      method: "POST",
      body: JSON.stringify({ actorUserId: "usr_aarav" }),
    }
  );
  assert.equal(cancelRes.status, 200);
  assert.ok(cancelRes.data.refundAmount >= Math.floor(seniorOffer.creditCost * 0.5));

  // 5. Self-booking forbidden
  const ownOffer = aaravBoot.data.offers.find((o) => o.mentorId === "usr_aarav");
  assert.ok(ownOffer);
  const ownFreeSlot = ownOffer.slots.find((s) => !s.isBooked);
  assert.ok(ownFreeSlot);
  const selfRes = await jsonReq<{ errorCode?: string }>("/api/bookings", {
    method: "POST",
    body: JSON.stringify({
      offerId: ownOffer.id,
      slotId: ownFreeSlot.id,
      learnerId: "usr_aarav",
    }),
  });
  assert.equal(selfRes.status, 400);
  assert.equal(selfRes.data.errorCode, "SELF_BOOKING");
});

test("Verification flows, experienceLevel persistence, and profile tamper protection", async () => {
  seedDbFn(true);

  const created = await jsonReq<{ member: { id: string } }>("/api/users", {
    method: "POST",
    body: JSON.stringify({
      name: "Unverified Student",
      email: "unverified@example.com",
      collegeName: "Some Random College",
      course: "B.Tech (SOT)",
      department: "Web & Full-Stack Engineering",
      academicYear: "2nd Year",
      admissionYear: 2026,
      graduationYear: 2030,
      studentId: "2601040088",
    }),
  });
  const uid = created.data.member.id;

  // Profile update updates experienceLevel safely but CANNOT spoof verifiedAdmissionYear or collegeId
  await jsonReq(`/api/users/${uid}/profile`, {
    method: "PUT",
    body: JSON.stringify({
      name: "Unverified Student",
      title: "Student",
      location: "PWIOI Campus",
      bio: "Testing profile updates",
      experienceLevel: "Advanced",
      verifiedAdmissionYear: 2024,
      collegeId: PRIMARY_COLLEGE.id,
      verificationStatus: "verified",
      skillsKnown: ["React"],
      skillsInterested: ["Go"],
      interestCategories: ["Web Development"],
    }),
  });
  const bootAfterSpoof = await jsonReq<BootstrapPayload>(`/api/bootstrap?userId=${uid}`);
  assert.notEqual(bootAfterSpoof.data.currentUser.verificationStatus, "verified");
  assert.equal(bootAfterSpoof.data.currentUser.verifiedAdmissionYear, null);
  assert.equal(bootAfterSpoof.data.currentUser.experienceLevel, "Advanced");

  // Mentor registration rejected for external college
  const externalMentor = await jsonReq<{ errorCode?: string }>(`/api/users/${uid}/mentor-register`, {
    method: "POST",
    body: JSON.stringify({
      collegeName: "Some Random College",
      universityName: "External University",
      course: "B.Tech (SOT)",
      department: "Web & Full-Stack Engineering",
      academicYear: "2nd Year",
      admissionYear: 2026,
      graduationYear: 2030,
      studentId: "2601040088",
      collegeEmail: "unverified@random.edu",
      targetCohort: "same_and_juniors",
    }),
  });
  assert.equal(externalMentor.status, 403);
  assert.equal(externalMentor.data.errorCode, "DIFFERENT_COLLEGE_MENTOR");

  // Create unverified member claiming PWIOI without institutional email -> UNVERIFIED_MENTOR
  const unverifiedPwioi = await jsonReq<{ member: { id: string } }>("/api/users", {
    method: "POST",
    body: JSON.stringify({
      name: "Unverified PWIOI",
      email: "unverified.pwioi@gmail.com",
      collegeName: PRIMARY_COLLEGE.name,
      course: "B.Tech (SOT)",
      department: "Web & Full-Stack Engineering",
      academicYear: "2nd Year",
      admissionYear: 2026,
      graduationYear: 2030,
      studentId: "2601040089",
    }),
  });
  const mentorUnverified = await jsonReq<{ errorCode?: string }>(
    `/api/users/${unverifiedPwioi.data.member.id}/mentor-register`,
    {
      method: "POST",
      body: JSON.stringify({
        collegeName: PRIMARY_COLLEGE.name,
        universityName: PRIMARY_COLLEGE.universityName,
        course: "B.Tech (SOT)",
        department: "Web & Full-Stack Engineering",
        academicYear: "2nd Year",
        admissionYear: 2026,
        graduationYear: 2030,
        studentId: "2601040089",
        collegeEmail: "unverified.pwioi@gmail.com",
        targetCohort: "same_and_juniors",
      }),
    }
  );
  assert.equal(mentorUnverified.status, 403);
  assert.equal(mentorUnverified.data.errorCode, "UNVERIFIED_MENTOR");

  // Non-institutional email rejected for email verification
  const badEmail = await jsonReq<{ errorCode?: string }>(`/api/users/${uid}/verify-email/request`, {
    method: "POST",
    body: JSON.stringify({ collegeEmail: "student@gmail.com" }),
  });
  assert.equal(badEmail.status, 400);
  assert.equal(badEmail.data.errorCode, "INVALID_COLLEGE_EMAIL");

  // Valid @pwioi.edu.in OTP flow verifies real student (isDemo stays false!)
  const reqOtp = await jsonReq<{ codePreview: string }>(`/api/users/${uid}/verify-email/request`, {
    method: "POST",
    body: JSON.stringify({ collegeEmail: "test.student@pwioi.edu.in" }),
  });
  assert.equal(reqOtp.status, 200);
  assert.match(reqOtp.data.codePreview, /^\d{6}$/);

  const confirmOtp = await jsonReq<{
    profile: { verificationStatus: string; collegeId: string; isDemo: boolean };
  }>(`/api/users/${uid}/verify-email/confirm`, {
    method: "POST",
    body: JSON.stringify({ code: reqOtp.data.codePreview }),
  });
  assert.equal(confirmOtp.status, 200);
  assert.equal(confirmOtp.data.profile.verificationStatus, "verified");
  assert.equal(confirmOtp.data.profile.collegeId, PRIMARY_COLLEGE.id);
  assert.equal(confirmOtp.data.profile.isDemo, false);

  // Verified student registering as mentor targeting seniors -> rejected
  const seniorTarget = await jsonReq<{ errorCode?: string }>(`/api/users/${uid}/mentor-register`, {
    method: "POST",
    body: JSON.stringify({
      collegeName: PRIMARY_COLLEGE.name,
      universityName: PRIMARY_COLLEGE.universityName,
      course: "B.Tech (SOT)",
      department: "Web & Full-Stack Engineering",
      academicYear: "2nd Year",
      admissionYear: 2026,
      graduationYear: 2030,
      studentId: "2601040088",
      collegeEmail: "test.student@pwioi.edu.in",
      targetCohort: "include_seniors",
    }),
  });
  assert.equal(seniorTarget.status, 403);
  assert.equal(seniorTarget.data.errorCode, "JUNIOR_MENTOR_FORBIDDEN");
});

test("Multilingual system supports all 23 Indian languages, RTL metadata, and auto-detection", () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 23);
  for (const lang of SUPPORTED_LANGUAGES) {
    assert.ok(i18n.hasResourceBundle(lang.code, "translation"), `Missing bundle for ${lang.code}`);
    const collegeHeading = i18n.t("college.sameBatchBadge", { lng: lang.code });
    assert.ok(collegeHeading && collegeHeading !== "college.sameBatchBadge");
  }

  assert.equal(getLanguageMeta("ur").dir, "rtl");
  assert.equal(getLanguageMeta("ks").dir, "rtl");
  assert.equal(getLanguageMeta("sd").dir, "rtl");
  assert.equal(getLanguageMeta("hi").dir, "ltr");

  assert.equal(detectBrowserLanguage(["hi-IN", "en-US"]), "hi");
  assert.equal(detectBrowserLanguage(["ta-IN"]), "ta");
  assert.equal(detectBrowserLanguage(["fr-FR", "de-DE"]), "en");
});

test("All React view components render PWIOI data and honest Demo labels cleanly via SSR", async () => {
  seedDbFn(true);
  const aaravBoot = await jsonReq<BootstrapPayload>("/api/bootstrap?userId=usr_aarav");
  const d = aaravBoot.data;

  const wrap = (el: React.ReactElement) =>
    renderToStaticMarkup(
      React.createElement(
        I18nextProvider,
        { i18n },
        React.createElement(ErrorBoundary, null, el)
      )
    );

  const overviewHtml = wrap(
    React.createElement(OverviewView, {
      currentUser: d.currentUser,
      wallet: d.wallet,
      myBookings: d.myBookings,
      mentorBookings: d.mentorBookings,
      recommendations: d.recommendations,
      onNavigate: () => {},
      onSelectOffer: () => {},
    })
  );
  assert.ok(overviewHtml.includes(ROLL_NUMBER));

  const marketHtml = wrap(
    React.createElement(MarketplaceView, {
      offers: d.offers,
      recommendations: d.recommendations,
      currentUser: d.currentUser,
      onSelectOffer: () => {},
      onGoToProfile: () => {},
    })
  );
  assert.ok(marketHtml.includes("PW Institute of Innovation (PWIOI)"));
  assert.ok(marketHtml.includes("Demo Profile"));
  assert.ok(marketHtml.includes("Demo Rating"));

  const modalHtml = wrap(
    React.createElement(BookingModal, {
      offer: d.offers[0],
      currentUser: d.currentUser,
      wallet: d.wallet,
      myBookings: d.myBookings,
      mentorBookings: d.mentorBookings,
      reviews: d.reviewsByOffer[d.offers[0].id] ?? [],
      onClose: () => {},
      onViewMySessions: () => {},
      onConfirmBooking: async () => d.myBookings[0],
    })
  );
  assert.ok(modalHtml.includes("PW Institute of Innovation (PWIOI)"));
  assert.ok(modalHtml.includes("Demo Profile"));

  assert.ok(
    wrap(
      React.createElement(MySessionsView, {
        bookings: d.myBookings,
        onExploreMarketplace: () => {},
        onCancelBooking: async () => {},
        onRateBooking: async () => {},
      })
    ).length > 50
  );

  assert.ok(
    wrap(
      React.createElement(WalletView, {
        currentUser: d.currentUser,
        wallet: d.wallet,
        transactions: d.transactions,
        onExportCsv: () => {},
      })
    ).includes("10")
  );

  assert.ok(
    wrap(
      React.createElement(CalendarView, {
        myBookings: d.myBookings,
        mentorBookings: d.mentorBookings,
        onGoToSessions: () => {},
        onGoToMentorDesk: () => {},
      })
    ).length > 50
  );

  const mentorDeskHtml = wrap(
    React.createElement(MentorDeskView, {
      currentUser: d.currentUser,
      offers: d.offers,
      mentorBookings: d.mentorBookings,
      onGoToProfile: () => {},
      onRegisterMentor: async () => {},
      onCreateOffer: async () => {},
      onUpdateOffer: async () => {},
      onAddSlot: async () => {},
      onRemoveSlot: async () => {},
      onCompleteBooking: async () => {},
    })
  );
  assert.ok(mentorDeskHtml.includes("PW Institute of Innovation (PWIOI)"));
  assert.ok(mentorDeskHtml.includes("Demo Profile"));

  const leaderboardHtml = wrap(
    React.createElement(LeaderboardView, {
      entries: d.leaderboard,
      currentUserId: d.currentUser.id,
    })
  );
  assert.ok(leaderboardHtml.includes(d.leaderboard[0].mentorName));
  assert.ok(leaderboardHtml.includes("Demo Profile"));

  const profileHtml = wrap(
    React.createElement(ProfileView, {
      profile: d.currentUser,
      verificationRequests: d.verificationRequests,
      onSaveProfile: async () => {},
      onRequestEmailCode: async () => ({
        codePreview: "123456",
        collegeEmail: d.currentUser.collegeEmail,
      }),
      onConfirmEmailCode: async () => {},
      onSubmitAdminVerification: async () => {},
      onReviewVerificationRequest: async () => {},
    })
  );
  assert.ok(profileHtml.includes("PW Institute of Innovation (PWIOI)"));
  assert.ok(profileHtml.includes("Demo Profile"));
});
