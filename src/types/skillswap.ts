export type SkillLevel = "Beginner" | "Intermediate" | "Advanced";
export type SessionStatus = "Booked" | "Completed" | "Cancelled";
export type TransactionType = "Signup Bonus" | "Booking Deduction" | "Refund" | "Mentor Earning";
export type VerificationStatus = "verified" | "pending" | "unverified";
export type VerificationMethod = "college_email" | "admin_approved" | "none";
export type SeniorityRelation = "SAME BATCH" | "SENIOR";

export interface UserInterest {
  id: string;
  userId: string;
  category: string;
  interestType: "known" | "interested" | "topic";
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar: string;
  title: string;
  location: string;
  bio: string;
  collegeId: string;
  collegeName: string;
  universityName: string;
  course: string;
  department: string;
  academicYear: string;
  admissionYear: number;
  batch: string;
  graduationYear: number;
  studentId: string;
  collegeEmail: string;
  verificationStatus: VerificationStatus;
  verificationMethod: VerificationMethod;
  verifiedAdmissionYear: number | null;
  verifiedGraduationYear: number | null;
  isMentorRegistered: boolean;
  experienceLevel: SkillLevel;
  isDemo: boolean;
  skillsKnown: string[];
  skillsInterested: string[];
  interests: UserInterest[];
  createdAt: string;
}

export interface VerificationRequestItem {
  id: string;
  userId: string;
  userName: string;
  collegeName: string;
  universityName: string;
  course: string;
  department: string;
  admissionYear: number;
  graduationYear: number;
  studentId: string;
  collegeEmail: string;
  status: "pending" | "approved" | "rejected";
  notes: string;
  createdAt: string;
  reviewedAt: string | null;
}

export interface WalletSummary {
  userId: string;
  initialCredits: number;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  totalRefunded: number;
  ledgerVerified: boolean;
  updatedAt: string;
}

export interface LedgerTransaction {
  id: string;
  userId: string;
  bookingId: string | null;
  type: TransactionType;
  amount: number;
  description: string;
  createdAt: string;
  offerTitle?: string | null;
}

export interface AvailabilitySlot {
  id: string;
  offerId: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
}

export interface SkillOffer {
  id: string;
  mentorId: string;
  mentorName: string;
  mentorAvatar: string;
  mentorTitle: string;
  mentorCollegeId: string;
  mentorCollegeName: string;
  mentorUniversityName: string;
  mentorCourse: string;
  mentorDepartment: string;
  mentorAcademicYear: string;
  mentorBatch: string;
  mentorAdmissionYear: number;
  mentorGraduationYear: number;
  mentorVerificationStatus: VerificationStatus;
  mentorBio: string;
  mentorSkills: string[];
  mentorExperienceLevel: SkillLevel;
  mentorIsDemo: boolean;
  seniorityBadge: SeniorityRelation;
  title: string;
  description: string;
  category: string;
  level: SkillLevel;
  duration: 30 | 60;
  creditCost: number;
  avgRating: number;
  reviewCount: number;
  isDemo: boolean;
  hasDemoReviews: boolean;
  createdAt: string;
  slots: AvailabilitySlot[];
  availableSlotCount: number;
  isFullyBooked: boolean;
}

export interface ReviewItem {
  id: string;
  bookingId: string;
  offerId: string;
  learnerId: string;
  learnerName: string;
  learnerAvatar: string;
  mentorId: string;
  rating: number;
  comment: string;
  isDemo: boolean;
  createdAt: string;
}

export interface BookingRecord {
  id: string;
  offerId: string;
  slotId: string;
  learnerId: string;
  mentorId: string;
  status: SessionStatus;
  creditCost: number;
  refundAmount: number;
  createdAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  startTime: string;
  endTime: string;
  duration: 30 | 60;
  skillTitle: string;
  skillCategory: string;
  skillLevel: SkillLevel;
  mentorName: string;
  mentorAvatar: string;
  mentorTitle: string;
  learnerName: string;
  learnerAvatar: string;
  learnerTitle: string;
  review: ReviewItem | null;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  relatedId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface LeaderboardEntry {
  mentorId: string;
  mentorName: string;
  mentorAvatar: string;
  mentorTitle: string;
  mentorBatch: string;
  mentorDepartment: string;
  mentorCourse: string;
  mentorVerificationStatus: VerificationStatus;
  mentorCollegeName: string;
  mentorExperienceLevel: SkillLevel;
  mentorIsDemo: boolean;
  isDemoStats: boolean;
  seniorityBadge: SeniorityRelation | null;
  completedSessions: number;
  avgRating: number;
  reviewCount: number;
  totalCreditsEarned: number;
  activeOfferCount: number;
}

export interface RecommendationItem {
  offer: SkillOffer;
  reason: string;
  score: number;
}

export interface BootstrapPayload {
  members: UserProfile[];
  currentUser: UserProfile;
  wallet: WalletSummary;
  transactions: LedgerTransaction[];
  offers: SkillOffer[];
  myBookings: BookingRecord[];
  mentorBookings: BookingRecord[];
  notifications: NotificationItem[];
  leaderboard: LeaderboardEntry[];
  recommendations: RecommendationItem[];
  reviewsByOffer: Record<string, ReviewItem[]>;
  verificationRequests: VerificationRequestItem[];
}
