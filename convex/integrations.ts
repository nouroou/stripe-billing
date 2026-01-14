import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { Id } from "./_generated/dataModel";

// Admin can configure meeting provider and calendar connection
export const upsertAdminIntegration = mutation({
  args: {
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
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('integrations')
      .withIndex('by_adminUserId', q => q.eq('adminUserId', args.adminUserId))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, {
        meetingProvider: args.meetingProvider,
        calendarType: args.calendarType,
        calendarConnected: args.calendarConnected,
        accountEmail: args.accountEmail,
        connectedAt: Date.now(),
      });
      return existing._id;
    }
    const id = await ctx.db.insert('integrations', {
      adminUserId: args.adminUserId,
      meetingProvider: args.meetingProvider,
      calendarType: args.calendarType,
      calendarConnected: args.calendarConnected,
      accountEmail: args.accountEmail,
      connectedAt: Date.now(),
    });
    return id;
  }
});

// Fetch the default admin integration (first one)
export const getDefaultAdminIntegration = query({
  args: {},
  handler: async (ctx) => {
    const integ = await ctx.db.query('integrations').collect();
    return integ[0] ?? null;
  }
});

// Compute available slots for the next 14 days (two slots per day) excluding already scheduled ones
export const getAvailableSlots = query({
  args: {},
  handler: async (ctx) => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const baseTs = now.getTime();
    const slots: number[] = [];
    for (let d = 0; d < 14; d++) {
      const dayTs = baseTs + d * 24 * 60 * 60 * 1000;
      const tenAm = dayTs + (10 * 60 + 0) * 60 * 1000; // 10:00
      const threePm = dayTs + (15 * 60 + 0) * 60 * 1000; // 15:00
      slots.push(tenAm);
      slots.push(threePm);
    }
    const calls = await ctx.db.query('scheduledCalls').collect();
    const taken = new Set<number>(calls.map(c => c.scheduledAt));
    return slots.filter(ts => !taken.has(ts)).filter(ts => ts > Date.now());
  }
});

// After payment, admin can attach meeting details to the scheduled call
export const scheduleCallWithMeeting = mutation({
  args: {
    callId: v.id('scheduledCalls'),
    meetingProvider: v.union(
      v.literal('zoom'),
      v.literal('google_meet'),
      v.literal('teams'),
    ),
    meetingUrl: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.callId, {
      status: 'scheduled',
      meetingProvider: args.meetingProvider,
      meetingUrl: args.meetingUrl,
    });
  }
});