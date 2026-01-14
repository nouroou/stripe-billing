import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../convex/_generated/api";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import Image from "next/image";
import SubscribeButton from "@/components/SubscribeButton";
import { auth } from "@clerk/nextjs/server";
import { Doc, Id } from "../../../../convex/_generated/dataModel";

export default async function CourseDetail({ params, searchParams }: { params: { id: string }, searchParams?: { status?: string } }) {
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

  const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
  // Avoid ArgumentValidationError by fetching all courses and finding the matching id
  const courses = (await convex.query(api.courses.getCourses)) as Doc<"courses">[];
  const course: Doc<"courses"> | null = courses.find((c) => String(c._id) === params.id) ?? null;
  if (!course) {
    return (
      <div className="container mx-auto p-8">
        <Banner/>
        <div className="p-4 border rounded-md bg-destructive/10 text-destructive">Course not found.</div>
      </div>
    );
  }

  const { userId } = await auth();
  let hasAccess = false;
  let accessType: "subscription" | "purchase" | undefined;
  let user: Doc<"users"> | null = null;
  
  if (userId) {
    user = await convex.query(api.users.getUserByClerkId, { clerkId: userId });
    if (user) {
      const access: { hasAccess: boolean; accessType?: "subscription" | "purchase" } = await convex.query(
        api.users.getUserAccess,
        { clerkId: userId, courseId: course._id as Id<"courses"> }
      );
      hasAccess = !!access?.hasAccess;
      accessType = access?.accessType;
    }
  }

  return (
    <div className="container mx-auto p-8">
      <Banner/>
      <Card className="flex flex-col">
        <CardHeader>
          <CardTitle className="text-2xl">{course.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Image src={course.thumbnailUrl} alt={course.title} width={640} height={360} className="rounded-md object-cover" />
          <p className="text-muted-foreground">{course.description}</p>
          {hasAccess ? (
            <div className="aspect-video w-full">
              <iframe
                className="w-full h-full rounded-md"
                src={course.vslUrl}
                title="Course Video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
              <div className="mt-2 text-xs text-muted-foreground">Access type: {accessType}</div>
            </div>
          ) : (
            <div className="p-4 border rounded-md bg-muted/30">
              <div className="mb-2 font-semibold">This content is behind a paywall.</div>
              <div className="text-sm text-muted-foreground mb-4">
                Subscribe to Pro to unlock all videos, or purchase this course individually.
              </div>
              <div className="flex gap-2">
                <SubscribeButton priceEnvKey="STRIPE_PRICE_PRO_BASIC" mode="subscription">
                  Subscribe to Pro
                </SubscribeButton>
                <SubscribeButton mode="payment" course={{ id: course._id, title: course.title, amount: course.price, currency: course.currency }}>
                  Buy this course (${course.price.toFixed(2)})
                </SubscribeButton>
              </div>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex justify-between items-center">
          <div className="text-sm text-muted-foreground">Author: {course.author}</div>
          <div className="text-sm">Price: ${course.price.toFixed(2)} {course.currency}</div>
        </CardFooter>
      </Card>
    </div>
  );
}