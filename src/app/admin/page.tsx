/**
 * @author Franklin Coetzee
 * @id 8510305083081
 * @email salazar3593@gmail.com
 * @credit AI assistance
 */

"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { GoogleAuthProvider, GithubAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { useAuth, useUser } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import {
  Trash2,
  RefreshCw,
  ShieldAlert,
  Database,
  LogOut,
  Lock,
  Activity,
  CreditCard,
  LifeBuoy,
  CheckCircle2,
} from 'lucide-react';

interface AdminOverview {
  ai: {
    monthlyUsed: number;
    monthlyCompleted: number;
    monthlyCap: number;
    activeLocks: number;
    activeResumes: number;
  };
  payments: {
    countsByStatus: Record<string, number>;
    revenueByCurrency: { USD: number; ZAR: number };
    recent: Array<{
      id: string;
      resumeId: number;
      provider: string;
      status: string;
      amount: number;
      currency: string;
      updatedAt: string;
    }>;
  };
  supportTickets: Array<{
    id: string;
    resumeId: number | null;
    transactionId: string | null;
    errorCode: string | null;
    email: string | null;
    description: string;
    status: string;
    createdAt: string;
  }>;
}

export default function AdminDashboard() {
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const [isCleaning, setIsCleaning] = useState(false);
  const [isLoadingOverview, setIsLoadingOverview] = useState(false);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [cleanupStats, setCleanupStats] = useState<{ resumes: number; usage: number; tickets: number } | null>(null);

  const loadOverview = useCallback(async () => {
    if (!user) return;
    setIsLoadingOverview(true);
    setIsUnauthorized(false);
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/admin/overview', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (response.status === 404 || response.status === 401 || response.status === 403) {
        setIsUnauthorized(true);
        setOverview(null);
        return;
      }
      if (!response.ok) {
        throw new Error('Unable to load operational metrics.');
      }
      const data = (await response.json()) as AdminOverview;
      setOverview(data);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Failed to load dashboard',
        description: error instanceof Error ? error.message : 'An unexpected error occurred.',
      });
    } finally {
      setIsLoadingOverview(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadOverview();
    } else {
      setOverview(null);
      setIsUnauthorized(false);
    }
  }, [user, loadOverview]);

  const handleSignIn = async (providerType: 'google' | 'github') => {
    try {
      const provider = providerType === 'google' ? new GoogleAuthProvider() : new GithubAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Sign-In Failed',
        description: error instanceof Error ? error.message : 'Unable to authenticate creator identity.',
      });
    }
  };

  const handleCleanup = async () => {
    if (!user) return;
    setIsCleaning(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/admin/cleanup/anonymous-resumes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Unauthorized creator identity or server error.');
      }

      const data = await response.json();
      setCleanupStats({
        resumes: data.deletedResumeCount ?? 0,
        usage: data.deletedUsageRecordCount ?? 0,
        tickets: data.deletedSupportTicketCount ?? 0,
      });

      toast({
        title: "Cleanup Successful",
        description: `Removed ${data.deletedResumeCount ?? 0} expired resumes, ${data.deletedUsageRecordCount ?? 0} usage records, and ${data.deletedSupportTicketCount ?? 0} expired tickets.`,
      });
      await loadOverview();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Cleanup Failed",
        description: error instanceof Error ? error.message : 'An unknown error occurred.',
      });
    } finally {
      setIsCleaning(false);
    }
  };

  const handleTicketStatus = async (ticketId: string, nextStatus: 'open' | 'resolved') => {
    if (!user) return;
    setUpdatingTicketId(ticketId);
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/support/${encodeURIComponent(ticketId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) {
        throw new Error('Unable to update support ticket.');
      }
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              supportTickets: prev.supportTickets.map((t) =>
                t.id === ticketId ? { ...t, status: nextStatus } : t
              ),
            }
          : prev
      );
      toast({
        title: nextStatus === 'resolved' ? 'Ticket Resolved' : 'Ticket Reopened',
        description: `Ticket ${ticketId.slice(0, 8)} marked as ${nextStatus}.`,
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'An unknown error occurred.',
      });
    } finally {
      setUpdatingTicketId(null);
    }
  };

  if (isUserLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <RefreshCw className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              Creator Access Only
            </CardTitle>
            <CardDescription>
              Sign in with an allowlisted creator account. All privileged actions are verified server-side.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button onClick={() => handleSignIn('google')} className="w-full">
              Sign in with Google
            </Button>
            <Button onClick={() => handleSignIn('github')} variant="outline" className="w-full">
              Sign in with GitHub
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const paidTotal =
    (overview?.payments.countsByStatus['paid'] ?? 0) +
    (overview?.payments.countsByStatus['exported'] ?? 0) +
    (overview?.payments.countsByStatus['paid_export_failed'] ?? 0);
  const failedExports = overview?.payments.countsByStatus['paid_export_failed'] ?? 0;
  const openTickets = overview?.supportTickets.filter((t) => t.status === 'open').length ?? 0;
  const quotaPct = overview
    ? Math.min(100, Math.round((overview.ai.monthlyUsed / Math.max(1, overview.ai.monthlyCap)) * 100))
    : 0;

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Creator Dashboard</h1>
            <p className="text-slate-500">Signed in as {user.email || user.uid}</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={loadOverview} disabled={isLoadingOverview}>
              <RefreshCw className={`mr-2 h-4 w-4 ${isLoadingOverview ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={() => signOut(auth)}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>

        {isUnauthorized && (
          <Card className="border-destructive">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <ShieldAlert className="h-5 w-5" />
                Access Denied
              </CardTitle>
              <CardDescription>
                Your signed-in account is not in the server-side creator allowlist (`ADMIN_IDENTITIES`).
              </CardDescription>
            </CardHeader>
          </Card>
        )}

        {!isUnauthorized && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Activity className="h-4 w-4 text-primary" />
                    AI Monthly Quota
                  </CardTitle>
                  <CardDescription>Gemini circuit breaker & active locks</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold">
                      {overview ? `${overview.ai.monthlyUsed} / ${overview.ai.monthlyCap}` : '—'}
                    </span>
                    <span className="text-muted-foreground">{quotaPct}% used</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full transition-all ${quotaPct >= 80 ? 'bg-amber-500' : 'bg-primary'}`}
                      style={{ width: `${quotaPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground pt-1">
                    <span>Active locks: {overview?.ai.activeLocks ?? '—'}</span>
                    <span>Active resumes: {overview?.ai.activeResumes ?? '—'}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-green-600" />
                    Payment Health
                  </CardTitle>
                  <CardDescription>Verified exports & revenue</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold">{overview ? paidTotal : '—'}</span>
                    <span className="text-muted-foreground">verified paid</span>
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>USD: ${overview ? overview.payments.revenueByCurrency.USD.toFixed(2) : '0.00'}</span>
                    <span>ZAR: R{overview ? overview.payments.revenueByCurrency.ZAR.toFixed(2) : '0.00'}</span>
                  </div>
                  {failedExports > 0 && (
                    <Badge variant="destructive" className="text-xs">
                      {failedExports} paid export failure(s)
                    </Badge>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <LifeBuoy className="h-4 w-4 text-amber-600" />
                    Support Queue
                  </CardTitle>
                  <CardDescription>Visitor issue & limit reports</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold">{overview ? openTickets : '—'}</span>
                    <span className="text-muted-foreground">open tickets</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Total recorded: {overview?.supportTickets.length ?? '—'}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Database className="text-blue-500" />
                    Database Hygiene
                  </CardTitle>
                  <CardDescription>
                    Purge expired anonymous sessions, usage logs, and 12-month-old support tickets.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button onClick={handleCleanup} disabled={isCleaning} className="w-full">
                    {isCleaning ? (
                      <><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Cleaning...</>
                    ) : (
                      <><Trash2 className="mr-2 h-4 w-4" /> Run Cleanup Now</>
                    )}
                  </Button>

                  {cleanupStats && (
                    <div className="bg-slate-100 p-4 rounded-lg text-sm space-y-1 border">
                      <p className="font-medium">Last Cleanup Results:</p>
                      <div className="flex justify-between">
                        <span>Resumes purged:</span>
                        <span className="font-bold">{cleanupStats.resumes}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Usage logs purged:</span>
                        <span className="font-bold">{cleanupStats.usage}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Support tickets purged:</span>
                        <span className="font-bold">{cleanupStats.tickets}</span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Recent Payment Transactions</CardTitle>
                  <CardDescription>Latest checkout and settlement activity</CardDescription>
                </CardHeader>
                <CardContent>
                  {!overview || overview.payments.recent.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No payment transactions recorded yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {overview.payments.recent.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between rounded-md border bg-white px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold uppercase">{tx.provider}</span>
                            <span className="text-muted-foreground ml-2">Resume #{tx.resumeId}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span>{tx.currency} {tx.amount.toFixed(2)}</span>
                            <Badge variant={tx.status === 'paid_export_failed' || tx.status === 'failed' ? 'destructive' : 'secondary'}>
                              {tx.status}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Support Tickets Queue</CardTitle>
                <CardDescription>
                  Issue reports submitted via /contact without requiring visitor accounts.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!overview || overview.supportTickets.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No support tickets submitted.</p>
                ) : (
                  <div className="space-y-3">
                    {overview.supportTickets.map((ticket) => (
                      <div
                        key={ticket.id}
                        className="rounded-lg border bg-white p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                      >
                        <div className="space-y-1 text-sm">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={ticket.status === 'open' ? 'default' : 'secondary'}>
                              {ticket.status}
                            </Badge>
                            {ticket.errorCode && (
                              <Badge variant="outline">{ticket.errorCode}</Badge>
                            )}
                            {ticket.resumeId && (
                              <span className="text-xs text-muted-foreground">Resume #{ticket.resumeId}</span>
                            )}
                            {ticket.email && (
                              <span className="text-xs text-muted-foreground">{ticket.email}</span>
                            )}
                          </div>
                          <p className="text-slate-800">{ticket.description}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(ticket.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={updatingTicketId === ticket.id}
                          onClick={() =>
                            handleTicketStatus(
                              ticket.id,
                              ticket.status === 'open' ? 'resolved' : 'open'
                            )
                          }
                        >
                          <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                          {ticket.status === 'open' ? 'Mark Resolved' : 'Reopen'}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
