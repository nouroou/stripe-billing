import { NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../../convex/_generated/api";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const priceEnvKey: string | undefined = body?.priceEnvKey;
    if (!priceEnvKey) return NextResponse.json({ error: "Missing priceEnvKey" }, { status: 400 });

    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
    const user = await convex.query(api.users.getUserByClerkId, { clerkId: userId });
    if (!user?.stripeCustomerId) return NextResponse.json({ error: "Stripe customer missing" }, { status: 400 });

    const priceId = process.env[priceEnvKey];
    if (!priceId) return NextResponse.json({ error: `Missing env for ${priceEnvKey}` }, { status: 500 });

    const planTier = priceEnvKey === 'STRIPE_PRICE_PRO_PLUS' ? 'pro_plus' : 'pro_basic';

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: user.stripeCustomerId,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data: {
        metadata: { planTier },
      },
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/billing?status=success`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/pro?status=cancelled`,
    });

    return NextResponse.json({ url: session.url });
  } catch (e: unknown) {
    console.error(e);
    const message = e instanceof Error ? e.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}