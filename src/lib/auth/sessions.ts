import "server-only";
import { ApiError, authedApi } from "@/lib/api/client";

export type DeviceSession = {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  current: boolean;
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Lists active signed-in sessions for the current account. Read inside <Suspense>. */
export async function listSessions(): Promise<{ sessions: DeviceSession[]; error?: string }> {
  try {
    const data = await authedApi("/me/sessions", { busyRetries: 0 }, { refresh: "reuse" });
    if (!isObject(data) || !Array.isArray(data.data)) {
      return { sessions: [], error: "We couldn't load your signed-in devices just now." };
    }
    const sessions = data.data.flatMap((row): DeviceSession[] => {
      if (!isObject(row) || typeof row.id !== "string" || typeof row.createdAt !== "string") return [];
      return [
        {
          id: row.id,
          ip: typeof row.ip === "string" ? row.ip : null,
          userAgent: typeof row.userAgent === "string" ? row.userAgent : null,
          createdAt: row.createdAt,
          current: row.current === true,
        },
      ];
    });
    return { sessions };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { sessions: [], error: "We couldn't load your signed-in devices just now." };
  }
}
