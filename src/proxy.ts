import { type NextRequest, NextResponse } from "next/server";

import { dashboardPaths } from "@/config/dashboard-paths";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/$/, "");
  if (dashboardPaths.includes(path)) return NextResponse.next();
  return NextResponse.redirect(new URL("/dashboard/default", request.url));
}
export const config = {
  matcher: ["/dashboard/:path*", "/auth/:path*", "/chat/:path*", "/mail/:path*", "/unauthorized/:path*"],
};
