import { cookies } from "next/headers";
import { NOTICE_COOKIE } from "@/lib/auth/cookies";
import { NOTICES, isNoticeKey } from "@/lib/auth/notices";
import { NoticeBar } from "./notice-bar";

/** A one-time notice left by a Server Action before it redirected. Reads a cookie: render inside <Suspense>. */
export async function FlashNotice() {
  const key = (await cookies()).get(NOTICE_COOKIE)?.value;
  // Always render the bar (empty when there's nothing), so it keeps its message when the page refreshes.
  return <NoticeBar message={isNoticeKey(key) ? NOTICES[key] : null} />;
}
