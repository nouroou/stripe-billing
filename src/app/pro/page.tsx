import React from 'react'
import {Card, CardContent, CardFooter, CardHeader, CardTitle} from "@/components/ui/card";
import {Badge} from "@/components/ui/badge";
import SubscribeButton from "@/components/SubscribeButton";

const plans = [
  {
    id: 'pro-basic',
    title: 'Pro',
    description: 'Access to all courses videos',
    features: ['Unlimited access to all English course videos', 'Priority support'],
    priceLabel: '$19/month',
    priceEnvKey: 'STRIPE_PRICE_PRO_BASIC',
  },
  {
    id: 'pro-plus',
    title: 'Pro + Calls',
    description: 'Access to all courses + 2 scheduled calls per month',
    features: ['Unlimited access to all English course videos', '2 scheduled tutoring calls / month', 'Priority support'],
    priceLabel: '$39/month',
    priceEnvKey: 'STRIPE_PRICE_PRO_PLUS',
  },
];

const Page = async ({ searchParams }: { searchParams?: { status?: string } }) => {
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

  return (
    <div className={'container mx-auto py-8 px-4'}>
      <Banner/>
      <div className={'text-center mb-8'}>
        <h1 className={'font-bold text-3xl'}>Choose your Pro plan</h1>
        <p className={'text-muted-foreground mt-2'}>
          Unlock premium content and take your English to the next level.
        </p>
      </div>
      <div className={'grid grid-cols-1 md:grid-cols-2 gap-6'}>
        {plans.map((plan) => (
          <Card key={plan.id} className={'flex flex-col'}>
            <CardHeader>
              <CardTitle className={'text-2xl'}>{plan.title}</CardTitle>
              <p className={'text-muted-foreground'}>{plan.description}</p>
            </CardHeader>
            <CardContent>
              <ul className={'list-disc pl-6 space-y-1 text-sm text-muted-foreground'}>
                {plan.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </CardContent>
            <CardFooter className={'flex justify-between items-center'}>
              <Badge variant={'default'} className={'text-lg px-3 py-1'}>
                {plan.priceLabel}
              </Badge>
              <SubscribeButton priceEnvKey={plan.priceEnvKey} mode={'subscription'}>
                Subscribe
              </SubscribeButton>
            </CardFooter>
          </Card>
        ))}
      </div>
      <div className={'mt-8 p-4 border rounded-md bg-muted/30 text-sm'}>
        Note: Subscriptions are processed securely via Stripe. You can cancel anytime from the Billing page.
      </div>
    </div>
  )
}

export default Page;