"use client";
import { Button, ErrorBox } from "@/components/kit/ui";
import { resetDb } from "@/lib/use-db";
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg space-y-3 p-6">
      <h1 className="text-3xl">Something went wrong</h1>
      <ErrorBox onRetry={reset}>This screen could not be shown. Your saved demo data may be damaged.</ErrorBox>
      <Button variant="outline" onClick={() => { resetDb(); window.location.reload(); }}>Reset demo data</Button>
    </main>
  );
}
