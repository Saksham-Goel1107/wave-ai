"use client";
import { z } from "zod";
import React, { useState } from "react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { RiLoader2Line, RiGoogleFill, RiGithubFill, RiFingerprintLine } from "@remixicon/react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useAuthToken } from "@/hooks/use-auth-token";

const signInSchema = z.object({
  email: z.email("Invalid email").min(1, "Email required"),
  password: z.string().min(6, "Password must be at least 6 chars"),
});

type SignInFormValues = z.infer<typeof signInSchema>;

const SignInForm = () => {
  const router = useRouter();
  const { setBearerToken } = useAuthToken();

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPasskeyLoading, setIsPasskeyLoading] = useState<boolean>(false);

  const form = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: SignInFormValues) {
    await authClient.signIn.email(
      {
        email: values.email,
        password: values.password,
        callbackURL: "/home",
      },
      {
        onRequest: () => {
          setIsLoading(true);
        },
        onSuccess: (ctx) => {
          const token = ctx.response.headers.get("set-auth-token");
          if (token) {
            setBearerToken(token);
          }
          router.replace("/home");
          setIsLoading(false);
        },
        onError: (ctx) => {
          setIsLoading(false);
          toast.error(ctx.error.message);
        },
      }
    );
  }

  const signInWithSocial = async (provider: "google" | "github") => {
    try {
      await authClient.signIn.social({
        provider,
        callbackURL: "/home",
      });
    } catch (err: any) {
      toast.error(err?.message || `Failed to sign in with ${provider}`);
    }
  };

  const signInWithPasskey = async () => {
    setIsPasskeyLoading(true);
    try {
      const res = await authClient.signIn.passkey({
        callbackURL: "/home",
      });
      if (res?.error) {
        toast.error(res.error.message || "Passkey sign in failed");
      } else {
        toast.success("Signed in with Passkey!");
        router.replace("/home");
      }
    } catch (err: any) {
      toast.error(err?.message || "Passkey login failed");
    } finally {
      setIsPasskeyLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Card className="!bg-transparent border-0">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Welcome back</CardTitle>
          <CardDescription>Login with your Wave account</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="johndoe@example.com"
                        type="email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input placeholder="*****" type="password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full text-white cursor-pointer"
              >
                {isLoading && (
                  <RiLoader2Line className="w-4 h-4 animate-spin" />
                )}
                Sign In
              </Button>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-gray-200 dark:border-zinc-800"></div>
                <span className="flex-shrink mx-4 text-muted-foreground text-xs uppercase tracking-wider">Or continue with</span>
                <div className="flex-grow border-t border-gray-200 dark:border-zinc-800"></div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full cursor-pointer"
                  onClick={() => signInWithSocial("google")}
                >
                  <RiGoogleFill className="w-4 h-4 mr-2" />
                  Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full cursor-pointer"
                  onClick={() => signInWithSocial("github")}
                >
                  <RiGithubFill className="w-4 h-4 mr-2" />
                  GitHub
                </Button>
              </div>

              <Button
                type="button"
                variant="secondary"
                className="w-full cursor-pointer"
                disabled={isPasskeyLoading}
                onClick={signInWithPasskey}
              >
                {isPasskeyLoading ? (
                  <RiLoader2Line className="w-4 h-4 animate-spin" />
                ) : (
                  <RiFingerprintLine className="w-4 h-4 mr-2" />
                )}
                Sign in with Passkey
              </Button>

              <div className="text-center text-sm">
                Dont have an account?{" "}
                <Link
                  href="/auth/sign-up"
                  className="underline underline-offset-4"
                >
                  Sign up
                </Link>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
};

export default SignInForm;
