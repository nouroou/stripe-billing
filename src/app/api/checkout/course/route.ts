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
    const { courseId, title, amount, currency } = body || {};
    if (!courseId || !title || !amount || !currency) {
      return NextResponse.json({ error: "Missing course checkout details" }, { status: 400 });
    }

    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
    const user = await convex.query(api.users.getUserByClerkId, { clerkId: userId });
    if (!user?.stripeCustomerId) return NextResponse.json({ error: "Stripe customer missing" }, { status: 400 });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: user.stripeCustomerId,
      line_items: [{
        price_data: {
          currency,
          product_data: { name: title },
          unit_amount: Math.round(Number(amount) * 100),
        },
        quantity: 1,
      }],
      metadata: { courseId },
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/billing?status=success`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/courses/${courseId}?status=cancelled`,
    });

    return NextResponse.json({ url: session.url });
  } catch (e: unknown) {
    console.error(e);
    const message = e instanceof Error ? e.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}