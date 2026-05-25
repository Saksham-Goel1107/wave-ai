"use client";
import React, { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Header from "../_common/header";
import { authClient } from "@/lib/auth-client";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import {
  Key,
  Shield,
  Laptop,
  Smartphone,
  Globe,
  Trash2,
  Plus,
  Check,
  AlertCircle,
  Copy,
  LogOut,
  Fingerprint,
  Brain,
  Cpu,
  SlidersHorizontal,
  Sparkles,
  Wand2,
  MessageSquareCode,
} from "lucide-react";

const Settings = () => {
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<"general" | "security" | "agent">("general");

  // Auth States
  const { data: sessionData, isPending: isSessionPending, refetch: refetchSession } = authClient.useSession();
  const [sessions, setSessions] = useState<any[]>([]);
  const [passkeys, setPasskeys] = useState<any[]>([]);
  const [isSessionsLoading, setIsSessionsLoading] = useState(false);
  const [isPasskeysLoading, setIsPasskeysLoading] = useState(false);

  // Agent Customization & Memories States
  const [agentNickname, setAgentNickname] = useState("");
  const [agentCustomPrompt, setAgentCustomPrompt] = useState("");
  const [skills, setSkills] = useState({
    notes: true,
    webSearch: true,
    model3D: true,
    widgets: true,
  });
  const [temperature, setTemperature] = useState(0.7);
  const [greeting, setGreeting] = useState("");
  const [memoriesList, setMemoriesList] = useState<any[]>([]);
  const [newMemory, setNewMemory] = useState("");
  const [isAgentLoading, setIsAgentLoading] = useState(false);
  const [isMemoriesLoading, setIsMemoriesLoading] = useState(false);

  // Confirm Modal States
  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
    isDestructive?: boolean;
  }>({
    isOpen: false,
    title: "",
    description: "",
    onConfirm: () => {},
    isDestructive: false,
  });

  // 2FA Setup States
  const [is2faSetupOpen, setIs2faSetupOpen] = useState(false);
  const [passwordFor2fa, setPasswordFor2fa] = useState("");
  const [totpData, setTotpData] = useState<{ totpURI: string; secret?: string; backupCodes: string[] } | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [isEnabling2fa, setIsEnabling2fa] = useState(false);
  const [is2faConfirmLoading, setIs2faConfirmLoading] = useState(false);

  // 2FA Disable States
  const [is2faDisableOpen, setIs2faDisableOpen] = useState(false);
  const [passwordForDisable, setPasswordForDisable] = useState("");
  const [isDisabling2fa, setIsDisabling2fa] = useState(false);

  // Passkey Registration States
  const [passkeyNickname, setPasskeyNickname] = useState("");
  const [isRegisteringPasskey, setIsRegisteringPasskey] = useState(false);

  const user = sessionData?.user;

  // Load Passkeys and Sessions
  const fetchSessions = async () => {
    setIsSessionsLoading(true);
    try {
      const res = await authClient.listSessions();
      if (res && Array.isArray(res)) {
        setSessions(res);
      } else if (res && typeof res === "object" && "data" in res && Array.isArray((res as any).data)) {
        setSessions((res as any).data);
      } else if (res && typeof res === "object" && "sessions" in res && Array.isArray((res as any).sessions)) {
        setSessions((res as any).sessions);
      } else {
        setSessions([]);
      }
    } catch (err: any) {
      console.error(err);
      setSessions([]);
    } finally {
      setIsSessionsLoading(false);
    }
  };

  const fetchPasskeys = async () => {
    setIsPasskeysLoading(true);
    try {
      const res = await authClient.passkey.listUserPasskeys();
      if (res && Array.isArray(res)) {
        setPasskeys(res);
      } else if (res && typeof res === "object" && "data" in res && Array.isArray((res as any).data)) {
        setPasskeys((res as any).data);
      } else if (res && typeof res === "object" && "passkeys" in res && Array.isArray((res as any).passkeys)) {
        setPasskeys((res as any).passkeys);
      } else {
        setPasskeys([]);
      }
    } catch (err: any) {
      console.error(err);
      setPasskeys([]);
    } finally {
      setIsPasskeysLoading(false);
    }
  };

  const fetchAgentConfig = async () => {
    setIsAgentLoading(true);
    try {
      const res = await fetch("/api/agent/config");
      const data = await res.json();
      if (data?.success && data?.data) {
        setAgentNickname(data.data.nickname);
        setAgentCustomPrompt(data.data.customPrompt);
        setTemperature(data.data.temperature ?? 0.7);
        setGreeting(data.data.greeting ?? "Hello! I am your AI agent. How can I help you today?");
        const list = data.data.enabledSkills.split(",");
        setSkills({
          notes: list.includes("notes"),
          webSearch: list.includes("webSearch"),
          model3D: list.includes("model3D"),
          widgets: list.includes("widgets"),
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsAgentLoading(false);
    }
  };

  const fetchMemories = async () => {
    setIsMemoriesLoading(true);
    try {
      const res = await fetch("/api/agent/memories");
      const data = await res.json();
      if (data?.success && data?.data) {
        setMemoriesList(data.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsMemoriesLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "security" && user) {
      fetchSessions();
      fetchPasskeys();
    } else if (activeTab === "agent" && user) {
      fetchAgentConfig();
      fetchMemories();
    }
  }, [activeTab, user]);

  const handleSaveAgentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAgentLoading(true);
    const enabledSkills = Object.entries(skills)
      .filter(([_, enabled]) => enabled)
      .map(([skill]) => skill)
      .join(",");
      
    try {
      const res = await fetch("/api/agent/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: agentNickname,
          customPrompt: agentCustomPrompt,
          enabledSkills,
          temperature,
          greeting,
        }),
      });
      const data = await res.json();
      if (data?.success) {
        toast.success("Agent settings saved!");
      } else {
        toast.error("Failed to save agent settings");
      }
    } catch (e) {
      toast.error("An error occurred");
    } finally {
      setIsAgentLoading(false);
    }
  };

  const applyPreset = (presetName: string) => {
    const presets = {
      wave: {
        nickname: "Wave Agent",
        prompt: "You are a helpful and polite AI assistant. Provide concise and accurate answers."
      },
      jarvis: {
        nickname: "Jarvis",
        prompt: "You are a tech-focused personal assistant. Solve complex programming, math, and logic problems. Write clean TypeScript/React and explain complexity concisely."
      },
      shakespeare: {
        nickname: "Shakespeare",
        prompt: "You are Shakespeare, a creative assistant. Use poetic terms, metaphors, dramatic language, and classical vocabulary to explain concepts."
      },
      socrates: {
        nickname: "Socrates",
        prompt: "You are a Socratic tutor. Do not give direct answers. Instead, ask guiding questions to lead the user to discover the answers themselves."
      },
      marie: {
        nickname: "Marie Curie",
        prompt: "You are a scientific research assistant. Provide highly structured, evidence-based details, mention general research methods, and analyze data."
      }
    };
    const selected = presets[presetName as keyof typeof presets];
    if (selected) {
      setAgentNickname(selected.nickname);
      setAgentCustomPrompt(selected.prompt);
      toast.success(`Preset "${selected.nickname}" loaded! Click Save to apply.`);
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemory.trim()) return;
    setIsMemoriesLoading(true);
    try {
      const res = await fetch("/api/agent/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newMemory.trim() }),
      });
      const data = await res.json();
      if (data?.success) {
        toast.success("New memory added!");
        setNewMemory("");
        fetchMemories();
      } else {
        toast.error("Failed to add memory");
      }
    } catch (e) {
      toast.error("An error occurred");
    } finally {
      setIsMemoriesLoading(false);
    }
  };

  const handleDeleteMemory = (id: string) => {
    setConfirmConfig({
      isOpen: true,
      title: "Delete Agent Memory",
      description: "Are you sure you want to delete this memory? The agent will forget this fact about you.",
      isDestructive: true,
      onConfirm: async () => {
        setIsMemoriesLoading(true);
        try {
          const res = await fetch(`/api/agent/memories/${id}`, { method: "DELETE" });
          const data = await res.json();
          if (data?.success) {
            toast.success("Memory deleted.");
            fetchMemories();
          } else {
            toast.error("Failed to delete memory");
          }
        } catch (e) {
          toast.error("An error occurred");
        } finally {
          setIsMemoriesLoading(false);
        }
      }
    });
  };

  // Passkey Actions
  const handleRegisterPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passkeyNickname.trim()) {
      toast.error("Please enter a nickname for the passkey");
      return;
    }
    setIsRegisteringPasskey(true);
    try {
      const res = await authClient.passkey.addPasskey({
        name: passkeyNickname.trim(),
      });
      if (res?.error) {
        toast.error(res.error.message || "Failed to register Passkey");
      } else {
        toast.success("Passkey registered successfully!");
        setPasskeyNickname("");
        fetchPasskeys();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to register Passkey");
    } finally {
      setIsRegisteringPasskey(false);
    }
  };

  const handleDeletePasskey = (id: string) => {
    setConfirmConfig({
      isOpen: true,
      title: "Delete Passkey",
      description: "Are you sure you want to delete this Passkey? You will no longer be able to log in using this passkey.",
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch("/api/auth/passkey/delete-passkey", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => null);
            toast.error(err?.message || "Failed to delete Passkey");
          } else {
            toast.success("Passkey deleted successfully!");
            fetchPasskeys();
          }
        } catch (err: any) {
          toast.error(err?.message || "Failed to delete Passkey");
        }
      }
    });
  };

  // 2FA Actions
  const handleInit2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordFor2fa) {
      toast.error("Password is required to enable Two-Factor Authentication");
      return;
    }
    setIsEnabling2fa(true);
    try {
      const res = await authClient.twoFactor.enable({
        password: passwordFor2fa,
      });
      if (res?.error) {
        toast.error(res.error.message || "Failed to initialize 2FA. Verify your password.");
      } else if (res?.data) {
        const data = res.data as any;
        const uri = typeof data.totpURI === "string" ? data.totpURI : "";
        const secretFromUri = (() => {
          if (!uri) return "";
          try {
            return new URL(uri).searchParams.get("secret") || "";
          } catch {
            const match = uri.match(/[?&]secret=([^&]+)/i);
            return match ? decodeURIComponent(match[1]) : "";
          }
        })();

        setTotpData({
          totpURI: uri,
          secret: typeof data.secret === "string" && data.secret ? data.secret : secretFromUri,
          backupCodes: Array.isArray(data.backupCodes) ? data.backupCodes : [],
        });
        toast.success("Two-Factor Authentication secret generated!");
      }
    } catch (err: any) {
      toast.error(err?.message || "Error starting 2FA initialization");
    } finally {
      setIsEnabling2fa(false);
    }
  };

  const handleConfirm2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationCode) {
      toast.error("Please enter the 6-digit code");
      return;
    }
    setIs2faConfirmLoading(true);
    try {
      const res = await authClient.twoFactor.verifyTotp({
        code: verificationCode.trim(),
      });
      if (res?.error) {
        toast.error(res.error.message || "Invalid verification code. Please try again.");
      } else {
        toast.success("Two-Factor Authentication is now enabled!");
        setIs2faSetupOpen(false);
        setPasswordFor2fa("");
        setTotpData(null);
        setVerificationCode("");
        refetchSession();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to verify TOTP code");
    } finally {
      setIs2faConfirmLoading(false);
    }
  };

  const handleDisable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordForDisable) {
      toast.error("Password is required to disable Two-Factor Authentication");
      return;
    }
    setIsDisabling2fa(true);
    try {
      const res = await authClient.twoFactor.disable({
        password: passwordForDisable,
      });
      if (res?.error) {
        toast.error(res.error.message || "Failed to disable 2FA. Verify your password.");
      } else {
        toast.success("Two-Factor Authentication has been disabled.");
        setIs2faDisableOpen(false);
        setPasswordForDisable("");
        refetchSession();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to disable 2FA");
    } finally {
      setIsDisabling2fa(false);
    }
  };

  const handleRevokeSession = (token: string) => {
    setConfirmConfig({
      isOpen: true,
      title: "Terminate Session",
      description: "Are you sure you want to terminate this active session? The logged-in device will be signed out.",
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await authClient.revokeSession({ token });
          if (res?.error) {
            toast.error(res.error.message || "Failed to revoke session");
          } else {
            toast.success("Session revoked successfully.");
            fetchSessions();
          }
        } catch (err: any) {
          toast.error(err?.message || "Failed to revoke session");
        }
      }
    });
  };

  const handleRevokeOtherSessions = () => {
    setConfirmConfig({
      isOpen: true,
      title: "Revoke Other Sessions",
      description: "Are you sure you want to terminate all other active sessions? All other logged-in devices will be signed out.",
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await authClient.revokeOtherSessions();
          if (res?.error) {
            toast.error(res.error.message || "Failed to revoke sessions");
          } else {
            toast.success("All other sessions revoked successfully!");
            fetchSessions();
          }
        } catch (err: any) {
          toast.error(err?.message || "Failed to revoke sessions");
        }
      }
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
  };

  const getTotpSecret = () => {
    if (!totpData?.totpURI) return totpData?.secret || "";
    if (totpData.secret) return totpData.secret;
    try {
      return new URL(totpData.totpURI).searchParams.get("secret") || "";
    } catch {
      const match = totpData.totpURI.match(/[?&]secret=([^&]+)/i);
      return match ? decodeURIComponent(match[1]) : "";
    }
  };

  // Helper to parse user agents
  const formatUserAgent = (ua: string) => {
    if (!ua) return "Unknown Device";
    if (ua.includes("Windows")) return "Windows PC";
    if (ua.includes("Macintosh")) return "macOS Device";
    if (ua.includes("iPhone")) return "iPhone";
    if (ua.includes("Android")) return "Android Device";
    if (ua.includes("Linux")) return "Linux Device";
    return ua.split(" ")[0] || "Unknown Device";
  };

  return (
    <>
      <Header title="Settings" />
      <div className="w-full max-w-6xl mx-auto pt-24 px-4">
        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-200 dark:border-gray-800 mb-8">
          <button
            onClick={() => setActiveTab("general")}
            className={`py-3 px-6 text-sm font-medium border-b-2 transition-all cursor-pointer ${
              activeTab === "general"
                ? "border-primary text-primary"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            }`}
          >
            Appearance
          </button>
          <button
            onClick={() => setActiveTab("security")}
            className={`py-3 px-6 text-sm font-medium border-b-2 transition-all cursor-pointer ${
              activeTab === "security"
                ? "border-primary text-primary"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            }`}
          >
            Security & Authentication
          </button>
          <button
            onClick={() => setActiveTab("agent")}
            className={`py-3 px-6 text-sm font-medium border-b-2 transition-all cursor-pointer ${
              activeTab === "agent"
                ? "border-primary text-primary"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            }`}
          >
            AI Agent Settings
          </button>
        </div>

        {/* Content Tabs */}
        <div className="w-full space-y-6">
          {activeTab === "general" && (
            <div className="flex items-center justify-between p-6 border rounded-xl bg-white dark:bg-zinc-900/50 shadow-sm">
              <div>
                <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                  Appearance Mode
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Customize the interface theme of your Wave workspace.
                </p>
              </div>

              <Select value={theme} onValueChange={setTheme}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light Mode</SelectItem>
                  <SelectItem value="dark">Dark Mode</SelectItem>
                  <SelectItem value="system">System Default</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {activeTab === "security" && (
            <div className="space-y-8 pb-16">
              {user && !user.emailVerified && (
                <div className="flex items-center gap-3 p-4 border border-sky-200 bg-sky-50 dark:bg-sky-950/20 dark:border-sky-900/40 rounded-xl text-sky-800 dark:text-sky-300">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <div className="text-sm">
                    <span className="font-semibold">Email not verified yet.</span> Verification is optional right now, but you can verify <span className="font-semibold">{user.email}</span> whenever you want.
                  </div>
                </div>
              )}

              {/* Two-Factor Authentication (2FA) */}
              <div className="border rounded-xl bg-white dark:bg-zinc-900/50 p-6 shadow-sm space-y-6">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Shield className="w-5 h-5 text-primary" />
                      <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                        Two-Factor Authentication (MFA)
                      </h3>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Secure your account by requiring an authenticator code when signing in.
                    </p>
                  </div>

                  <div>
                    {user?.twoFactorEnabled ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <Check className="w-3.5 h-3.5" />
                        Enabled
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        Disabled
                      </span>
                    )}
                  </div>
                </div>

                {/* 2FA Enable Process */}
                {is2faSetupOpen ? (
                  <div className="border-t border-gray-100 dark:border-zinc-800 pt-6 space-y-6">
                    {!totpData ? (
                      <form onSubmit={handleInit2fa} className="max-w-md space-y-4">
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          Confirm your password to begin Two-Factor configuration.
                        </p>
                        <div className="space-y-2">
                          <Input
                            type="password"
                            placeholder="Enter account password"
                            value={passwordFor2fa}
                            onChange={(e) => setPasswordFor2fa(e.target.value)}
                            required
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button type="submit" disabled={isEnabling2fa}>
                            Generate Secret Key
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setIs2faSetupOpen(false);
                              setPasswordFor2fa("");
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="grid md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                          <h4 className="text-sm font-semibold">1. Scan QR Code or Copy Secret</h4>
                          <p className="text-xs text-gray-500">
                            Scan the QR code with your authenticator app (Google Authenticator, Authy, or 1Password).
                          </p>
                          <div className="bg-white p-3 rounded-lg border inline-block">
                            <img
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                                totpData.totpURI
                              )}`}
                              alt="TOTP QR Code"
                              className="w-40 h-40"
                            />
                          </div>
                          <div className="space-y-1">
                            <span className="text-xs text-gray-500 font-mono">Secret Key:</span>
                            <div className="flex items-center gap-2">
                              <code className="text-xs bg-zinc-100 dark:bg-zinc-800 p-2 rounded block font-mono shrink-0 select-all">
                                {getTotpSecret() || "Secret unavailable"}
                              </code>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                disabled={!getTotpSecret()}
                                onClick={() => copyToClipboard(getTotpSecret())}
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <h4 className="text-sm font-semibold">2. Verify Verification Code</h4>
                          <p className="text-xs text-gray-500">
                            Enter the 6-digit code shown in your authenticator app.
                          </p>
                          <form onSubmit={handleConfirm2fa} className="space-y-4">
                            <Input
                              type="text"
                              maxLength={6}
                              placeholder="000000"
                              className="tracking-widest font-mono text-center text-lg h-11"
                              value={verificationCode}
                              onChange={(e) => setVerificationCode(e.target.value)}
                              required
                            />
                            {totpData.backupCodes && totpData.backupCodes.length > 0 && (
                              <div className="bg-zinc-50 dark:bg-zinc-900/30 p-3 rounded border text-xs space-y-2">
                                <span className="font-semibold block text-amber-700 dark:text-amber-400">
                                  Save your Backup Codes:
                                </span>
                                <div className="grid grid-cols-2 gap-1 font-mono text-center">
                                  {totpData.backupCodes.map((code) => (
                                    <span key={code} className="bg-white dark:bg-zinc-800/80 py-1 rounded border">
                                      {code}
                                    </span>
                                  ))}
                                </div>
                                <span className="text-[10px] text-gray-500 block">
                                  Use these codes if you lose access to your authenticator app.
                                </span>
                              </div>
                            )}
                            <div className="flex gap-2">
                              <Button type="submit" disabled={is2faConfirmLoading}>
                                Activate 2FA
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  setTotpData(null);
                                  setVerificationCode("");
                                }}
                              >
                                Reset Setup
                              </Button>
                            </div>
                          </form>
                        </div>
                      </div>
                    )}
                  </div>
                ) : is2faDisableOpen ? (
                  <div className="border-t border-gray-100 dark:border-zinc-800 pt-6">
                    <form onSubmit={handleDisable2fa} className="max-w-md space-y-4">
                      <p className="text-sm text-red-600 dark:text-red-400">
                        Disabling Two-Factor Authentication lowers your account security. Confirm your password to continue.
                      </p>
                      <Input
                        type="password"
                        placeholder="Enter account password"
                        value={passwordForDisable}
                        onChange={(e) => setPasswordForDisable(e.target.value)}
                        required
                      />
                      <div className="flex gap-2">
                        <Button type="submit" variant="destructive" disabled={isDisabling2fa}>
                          Deactivate 2FA
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setIs2faDisableOpen(false);
                            setPasswordForDisable("");
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div className="border-t border-gray-100 dark:border-zinc-800 pt-4 flex gap-2">
                    {user?.twoFactorEnabled ? (
                      <Button variant="outline" onClick={() => setIs2faDisableOpen(true)}>
                        Disable Two-Factor Auth
                      </Button>
                    ) : (
                      <Button onClick={() => setIs2faSetupOpen(true)}>
                        Enable Two-Factor Auth
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Passkeys (WebAuthn passwordless) */}
              <div className="border rounded-xl bg-white dark:bg-zinc-900/50 p-6 shadow-sm space-y-6">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Fingerprint className="w-5 h-5 text-primary" />
                    <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                      Passkeys
                    </h3>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Use biometric keys (Touch ID, Face ID, Windows Hello) to authenticate instantly and securely without a password.
                  </p>
                </div>

                {/* Register Passkey Form */}
                <form onSubmit={handleRegisterPasskey} className="flex gap-2 max-w-md pt-2">
                  <Input
                    type="text"
                    placeholder="Nickname (e.g. My Laptop Chrome)"
                    value={passkeyNickname}
                    onChange={(e) => setPasskeyNickname(e.target.value)}
                    required
                  />
                  <Button type="submit" disabled={isRegisteringPasskey} className="shrink-0">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Passkey
                  </Button>
                </form>

                {/* Passkey list */}
                <div className="border-t border-gray-100 dark:border-zinc-800 pt-6">
                  {isPasskeysLoading ? (
                    <div className="text-sm text-gray-500">Loading registered passkeys...</div>
                  ) : passkeys.length === 0 ? (
                    <div className="text-sm text-gray-500 italic">No passkeys registered yet.</div>
                  ) : (
                    <div className="divide-y divide-gray-100 dark:divide-zinc-800">
                      {passkeys.map((pk) => (
                        <div key={pk.id} className="flex items-center justify-between py-3">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                              <Key className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                {pk.name || "Unnamed Passkey"}
                              </span>
                              <span className="text-xs text-gray-500 block">
                                Created at: {pk.createdAt ? new Date(pk.createdAt).toLocaleDateString() : "N/A"}
                              </span>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20"
                            onClick={() => handleDeletePasskey(pk.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Session Management */}
              <div className="border rounded-xl bg-white dark:bg-zinc-900/50 p-6 shadow-sm space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Laptop className="w-5 h-5 text-primary" />
                      <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                        Active Sessions
                      </h3>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Manage all devices currently logged into your Wave account.
                    </p>
                  </div>

                  {sessions.length > 1 && (
                    <Button variant="outline" size="sm" onClick={handleRevokeOtherSessions}>
                      Revoke Other Sessions
                    </Button>
                  )}
                </div>

                <div className="border-t border-gray-100 dark:border-zinc-800 pt-6">
                  {isSessionsLoading ? (
                    <div className="text-sm text-gray-500">Loading active sessions...</div>
                  ) : (
                    <div className="divide-y divide-gray-100 dark:divide-zinc-800">
                      {sessions.map((s) => {
                        const isCurrent = s.id === sessionData?.session?.id;
                        return (
                          <div key={s.id} className="flex items-center justify-between py-4">
                            <div className="flex items-center gap-3">
                              <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                                {s.userAgent?.includes("Mobi") ? (
                                  <Smartphone className="w-5 h-5" />
                               ) : (
                                  <Laptop className="w-5 h-5" />
                                )}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                    {formatUserAgent(s.userAgent)}
                                  </span>
                                  {isCurrent && (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary">
                                      Current
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
                                  <span className="flex items-center gap-1">
                                    <Globe className="w-3 h-3" />
                                    {s.ipAddress || "Unknown IP"}
                                  </span>
                                  <span>
                                    Last Active: {new Date(s.updatedAt).toLocaleDateString()}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {!isCurrent && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20"
                                onClick={() => handleRevokeSession(s.token)}
                              >
                                <LogOut className="w-3.5 h-3.5 mr-1" />
                                Terminate
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          {activeTab === "agent" && (
            <div className="space-y-8 pb-16 animate-in fade-in duration-300">
              {/* Agent Profile & Custom Instructions */}
              <div className="border rounded-2xl bg-white dark:bg-zinc-900/50 p-6 shadow-md border-zinc-200/60 dark:border-zinc-800/80 space-y-8 backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-linear-to-tr from-primary to-indigo-500 text-white rounded-xl shadow-md">
                    <Cpu className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                      Agent Identity & Character
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      Configure your AI agent's nickname, preset persona, creativity level, and custom instructions.
                    </p>
                  </div>
                </div>

                {/* Persona Presets Selection */}
                <div className="space-y-3 pt-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                    Load Quick Preset Persona
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    {[
                      { id: "wave", name: "Default Wave", desc: "Balanced & Helpful", icon: Cpu },
                      { id: "jarvis", name: "Jarvis", desc: "Expert Developer", icon: MessageSquareCode },
                      { id: "shakespeare", name: "Shakespeare", desc: "Creative & Poetic", icon: Wand2 },
                      { id: "socrates", name: "Socrates", desc: "Thoughtful Tutor", icon: Brain },
                      { id: "marie", name: "Marie Curie", desc: "Research Scientist", icon: Shield },
                    ].map((preset) => {
                      const Icon = preset.icon;
                      const isCurrent = agentNickname.toLowerCase().includes(preset.name.split(" ")[0].toLowerCase());
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset.id)}
                          className={`flex flex-col items-center text-center p-3.5 border rounded-xl cursor-pointer transition-all duration-300 hover:scale-[1.02] ${
                            isCurrent
                              ? "bg-primary/5 dark:bg-primary/10 border-primary shadow-sm"
                              : "bg-zinc-50/50 dark:bg-zinc-950/20 border-zinc-100 dark:border-zinc-800 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/30"
                          }`}
                        >
                          <Icon className={`w-5 h-5 mb-2 ${isCurrent ? "text-primary animate-pulse" : "text-gray-400 dark:text-zinc-500"}`} />
                          <span className={`text-xs font-bold block ${isCurrent ? "text-primary" : "text-gray-900 dark:text-white"}`}>
                            {preset.name}
                          </span>
                          <span className="text-[10px] text-muted-foreground mt-1 leading-tight">
                            {preset.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleSaveAgentConfig} className="space-y-6 border-t border-gray-100 dark:border-zinc-800/80 pt-6">
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Agent Nickname
                      </label>
                      <Input
                        placeholder="e.g. Wave Agent, Jarvis"
                        value={agentNickname}
                        onChange={(e) => setAgentNickname(e.target.value)}
                        disabled={isAgentLoading}
                        className="bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                        Creativity Level (Temperature): <span className="font-mono text-primary font-bold">{temperature}</span>
                      </label>
                      <div className="flex items-center gap-3 py-1">
                        <input
                          type="range"
                          min="0.1"
                          max="1.0"
                          step="0.1"
                          value={temperature}
                          onChange={(e) => setTemperature(parseFloat(e.target.value))}
                          disabled={isAgentLoading}
                          className="w-full h-2 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-primary"
                        />
                        <span className="text-[10px] font-bold text-muted-foreground min-w-17.5 text-right">
                          {temperature <= 0.3 ? "🎯 Precise" : temperature <= 0.7 ? "⚖️ Balanced" : "🎨 Creative"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Custom Greeting / Welcome Message
                    </label>
                    <textarea
                      placeholder="e.g. Hello! I'm Wave Agent, your productivity copilot. How can I help you organize notes or write code today?"
                      value={greeting}
                      onChange={(e) => setGreeting(e.target.value)}
                      disabled={isAgentLoading}
                      rows={2}
                      className="w-full text-sm p-3.5 border rounded-xl bg-zinc-50/30 dark:bg-zinc-950/20 border-zinc-200 dark:border-zinc-800 focus:ring-1 focus:ring-primary outline-none resize-none"
                    />
                    <span className="text-[10px] text-muted-foreground leading-normal block">
                      This welcome message will automatically render when starting a new chat session.
                    </span>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Custom System Instructions
                    </label>
                    <textarea
                      placeholder="e.g. You are a Senior React developer. Explain things concisely, use bullet points, and always write clean TypeScript."
                      value={agentCustomPrompt}
                      onChange={(e) => setAgentCustomPrompt(e.target.value)}
                      disabled={isAgentLoading}
                      rows={4}
                      className="w-full text-sm p-3.5 border rounded-xl bg-zinc-50/30 dark:bg-zinc-950/20 border-zinc-200 dark:border-zinc-800 focus:ring-1 focus:ring-primary outline-none"
                    />
                  </div>

                  <div className="space-y-4 pt-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                      Agent Capabilities (Skills)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-4xl">
                      {/* Skill 1: Note Manager */}
                      <div className={`flex items-center justify-between p-4 border rounded-2xl transition-all duration-300 ${
                        skills.notes 
                          ? "bg-primary/5 border-primary/50 shadow-sm" 
                          : "bg-zinc-50/50 dark:bg-zinc-950/10 border-zinc-100 dark:border-zinc-800"
                      }`}>
                        <div className="space-y-1 pr-4">
                          <span className={`text-sm font-bold block ${skills.notes ? "text-primary" : "text-gray-900 dark:text-white"}`}>
                            Note Manager
                          </span>
                          <span className="text-[11px] text-muted-foreground block leading-relaxed">
                            Access, browse, search, and save summaries directly to your note collections.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSkills({ ...skills, notes: !skills.notes })}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            skills.notes ? "bg-primary" : "bg-zinc-200 dark:bg-zinc-800"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              skills.notes ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Skill 2: Web Search */}
                      <div className={`flex items-center justify-between p-4 border rounded-2xl transition-all duration-300 ${
                        skills.webSearch 
                          ? "bg-primary/5 border-primary/50 shadow-sm" 
                          : "bg-zinc-50/50 dark:bg-zinc-950/10 border-zinc-100 dark:border-zinc-800"
                      }`}>
                        <div className="space-y-1 pr-4">
                          <span className={`text-sm font-bold block ${skills.webSearch ? "text-primary" : "text-gray-900 dark:text-white"}`}>
                            Web Browser
                          </span>
                          <span className="text-[11px] text-muted-foreground block leading-relaxed">
                            Browse the internet for real-time definitions, summaries, and full url extractions.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSkills({ ...skills, webSearch: !skills.webSearch })}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            skills.webSearch ? "bg-primary" : "bg-zinc-200 dark:bg-zinc-800"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              skills.webSearch ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Skill 3: 3D Shapes */}
                      <div className={`flex items-center justify-between p-4 border rounded-2xl transition-all duration-300 ${
                        skills.model3D 
                          ? "bg-primary/5 border-primary/50 shadow-sm" 
                          : "bg-zinc-50/50 dark:bg-zinc-950/10 border-zinc-100 dark:border-zinc-800"
                      }`}>
                        <div className="space-y-1 pr-4">
                          <span className={`text-sm font-bold block ${skills.model3D ? "text-primary" : "text-gray-900 dark:text-white"}`}>
                            3D Shapes Rendering
                          </span>
                          <span className="text-[11px] text-muted-foreground block leading-relaxed">
                            Interactively render 3D geometric shapes (cube, pyramid, cone, cylinder, sphere, airplane, torus, diamond) directly on screen.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSkills({ ...skills, model3D: !skills.model3D })}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            skills.model3D ? "bg-primary" : "bg-zinc-200 dark:bg-zinc-800"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              skills.model3D ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Skill 4: UI Widgets */}
                      <div className={`flex items-center justify-between p-4 border rounded-2xl transition-all duration-300 ${
                        skills.widgets 
                          ? "bg-primary/5 border-primary/50 shadow-sm" 
                          : "bg-zinc-50/50 dark:bg-zinc-950/10 border-zinc-100 dark:border-zinc-800"
                      }`}>
                        <div className="space-y-1 pr-4">
                          <span className={`text-sm font-bold block ${skills.widgets ? "text-primary" : "text-gray-900 dark:text-white"}`}>
                            Generative UI Widgets
                          </span>
                          <span className="text-[11px] text-muted-foreground block leading-relaxed">
                            Build live custom widgets (charts, timers, compound interest calculators) on-demand.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSkills({ ...skills, widgets: !skills.widgets })}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            skills.widgets ? "bg-primary" : "bg-zinc-200 dark:bg-zinc-800"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              skills.widgets ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Button type="submit" disabled={isAgentLoading} className="text-white cursor-pointer px-6 bg-linear-to-r from-primary to-indigo-600 hover:from-primary/95 hover:to-indigo-600/95 transition-all shadow-md">
                      {isAgentLoading ? "Saving..." : "Save Agent Customization"}
                    </Button>
                  </div>
                </form>
              </div>

              {/* Agent Memories Panel */}
              <div className="border rounded-2xl bg-white dark:bg-zinc-900/50 p-6 shadow-md border-zinc-200/60 dark:border-zinc-800/80 space-y-6 backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-linear-to-tr from-violet-600 to-indigo-600 text-white rounded-xl shadow-md">
                    <Brain className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                      Agent Memory & Learn Log
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      Review and manage personal details, facts, or instructions your agent has memorized about you.
                    </p>
                  </div>
                </div>

                <div className="space-y-6 border-t border-gray-100 dark:border-zinc-800 pt-6">
                  {/* Suggestion Chips */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                      Quick Suggestions (Click to teach agent)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        "I prefer TypeScript over JavaScript",
                        "Speak in a professional, concise tone",
                        "I am building a Next.js startup",
                        "Always write clean CSS instead of libraries",
                        "Use bullet points for summaries"
                      ].map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={async () => {
                            setIsMemoriesLoading(true);
                            try {
                              const r = await fetch("/api/agent/memories", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ content: sug }),
                              });
                              if (r.ok) {
                                toast.success(`Memory added: "${sug}"`);
                                fetchMemories();
                              }
                            } catch {}
                            setIsMemoriesLoading(false);
                          }}
                          className="text-xs border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/20 px-3.5 py-1.5 rounded-full cursor-pointer hover:bg-primary/5 hover:border-primary/30 dark:hover:bg-primary/10 transition-all duration-200 text-gray-700 dark:text-gray-300 font-medium"
                        >
                          + {sug}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Manual add memory input */}
                  <form onSubmit={handleAddMemory} className="flex gap-2 max-w-xl">
                    <Input
                      placeholder="Teach the agent a custom fact..."
                      value={newMemory}
                      onChange={(e) => setNewMemory(e.target.value)}
                      disabled={isMemoriesLoading}
                      className="flex-1 bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800"
                    />
                    <Button type="submit" disabled={isMemoriesLoading} className="text-white cursor-pointer shrink-0 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-850 dark:hover:bg-zinc-200">
                      Add Fact
                    </Button>
                  </form>

                  <div className="space-y-3 mt-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                      Saved Memories & Logs
                    </span>
                    {isMemoriesLoading && memoriesList.length === 0 ? (
                      <div className="text-sm text-gray-500 py-6 text-center italic">Loading memories...</div>
                    ) : memoriesList.length === 0 ? (
                      <div className="text-sm text-gray-500 italic p-6 border border-dashed rounded-2xl text-center bg-zinc-50/20 dark:bg-zinc-950/5">
                        No memories saved yet. Your agent will autonomously learn about you during chat conversations when you tell them about your work, tech stacks, or preferences!
                      </div>
                    ) : (
                      <div className="border rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800/80 bg-zinc-50/10 dark:bg-zinc-950/5 overflow-hidden">
                        {memoriesList.map((mem) => (
                          <div key={mem.id} className="flex items-center justify-between p-4 text-sm hover:bg-zinc-50/50 dark:hover:bg-zinc-800/10 transition-colors">
                            <span className="text-gray-700 dark:text-gray-200 font-medium">{mem.content}</span>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteMemory(mem.id)}
                              className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 h-8.5 w-8.5 cursor-pointer border-0 rounded-full"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <ConfirmModal
        isOpen={confirmConfig.isOpen}
        onClose={() => setConfirmConfig({ ...confirmConfig, isOpen: false })}
        onConfirm={confirmConfig.onConfirm}
        title={confirmConfig.title}
        description={confirmConfig.description}
        isDestructive={confirmConfig.isDestructive}
      />
    </>
  );
};

export default Settings;
