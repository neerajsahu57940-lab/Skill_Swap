import { db, runInTransaction } from "./db.ts";
import { INITIAL_MEMBER_CREDITS, PRIMARY_COLLEGE } from "../src/config/constants.ts";
import { grantInitialSignupBonus, syncWalletFromLedger } from "./rules.ts";

function addHours(baseMs: number, hours: number): string {
  return new Date(baseMs + hours * 60 * 60 * 1000).toISOString();
}

function addDaysAtHour(baseDate: Date, daysOffset: number, hourUtc: number): string {
  const d = new Date(
    Date.UTC(
      baseDate.getUTCFullYear(),
      baseDate.getUTCMonth(),
      baseDate.getUTCDate() + daysOffset,
      hourUtc,
      0,
      0,
      0
    )
  );
  return d.toISOString();
}

function endIso(startIso: string, durationMinutes: number): string {
  return new Date(new Date(startIso).getTime() + durationMinutes * 60 * 1000).toISOString();
}

export function seedDatabase(forceReset = false): void {
  if (!forceReset) {
    const existingCount = db.prepare("SELECT COUNT(*) AS cnt FROM users").get() as {
      cnt: number;
    };
    const pwioiRow = db
      .prepare("SELECT id FROM colleges WHERE id = ?")
      .get(PRIMARY_COLLEGE.id) as { id?: string } | undefined;
    if (Number(existingCount.cnt) > 0 && pwioiRow?.id === PRIMARY_COLLEGE.id) {
      return;
    }
    forceReset = Number(existingCount.cnt) > 0;
  }

  runInTransaction(() => {
    if (forceReset) {
      db.exec(`
        DELETE FROM verification_requests;
        DELETE FROM notifications;
        DELETE FROM reviews;
        DELETE FROM transactions;
        DELETE FROM bookings;
        DELETE FROM availability_slots;
        DELETE FROM skill_offers;
        DELETE FROM user_interests;
        DELETE FROM wallets;
        DELETE FROM users;
        DELETE FROM colleges;
      `);
    }

    db.prepare(
      `INSERT INTO colleges (id, name, university_name, email_domain, is_primary)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      PRIMARY_COLLEGE.id,
      PRIMARY_COLLEGE.name,
      PRIMARY_COLLEGE.universityName,
      PRIMARY_COLLEGE.emailDomain,
      1
    );

    const now = new Date();
    const nowMs = now.getTime();
    const createdAt = addHours(nowMs, -240);

    // Demo student-to-student mentors strictly from PW Institute of Innovation (PWIOI)
    const members = [
      {
        id: "usr_aarav",
        name: "Aarav Mehta",
        email: "aarav.mehta@pwioi.edu.in",
        avatar: "/src/assets/images/avatar_aarav_1797243212561.jpg",
        title: "Full-Stack Web Developer · PWIOI SOT",
        location: "PWIOI Bengaluru Campus",
        bio: "2026 batch PWIOI School of Technology student building full-stack React, Next.js, and Node.js applications and mentoring peers on clean web architecture.",
        collegeId: PRIMARY_COLLEGE.id,
        collegeName: PRIMARY_COLLEGE.name,
        universityName: PRIMARY_COLLEGE.universityName,
        course: "B.Tech (SOT)",
        department: "Web & Full-Stack Engineering",
        academicYear: "2nd Year",
        admissionYear: 2026,
        graduationYear: 2030,
        studentId: "2601040067",
        collegeEmail: "aarav.mehta@pwioi.edu.in",
        verificationStatus: "verified",
        verificationMethod: "college_email",
        verifiedAdmissionYear: 2026,
        verifiedGraduationYear: 2030,
        isMentorRegistered: 1,
        experienceLevel: "Intermediate",
        isDemo: 1,
        skillsKnown: ["React", "Next.js", "TypeScript", "Node.js", "Tailwind CSS"],
        skillsInterested: ["UI/UX Design", "AI and Machine Learning", "App Development"],
        interests: ["UI/UX Design", "AI and Machine Learning"],
      },
      {
        id: "usr_diya",
        name: "Diya Sharma",
        email: "diya.sharma@pwioi.edu.in",
        avatar: "/src/assets/images/avatar_sofia_1797243213617.jpg",
        title: "Growth, Digital Marketing & Venture Lead · PWIOI SOM",
        location: "PWIOI Bengaluru Campus",
        bio: "2026 batch PWIOI School of Management student helping campus founders validate MVPs, run SEO/performance ad campaigns, and sharpen pitch decks.",
        collegeId: PRIMARY_COLLEGE.id,
        collegeName: PRIMARY_COLLEGE.name,
        universityName: PRIMARY_COLLEGE.universityName,
        course: "BBA (SOM)",
        department: "Media, Marketing & Entrepreneurship",
        academicYear: "2nd Year",
        admissionYear: 2026,
        graduationYear: 2029,
        studentId: "2602010112",
        collegeEmail: "diya.sharma@pwioi.edu.in",
        verificationStatus: "verified",
        verificationMethod: "college_email",
        verifiedAdmissionYear: 2026,
        verifiedGraduationYear: 2029,
        isMentorRegistered: 1,
        experienceLevel: "Intermediate",
        isDemo: 1,
        skillsKnown: ["Digital Marketing", "SEO & Meta Ads", "Startup Validation", "Pitch Decks"],
        skillsInterested: ["Web Development", "Video Editing"],
        interests: ["Web Development", "UI/UX Design"],
      },
      {
        id: "usr_priya",
        name: "Priya Nair",
        email: "priya.nair@pwioi.edu.in",
        avatar: "/src/assets/images/avatar_priya_1797243211754.jpg",
        title: "UI/UX & Graphic Design Mentor · PWIOI Senior",
        location: "PWIOI Bengaluru Campus",
        bio: "2025 senior batch product and visual designer at PWIOI mentoring juniors on Figma design systems, usability audits, typography, and brand graphics.",
        collegeId: PRIMARY_COLLEGE.id,
        collegeName: PRIMARY_COLLEGE.name,
        universityName: PRIMARY_COLLEGE.universityName,
        course: "B.Des",
        department: "UI/UX & Graphic Design",
        academicYear: "3rd Year",
        admissionYear: 2025,
        graduationYear: 2029,
        studentId: "2503010048",
        collegeEmail: "priya.nair@pwioi.edu.in",
        verificationStatus: "verified",
        verificationMethod: "college_email",
        verifiedAdmissionYear: 2025,
        verifiedGraduationYear: 2029,
        isMentorRegistered: 1,
        experienceLevel: "Advanced",
        isDemo: 1,
        skillsKnown: ["Figma Design Systems", "UX Research", "Brand Identity", "Typography"],
        skillsInterested: ["AI and Machine Learning", "Entrepreneurship"],
        interests: ["AI and Machine Learning", "Entrepreneurship"],
      },
      {
        id: "usr_kabir",
        name: "Kabir Deshmukh",
        email: "kabir.deshmukh@pwioi.edu.in",
        avatar: "/src/assets/images/avatar_kenji_1797243212511.jpg",
        title: "Mobile App & Creator Media Mentor · PWIOI Senior",
        location: "PWIOI Bengaluru Campus",
        bio: "2025 senior batch PWIOI builder shipping Flutter/Kotlin mobile apps and producing campus hackathon showcase reels in Premiere Pro and DaVinci Resolve.",
        collegeId: PRIMARY_COLLEGE.id,
        collegeName: PRIMARY_COLLEGE.name,
        universityName: PRIMARY_COLLEGE.universityName,
        course: "B.Tech (SOT)",
        department: "App & Mobile Development",
        academicYear: "3rd Year",
        admissionYear: 2025,
        graduationYear: 2029,
        studentId: "2501040091",
        collegeEmail: "kabir.deshmukh@pwioi.edu.in",
        verificationStatus: "verified",
        verificationMethod: "college_email",
        verifiedAdmissionYear: 2025,
        verifiedGraduationYear: 2029,
        isMentorRegistered: 1,
        experienceLevel: "Advanced",
        isDemo: 1,
        skillsKnown: ["Flutter", "React Native", "Kotlin", "Premiere Pro", "DaVinci Resolve"],
        skillsInterested: ["Entrepreneurship", "Digital Marketing"],
        interests: ["Entrepreneurship", "Digital Marketing"],
      },
      {
        id: "usr_rohan",
        name: "Rohan Kulkarni",
        email: "rohan.kulkarni@pwioi.edu.in",
        avatar: "/src/assets/images/avatar_marcus_1797243213363.jpg",
        title: "AI, Machine Learning & Python Lead · PWIOI Senior",
        location: "PWIOI Bengaluru Campus",
        bio: "2024 senior batch AI & ML researcher at PWIOI mentoring students on PyTorch training pipelines, RAG systems, and clean Python engineering.",
        collegeId: PRIMARY_COLLEGE.id,
        collegeName: PRIMARY_COLLEGE.name,
        universityName: PRIMARY_COLLEGE.universityName,
        course: "B.Tech (SOT)",
        department: "AI & Machine Learning",
        academicYear: "4th Year",
        admissionYear: 2024,
        graduationYear: 2028,
        studentId: "2401020019",
        collegeEmail: "rohan.kulkarni@pwioi.edu.in",
        verificationStatus: "verified",
        verificationMethod: "college_email",
        verifiedAdmissionYear: 2024,
        verifiedGraduationYear: 2028,
        isMentorRegistered: 1,
        experienceLevel: "Advanced",
        isDemo: 1,
        skillsKnown: ["PyTorch", "LLMs & RAG", "Scikit-Learn", "Python"],
        skillsInterested: ["Web Development", "Entrepreneurship"],
        interests: ["Web Development", "Entrepreneurship"],
      },
      {
        id: "usr_elena",
        name: "Elena Iyer",
        email: "elena.iyer@pwioi.edu.in",
        avatar: "/src/assets/images/avatar_elena_1797243212651.jpg",
        title: "DSA, Java & C++ Systems Mentor · PWIOI Senior",
        location: "PWIOI Bengaluru Campus",
        bio: "2024 senior batch PWIOI SOT mentor helping peers master Data Structures, Dynamic Programming, C++ STL, and Java OOP for technical interviews.",
        collegeId: PRIMARY_COLLEGE.id,
        collegeName: PRIMARY_COLLEGE.name,
        universityName: PRIMARY_COLLEGE.universityName,
        course: "B.Tech (SOT)",
        department: "DSA & Competitive Coding",
        academicYear: "4th Year",
        admissionYear: 2024,
        graduationYear: 2028,
        studentId: "2401050031",
        collegeEmail: "elena.iyer@pwioi.edu.in",
        verificationStatus: "verified",
        verificationMethod: "admin_approved",
        verifiedAdmissionYear: 2024,
        verifiedGraduationYear: 2028,
        isMentorRegistered: 1,
        experienceLevel: "Advanced",
        isDemo: 1,
        skillsKnown: ["Data Structures & Algorithms", "C++ STL", "Java", "Dynamic Programming"],
        skillsInterested: ["Digital Marketing", "UI/UX Design"],
        interests: ["Digital Marketing", "Entrepreneurship"],
      },
      {
        id: "usr_ananya",
        name: "Ananya Verma",
        email: "ananya.verma@pwioi.edu.in",
        avatar: "/src/assets/images/avatar_sofia_1797243213617.jpg",
        title: "1st Year BCA · PWIOI Junior Batch",
        location: "PWIOI Bengaluru Campus",
        bio: "2027 incoming PWIOI student learning from senior batches across Web, App, AI, and DSA; restricted from mentoring senior batches.",
        collegeId: PRIMARY_COLLEGE.id,
        collegeName: PRIMARY_COLLEGE.name,
        universityName: PRIMARY_COLLEGE.universityName,
        course: "BCA",
        department: "DSA & Competitive Coding",
        academicYear: "1st Year",
        admissionYear: 2027,
        graduationYear: 2030,
        studentId: "2701040084",
        collegeEmail: "ananya.verma@pwioi.edu.in",
        verificationStatus: "verified",
        verificationMethod: "college_email",
        verifiedAdmissionYear: 2027,
        verifiedGraduationYear: 2030,
        isMentorRegistered: 1,
        experienceLevel: "Beginner",
        isDemo: 1,
        skillsKnown: ["Python Basics", "C++ Syntax"],
        skillsInterested: ["Web Development", "UI/UX Design", "Data Structures and Algorithms"],
        interests: ["Web Development", "Data Structures and Algorithms"],
      },
    ];

    const insertUser = db.prepare(
      `INSERT INTO users (
        id, name, email, avatar, title, location, bio,
        college_id, college_name, university_name, course, department, academic_year,
        admission_year, batch, graduation_year, student_id, college_email,
        verification_status, verification_method, verified_admission_year, verified_graduation_year,
        is_mentor_registered, experience_level, is_demo, skills_known, skills_interested, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertWallet = db.prepare(
      `INSERT INTO wallets (user_id, initial_credits, balance, updated_at)
       VALUES (?, ?, ?, ?)`
    );
    const insertInterest = db.prepare(
      `INSERT INTO user_interests (id, user_id, category, interest_type)
       VALUES (?, ?, ?, 'topic')`
    );

    members.forEach((m, idx) => {
      insertUser.run(
        m.id,
        m.name,
        m.email,
        m.avatar,
        m.title,
        m.location,
        m.bio,
        m.collegeId,
        m.collegeName,
        m.universityName,
        m.course,
        m.department,
        m.academicYear,
        m.admissionYear,
        String(m.admissionYear),
        m.graduationYear,
        m.studentId,
        m.collegeEmail,
        m.verificationStatus,
        m.verificationMethod,
        m.verifiedAdmissionYear,
        m.verifiedGraduationYear,
        m.isMentorRegistered,
        m.experienceLevel,
        m.isDemo,
        JSON.stringify(m.skillsKnown),
        JSON.stringify(m.skillsInterested),
        addHours(nowMs, -240 + idx)
      );
      insertWallet.run(m.id, INITIAL_MEMBER_CREDITS, INITIAL_MEMBER_CREDITS, createdAt);
      grantInitialSignupBonus(m.id, addHours(nowMs, -240 + idx));
      m.interests.forEach((cat, cIdx) => {
        insertInterest.run(`INT-${m.id}-${cIdx}`, m.id, cat);
      });
    });

    // 17 eligible PWIOI campus offers spanning all 10 domains + 1 2027 junior-only offer (ofr_18)
    const offers = [
      {
        id: "ofr_01",
        mentorId: "usr_aarav",
        title: "Full-Stack Next.js, TypeScript & REST API Architecture",
        description:
          "Hands-on architecture clinic covering server/client state, typed API endpoints, authentication flows, and deployment checklists.",
        category: "Web Development",
        level: "Advanced",
        duration: 60,
        creditCost: 4,
      },
      {
        id: "ofr_02",
        mentorId: "usr_aarav",
        title: "React State, Hooks & Responsive Tailwind Layouts",
        description:
          "Debug component re-renders, structure modular hooks, and build crisp mobile-first layouts in Tailwind CSS.",
        category: "Web Development",
        level: "Intermediate",
        duration: 30,
        creditCost: 3,
      },
      {
        id: "ofr_03",
        mentorId: "usr_kabir",
        title: "Cross-Platform App Development with Flutter & React Native",
        description:
          "Structure clean navigation stacks, offline caching, and smooth 60fps list animations for Android and iOS builds.",
        category: "App Development",
        level: "Intermediate",
        duration: 60,
        creditCost: 4,
      },
      {
        id: "ofr_04",
        mentorId: "usr_kabir",
        title: "Android Kotlin Basics & Mobile API Integration",
        description:
          "Pair-program your first Kotlin Compose screens, form validation, and async JSON data fetching.",
        category: "App Development",
        level: "Beginner",
        duration: 30,
        creditCost: 2,
      },
      {
        id: "ofr_05",
        mentorId: "usr_rohan",
        title: "Applied LLMs, RAG Pipelines & Model Evaluation",
        description:
          "Design document chunking, hybrid retrieval, and reproducible evaluation suites for real-world AI applications.",
        category: "AI and Machine Learning",
        level: "Advanced",
        duration: 60,
        creditCost: 5,
      },
      {
        id: "ofr_06",
        mentorId: "usr_rohan",
        title: "PyTorch Training Loops & Gradient Debugging",
        description:
          "Diagnose overfitting, memory bottlenecks, and tensor shape mismatches with structured ML workflows.",
        category: "AI and Machine Learning",
        level: "Intermediate",
        duration: 30,
        creditCost: 3,
      },
      {
        id: "ofr_07",
        mentorId: "usr_elena",
        title: "Trees, Graphs & Dynamic Programming Interview Prep",
        description:
          "Break down state transitions, BFS/DFS traversal templates, and time-space optimization for technical rounds.",
        category: "Data Structures and Algorithms",
        level: "Advanced",
        duration: 60,
        creditCost: 4,
      },
      {
        id: "ofr_08",
        mentorId: "usr_elena",
        title: "Sliding Window, Two Pointers & Recursion Patterns",
        description:
          "Build intuition for array and string problems with dry-run walkthroughs and clean edge-case checks.",
        category: "Data Structures and Algorithms",
        level: "Intermediate",
        duration: 30,
        creditCost: 2,
      },
      {
        id: "ofr_09",
        mentorId: "usr_elena",
        title: "Modern C++ STL & Java OOP Mastery",
        description:
          "Compare memory models, STL containers, Java Collections, and clean object-oriented design patterns.",
        category: "Java, Python and C++",
        level: "Intermediate",
        duration: 60,
        creditCost: 3,
      },
      {
        id: "ofr_10",
        mentorId: "usr_rohan",
        title: "Clean Python Scripting & Algorithmic Problem Solving",
        description:
          "Master list comprehensions, generators, type hints, and Pythonic data manipulation from scratch.",
        category: "Java, Python and C++",
        level: "Beginner",
        duration: 30,
        creditCost: 2,
      },
      {
        id: "ofr_11",
        mentorId: "usr_priya",
        title: "Figma Design Systems, Auto-Layout & Semantic Tokens",
        description:
          "Build scalable component libraries, light/dark color tokens, and developer-ready specs in Figma.",
        category: "UI/UX Design",
        level: "Advanced",
        duration: 60,
        creditCost: 4,
      },
      {
        id: "ofr_12",
        mentorId: "usr_priya",
        title: "UX Usability Critique for Student Projects",
        description:
          "Live walkthrough of your web or mobile prototype to spot navigation friction and contrast/accessibility gaps.",
        category: "UI/UX Design",
        level: "Beginner",
        duration: 30,
        creditCost: 2,
      },
      {
        id: "ofr_13",
        mentorId: "usr_priya",
        title: "Brand Identity, Poster Typography & Visual Grids",
        description:
          "Learn hierarchy, grid alignment, and color pairing for club posters, social creatives, and startup branding.",
        category: "Graphic Design",
        level: "Intermediate",
        duration: 30,
        creditCost: 2,
      },
      {
        id: "ofr_14",
        mentorId: "usr_kabir",
        title: "Short-Form Video Editing, Pacing & Color Grading",
        description:
          "Craft crisp hackathon demos and creator reels with clean audio mixing, J-cuts, and LUT grading in Premiere/DaVinci.",
        category: "Video Editing",
        level: "Beginner",
        duration: 30,
        creditCost: 2,
      },
      {
        id: "ofr_15",
        mentorId: "usr_diya",
        title: "SEO, Performance Ads & Campus Growth Funnels",
        description:
          "Plan keyword clusters, conversion landing pages, and measurable Meta/Google ad experiments on a student budget.",
        category: "Digital Marketing",
        level: "Intermediate",
        duration: 30,
        creditCost: 2,
      },
      {
        id: "ofr_16",
        mentorId: "usr_diya",
        title: "Startup Idea Validation, MVP Scope & Pitch Deck Clinic",
        description:
          "Stress-test your campus startup problem statement, user discovery script, and 8-slide demo-day pitch.",
        category: "Entrepreneurship",
        level: "Beginner",
        duration: 60,
        creditCost: 3,
      },
      {
        id: "ofr_17",
        mentorId: "usr_priya",
        title: "1-on-1 Design Case Study & Portfolio Review",
        description:
          "Focused critique of one UX or graphic design case study for internships and campus placements.",
        category: "UI/UX Design",
        level: "Beginner",
        duration: 30,
        creditCost: 1,
      },
      {
        id: "ofr_18",
        mentorId: "usr_ananya",
        title: "First-Year Python & C++ Syntax Warmup (2027 Junior)",
        description:
          "Peer warmup for 2027 incoming batch students; strictly restricted from mentoring 2024–2026 senior batches.",
        category: "Java, Python and C++",
        level: "Beginner",
        duration: 30,
        creditCost: 1,
      },
    ];

    const insertOffer = db.prepare(
      `INSERT INTO skill_offers (id, mentor_id, title, description, category, level, duration, credit_cost, avg_rating, review_count, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1, ?)`
    );

    offers.forEach((o, i) => {
      insertOffer.run(
        o.id,
        o.mentorId,
        o.title,
        o.description,
        o.category,
        o.level,
        o.duration,
        o.creditCost,
        addHours(nowMs, -180 + i)
      );
    });

    const insertSlot = db.prepare(
      `INSERT INTO availability_slots (id, offer_id, start_time, end_time, is_booked)
       VALUES (?, ?, ?, ?, ?)`
    );

    const offerMap = new Map(offers.map((o) => [o.id, o]));
    const slotHours = [10, 14, 16, 11, 17];
    offers.forEach((o, offerIdx) => {
      if (o.id === "ofr_17") return; // Keep ofr_17 with 1 booked slot -> Fully Booked
      for (let d = 1; d <= 5; d++) {
        const dayOffset = d + (offerIdx % 2);
        const hr = slotHours[(offerIdx + d) % slotHours.length];
        const sTime = addDaysAtHour(now, dayOffset, hr);
        const eTime = endIso(sTime, o.duration);
        insertSlot.run(`slt_${o.id}_d${d}`, o.id, sTime, eTime, 0);
      }
    });

    const specialSlots: Array<{
      id: string;
      offerId: string;
      startTime: string;
      isBooked: number;
    }> = [
      { id: "slt_hist_01", offerId: "ofr_01", startTime: addHours(nowMs, -48), isBooked: 1 },
      { id: "slt_hist_02", offerId: "ofr_15", startTime: addHours(nowMs, -36), isBooked: 1 },
      { id: "slt_hist_03", offerId: "ofr_06", startTime: addHours(nowMs, -72), isBooked: 1 },
      { id: "slt_hist_04", offerId: "ofr_11", startTime: addHours(nowMs, -52), isBooked: 1 },
      { id: "slt_hist_05", offerId: "ofr_08", startTime: addHours(nowMs, -28), isBooked: 1 },
      { id: "slt_hist_06", offerId: "ofr_03", startTime: addHours(nowMs, -60), isBooked: 1 },
      { id: "slt_ready_complete", offerId: "ofr_02", startTime: addHours(nowMs, -2), isBooked: 1 },
      { id: "slt_aarav_6h", offerId: "ofr_12", startTime: addHours(nowMs, 6), isBooked: 1 },
      { id: "slt_priya_5h", offerId: "ofr_07", startTime: addHours(nowMs, 5), isBooked: 1 },
      { id: "slt_rohan_45m", offerId: "ofr_09", startTime: addHours(nowMs, 0.75), isBooked: 1 },
      { id: "slt_ananya_future", offerId: "ofr_04", startTime: addHours(nowMs, 30), isBooked: 1 },
      { id: "slt_cancelled_01", offerId: "ofr_08", startTime: addHours(nowMs, 48), isBooked: 0 },
      { id: "slt_ananya_2", offerId: "ofr_12", startTime: addHours(nowMs, 20), isBooked: 1 },
      { id: "slt_ananya_3", offerId: "ofr_15", startTime: addHours(nowMs, 44), isBooked: 1 },
      { id: "slt_ofr17_full", offerId: "ofr_17", startTime: addHours(nowMs, 52), isBooked: 1 },
    ];

    for (const sp of specialSlots) {
      const o = offerMap.get(sp.offerId)!;
      insertSlot.run(sp.id, sp.offerId, sp.startTime, endIso(sp.startTime, o.duration), sp.isBooked);
    }

    const insertBooking = db.prepare(
      `INSERT INTO bookings (id, offer_id, slot_id, learner_id, mentor_id, status, credit_cost, refund_amount, created_at, completed_at, cancelled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertTx = db.prepare(
      `INSERT INTO transactions (id, user_id, booking_id, type, amount, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertReview = db.prepare(
      `INSERT INTO reviews (id, booking_id, offer_id, learner_id, mentor_id, rating, comment, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );

    // 1. BK-1001: Diya (2026) booked Aarav (2026 Same Batch) -> Completed + Demo Review
    insertBooking.run(
      "BK-1001",
      "ofr_01",
      "slt_hist_01",
      "usr_diya",
      "usr_aarav",
      "Completed",
      4,
      0,
      addHours(nowMs, -72),
      addHours(nowMs, -47),
      null
    );
    insertTx.run(
      "TX-1001A",
      "usr_diya",
      "BK-1001",
      "Booking Deduction",
      -4,
      'Booked "Full-Stack Next.js, TypeScript & REST API Architecture" with Aarav Mehta',
      addHours(nowMs, -72)
    );
    insertTx.run(
      "TX-1001B",
      "usr_aarav",
      "BK-1001",
      "Mentor Earning",
      4,
      'Earned from mentoring "Full-Stack Next.js, TypeScript & REST API Architecture" with Diya Sharma',
      addHours(nowMs, -47)
    );
    insertReview.run(
      "RV-1001",
      "BK-1001",
      "ofr_01",
      "usr_diya",
      "usr_aarav",
      5,
      "[Demo Review] Clear step-by-step walkthrough of Next.js routing and typed API validation.",
      addHours(nowMs, -46)
    );

    // 2. BK-1002: Aarav (2026) booked Diya (2026 Same Batch) -> Completed (UNRATED for rating test)
    insertBooking.run(
      "BK-1002",
      "ofr_15",
      "slt_hist_02",
      "usr_aarav",
      "usr_diya",
      "Completed",
      2,
      0,
      addHours(nowMs, -60),
      addHours(nowMs, -35),
      null
    );
    insertTx.run(
      "TX-1002A",
      "usr_aarav",
      "BK-1002",
      "Booking Deduction",
      -2,
      'Booked "SEO, Performance Ads & Campus Growth Funnels" with Diya Sharma',
      addHours(nowMs, -60)
    );
    insertTx.run(
      "TX-1002B",
      "usr_diya",
      "BK-1002",
      "Mentor Earning",
      2,
      'Earned from mentoring "SEO, Performance Ads & Campus Growth Funnels" with Aarav Mehta',
      addHours(nowMs, -35)
    );

    // 3. BK-1003: Priya (2025) booked Rohan (2024 Senior) -> Completed + Demo Review
    insertBooking.run(
      "BK-1003",
      "ofr_06",
      "slt_hist_03",
      "usr_priya",
      "usr_rohan",
      "Completed",
      3,
      0,
      addHours(nowMs, -96),
      addHours(nowMs, -71),
      null
    );
    insertTx.run(
      "TX-1003A",
      "usr_priya",
      "BK-1003",
      "Booking Deduction",
      -3,
      'Booked "PyTorch Training Loops & Gradient Debugging" with Rohan Kulkarni',
      addHours(nowMs, -96)
    );
    insertTx.run(
      "TX-1003B",
      "usr_rohan",
      "BK-1003",
      "Mentor Earning",
      3,
      'Earned from mentoring "PyTorch Training Loops & Gradient Debugging" with Priya Nair',
      addHours(nowMs, -71)
    );
    insertReview.run(
      "RV-1003",
      "BK-1003",
      "ofr_06",
      "usr_priya",
      "usr_rohan",
      5,
      "[Demo Review] Helped isolate a dataloader bottleneck and gradient scaling bug quickly.",
      addHours(nowMs, -70)
    );

    // 4. BK-1004: Diya (2026) booked Priya (2025 Senior) -> Completed + Demo Review
    insertBooking.run(
      "BK-1004",
      "ofr_11",
      "slt_hist_04",
      "usr_diya",
      "usr_priya",
      "Completed",
      4,
      0,
      addHours(nowMs, -80),
      addHours(nowMs, -51),
      null
    );
    insertTx.run(
      "TX-1004A",
      "usr_diya",
      "BK-1004",
      "Booking Deduction",
      -4,
      'Booked "Figma Design Systems, Auto-Layout & Semantic Tokens" with Priya Nair',
      addHours(nowMs, -80)
    );
    insertTx.run(
      "TX-1004B",
      "usr_priya",
      "BK-1004",
      "Mentor Earning",
      4,
      'Earned from mentoring "Figma Design Systems, Auto-Layout & Semantic Tokens" with Diya Sharma',
      addHours(nowMs, -51)
    );
    insertReview.run(
      "RV-1004",
      "BK-1004",
      "ofr_11",
      "usr_diya",
      "usr_priya",
      5,
      "[Demo Review] Clean token naming structure that translated straight into Tailwind utilities.",
      addHours(nowMs, -50)
    );

    // 5. BK-1005: Priya (2025) booked Elena (2024 Senior) -> Completed + Demo Review
    insertBooking.run(
      "BK-1005",
      "ofr_08",
      "slt_hist_05",
      "usr_priya",
      "usr_elena",
      "Completed",
      2,
      0,
      addHours(nowMs, -55),
      addHours(nowMs, -27),
      null
    );
    insertTx.run(
      "TX-1005A",
      "usr_priya",
      "BK-1005",
      "Booking Deduction",
      -2,
      'Booked "Sliding Window, Two Pointers & Recursion Patterns" with Elena Iyer',
      addHours(nowMs, -55)
    );
    insertTx.run(
      "TX-1005B",
      "usr_elena",
      "BK-1005",
      "Mentor Earning",
      2,
      'Earned from mentoring "Sliding Window, Two Pointers & Recursion Patterns" with Priya Nair',
      addHours(nowMs, -27)
    );
    insertReview.run(
      "RV-1005",
      "BK-1005",
      "ofr_08",
      "usr_priya",
      "usr_elena",
      4,
      "[Demo Review] Great dry-run drills for sliding window invariants and edge cases.",
      addHours(nowMs, -26)
    );

    // 6. BK-1016: Aarav (2026) booked Kabir (2025 Senior) -> Completed + Demo Review
    insertBooking.run(
      "BK-1016",
      "ofr_03",
      "slt_hist_06",
      "usr_aarav",
      "usr_kabir",
      "Completed",
      4,
      0,
      addHours(nowMs, -84),
      addHours(nowMs, -59),
      null
    );
    insertTx.run(
      "TX-1016A",
      "usr_aarav",
      "BK-1016",
      "Booking Deduction",
      -4,
      'Booked "Cross-Platform App Development with Flutter & React Native" with Kabir Deshmukh',
      addHours(nowMs, -84)
    );
    insertTx.run(
      "TX-1016B",
      "usr_kabir",
      "BK-1016",
      "Mentor Earning",
      4,
      'Earned from mentoring "Cross-Platform App Development with Flutter & React Native" with Aarav Mehta',
      addHours(nowMs, -59)
    );
    insertReview.run(
      "RV-1006",
      "BK-1016",
      "ofr_03",
      "usr_aarav",
      "usr_kabir",
      5,
      "[Demo Review] Practical breakdown of state management and offline storage in Flutter.",
      addHours(nowMs, -58)
    );

    // 7. BK-1006: Diya (2026) booked Aarav (2026 Same Batch), started 2h ago -> Ready for Mentor Desk completion!
    insertBooking.run(
      "BK-1006",
      "ofr_02",
      "slt_ready_complete",
      "usr_diya",
      "usr_aarav",
      "Booked",
      3,
      0,
      addHours(nowMs, -24),
      null,
      null
    );
    insertTx.run(
      "TX-1006A",
      "usr_diya",
      "BK-1006",
      "Booking Deduction",
      -3,
      'Booked "React State, Hooks & Responsive Tailwind Layouts" with Aarav Mehta',
      addHours(nowMs, -24)
    );

    // 8. BK-1007: Aarav (2026) booked Priya (2025 Senior), +6h -> Status 'Booked'
    insertBooking.run(
      "BK-1007",
      "ofr_12",
      "slt_aarav_6h",
      "usr_aarav",
      "usr_priya",
      "Booked",
      2,
      0,
      addHours(nowMs, -12),
      null,
      null
    );
    insertTx.run(
      "TX-1007A",
      "usr_aarav",
      "BK-1007",
      "Booking Deduction",
      -2,
      'Booked "UX Usability Critique for Student Projects" with Priya Nair',
      addHours(nowMs, -12)
    );

    // 9. BK-1008: Priya (2025) booked Elena (2024 Senior), +5h -> Status 'Booked'
    insertBooking.run(
      "BK-1008",
      "ofr_07",
      "slt_priya_5h",
      "usr_priya",
      "usr_elena",
      "Booked",
      4,
      0,
      addHours(nowMs, -10),
      null,
      null
    );
    insertTx.run(
      "TX-1008A",
      "usr_priya",
      "BK-1008",
      "Booking Deduction",
      -4,
      'Booked "Trees, Graphs & Dynamic Programming Interview Prep" with Elena Iyer',
      addHours(nowMs, -10)
    );

    // 10. BK-1009: Rohan (2024) booked Elena (2024 Same Batch), +45m -> Status 'Booked'
    insertBooking.run(
      "BK-1009",
      "ofr_09",
      "slt_rohan_45m",
      "usr_rohan",
      "usr_elena",
      "Booked",
      3,
      0,
      addHours(nowMs, -8),
      null,
      null
    );
    insertTx.run(
      "TX-1009A",
      "usr_rohan",
      "BK-1009",
      "Booking Deduction",
      -3,
      'Booked "Modern C++ STL & Java OOP Mastery" with Elena Iyer',
      addHours(nowMs, -8)
    );

    // 11..13. Ananya (2027 Junior) has 3 active bookings with PWIOI Senior mentors -> tests 3-booking cap
    const ananyaBookings = [
      {
        id: "BK-1010",
        offerId: "ofr_04",
        slotId: "slt_ananya_future",
        mentorId: "usr_kabir",
        cost: 2,
        title: "Android Kotlin Basics & Mobile API Integration",
        mentorName: "Kabir Deshmukh",
      },
      {
        id: "BK-1012",
        offerId: "ofr_12",
        slotId: "slt_ananya_2",
        mentorId: "usr_priya",
        cost: 2,
        title: "UX Usability Critique for Student Projects",
        mentorName: "Priya Nair",
      },
      {
        id: "BK-1013",
        offerId: "ofr_15",
        slotId: "slt_ananya_3",
        mentorId: "usr_diya",
        cost: 2,
        title: "SEO, Performance Ads & Campus Growth Funnels",
        mentorName: "Diya Sharma",
      },
    ];
    ananyaBookings.forEach((ab, i) => {
      const ts = addHours(nowMs, -14 + i);
      insertBooking.run(
        ab.id,
        ab.offerId,
        ab.slotId,
        "usr_ananya",
        ab.mentorId,
        "Booked",
        ab.cost,
        0,
        ts,
        null,
        null
      );
      insertTx.run(
        `TX-${ab.id}`,
        "usr_ananya",
        ab.id,
        "Booking Deduction",
        -ab.cost,
        `Booked "${ab.title}" with ${ab.mentorName}`,
        ts
      );
    });

    // 14. BK-1011: Diya (2026) booked Elena (2024 Senior) and Cancelled >= 2h before -> 100% refund
    insertBooking.run(
      "BK-1011",
      "ofr_08",
      "slt_cancelled_01",
      "usr_diya",
      "usr_elena",
      "Cancelled",
      2,
      2,
      addHours(nowMs, -20),
      null,
      addHours(nowMs, -15)
    );
    insertTx.run(
      "TX-1011A",
      "usr_diya",
      "BK-1011",
      "Booking Deduction",
      -2,
      'Booked "Sliding Window, Two Pointers & Recursion Patterns" with Elena Iyer',
      addHours(nowMs, -20)
    );
    insertTx.run(
      "TX-1011B",
      "usr_diya",
      "BK-1011",
      "Refund",
      2,
      '100% refund for cancelling "Sliding Window, Two Pointers & Recursion Patterns" (BK-1011)',
      addHours(nowMs, -15)
    );

    // 15. BK-1015: Diya (2026) booked Priya's (2025) ofr_17 -> makes ofr_17 Fully Booked
    insertBooking.run(
      "BK-1015",
      "ofr_17",
      "slt_ofr17_full",
      "usr_diya",
      "usr_priya",
      "Booked",
      1,
      0,
      addHours(nowMs, -4),
      null,
      null
    );
    insertTx.run(
      "TX-1015A",
      "usr_diya",
      "BK-1015",
      "Booking Deduction",
      -1,
      'Booked "1-on-1 Design Case Study & Portfolio Review" with Priya Nair',
      addHours(nowMs, -4)
    );

    // Seed an Admin Verification Queue sample for PWIOI
    db.prepare(
      `INSERT INTO verification_requests (
        id, user_id, college_name, university_name, course, department,
        admission_year, graduation_year, student_id, college_email, status, notes, created_at, reviewed_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 'PWIOI Student ID & campus registrar verified (Demo)', ?, ?)`
    ).run(
      "VR-1000",
      "usr_elena",
      PRIMARY_COLLEGE.name,
      PRIMARY_COLLEGE.universityName,
      "B.Tech (SOT)",
      "DSA & Competitive Coding",
      2024,
      2028,
      "2401050031",
      "elena.iyer@pwioi.edu.in",
      addHours(nowMs, -220),
      addHours(nowMs, -218)
    );

    // Sync offer ratings from seeded reviews
    const ratedOffers = db
      .prepare(
        `SELECT offer_id, AVG(rating) AS avg_rating, COUNT(*) AS cnt
         FROM reviews
         GROUP BY offer_id`
      )
      .all() as Array<{ offer_id: string; avg_rating: number; cnt: number }>;

    for (const ro of ratedOffers) {
      db.prepare("UPDATE skill_offers SET avg_rating = ?, review_count = ? WHERE id = ?").run(
        Number(Number(ro.avg_rating).toFixed(2)),
        Number(ro.cnt),
        ro.offer_id
      );
    }

    for (const m of members) {
      syncWalletFromLedger(m.id);
    }

    const insertNotif = db.prepare(
      `INSERT INTO notifications (id, user_id, type, title, message, related_id, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertNotif.run(
      "NT-01",
      "usr_aarav",
      "credits_earned",
      "Credits Earned (Demo)",
      'Completed "Full-Stack Next.js, TypeScript & REST API Architecture" with Diya Sharma (PWIOI 2026 Batch). +4 credits added to your wallet.',
      "BK-1001",
      1,
      addHours(nowMs, -47)
    );
    insertNotif.run(
      "NT-02",
      "usr_aarav",
      "session_completed",
      "Rate Your Completed Session",
      'Your session "SEO, Performance Ads & Campus Growth Funnels" is complete. Share a 1–5 star rating in My Sessions.',
      "BK-1002",
      0,
      addHours(nowMs, -35)
    );
    insertNotif.run(
      "NT-03",
      "usr_aarav",
      "booking_confirmed",
      "Booking Confirmed",
      'Booked "UX Usability Critique for Student Projects" with Priya Nair (PWIOI 2025 Senior, BK-1007).',
      "BK-1007",
      0,
      addHours(nowMs, -12)
    );
  });
}
