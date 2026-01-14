"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../convex/_generated/api";
import { useUser } from "@clerk/nextjs";
import type { Id, Doc } from "../../../../convex/_generated/dataModel";

type MeetingProvider = "zoom" | "google_meet" | "teams";
type CalendarType = "google" | "microsoft" | "none";

type Integration = {
  _id: string;
  meetingProvider: MeetingProvider;
  calendarType: CalendarType;
  calendarConnected: boolean;
  accountEmail?: string;
};

export default function AdminIntegrationsPage() {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [adminConvexUserId, setAdminConvexUserId] = useState<Id<'users'> | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        if (!user?.id) throw new Error("Please sign in.");
        setError(null);
        setSuccess(null);
        setLoading(true);
        const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
        const admin = await convex.query(api.users.getUserByClerkId, { clerkId: user.id }) as Doc<'users'> | null;
        if (!admin?._id) throw new Error("Admin user not found in Convex.");
        setAdminConvexUserId(admin._id as Id<'users'>);
        const integ = await convex.query(api.integrations.getDefaultAdminIntegration, {});
        if (integ) {
          setIntegration({
            _id: String(integ._id),
            meetingProvider: integ.meetingProvider,
            calendarType: integ.calendarType,
            calendarConnected: integ.calendarConnected,
            accountEmail: integ.accountEmail || undefined,
          });
        } else {
          setIntegration({
            _id: "",
            meetingProvider: "zoom",
            calendarType: "none",
            calendarConnected: false,
            accountEmail: "",
          });
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Failed to load integrations.";
        setError(msg);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?.id]);

  const save = async () => {
    try {
      if (!adminConvexUserId || !integration) throw new Error("Missing admin or integration state.");
      setSaving(true);
      setError(null);
      setSuccess(null);
      const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
      await convex.mutation(api.integrations.upsertAdminIntegration, {
        adminUserId: adminConvexUserId!,
        meetingProvider: integration.meetingProvider,
        calendarType: integration.calendarType,
        calendarConnected: integration.calendarConnected,
        accountEmail: integration.accountEmail || undefined,
      });
      setSuccess("Integration settings saved.");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to save settings.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container mx-auto p-8 space-y-6">
      <h1 className="font-bold text-3xl">Admin Integrations</h1>
      <Card>
        <CardHeader>
          <CardTitle>Calendar & Meeting Provider</CardTitle>
        </CardHeader>
        <CardContent>
          {error && <div className="mb-4 p-3 border rounded-md bg-destructive/10 text-destructive">{error}</div>}
          {success && <div className="mb-4 p-3 border rounded-md bg-green-100 text-green-700">{success}</div>}

          {loading ? (
            <div>Loading...</div>
          ) : integration ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm mb-1">Meeting Provider</label>
                <select
                  className="w-full border rounded-md p-2"
                  value={integration.meetingProvider}
                  onChange={(e) => setIntegration({ ...integration, meetingProvider: e.target.value as MeetingProvider })}
                >
                  <option value="zoom">Zoom</option>
                  <option value="google_meet">Google Meet</option>
                  <option value="teams">Microsoft Teams</option>
                </select>
              </div>

              <div>
                <label className="block text-sm mb-1">Calendar Type</label>
                <select
                  className="w-full border rounded-md p-2"
                  value={integration.calendarType}
                  onChange={(e) => setIntegration({ ...integration, calendarType: e.target.value as CalendarType })}
                >
                  <option value="google">Google Calendar</option>
                  <option value="microsoft">Microsoft Calendar</option>
                  <option value="none">None</option>
                </select>
              </div>

              <div>
                <label className="block text-sm mb-1">Account Email</label>
                <input
                  type="email"
                  className="w-full border rounded-md p-2"
                  placeholder="name@example.com"
                  value={integration.accountEmail || ""}
                  onChange={(e) => setIntegration({ ...integration, accountEmail: e.target.value })}
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="connected"
                  type="checkbox"
                  checked={integration.calendarConnected}
                  onChange={(e) => setIntegration({ ...integration, calendarConnected: e.target.checked })}
                />
                <label htmlFor="connected" className="text-sm">Calendar Connected</label>
              </div>

              <div className="flex justify-end">
                <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save Settings"}</Button>
              </div>
            </div>
          ) : (
            <div>Integration not configured.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}