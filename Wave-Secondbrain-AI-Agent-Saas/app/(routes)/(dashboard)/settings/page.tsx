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
} from "lucide-react";

const Settings = () => {
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<"general" | "security">("general");

  // Auth States
  const { data: sessionData, isPending: isSessionPending, refetch: refetchSession } = authClient.useSession();
  const [sessions, setSessions] = useState<any[]>([]);
  const [passkeys, setPasskeys] = useState<any[]>([]);
  const [isSessionsLoading, setIsSessionsLoading] = useState(false);
  const [isPasskeysLoading, setIsPasskeysLoading] = useState(false);

  // 2FA Setup States
  const [is2faSetupOpen, setIs2faSetupOpen] = useState(false);
  const [passwordFor2fa, setPasswordFor2fa] = useState("");
  const [totpData, setTotpData] = useState<{ totpURI: string; secret: string; backupCodes: string[] } | null>(null);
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
      if (res) {
        setSessions(res);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsSessionsLoading(false);
    }
  };

  const fetchPasskeys = async () => {
    setIsPasskeysLoading(true);
    try {
      const res = await authClient.passkey.listUserPasskeys();
      if (res) {
        setPasskeys(res);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsPasskeysLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "security" && user) {
      fetchSessions();
      fetchPasskeys();
    }
  }, [activeTab, user]);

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

  const handleDeletePasskey = async (id: string) => {
    if (!confirm("Are you sure you want to delete this Passkey?")) return;
    try {
      const res = await authClient.passkey.delete({ id });
      if (res?.error) {
        toast.error(res.error.message || "Failed to delete Passkey");
      } else {
        toast.success("Passkey deleted successfully!");
        fetchPasskeys();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Passkey");
    }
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
        setTotpData(res.data as any);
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

  // Session Actions
  const handleRevokeSession = async (token: string) => {
    if (!confirm("Are you sure you want to terminate this session?")) return;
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
  };

  const handleRevokeOtherSessions = async () => {
    if (!confirm("Are you sure you want to terminate all other active sessions?")) return;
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
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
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
              {/* Profile info & Verification Banner */}
              {user && !user.emailVerified && (
                <div className="flex items-center gap-3 p-4 border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900/40 rounded-xl text-amber-800 dark:text-amber-300">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <div className="text-sm">
                    <span className="font-semibold">Email verification pending.</span> Please verify your email via the link sent to <span className="font-semibold">{user.email}</span> to secure your account.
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
                              <code className="text-xs bg-zinc-100 dark:bg-zinc-800 p-2 rounded block font-mono shrink-0 select-all select-text">
                                {totpData.secret}
                              </code>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => copyToClipboard(totpData.secret)}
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
                        const isCurrent = s.token === authClient.getCookie("session-token") || 
                          (s.id === sessionData?.session?.id);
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
        </div>
      </div>
    </>
  );
};

export default Settings;
