import { clerkMiddleware } from '@clerk/nextjs/server';
import type { Roles, PublicMetadata } from '@/types/auth';

export default clerkMiddleware(async (auth, req) => {
  const { userId, sessionClaims } = await auth();
  const url = new URL(req.url);

  // Protect admin route based on role in session claims (publicMetadata)
  if (url.pathname.startsWith('/admin')) {
    const publicMetadataUnknown = sessionClaims?.publicMetadata as unknown;
    const role: Roles = (publicMetadataUnknown && typeof publicMetadataUnknown === 'object' && 'role' in publicMetadataUnknown)
      ? ((publicMetadataUnknown as PublicMetadata).role ?? 'user')
      : 'user';
    if (!userId || role !== 'admin') {
      return Response.redirect(new URL('/?status=unauthorized', req.url));
    }
  }
});

export const config = {
    matcher: [
        // Skip Next.js internals and all static files, unless found in search params
        '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
        // Always run for API routes
        '/(api|trpc)(.*)',
        // Ensure middleware runs for admin routes for future role-based protection
        '/admin',
    ],
};