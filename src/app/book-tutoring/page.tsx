"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api } from "../../../convex/_generated/api";
import { ConvexHttpClient } from "convex/browser";
import { useUser } from "@clerk/nextjs";

type SlotGroup = { dayLabel: string; dayTs: number; times: { ts: number; label: string }[] };

export default function BookTutoringPage() {
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [availableSlots, setAvailableSlots] = useState<number[]>([]);
  const [selectedTs, setSelectedTs] = useState<number | null>(null);

  const [showUpsell, setShowUpsell] = useState(false);
  const [upsellStep, setUpsellStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success] = useState<string | null>(null);

  const basePrice = 50; // USD base price for a single tutoring session
  const discountPct = 10; // percent discount on refusal

  const { user } = useUser();

  useEffect(() => {
    const fetchSlots = async () => {
      try {
        setLoadingSlots(true);
        const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
        const slots: number[] = await convex.query(api.integrations.getAvailableSlots, {});
        setAvailableSlots(slots);
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : "Failed to load slots.";
        setError(message);
      } finally {
        setLoadingSlots(false);
      }
    };
    fetchSlots();
  }, []);

  const grouped: SlotGroup[] = useMemo(() => {
    const byDay = new Map<number, number[]>();
    for (const ts of availableSlots) {
      const d = new Date(ts);
      d.setHours(0, 0, 0, 0);
      const dayTs = d.getTime();
      const arr = byDay.get(dayTs) ?? [];
      arr.push(ts);
      byDay.set(dayTs, arr);
    }
    const groups: SlotGroup[] = Array.from(byDay.entries()).map(([dayTs, arr]) => {
      const day = new Date(dayTs);
      const dayLabel = day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
      const times = arr
        .sort((a, b) => a - b)
        .map((t) => {
          const dt = new Date(t);
          const label = dt.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
          return { ts: t, label };
        });
      return { dayLabel, dayTs, times };
    });
    return groups.sort((a, b) => a.dayTs - b.dayTs);
  }, [availableSlots]);

  const startUpsellFlow = () => {
    setShowUpsell(true);
    setUpsellStep(1);
  };

  const subscribePro = async () => {
    try {
      if (!user?.id) throw new Error("Please sign in to subscribe.");
      setSubmitting(true);
      setError(null);
      const res = await fetch("/api/checkout/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceEnvKey: "STRIPE_PRICE_PRO_PLUS" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to create subscription session.");
      window.location.href = data.url;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Subscription failed.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const checkoutTutoring = async (amount: number) => {
    try {
      if (!user?.id) throw new Error("Please sign in to book a session.");
      if (!selectedTs) throw new Error("Please select a time slot.");
      setSubmitting(true);
      setError(null);
      const res = await fetch("/api/checkout/tutoring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotTs: selectedTs, amount, currency: "usd", title: "Tutoring Session" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to create checkout session.");
      window.location.href = data.url;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Checkout failed.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto p-8 space-y-6">
      <h1 className="font-bold text-3xl">Book a Tutoring Session</h1>

      <Card>
        <CardHeader>
          <CardTitle>Choose a time</CardTitle>
        </CardHeader>
        <CardContent>
          {error && <div className="mb-4 p-3 border rounded-md bg-destructive/10 text-destructive">{error}</div>}
          {success && <div className="mb-4 p-3 border rounded-md bg-green-100 text-green-700">{success}</div>}

          {loadingSlots ? (
            <div>Loading available slots...</div>
          ) : grouped.length === 0 ? (
            <div>No available slots for the next two weeks. Please check back later.</div>
          ) : (
            <div className="grid md:grid-cols-3 gap-4">
              {grouped.map((g) => (
                <div key={g.dayTs} className="border rounded-md p-3">
                  <div className="font-medium mb-2">{g.dayLabel}</div>
                  <div className="flex flex-col gap-2">
                    {g.times.map((t) => {
                      const isSelected = selectedTs === t.ts;
                      return (
                        <button
                          key={t.ts}
                          onClick={() => setSelectedTs(t.ts)}
                          className={`text-left border rounded-md px-3 py-2 ${isSelected ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <div>
              <div className="text-sm text-muted-foreground">Session price</div>
              <div className="text-xl font-semibold">${basePrice.toFixed(2)}</div>
            </div>
            <Button disabled={!selectedTs || submitting} onClick={startUpsellFlow}>
              {!selectedTs ? "Select a slot" : submitting ? "Processing..." : "Continue"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {showUpsell && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-900 border rounded-lg shadow-xl max-w-lg w-full p-6">
            {upsellStep === 1 ? (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold">Upgrade to Pro + Calls</h2>
                <p className="text-muted-foreground">Get two tutoring sessions per month included, plus all premium course content.</p>
                <div className="flex gap-3 justify-end">
                  <Button variant="secondary" onClick={() => setUpsellStep(2)}>No thanks</Button>
                  <Button onClick={subscribePro} disabled={submitting}>{submitting ? "Redirecting..." : "Upgrade now"}</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold">Special offer</h2>
                <p className="text-muted-foreground">Get {discountPct}% off your tutoring session if you continue now.</p>
                <div className="flex gap-3 justify-end">
                  <Button variant="secondary" onClick={() => { setShowUpsell(false); checkoutTutoring(basePrice); }}>No thanks</Button>
                  <Button onClick={() => { setShowUpsell(false); const discounted = basePrice * (1 - discountPct / 100); checkoutTutoring(discounted); }}>
                    Continue with {discountPct}% off
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}