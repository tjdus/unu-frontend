import axios from "axios";
import axiosInstance from "@/lib/api/axiosInstance";
import type {
  AdminReservation,
  DomainErrorCode,
  Lecture,
  LectureAccount,
  Reservation,
  ReservationCartItem,
} from "./types";

interface BootstrapResponse {
  lectures: Lecture[];
  reservations: Reservation[];
}

/**
 * 백엔드가 응답 본문(문자열)에 담아 보내는 도메인 코드.
 * Supabase RPC 시절과 같은 이름을 쓴다.
 */
const DOMAIN_CODES: DomainErrorCode[] = [
  "NOT_A_MEMBER",
  "AUTH_FAILED",
  "NO_ENROLLMENT",
  "RATE_LIMITED",
  "NOT_ENROLLED",
  "DAILY_LIMIT_EXCEEDED",
  "WEEKLY_LIMIT_EXCEEDED",
  "RESERVATION_WINDOW_EXCEEDED",
  "INVALID_RESERVATION_TIME",
  "PAST_RESERVATION_TIME",
  "CONTINUOUS_LIMIT_EXCEEDED",
  "TIME_CONFLICT",
  "ALREADY_RESERVED",
];

export class ApiError extends Error {
  code: DomainErrorCode | null;
  constructor(message: string, code: DomainErrorCode | null) {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

function toApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    const message = typeof data === "string" && data ? data : error.message;
    const code = DOMAIN_CODES.find((c) => message.includes(c)) ?? null;
    return new ApiError(message, code);
  }
  return new ApiError(error instanceof Error ? error.message : "알 수 없는 오류", null);
}

async function call<T>(send: () => Promise<{ data: T }>): Promise<T> {
  try {
    return (await send()).data;
  } catch (error) {
    throw toApiError(error);
  }
}

/** 도메인 에러 코드를 사용자에게 보여줄 문구로 */
export function messageFor(err: unknown, fallback = "요청을 처리하지 못했습니다."): string {
  if (!(err instanceof ApiError)) return fallback;
  switch (err.code) {
    case "NOT_A_MEMBER":
      return "학회원 정보가 확인되지 않습니다. 학번과 이름을 다시 확인해주세요.";
    case "AUTH_FAILED":
      return "학번, 이름, 인증 코드를 다시 확인해주세요.";
    case "NO_ENROLLMENT":
      return "인강 수강 대상자가 아닙니다.";
    case "RATE_LIMITED":
      return "요청이 너무 많습니다. 1분 후 다시 시도해주세요.";
    case "NOT_ENROLLED":
      return "신청하지 않은 강의는 예약할 수 없습니다.";
    case "DAILY_LIMIT_EXCEEDED":
      return "예약 가능 시간을 초과했습니다.";
    case "WEEKLY_LIMIT_EXCEEDED":
      return "강의별 일주일 예약은 최대 4시간까지 가능합니다.";
    case "RESERVATION_WINDOW_EXCEEDED":
      return "오늘부터 3주 이내 날짜만 예약할 수 있어요.";
    case "INVALID_RESERVATION_TIME":
      return "예약 시간이 올바르지 않습니다.";
    case "PAST_RESERVATION_TIME":
      return "이미 지난 시간은 예약할 수 없습니다.";
    case "CONTINUOUS_LIMIT_EXCEEDED":
      return "연속 예약은 최대 2시간까지만 가능합니다.";
    case "TIME_CONFLICT":
      return "같은 시간에는 한 강의만 예약할 수 있습니다.";
    case "ALREADY_RESERVED":
      return "선택한 시간 중 이미 예약된 시간이 있습니다. 새로고침 후 다시 시도해주세요.";
    default:
      return fallback;
  }
}

export async function bootstrap(): Promise<BootstrapResponse> {
  return call(() => axiosInstance.get<BootstrapResponse>("/online-lectures/bootstrap"));
}

/** 특정 강의/날짜에 이미 찬 시간들. */
export async function getReservedSlots(lecture: string, date: string): Promise<string[]> {
  return call(() =>
    axiosInstance.get<string[]>("/online-lectures/reserved-slots", {
      params: { lecture, date },
    }),
  );
}

export async function getMyReservations(): Promise<Reservation[]> {
  return call(() => axiosInstance.get<Reservation[]>("/online-lectures/reservations/me"));
}

/** 계정이 없거나 그날 예약하지 않았으면 서버가 204를 보내고, 여기서는 null을 돌려준다. */
export async function getLectureAccount(
  lecture: string,
  date: string,
): Promise<LectureAccount | null> {
  const account = await call(() =>
    axiosInstance.get<LectureAccount | "">("/online-lectures/account", {
      params: { lecture, date },
    }),
  );
  return account || null;
}

export async function saveReservationCart(
  items: ReservationCartItem[],
): Promise<void> {
  await call(() =>
    axiosInstance.put("/online-lectures/reservations/cart", {
      items: items.map(({ lecture, date, times }) => ({ lecture, date, times })),
    }),
  );
}

/** 삭제된 행 수를 반환한다. 0이면 아무것도 지워지지 않은 것. */
export async function cancelReservations(
  ids: number[],
): Promise<number> {
  return call(() => axiosInstance.post<number>("/online-lectures/reservations/cancel", { ids }));
}

/** 운영진: 특정 날짜의 전체 예약 */
export async function getAdminReservations(date: string): Promise<AdminReservation[]> {
  return call(() =>
    axiosInstance.get<AdminReservation[]>("/online-lectures/admin/reservations", {
      params: { date },
    }),
  );
}

/** 운영진: 오늘 이후의 전체 예약 */
export async function getAdminReservationSummary(): Promise<AdminReservation[]> {
  return call(() =>
    axiosInstance.get<AdminReservation[]>("/online-lectures/admin/reservations/summary"),
  );
}
