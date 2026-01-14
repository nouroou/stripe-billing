import {defineSchema, defineTable} from "convex/server";
import {v} from "convex/values";

export default defineSchema({
    users: defineTable({
        email: v.string(),
        name: v.string(),
        username: v.string(),
        clerkId: v.string(),
        stripeCustomerId: v.string(),
        currentSubscriptionId: v.optional(v.id('subscriptions')),
        // add role for admin-protected routes
        role: v.optional(v.union(v.literal('admin'), v.literal('user'))),
    })
        .index("by_clerkId", ["clerkId"]) 
        .index("by_username", ["username"]) 
        .index("by_stripeCustomerId", ['stripeCustomerId']),

    courses: defineTable({
        title: v.string(),
        description: v.string(),
        vslUrl: v.string(),
        thumbnailUrl: v.string(),
        author: v.string(),
        price: v.number(),
        currency: v.string(),
    }),

    purchases: defineTable({
        userId: v.id("users"),
        courseId: v.id("courses"),
        amount: v.number(),
        purchaseDate: v.number(), //unix timestamp
        stripePurchaseId: v.string(),
    }).index('by_userId_and_courseId', ['userId', 'courseId']),

    subscriptions: defineTable({
        userId: v.id("users"),
        planType: v.union(v.literal('month'), v.literal('year')),
        // add plan tier to distinguish Pro vs Pro+Calls
        planTier: v.union(v.literal('pro_basic'), v.literal('pro_plus')),
        currentPeriodStart: v.number(),
        currentPeriodEnd: v.number(),
        stripeSubscriptionId: v.string(),
        status: v.string(),
        cancelAtPeriodEnd: v.boolean(),
    }).index('by_userId', ['userId']),

    scheduledCalls: defineTable({
        userId: v.id('users'),
        scheduledAt: v.number(),
        notes: v.optional(v.string()),
        status: v.union(
            v.literal('requested'),
            v.literal('scheduled'),
            v.literal('completed'),
            v.literal('cancelled'),
        ),
        createdAt: v.number(),
        // meeting provider and url created after paid checkout
        meetingProvider: v.optional(v.union(
            v.literal('zoom'),
            v.literal('google_meet'),
            v.literal('teams'),
        )),
        meetingUrl: v.optional(v.string()),
    }).index('by_userId', ['userId']),

    payments: defineTable({
        userId: v.id('users'),
        createdAt: v.number(),
        amount: v.number(),
        currency: v.string(),
        status: v.string(),
        reference: v.string(),
        proofUrl: v.optional(v.string()),
    }).index('by_userId', ['userId']),

    // admin integrations for meeting provider and calendar connection state
    integrations: defineTable({
        adminUserId: v.id('users'),
        meetingProvider: v.union(
            v.literal('zoom'),
            v.literal('google_meet'),
            v.literal('teams'),
        ),
        calendarType: v.union(
            v.literal('google'),
            v.literal('microsoft'),
            v.literal('none'),
        ),
        calendarConnected: v.boolean(),
        accountEmail: v.optional(v.string()),
        connectedAt: v.optional(v.number()),
    }).index('by_adminUserId', ['adminUserId']),
});