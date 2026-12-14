import express, { type Request, type Response, type NextFunction } from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { db, initSchema } from "./server/db.ts";
import { seedDatabase } from "./server/seed.ts";
import {
  AppRuleError,
  addOfferSlotRule,
  cancelBookingRule,
  claimSignupBonusRule,
  completeBookingRule,
  confirmCollegeEmailVerificationRule,
  createBookingRule,
  createMemberRule,
  createOfferRule,
  getBootstrapData,
  rateBookingRule,
  registerMentorRule,
  removeOfferSlotRule,
  requestCollegeEmailVerificationRule,
  reviewVerificationRequestRule,
  submitAdminVerificationRule,
  updateOfferRule,
  updateProfileRule,
} from "./server/rules.ts";

initSchema();
seedDatabase(false);

export const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "1mb" }));

// Safe CORS middleware allowing configured production origin or same-host origin
app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  const allowedOrigin = process.env.ALLOWED_ORIGIN || process.env.APP_URL;
  if (origin) {
    const requestHost = req.headers["x-forwarded-host"] || req.headers.host;
    const isSameOrigin = requestHost && origin.includes(String(requestHost));
    if (isSameOrigin || (allowedOrigin && origin === allowedOrigin) || process.env.NODE_ENV !== "production") {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    }
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});

function handleError(err: unknown, res: Response): void {
  if (err instanceof AppRuleError) {
    res.status(err.statusCode).json({
      error: err.message,
      errorCode: err.code,
      errorParams: err.params,
    });
    return;
  }
  console.error("API error:", err);
  const msg = err instanceof Error ? err.message : "Internal server error";
  res.status(500).json({ error: msg });
}

app.get("/api/health", (_req: Request, res: Response) => {
  try {
    const row = db.prepare("SELECT COUNT(*) AS users FROM users").get() as { users: number };
    res.json({ ok: true, users: Number(row.users), env: process.env.VERCEL ? "vercel" : "node" });
  } catch (err) {
    handleError(err, res);
  }
});

app.get("/api/bootstrap", (req: Request, res: Response) => {
  try {
    const userId = typeof req.query.userId === "string" ? req.query.userId : undefined;
    const payload = getBootstrapData(userId);
    res.json(payload);
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/users", (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const member = createMemberRule({
      name: String(body.name ?? ""),
      email: String(body.email ?? ""),
      title: String(body.title ?? ""),
      location: String(body.location ?? ""),
      bio: String(body.bio ?? ""),
      collegeName: body.collegeName != null ? String(body.collegeName) : undefined,
      universityName: body.universityName != null ? String(body.universityName) : undefined,
      course: body.course != null ? String(body.course) : undefined,
      department: body.department != null ? String(body.department) : undefined,
      academicYear: body.academicYear != null ? String(body.academicYear) : undefined,
      admissionYear: body.admissionYear != null ? Number(body.admissionYear) : undefined,
      graduationYear: body.graduationYear != null ? Number(body.graduationYear) : undefined,
      studentId: body.studentId != null ? String(body.studentId) : undefined,
      collegeEmail: body.collegeEmail != null ? String(body.collegeEmail) : undefined,
    });
    res.status(201).json({ member });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/users/:userId/claim-bonus", (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const wallet = claimSignupBonusRule(userId);
    res.json({ wallet });
  } catch (err) {
    handleError(err, res);
  }
});

