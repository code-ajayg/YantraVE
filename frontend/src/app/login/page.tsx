"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { api, isDemo, backendAvailable } from "@/lib/api";
import { loginSession, isAuthenticated, restoreSession } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/Alert";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (!username.trim()) {
        setError("Username is required.");
        setLoading(false);
        return;
      }
      if (!password.trim()) {
        setError("Password is required.");
        setLoading(false);
        return;
      }

      const res = await fetch(`${api.backendAvailable() ? (process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8443/api") : ""}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      if (res.status === 401) {
        setError("Invalid username or password.");
        setLoading(false);
        return;
      }

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        setError(`Login failed: ${res.status} ${body || res.statusText}`);
        setLoading(false);
        return;
      }

      const data = await res.json();
      const token = data.token;
      if (!token) {
        setError("No token returned by the server.");
        setLoading(false);
        return;
      }

      loginSession(token, "", data.role || "admin");
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
      setLoading(false);
    } finally {
      setLoading(false);
    }
  }, [username, password, router]);

  // Restore any existing session on mount.
  const handleRestore = useCallback(() => {
    restoreSession();
    if (isAuthenticated()) {
      router.push("/");
    }
  }, [router]);

  if (isAuthenticated()) {
    router.push("/");
    return null;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50">
      <Card className="w-full max-w-md">
        <CardHeader className="flex flex-col space-y-1 text-center">
          <CardTitle className="text-2xl font-bold">YantraVE</CardTitle>
          <CardDescription>
            Sign in to manage your virtualization host
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full"
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>
          {error && (
            <Alert variant="destructive" className="mt-4">
              <AlertTitle>Login failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="flex flex-col space-y-2 text-center">
          <p className="text-xs text-slate-500">
            API base: <code>http://127.0.0.1:8443/api</code>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
