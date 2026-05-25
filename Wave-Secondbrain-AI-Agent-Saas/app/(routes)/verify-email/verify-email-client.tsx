"use client";
import React, { useState, useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { RiMailSendLine, RiLoader5Fill, RiLogoutBoxLine, RiRefreshLine } from "@remixicon/react";
import Logo from "@/components/logo";

type Props = {
  email: string;
};

const VerifyEmailClient = ({ email }: Props) => {
  const router = useRouter();
  const [isResending, setIsResending] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleResend = async () => {
    if (countdown > 0 || isResending) return;
    setIsResending(true);
    try {
      const res = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/home",
      });
      if (res?.error) {
        toast.error(res.error.message || "Failed to send verification email");
      } else {
        toast.success("Verification email sent! Check your inbox.");
        setCountdown(60); // 1 minute cooldown
      }
    } catch (err: any) {
      toast.error(err?.message || "Something went wrong.");
    } finally {
      setIsResending(false);
    }
  };

  const handleRefresh = () => {
    toast.success("Refreshing verification status...");
    router.refresh();
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            router.push("/auth/sign-in");
          },
          onError: (ctx) => {
            toast.error(ctx.error.message);
            setIsLoggingOut(false);
          }
        }
      });
    } catch (err: any) {
      toast.error(err?.message || "Failed to sign out");
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background p-4 relative overflow-hidden">
      {/* Background gradients */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-primary/10 rounded-full blur-3xl -z-10" />
      
      <div className="mb-8">
        <Logo url="#" />
      </div>

      <Card className="w-full max-w-md border-border bg-card/50 backdrop-blur-md shadow-2xl relative">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto my-4 w-16 h-16 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center animate-pulse">
            <RiMailSendLine className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Verify your email</CardTitle>
          <CardDescription className="text-muted-foreground mt-2">
            We sent a verification link to your email address:
          </CardDescription>
          <div className="mt-2 p-2 bg-secondary/50 rounded-lg border border-border inline-block mx-auto font-mono text-sm break-all max-w-full">
            {email}
          </div>
        </CardHeader>
        <CardContent className="text-center text-sm text-muted-foreground space-y-4 pt-4">
          <p>
            Please check your inbox (and spam folder) and click the link to activate your account.
          </p>
          <p className="text-xs">
            Once verified, click the refresh button below to access your dashboard.
          </p>
        </CardContent>
        <CardFooter className="flex flex-col gap-3 pt-6 border-t border-border">
          <Button 
            onClick={handleRefresh}
            className="w-full text-white cursor-pointer"
            variant="default"
          >
            <RiRefreshLine className="w-4 h-4 mr-2" />
            I've Verified My Email
          </Button>

          <div className="grid grid-cols-2 gap-3 w-full">
            <Button
              onClick={handleResend}
              disabled={isResending || countdown > 0}
              variant="outline"
              className="w-full cursor-pointer"
            >
              {isResending ? (
                <RiLoader5Fill className="w-4 h-4 mr-2 animate-spin" />
              ) : null}
              {countdown > 0 ? `Resend (${countdown}s)` : "Resend Email"}
            </Button>
            
            <Button
              onClick={handleLogout}
              disabled={isLoggingOut}
              variant="secondary"
              className="w-full cursor-pointer"
            >
              {isLoggingOut ? (
                <RiLoader5Fill className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RiLogoutBoxLine className="w-4 h-4 mr-2" />
              )}
              Log Out
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
};

export default VerifyEmailClient;
