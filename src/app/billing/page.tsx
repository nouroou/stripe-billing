import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../convex/_generated/api";
import stripe from "@/lib/stripe";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { StripeInvoice, StripeCharge, StripeChargePaymentMethodDetails } from "@/types/stripe";

export default async function BillingPage({ searchParams }: { searchParams?: { status?: string } }) {
  const status = searchParams?.status;
  const Banner = () => {
    if (!status) return null;
    const base = "p-4 border rounded-md mb-4";
    if (status === "success") {
      return <div className={`${base} bg-emerald-100 text-emerald-700`}>Payment successful. Your access has been updated.</div>;
    }
    if (status === "cancelled") {
      return <div className={`${base} bg-amber-100 text-amber-700`}>Checkout was cancelled. No changes were made.</div>;
    }
    return <div className={`${base} bg-destructive/10 text-destructive`}>An error occurred while processing your payment.</div>;
  };

  const { userId } = await auth();
  if (!userId) {
    return (
      <div className="container mx-auto p-8">
        <Banner/>
        <div className="p-4 border rounded-md bg-destructive/10 text-destructive">Please sign in to view billing.</div>
      </div>
    );
  }

  const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
  const user = await convex.query(api.users.getUserByClerkId, { clerkId: userId });
  if (!user?.stripeCustomerId) {
    return (
      <div className="container mx-auto p-8">
        <Banner/>
        <div className="p-4 border rounded-md bg-muted/30">No billing information found.</div>
      </div>
    );
  }

  let errorMessage: string | null = null;
  let invoiceList: StripeInvoice[] = [];
  let chargeList: StripeCharge[] = [];
  try {
    const [invoicesRes, chargesRes] = await Promise.all([
      stripe.invoices.list({ customer: user.stripeCustomerId, limit: 10 }),
      stripe.charges.list({ customer: user.stripeCustomerId, limit: 10 }),
    ]);
    invoiceList = invoicesRes.data;
    chargeList = chargesRes.data;
  } catch (e: unknown) {
    console.error(e);
    errorMessage = e instanceof Error ? e.message : "Failed to load billing data.";
  }

  return (
    <div className="container mx-auto p-8 space-y-6">
      <Banner/>
      {errorMessage && (
        <div className="p-4 border rounded-md bg-destructive/10 text-destructive" role="alert">{errorMessage}</div>
      )}
      <h1 className="font-bold text-3xl">Billing History</h1>
      <Card>
        <CardHeader>
          <CardTitle>Recent Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="p-2">Date</th>
                  <th className="p-2">Amount</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Invoice</th>
                </tr>
              </thead>
              <tbody>
                {invoiceList.length === 0 ? (
                  <tr className="border-t">
                    <td className="p-2" colSpan={4}>No invoices found.</td>
                  </tr>
                ) : (
                  invoiceList.map((inv) => (
                    <tr key={inv.id} className="border-t">
                      <td className="p-2">{inv.created ? new Date(inv.created * 1000).toLocaleDateString() : "-"}</td>
                      <td className="p-2">${(inv.amount_due ?? 0) / 100}</td>
                      <td className="p-2">{inv.status}</td>
                      <td className="p-2">
                        {inv.invoice_pdf ? (
                          <a href={inv.invoice_pdf} className="text-primary underline" target="_blank">PDF</a>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Payments</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="p-2">Date</th>
                  <th className="p-2">Amount</th>
                  <th className="p-2">Method</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {chargeList.length === 0 ? (
                  <tr className="border-t">
                    <td className="p-2" colSpan={4}>No payments found.</td>
                  </tr>
                ) : (
                  chargeList.map((ch) => (
                    <tr key={ch.id} className="border-t">
                      <td className="p-2">{ch.created ? new Date(ch.created * 1000).toLocaleDateString() : "-"}</td>
                      <td className="p-2">${(ch.amount ?? 0) / 100}</td>
                      <td className="p-2">{(ch.payment_method_details as StripeChargePaymentMethodDetails | null)?.type ?? "card"}</td>
                      <td className="p-2">{ch.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}