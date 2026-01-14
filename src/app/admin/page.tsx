import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../convex/_generated/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Doc } from "../../../convex/_generated/dataModel";
import type { PublicMetadata } from "@/types/auth";
import Link from "next/link";

export default async function AdminPage() {
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    return (
      <div className="container mx-auto p-8">
        <div className="p-4 border rounded-md bg-destructive/10 text-destructive">Please sign in to view the Admin dashboard.</div>
      </div>
    );
  }

  const role = (sessionClaims?.publicMetadata as PublicMetadata | undefined)?.role;
  if (role !== "admin") {
    return (
      <div className="container mx-auto p-8">
        <div className="p-4 border rounded-md bg-destructive/10 text-destructive">Access denied. Admins only.</div>
      </div>
    );
  }

  const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

  const [calls, payments] = await Promise.all([
    convex.query(api.users.listScheduledCalls, {}),
    convex.query(api.users.listPayments, {}),
  ]);

  const typedCalls = calls as Doc<'scheduledCalls'>[];
  const typedPayments = payments as Doc<'payments'>[];

  return (
    <div className="container mx-auto p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-bold text-3xl">Admin Dashboard</h1>
        <Link href="/admin/integrations" className="text-primary underline">Integrations</Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Scheduled Calls</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="p-2">User</th>
                  <th className="p-2">Requested At</th>
                  <th className="p-2">Scheduled For</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Notes</th>
                </tr>
              </thead>
              <tbody>
                {typedCalls?.map((c) => (
                  <tr key={c._id} className="border-t">
                    <td className="p-2">{String(c.userId)}</td>
                    <td className="p-2">{c.createdAt ? new Date(c.createdAt).toLocaleString() : "-"}</td>
                    <td className="p-2">{c.scheduledAt ? new Date(c.scheduledAt).toLocaleString() : "-"}</td>
                    <td className="p-2">{c.status}</td>
                    <td className="p-2">{c.notes || "-"}</td>
                  </tr>
                ))}
                {(!typedCalls || typedCalls.length === 0) && (
                  <tr>
                    <td className="p-2 text-muted-foreground" colSpan={5}>No scheduled calls found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manual Payments</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="p-2">User</th>
                  <th className="p-2">Date</th>
                  <th className="p-2">Amount</th>
                  <th className="p-2">Currency</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Reference</th>
                  <th className="p-2">Proof</th>
                </tr>
              </thead>
              <tbody>
                {typedPayments?.map((p) => (
                  <tr key={p._id} className="border-t">
                    <td className="p-2">{String(p.userId)}</td>
                    <td className="p-2">{p.createdAt ? new Date(p.createdAt).toLocaleString() : "-"}</td>
                    <td className="p-2">${(p.amount ?? 0).toFixed(2)}</td>
                    <td className="p-2">{p.currency}</td>
                    <td className="p-2">{p.status}</td>
                    <td className="p-2">{p.reference}</td>
                    <td className="p-2">{p.proofUrl ? (<a href={p.proofUrl} className="text-primary underline" target="_blank">View</a>) : "-"}</td>
                  </tr>
                ))}
                {(!typedPayments || typedPayments.length === 0) && (
                  <tr>
                    <td className="p-2 text-muted-foreground" colSpan={7}>No manual payments found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}