app.put("/api/users/:userId/profile", (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const body = req.body ?? {};
    const profile = updateProfileRule({
      userId,
      name: String(body.name ?? ""),
      title: String(body.title ?? ""),
      location: String(body.location ?? ""),
      bio: String(body.bio ?? ""),
      course: body.course != null ? String(body.course) : undefined,
      department: body.department != null ? String(body.department) : undefined,
      academicYear: body.academicYear != null ? String(body.academicYear) : undefined,
      studentId: body.studentId != null ? String(body.studentId) : undefined,
      experienceLevel: body.experienceLevel != null ? body.experienceLevel : undefined,
      skillsKnown: Array.isArray(body.skillsKnown) ? body.skillsKnown.map(String) : [],
      skillsInterested: Array.isArray(body.skillsInterested)
        ? body.skillsInterested.map(String)
        : [],
      interestCategories: Array.isArray(body.interestCategories)
        ? body.interestCategories.map(String)
        : [],
    });
    res.json({ profile });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/users/:userId/mentor-register", (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const body = req.body ?? {};
    const profile = registerMentorRule({
      userId,
      collegeName: String(body.collegeName ?? ""),
      universityName: String(body.universityName ?? ""),
      course: String(body.course ?? ""),
      department: String(body.department ?? ""),
      academicYear: String(body.academicYear ?? ""),
      admissionYear: Number(body.admissionYear),
      graduationYear: Number(body.graduationYear),
      studentId: String(body.studentId ?? ""),
      collegeEmail: String(body.collegeEmail ?? ""),
      targetCohort: body.targetCohort === "include_seniors" ? "include_seniors" : "same_and_juniors",
    });
    res.json({ profile });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/users/:userId/verify-email/request", (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { collegeEmail } = req.body ?? {};
    const result = requestCollegeEmailVerificationRule(userId, String(collegeEmail ?? ""));
    res.json(result);
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/users/:userId/verify-email/confirm", (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { code } = req.body ?? {};
    const profile = confirmCollegeEmailVerificationRule(userId, String(code ?? ""));
    res.json({ profile });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/users/:userId/verify-admin", (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const body = req.body ?? {};
    const requestItem = submitAdminVerificationRule({
      userId,
      collegeName: String(body.collegeName ?? ""),
      universityName: String(body.universityName ?? ""),
      course: String(body.course ?? ""),
      department: String(body.department ?? ""),
      admissionYear: Number(body.admissionYear),
      graduationYear: Number(body.graduationYear),
      studentId: String(body.studentId ?? ""),
      collegeEmail: String(body.collegeEmail ?? ""),
    });
    res.status(201).json({ request: requestItem });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/verification-requests/:requestId/review", (req: Request, res: Response) => {
  try {
    const { requestId } = req.params;
    const { action, notes } = req.body ?? {};
    if (action !== "approve" && action !== "reject") {
      throw new AppRuleError("Action must be 'approve' or 'reject'.", 400);
    }
    const requestItem = reviewVerificationRequestRule({
      requestId,
      action,
      notes: notes != null ? String(notes) : undefined,
    });
    res.json({ request: requestItem });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/offers", (req: Request, res: Response) => {
  try {
    const { mentorId, title, description, category, level, duration, creditCost, targetCohort, slots } =
      req.body ?? {};
    const offer = createOfferRule({
      mentorId: String(mentorId ?? ""),
      title: String(title ?? ""),
      description: String(description ?? ""),
      category: String(category ?? ""),
      level: String(level ?? ""),
      duration: Number(duration),
      creditCost: Number(creditCost),
      targetCohort: targetCohort === "include_seniors" ? "include_seniors" : "same_and_juniors",
      slots: Array.isArray(slots) ? slots : [],
    });
    res.status(201).json({ offer });
  } catch (err) {
    handleError(err, res);
  }
});

app.put("/api/offers/:offerId", (req: Request, res: Response) => {
  try {
    const { offerId } = req.params;
    const { mentorId, title, description, category, level, duration, creditCost } = req.body ?? {};
    const offer = updateOfferRule({
      offerId,
      mentorId: String(mentorId ?? ""),
      title: String(title ?? ""),
      description: String(description ?? ""),
      category: String(category ?? ""),
      level: String(level ?? ""),
      duration: Number(duration),
      creditCost: Number(creditCost),
    });
    res.json({ offer });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/offers/:offerId/slots", (req: Request, res: Response) => {
  try {
    const { offerId } = req.params;
    const { mentorId, startTime } = req.body ?? {};
    const slot = addOfferSlotRule({
      offerId,
      mentorId: String(mentorId ?? ""),
      startTime: String(startTime ?? ""),
    });
    res.status(201).json({ slot });
  } catch (err) {
    handleError(err, res);
  }
});

app.delete("/api/slots/:slotId", (req: Request, res: Response) => {
  try {
    const { slotId } = req.params;
    const mentorId = String(req.body?.mentorId ?? req.query.mentorId ?? "");
    removeOfferSlotRule({ slotId, mentorId });
    res.json({ ok: true });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/bookings", (req: Request, res: Response) => {
  try {
    const { offerId, slotId, learnerId } = req.body ?? {};
    const booking = createBookingRule({
      offerId: String(offerId ?? ""),
      slotId: String(slotId ?? ""),
      learnerId: String(learnerId ?? ""),
    });
    res.status(201).json({ booking });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/bookings/:bookingId/cancel", (req: Request, res: Response) => {
  try {
    const { bookingId } = req.params;
    const { actorUserId } = req.body ?? {};
    const result = cancelBookingRule({
      bookingId,
      actorUserId: String(actorUserId ?? ""),
    });
    res.json(result);
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/bookings/:bookingId/complete", (req: Request, res: Response) => {
  try {
    const { bookingId } = req.params;
    const { mentorId } = req.body ?? {};
    const booking = completeBookingRule({
      bookingId,
      mentorId: String(mentorId ?? ""),
    });
    res.json({ booking });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/bookings/:bookingId/rate", (req: Request, res: Response) => {
  try {
    const { bookingId } = req.params;
    const { learnerId, rating, comment } = req.body ?? {};
    const review = rateBookingRule({
      bookingId,
      learnerId: String(learnerId ?? ""),
      rating: Number(rating),
      comment: String(comment ?? ""),
    });
    res.status(201).json({ review });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/notifications/read-all", (req: Request, res: Response) => {
  try {
    const userId = String(req.body?.userId ?? "");
    if (!userId) throw new AppRuleError("userId is required.", 400);
    db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(userId);
    res.json({ ok: true });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/notifications/:id/read", (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ?").run(id);
    res.json({ ok: true });
  } catch (err) {
    handleError(err, res);
  }
});

app.post("/api/demo/reset", (_req: Request, res: Response) => {
  try {
    seedDatabase(true);
    const payload = getBootstrapData("usr_aarav");
    res.json(payload);
  } catch (err) {
    handleError(err, res);
  }
});

app.use("/api/*", (_req: Request, res: Response) => {
  res.status(404).json({ error: "API route not found." });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  handleError(err, res);
});

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output missing.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SkillSwap server running on http://0.0.0.0:${PORT}`);
  });
}

// Do not bind a port inside Vercel Serverless Functions or test imports
if (!process.env.VERCEL && !process.env.SKILLSWAP_NO_LISTEN) {
  startServer();
}

export default app;
