// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { authFetch } from '@/lib/auth-fetch';
import { Mail, Loader2, CheckCircle2 } from 'lucide-react';

export function ContactForm() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const response = await authFetch('/api/support/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim() || undefined,
          errorCode: errorCode.trim() || undefined,
          description: description.trim(),
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error || 'Failed to submit report.');
      }
      setTicketId(body.ticketId);
      setDescription('');
      toast({
        title: 'Report Submitted',
        description: `Reference ID: ${body.ticketId}`,
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Submission Failed',
        description: error instanceof Error ? error.message : 'Unable to send support report.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-primary" />
          Submit Support Report
        </CardTitle>
        <CardDescription>
          Provide optional contact details if you would like a follow-up response.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {ticketId ? (
          <div className="flex items-start gap-3 rounded-md border bg-muted/40 p-4 text-sm">
            <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Thank you — your report has been recorded.</p>
              <p className="text-muted-foreground mt-1">Reference ID: {ticketId}</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="support-email">Reply Email (Optional)</Label>
              <Input
                id="support-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="support-code">Issue Category / Code (Optional)</Label>
              <Input
                id="support-code"
                value={errorCode}
                onChange={(e) => setErrorCode(e.target.value)}
                placeholder="e.g., RATE_LIMIT or PAID_EXPORT_FAILED"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="support-description">What happened?</Label>
              <Textarea
                id="support-description"
                required
                minLength={10}
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the issue you encountered..."
              />
            </div>
            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...</> : 'Submit Report'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
