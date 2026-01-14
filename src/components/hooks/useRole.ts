"use client";
import { useUser } from "@clerk/nextjs";

export type Roles = 'admin' | 'user'
export function useRole() {
  const { user, isSignedIn } = useUser();
  const role = (user?.publicMetadata)?.role as Roles || 'user';
  return {
    role,
    isAdmin: role === 'admin',
    isSignedIn,
  };
}