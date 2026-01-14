import {httpAction} from "./_generated/server";
import {httpRouter} from "convex/server";
import {Webhook} from "svix";
import {WebhookEvent} from "@clerk/backend";
import {api} from "./_generated/api";
import stripe from "@/lib/stripe";
import StripeType from "stripe";
import { Id } from "./_generated/dataModel";

const http = httpRouter();

const clerkWebhook = httpAction(async (ctx, request): Promise<Response> => {
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET

    if (!webhookSecret) {
        throw new Error('Missing CLERK_WEBHOOK_SECRET in environment variables');
    }

    const svix_id = request.headers.get('svix-id')
    const svix_signature = request.headers.get('svix-signature')
    const svix_timestamp = request.headers.get('svix-timestamp')

    if (!svix_id || !svix_signature || !svix_timestamp) {
        return new Response('Error -- no svix headers', {
            status: 400,
        })
    }

    const payload = await request.json();
    const body = JSON.stringify(payload);

    const webhook = new Webhook(webhookSecret);
    let event:WebhookEvent;

    try {
        event = webhook.verify(body, {
            "svix-id": svix_id,
            "svix-timestamp": svix_timestamp,
            "svix-signature": svix_signature,
        }) as WebhookEvent;
    } catch (e) {
        console.log('Error verifying webhook verification', e);
        return new Response('Error verifying webhook verification', { status: 400 });
    }

    const eventType = event.type;
    if (eventType === "user.created") {
        const {id, email_addresses, first_name, last_name, username} = event.data;
        const email = email_addresses[0]?.email_address;
        const name = `${first_name || ""} ${last_name || ""}`.trim();
        const userName = `${username}`.trim() || "";

        try {
            const customer = await stripe.customers.create({
                email,
                name,
                metadata: {clerkId: id},
            })
            const isAdmin = (process.env.ADMIN_EMAILS || "")
              .split(",")
              .map(e => e.trim().toLowerCase())
              .filter(Boolean)
              .includes((email || "").toLowerCase());

            await ctx.runMutation(api.users.createUser, {
                email,
                name,
                clerkId: id,
                username: userName,
                stripeCustomerId: customer.id,
                role: isAdmin ? 'admin' : 'user',
            });

            // Update Clerk public metadata with role for client-side access
            const clerkSecret = process.env.CLERK_SECRET_KEY;
            if (!clerkSecret) {
              console.warn('Missing CLERK_SECRET_KEY, cannot update Clerk public metadata for role');
            } else {
              try {
                await fetch(`https://api.clerk.com/v1/users/${id}/metadata`, {
                  method: 'PATCH',
                  headers: {
                    Authorization: `Bearer ${clerkSecret}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    public_metadata: { role: isAdmin ? 'admin' : 'user' },
                  }),
                });
              } catch (e) {
                console.error('Failed to update Clerk public metadata role', e);
              }
            }

            //TODO: Send a welcome email
        } catch (e) {
            console.error("Error creating user", e);
            return new Response('Error creating user', { status: 500 });
        }
    }
        return new Response('Webhook processed successfully', { status: 200 });
});

const stripeWebhook = httpAction(async (ctx, request): Promise<Response> => {
    let finalResponse: Response = new Response('ok', { status: 200 });
  try {
    const sig = request.headers.get('stripe-signature');
    const whSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!sig || !whSecret) return new Response('Missing webhook signature', { status: 400 });

    const rawBody = await request.text();
    const event = stripe.webhooks.constructEvent(rawBody, sig, whSecret);

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as any;
        const customerId = session.customer as string;
        const mode = session.mode as string;

        const user = await ctx.runQuery(api.users.getUserByStripeCustomerId, { stripeCustomerId: customerId });
        if (!user) break;

        if (mode === 'subscription') {
          const subId = session.subscription as string;
          const subscriptionResp = await stripe.subscriptions.retrieve(subId);
          const subscription = subscriptionResp as unknown as StripeType.Subscription;

          const planTier = (subscription.metadata?.planTier as string) || subscription.items.data[0]?.price?.metadata?.planTier || 'pro_basic';
          const subPeriod = subscription as unknown as { current_period_start?: number; current_period_end?: number };
          const periodStart = (subPeriod.current_period_start ?? 0) * 1000;
          const periodEnd = (subPeriod.current_period_end ?? 0) * 1000;

          const insertedSubId = await ctx.runMutation(api.users.insertSubscription, {
            userId: user._id,
            planType: 'month',
            planTier: planTier === 'pro_plus' ? 'pro_plus' : 'pro_basic',
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            stripeSubscriptionId: subId,
            status: subscription.status,
            cancelAtPeriodEnd: subscription.cancel_at_period_end || false,
          });
          await ctx.runMutation(api.users.setUserSubscription, { clerkId: user.clerkId, subscriptionId: insertedSubId });
        } else if (mode === 'payment') {
          const courseId = session.metadata?.courseId as string | undefined;
          const tutoringSlotTs = session.metadata?.tutoringSlotTs as string | undefined;
          const amountTotal = session.amount_total ?? 0;
          if (courseId) {
            await ctx.runMutation(api.users.addUserPurchase, {
              clerkId: user.clerkId,
              courseId: courseId as unknown as Id<'courses'>,
              amount: amountTotal / 100,
              stripePurchaseId: session.payment_intent as string,
            });
          }
          if (tutoringSlotTs) {
            // create a scheduled call as paid and scheduled

            const callId = await ctx.runMutation(api.users.insertScheduledCall, {
              userId: user._id,
              scheduledAt: Number(tutoringSlotTs),
            });
             
             // auto-attach meeting details if admin integration is configured
             const integ = await ctx.runQuery(api.integrations.getDefaultAdminIntegration, {});
             if (integ) {
             const rand = Math.random().toString(36).slice(2, 10);
             let meetingUrl = '';
             switch (integ.meetingProvider) {
             case 'zoom':
             meetingUrl = `https://zoom.us/j/${rand}`;
             break;
             case 'google_meet':
             meetingUrl = `https://meet.google.com/lookup/${rand}`;
             break;
             case 'teams':
             meetingUrl = `https://teams.microsoft.com/l/meetup-join/${rand}`;
             break;
             }

            await ctx.runMutation(api.integrations.scheduleCallWithMeeting, {
              callId,
              meetingProvider: integ.meetingProvider,
              meetingUrl,
            });
             }
           }
        }
        break;
      }
      case 'invoice.payment_succeeded': {
        // Optionally track invoices in payments table or update subscription status
        break;
      }
      default:
        break;
    }

    finalResponse = new Response('ok', { status: 200 });
  } catch (e) {
    console.error('Stripe webhook error', e);
    finalResponse = new Response('Webhook error', { status: 400 });
  }
  return finalResponse;
});

http.route({ path: "/clerk-webhook", method: "POST", handler: clerkWebhook });
http.route({ path: "/stripe-webhook", method: "POST", handler: stripeWebhook });

export default http;