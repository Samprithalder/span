"use client";

import type { M1Trip } from "./m1-to-m2";

/**
 * Client-side migration utilities
 * Runs in browser where localStorage is available
 */

export interface DraftPreview {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  destinationCount: number;
  activityCount: number;
  researchCount: number;
  createdAt: string;
}

export interface MigrationResult {
  draftId: string;
  status: "success" | "duplicate" | "failed";
  tripId?: string;
  error?: string;
}

export interface MigrationSummary {
  results: MigrationResult[];
  total: number;
  succeeded: number;
  failed: number;
  duplicates: number;
}

/**
 * Get all localStorage drafts with preview info
 */
export function getDraftPreviews(): DraftPreview[] {
  if (typeof window === "undefined") return [];
  
  try {
    const data = localStorage.getItem("span-trips");
    if (!data) return [];
    
    const trips: M1Trip[] = JSON.parse(data);
    return trips
      .filter(t => t.id.startsWith("trip-") || t.id.startsWith("demo-"))
      .map(t => ({
        id: t.id,
        title: t.title,
        startDate: t.startDate,
        endDate: t.endDate,
        destinationCount: t.destinations?.length || 0,
        activityCount: t.activities?.length || 0,
        researchCount: t.research?.length || 0,
        createdAt: t.createdAt,
      }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch {
    return [];
  }
}

/**
 * Get full draft data for migration
 */
export function getFullDrafts(draftIds: string[]): M1Trip[] {
  if (typeof window === "undefined") return [];
  
  try {
    const data = localStorage.getItem("span-trips");
    if (!data) return [];
    
    const trips: M1Trip[] = JSON.parse(data);
    return trips.filter(t => draftIds.includes(t.id));
  } catch {
    return [];
  }
}

/**
 * Migrate selected drafts to database
 */
export async function migrateDrafts(draftIds: string[]): Promise<MigrationSummary> {
  const drafts = getFullDrafts(draftIds);
  
  if (drafts.length === 0) {
    return { results: [], total: 0, succeeded: 0, failed: 0, duplicates: 0 };
  }

  const response = await fetch("/api/migration/import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      draftIds,
      drafts,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Migration failed");
  }

  return response.json();
}

/**
 * Confirm migration and clear local drafts
 */
export async function confirmMigration(migratedIds: string[]): Promise<void> {
  // Clear from localStorage
  if (typeof window !== "undefined") {
    try {
      const data = localStorage.getItem("span-trips");
      if (data) {
        const trips: M1Trip[] = JSON.parse(data);
        const remaining = trips.filter(t => !migratedIds.includes(t.id));
        localStorage.setItem("span-trips", JSON.stringify(remaining));
      }
    } catch {
      // Ignore errors
    }
  }

  // Notify server
  await fetch("/api/migration/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ migratedIds }),
  });
}

/**
 * Check if user has localStorage drafts
 */
export function hasLocalDrafts(): boolean {
  return getDraftPreviews().length > 0;
}