"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RiGitBranchLine, RiLoader5Fill } from "@remixicon/react";

import { authClient } from "@/lib/auth-client";

interface Props {
  chatId: string;
}

export default function ContinueChatButton({ chatId }: Props) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const { data: session } = authClient.useSession();

  const handleDuplicate = async () => {
    if (!session) {
      router.push("/auth/sign-in");
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch(`/api/chat/shared/${chatId}/duplicate`, {
        method: "POST",
      });
      
      if (res.status === 401) {
        router.push("/auth/sign-in");
        return;
      }

      const data = await res.json();
      if (data?.success && data?.data?.id) {
        toast.success("Conversation imported successfully! Redirecting...");
        router.push(`/chat/${data.data.id}`);
      } else {
        toast.error(data.message || "Failed to continue this conversation");
      }
    } catch (e) {
      toast.error("Failed to duplicate conversation");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant="default"
      size="sm"
      disabled={isLoading}
      onClick={handleDuplicate}
      className="cursor-pointer text-white flex items-center gap-1.5 rounded-full"
    >
      {isLoading ? (
        <RiLoader5Fill className="w-4 h-4 animate-spin" />
      ) : (
        <RiGitBranchLine className="w-4 h-4" />
      )}
      <span>Continue Chat</span>
    </Button>
  );
}
