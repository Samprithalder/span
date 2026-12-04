"use client";

import { AlertCircle, ArrowDown, CheckCircle, Download, Loader2, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { confirmMigration, type DraftPreview, getDraftPreviews, migrateDrafts } from "@/lib/migration/client";

export function MigrationBanner() {
  const [drafts, setDrafts] = useState<DraftPreview[]>([]);
  const [showDetails, setShowDetails] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [migrating, setMigrating] = useState<string | null>(null);
  const [results, setResults] = useState<{ results: any[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const previews = getDraftPreviews();
    setDrafts(previews);
  }, []);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) 
      ? prev.filter(i => i !== id) 
      : [...prev, id]
    );
  };

  const selectAll = () => {
    setSelectedIds(prev => prev.length === drafts.length 
      ? [] 
      : drafts.map(d => d.id)
    );
  };

  const handleMigrate = async () => {
    if (selectedIds.length === 0) return;
    
    setMigrating("pending");
    setError(null);
    
    try {
      const summary = await migrateDrafts(selectedIds);
      setResults(summary);
      setMigrating("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Migration failed");
      setMigrating("error");
    }
  };

  const handleConfirm = async () => {
    if (!results) return;
    
    const migratedIds = results.results
      .filter((r: any) => r.status === "success")
      .map((r: any) => r.draftId);
    
    if (migratedIds.length === 0) return;
    
    try {
      await confirmMigration(migratedIds);
      // Refresh drafts
      const previews = getDraftPreviews();
      setDrafts(previews);
      setResults(null);
      setSelectedIds([]);
    } catch (err) {
      setError("Failed to clear local drafts");
    }
  };

  const handleDismiss = () => {
    setShowDetails(false);
    setResults(null);
    setSelectedIds([]);
  };

  if (drafts.length === 0) return null;

  return (
    <div className="animate-slide-up">
      {/* Main Banner */}
      <Card variant="default" className="border-accent-warm/30 bg-accent-warm/5">
        <div className="p-4 lg:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-accent-warm/20 flex items-center justify-center">
                <Download className="h-5 w-5 text-accent-warm" />
              </div>
              <div>
                <h3 className="font-semibold text-text">Local trips detected</h3>
                <p className="text-sm text-text-muted">
                  You have {drafts.length} trip{ drafts.length !== 1 ? "s" : "" } saved locally. 
                  Sign in to sync them to your account and access from anywhere.
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 lg:ml-4">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowDetails(!showDetails)}
                className="lg:hidden"
              >
                {showDetails ? <X className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
              </Button>
              <Button
                variant={results ? "ghost" : "secondary"}
                size="sm"
                onClick={showDetails ? handleDismiss : () => setShowDetails(true)}
                disabled={migrating === "pending"}
              >
                {results 
                  ? results.results.filter((r: any) => r.status === "success").length > 0
                    ? "Done" 
                    : "Dismiss"
                  : showDetails 
                    ? "Hide" 
                    : "Import trips"}
              </Button>
            </div>
          </div>

          {/* Details Panel */}
          {showDetails && (
            <div className="mt-4 pt-4 border-t border-border animate-slide-down">
              {results ? (
                // Results view
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-text">Migration Results</h4>
                    {results.results.some((r: any) => r.status === "success") && (
                      <Button variant="secondary" size="sm" onClick={handleConfirm}>
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Confirm & Clear Local
                      </Button>
                    )}
                  </div>
                  
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {results.results.map((result: any) => (
                      <div 
                        key={result.draftId} 
                        className={`flex items-center gap-3 p-3 rounded-lg ${
                          result.status === "success" 
                            ? "bg-green-500/10 border-green-500/20" 
                            : result.status === "duplicate"
                              ? "bg-amber-500/10 border-amber-500/20"
                              : "bg-red-500/10 border-red-500/20"
                        }`}
                      >
                        <Badge 
                          variant={result.status === "success" ? "live" : result.status === "duplicate" ? "default" : "stale"}
                          size="sm"
                        >
                          {result.status}
                        </Badge>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-text truncate">
                            {drafts.find(d => d.id === result.draftId)?.title || "Unknown"}
                          </p>
                          {result.status === "success" && (
                            <p className="text-xs text-text-muted">Trip ID: {result.tripId?.slice(0, 12)}...</p>
                          )}
                          {result.status === "failed" && (
                            <p className="text-xs text-error">{result.error}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                // Selection view
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-text">
                      Select trips to import ({selectedIds.length}/{drafts.length})
                    </h4>
                    <Button variant="ghost" size="sm" onClick={selectAll}>
                      {selectedIds.length === drafts.length ? "Deselect All" : "Select All"}
                    </Button>
                  </div>
                  
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {drafts.map(draft => (
                      <label
                        key={draft.id}
                        className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                          selectedIds.includes(draft.id)
                            ? "bg-accent-warm/10 border-accent-warm/20"
                            : "bg-surface-elevated/50 border-border hover:bg-surface-elevated/70"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(draft.id)}
                          onChange={() => toggleSelect(draft.id)}
                          className="w-4 h-4 text-accent-warm border-border rounded focus:ring-accent-warm"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-text truncate">{draft.title}</p>
                          <p className="text-xs text-text-muted flex items-center gap-2">
                            <span>{formatDate(draft.startDate)} – {formatDate(draft.endDate)}</span>
                            <span>•</span>
                            <span>{draft.destinationCount} destinations</span>
                            <span>•</span>
                            <span>{draft.activityCount} activities</span>
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                  
                  {selectedIds.length > 0 && (
                    <Button 
                      variant="secondary" 
                      className="w-full lg:w-auto"
                      onClick={handleMigrate}
                      disabled={migrating === "pending"}
                    >
                      {migrating === "pending" ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Migrating...
                        </>
                      ) : (
                        `Import ${selectedIds.length} trip${selectedIds.length !== 1 ? "s" : ""}`
                      )}
                    </Button>
                  )}
                  
                  {error && (
                    <div className="p-3 bg-error/10 border border-error/30 rounded-lg text-error text-sm">
                      {error}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dateStr;
  }
}

function toggleSelect(id: string) {
  // This is a workaround - in real implementation, use the component's state
  // The actual toggle is handled by the component's setSelectedIds
}