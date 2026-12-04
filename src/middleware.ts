import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher([
  "/trips/new",
  "/trips/(.*)/edit",
  "/api/trips(.*)",
]);

const isPublicRoute = createRouteMatcher([
  "/",
  "/explore",
  "/search/flights",
  "/search/stays",
  "/tools/currency",
  "/research",
  "/trips/(.*)", // Public trip viewing (share tokens handled in API)
  "/api/(?!trips).*", // Other public APIs
]);

export default clerkMiddleware(async (auth, req) => {
  // Skip auth for public routes
  if (isPublicRoute(req)) {
    return NextResponse.next();
  }

  // Protect routes that require authentication
  if (isProtectedRoute(req)) {
    await auth.protect();
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};