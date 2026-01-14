"use client";

import React, {useTransition, useState} from "react";
import {Loader2} from "lucide-react";
import {useRouter} from "next/navigation";
import {Button} from "@/components/ui/button";

type Props = {
  priceEnvKey?: string; // for subscription plans
  mode: "subscription" | "payment";
  course?: { id: string; title: string; amount: number; currency: string };
  children?: React.ReactNode;
};

export default function SubscribeButton({ priceEnvKey, mode, course, children }: Props) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const router = useRouter();

  const onClick = () => {
    startTransition(async () => {
      try {
        setErrorMessage(null);
        let url: string | undefined;
        if (mode === "subscription") {
          if (!priceEnvKey) throw new Error("Missing priceEnvKey for subscription");
          const res = await fetch("/api/checkout/subscription", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ priceEnvKey }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error || "Failed to create session");
          url = data?.url;
        } else {
          if (!course) throw new Error("Missing course details for one-time payment");
          const res = await fetch("/api/checkout/course", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              courseId: course.id,
              title: course.title,
              amount: course.amount,
              currency: course.currency,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error || "Failed to create session");
          url = data?.url;
        }
        if (url) window.location.href = url;
      } catch (e: unknown) {
        console.error(e);
        router.refresh();
        const message = e instanceof Error ? e.message : "Something went wrong. Please try again or contact support.";
        setErrorMessage(message);
      }
    });
  };

  return (
    <div className="inline-flex flex-col gap-2">
      <Button onClick={onClick} disabled={isPending} variant={isPending ? "outline" : "default"} aria-busy={isPending} aria-disabled={isPending}>
        {isPending ? (
          <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true"/> <span role="status">Processing...</span></span>
        ) : (
          children ?? (mode === "subscription" ? "Subscribe" : "Buy")
        )}
      </Button>
      {errorMessage && (
        <div className="text-sm text-destructive" role="alert" aria-live="polite">{errorMessage}</div>
      )}
    </div>
  );
}