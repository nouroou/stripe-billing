"use client";
import React from 'react'
import Link from "next/link";
import {BookOpenIcon, CreditCardIcon, GraduationCapIcon, LogInIcon, LogOutIcon, UserIcon, ZapIcon, PhoneCallIcon} from "lucide-react";
import {SignedIn, SignedOut, SignInButton, SignOutButton, SignUpButton, UserButton} from "@clerk/nextjs";
import {Button} from "@/components/ui/button";

const Navbar = () => {
    return (
        <nav className="flex justify-between items-center py-4 px-6 bg-background border-b">
            <Link href={"/"} className="text-xl font-extrabold text-primary flex items-center gap-2">
                Master Class <GraduationCapIcon className="size-6"/>
            </Link>
            <div className="flex items-center space-x-1 sm:space-x-4">
                <Link href={"/courses"} className="flex items-center gap-1 px-3 py-2 rounded-md text-muted-foreground
                hover:text-primary hover:bg-secondary transition-colors">
                    <BookOpenIcon className="size-4"/>
                    <span className="hidden sm:inline">Courses</span>
                </Link>
                <Link href={"/pro"} className="flex items-center gap-1 px-3 py-2 rounded-md text-muted-foreground
                hover:text-primary hover:bg-secondary transition-colors">
                    <ZapIcon className="size-4"/>
                    <span className="hidden sm:inline">Pro</span>
                </Link>
                <Link href={"/book-tutoring"} className="flex items-center gap-1 px-3 py-2 rounded-md text-muted-foreground
                hover:text-primary hover:bg-secondary transition-colors">
                    <PhoneCallIcon className="size-4"/>
                    <span className="hidden sm:inline">Book Tutoring</span>
                </Link>
                <SignedIn>
                    <Link href={'/billing'}>
                        <Button variant={"outline"} size={'sm'} className="flex items-center gap-2">
                            <CreditCardIcon className="size-4"/>
                            <span className="hidden sm:inline">Billing</span>
                        </Button>
                    </Link>
                </SignedIn>
                <UserButton/>
                <SignedIn>
                    <SignOutButton>
                        <Button variant={"outline"} size={'sm'} className="flex items-center gap-2">
                            <LogOutIcon className="h-4 w-4"/>
                            <span className="hidden sm:inline">Log Out</span>
                        </Button>
                    </SignOutButton>
                </SignedIn>
                <SignedOut>
                    <SignInButton mode={'modal'}>
                        <Button variant={"outline"} size={'sm'} className="flex items-center gap-2">
                            <LogInIcon className="h-4 w-4"/>
                            <span className="hidden sm:inline">Log In</span>
                        </Button>
                    </SignInButton>
                </SignedOut>
                <SignedOut>
                    <SignUpButton mode={'modal'}>
                        <Button variant={'default'} size={'sm'} className="flex items-center gap-2">
                            <UserIcon className={'size-4'}/>
                            <span className="hidden sm:inline">Register</span>
                        </Button>
                    </SignUpButton>
                </SignedOut>
            </div>

        </nav>
    )
}
export default Navbar
