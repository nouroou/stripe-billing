"use server";

import stripe from "@/lib/stripe";
import {ConvexHttpClient} from "convex/browser";
import {api} from "../../../convex/_generated/api";
import { auth } from "@clerk/nextjs/server";

export async function createSubscriptionCheckout({ priceEnvKey }: { priceEnvKey: string }) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
  const user = await convex.query(api.users.getUserByClerkId, { clerkId: userId });
  if (!user || !user.stripeCustomerId) throw new Error("User not found or missing Stripe customer");

  const priceId = process.env[priceEnvKey];
  if (!priceId) throw new Error(`Missing env price id: ${priceEnvKey}`);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: user.stripeCustomerId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/billing?status=success`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/pro?status=cancelled`,
  });
  return session.url;
}

export async function createCourseCheckout({ courseId, title, amount, currency }: { courseId: string; title: string; amount: number; currency: string; }) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
  const user = await convex.query(api.users.getUserByClerkId, { clerkId: userId });
  if (!user || !user.stripeCustomerId) throw new Error("User not found or missing Stripe customer");

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer: user.stripeCustomerId,
    line_items: [{
      price_data: {
        currency,
        product_data: { name: title, metadata: { courseId } },
        unit_amount: Math.round(amount * 100),
      },
      quantity: 1,
    }],
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/billing?status=success`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/courses?status=cancelled`,
  });
  return session.url;
}