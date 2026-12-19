import { cookies } from "next/headers";
import { DASHBOARD_COOKIE } from "@/lib/cookies";

/** Signs the founder out of this browser and returns to the sign-in form. */
export async function POST() {
  (await cookies()).delete(DASHBOARD_COOKIE);
  return new Response(null, { status: 303, headers: { Location: "/dashboard" } });
}
