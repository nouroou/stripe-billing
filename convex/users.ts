import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { Id } from "./_generated/dataModel";

export const createUser = mutation({
  args: {
    email: v.string(),
    name: v.string(),
    clerkId: v.string(),
    username: v.optional(v.string()),
    stripeCustomerId: v.string(),
    role: v.optional(v.union(v.literal('admin'), v.literal('user'))),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .first();

    if (existing) return existing._id;

    const userId = await ctx.db.insert("users", {
      email: args.email,
      name: args.name,
      clerkId: args.clerkId,
      username: args.username || "",
      stripeCustomerId: args.stripeCustomerId,
      role: args.role || 'user',
    });

    return userId;
  },
});

export const getUserByClerkId = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .first();
  },
});

export const getUserByUsername = query({
  args: { username: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", args.username))
      .first();
  },
});

export const getUserByStripeCustomerId = query({
  args: { stripeCustomerId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_stripeCustomerId", (q) => q.eq("stripeCustomerId", args.stripeCustomerId))
      .first();
  },
});

export const isAdminByClerkId = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .first();
    return { isAdmin: !!user && user.role === 'admin', role: user?.role };
  },
});

export const getUserAccess = query({
  args: { clerkId: v.string(), courseId: v.optional(v.id("courses")) },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .first();

    if (!user) return { hasAccess: false };

    // If user has an active subscription, grant access
    if (user.currentSubscriptionId) {
      const sub = await ctx.db.get(user.currentSubscriptionId as Id<"subscriptions">);
      if (sub && sub.status === "active" && sub.currentPeriodEnd > Date.now()) {
        return { hasAccess: true };
      }
    }

    // Else check purchases
    if (args.courseId !== undefined) {
      const courseId = args.courseId as Id<'courses'>;
      const purchase = await ctx.db
        .query("purchases")
        .withIndex("by_userId_and_courseId", (q) => q.eq("userId", user._id).eq("courseId", courseId))
        .first();
      if (purchase) return { hasAccess: true };
    }

    return { hasAccess: false };
  },
});

export const setUserSubscription = mutation({
  args: {
    clerkId: v.string(),
    subscriptionId: v.id("subscriptions"),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .first();
    if (!user) throw new Error("User not found");
    await ctx.db.patch(user._id, { currentSubscriptionId: args.subscriptionId });
  },
});

export const insertSubscription = mutation({
  args: {
    userId: v.id("users"),
    planType: v.union(v.literal('month'), v.literal('year')),
    planTier: v.union(v.literal('pro_basic'), v.literal('pro_plus')),
    currentPeriodStart: v.number(),
    currentPeriodEnd: v.number(),
    stripeSubscriptionId: v.string(),
    status: v.string(),
    cancelAtPeriodEnd: v.boolean(),
  },
  handler: async (ctx, args) => {
    const subId = await ctx.db.insert('subscriptions', {
      userId: args.userId,
      planType: args.planType,
      planTier: args.planTier,
      currentPeriodStart: args.currentPeriodStart,
      currentPeriodEnd: args.currentPeriodEnd,
      stripeSubscriptionId: args.stripeSubscriptionId,
      status: args.status,
      cancelAtPeriodEnd: args.cancelAtPeriodEnd,
    });
    return subId;
  },
});
export const addUserPurchase = mutation({
  args: {
    clerkId: v.string(),
    courseId: v.id("courses"),
    amount: v.number(),
    stripePurchaseId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .first();
    if (!user) throw new Error("User not found");
    await ctx.db.insert("purchases", {
      userId: user._id,
      courseId: args.courseId,
      amount: args.amount,
      purchaseDate: Date.now(),
      stripePurchaseId: args.stripePurchaseId || "",
    });
  },
});

export const insertScheduledCall = mutation({
  args: {
    userId: v.id("users"),
    scheduledAt: v.number(),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("scheduledCalls", {
      userId: args.userId,
      scheduledAt: args.scheduledAt,
      status: 'scheduled',
      createdAt: Date.now(),
    });
    return id;
  },
});
export const requestScheduledCall = mutation({
  args: {
    clerkId: v.string(),
    scheduledAt: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .first();
    if (!user) throw new Error("User not found");

    // Require active Pro+Calls subscription
    if (!user.currentSubscriptionId) throw new Error("An active Pro + Calls subscription is required.");
    const sub = await ctx.db.get(user.currentSubscriptionId as Id<'subscriptions'>);
    if (!sub || sub.status !== 'active' || sub.currentPeriodEnd <= Date.now() || sub.planTier !== 'pro_plus') {
      throw new Error("An active Pro + Calls subscription is required.");
    }

    // Enforce monthly limit: 2 per current period
    const countThisPeriod = await ctx.db
      .query('scheduledCalls')
      .withIndex('by_userId', q => q.eq('userId', user._id))
      .filter(q => q.and(
        q.gte(q.field('scheduledAt'), sub.currentPeriodStart),
        q.lte(q.field('scheduledAt'), sub.currentPeriodEnd),
      ))
      .collect();

    if (countThisPeriod.length >= 2) {
      throw new Error("You have reached the monthly limit of 2 tutoring calls. Please wait until your next billing cycle.");
    }

    await ctx.db.insert("scheduledCalls", {
      userId: user._id,
      scheduledAt: args.scheduledAt,
      notes: args.notes,
      status: 'requested',
      createdAt: Date.now(),
    });
  },
});

export const listScheduledCalls = query({
  args: {},
  handler: async (ctx) => {
    const calls = await ctx.db.query('scheduledCalls').collect();
    return calls.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  },
});

export const listPayments = query({
  args: {},
  handler: async (ctx) => {
    const payments = await ctx.db.query('payments').collect();
    return payments.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  },
});