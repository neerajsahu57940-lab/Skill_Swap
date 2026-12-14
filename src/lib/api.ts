import type {
  AvailabilitySlot,
  BookingRecord,
  BootstrapPayload,
  ReviewItem,
  SkillOffer,
  UserProfile,
  VerificationRequestItem,
} from "../types/skillswap";

export class ApiError extends Error {
  code?: string;
  params?: Record<string, string | number>;
  constructor(message: string, code?: string, params?: Record<string, string | number>) {
    super(message);
    this.code = code;
    this.params = params;
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      },
      ...options,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(
        typeof data.error === "string" ? data.error : `Request failed (${res.status})`,
        typeof data.errorCode === "string" ? data.errorCode : undefined,
        typeof data.errorParams === "object" && data.errorParams !== null
          ? (data.errorParams as Record<string, string | number>)
          : undefined
      );
    }
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError("Server request timed out. Please try again.");
    }
    throw new ApiError(
      err instanceof Error ? err.message : "Network error while contacting server."
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

export const api = {
  bootstrap(userId?: string): Promise<BootstrapPayload> {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : "";
    return request<BootstrapPayload>(`/api/bootstrap${query}`);
  },

  createMember(payload: {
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
  }): Promise<{ member: UserProfile }> {
    return request("/api/users", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateProfile(
    userId: string,
    payload: {
      name: string;
      title: string;
      location: string;
      bio: string;
      course?: string;
      department?: string;
      academicYear?: string;
      studentId?: string;
      experienceLevel?: string;
      skillsKnown: string[];
      skillsInterested: string[];
      interestCategories: string[];
    }
  ): Promise<{ profile: UserProfile }> {
    return request(`/api/users/${encodeURIComponent(userId)}/profile`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  registerMentor(
    userId: string,
    payload: {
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
    }
  ): Promise<{ profile: UserProfile }> {
    return request(`/api/users/${encodeURIComponent(userId)}/mentor-register`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  requestCollegeEmailCode(
    userId: string,
    collegeEmail: string
  ): Promise<{ codePreview: string; collegeEmail: string }> {
    return request(`/api/users/${encodeURIComponent(userId)}/verify-email/request`, {
      method: "POST",
      body: JSON.stringify({ collegeEmail }),
    });
  },

  confirmCollegeEmailCode(userId: string, code: string): Promise<{ profile: UserProfile }> {
    return request(`/api/users/${encodeURIComponent(userId)}/verify-email/confirm`, {
      method: "POST",
      body: JSON.stringify({ code }),
    });
  },

  submitAdminVerification(
    userId: string,
    payload: {
      collegeName: string;
      universityName: string;
      course: string;
      department: string;
      admissionYear: number;
      graduationYear: number;
      studentId: string;
      collegeEmail: string;
    }
  ): Promise<{ request: VerificationRequestItem }> {
    return request(`/api/users/${encodeURIComponent(userId)}/verify-admin`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  reviewVerificationRequest(
    requestId: string,
    action: "approve" | "reject",
    notes?: string
  ): Promise<{ request: VerificationRequestItem }> {
    return request(`/api/verification-requests/${encodeURIComponent(requestId)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, notes }),
    });
  },

  createOffer(payload: {
    mentorId: string;
    title: string;
    description: string;
    category: string;
    level: string;
    duration: number;
    creditCost: number;
    targetCohort?: "same_and_juniors" | "include_seniors";
    slots: Array<{ startTime: string }>;
  }): Promise<{ offer: SkillOffer }> {
    return request("/api/offers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateOffer(
    offerId: string,
    payload: {
      mentorId: string;
      title: string;
      description: string;
      category: string;
      level: string;
      duration: number;
      creditCost: number;
    }
  ): Promise<{ offer: SkillOffer }> {
    return request(`/api/offers/${encodeURIComponent(offerId)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  addSlot(offerId: string, mentorId: string, startTime: string): Promise<{ slot: AvailabilitySlot }> {
    return request(`/api/offers/${encodeURIComponent(offerId)}/slots`, {
      method: "POST",
      body: JSON.stringify({ mentorId, startTime }),
    });
  },

  removeSlot(slotId: string, mentorId: string): Promise<{ ok: boolean }> {
    return request(`/api/slots/${encodeURIComponent(slotId)}`, {
      method: "DELETE",
      body: JSON.stringify({ mentorId }),
    });
  },

  createBooking(payload: {
    offerId: string;
    slotId: string;
    learnerId: string;
  }): Promise<{ booking: BookingRecord }> {
    return request("/api/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  cancelBooking(
    bookingId: string,
    actorUserId: string
  ): Promise<{ booking: BookingRecord; refundAmount: number; refundPercent: number }> {
    return request(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ actorUserId }),
    });
  },

  completeBooking(bookingId: string, mentorId: string): Promise<{ booking: BookingRecord }> {
    return request(`/api/bookings/${encodeURIComponent(bookingId)}/complete`, {
      method: "POST",
      body: JSON.stringify({ mentorId }),
    });
  },

  rateBooking(
    bookingId: string,
    payload: { learnerId: string; rating: number; comment: string }
  ): Promise<{ review: ReviewItem }> {
    return request(`/api/bookings/${encodeURIComponent(bookingId)}/rate`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  markNotificationRead(id: string): Promise<{ ok: boolean }> {
    return request(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: "POST",
    });
  },

  markAllNotificationsRead(userId: string): Promise<{ ok: boolean }> {
    return request("/api/notifications/read-all", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  },

  resetDemo(): Promise<BootstrapPayload> {
    return request<BootstrapPayload>("/api/demo/reset", {
      method: "POST",
    });
  },
};
