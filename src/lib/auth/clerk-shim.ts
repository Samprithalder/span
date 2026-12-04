// Clerk shim - only loads Clerk when keys are configured
// This prevents Clerk from throwing "keys missing" errors in demo mode

function isClerkConfigured(): boolean {
  return !!(
    process.env["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"] &&
    process.env["CLERK_SECRET_KEY"]
  );
}

async function loadClerk() {
  if (!isClerkConfigured()) {
    throw new Error("Clerk not configured");
  }
  return import("@clerk/nextjs/server") as Promise<any>;
}

export async function getCurrentUser(): Promise<any> {
  const clerk = await loadClerk();
  return clerk.currentUser();
}

export async function getAuth(): Promise<any> {
  const clerk = await loadClerk();
  return clerk.auth();
}

export async function getClerkClient(): Promise<any> {
  const clerk = await loadClerk();
  return clerk.clerkClient();
}

// Export stub functions that throw when Clerk is not configured
export const currentUser = async (): Promise<any> => {
  throw new Error("Clerk not configured - running in demo mode");
};

export const auth = async (): Promise<any> => {
  throw new Error("Clerk not configured - running in demo mode");
};

export const clerkClient = async (): Promise<any> => {
  throw new Error("Clerk not configured - running in demo mode");
};