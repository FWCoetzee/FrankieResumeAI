import { NextResponse } from 'next/server';
import { withTransaction } from '@/lib/db';
import { z } from 'zod';
import { generatedResumeSchema, resumeFormSchema } from '@/lib/schema';
import { getAnonymousOwnerHashFromRequest } from '@/lib/anonymous-session';
import { touchOwnedResume, verifyOwnedActiveResume } from '@/lib/resume-owner';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

const draftFormSchema = resumeFormSchema.partial().extend({
    sections: resumeFormSchema.shape.sections.optional(),
});

const saveEditSchema = z.object({
    editedContent: z.union([generatedResumeSchema, draftFormSchema]),
});

export async function POST(request: Request, { params }: { params: Promise<{ resumeId: string }> }) {
    const traceId = createTraceId();
    const ownerHash = getAnonymousOwnerHashFromRequest(request);
    if (!ownerHash) {
        logStepCheck('resume-save', 'session', 'failed', { traceId, status: 401 });
        return NextResponse.json({ error: 'Unauthorized: No anonymous session found.' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
    }

    const { resumeId: resumeIdParam } = await params;
    const resumeId = parseInt(resumeIdParam, 10);
    if (isNaN(resumeId)) {
        logStepCheck('resume-save', 'id-validation', 'failed', { traceId, status: 400 });
        return NextResponse.json({ error: 'Invalid resume ID' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
    }
    
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        logStepCheck('resume-save', 'input-validation', 'failed', { traceId, resumeId, status: 400, reason: 'invalid-json' });
        return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
    }

    const parsed = saveEditSchema.safeParse(body);
    if (!parsed.success) {
        logStepCheck('resume-save', 'input-validation', 'failed', { traceId, resumeId, status: 400 });
        return NextResponse.json({ error: 'Invalid input', details: parsed.error.errors }, { status: 400, headers: { 'X-Trace-Id': traceId } });
    }
    logStepCheck('resume-save', 'input-validation', 'passed', { traceId, resumeId });

    const { editedContent } = parsed.data;
    const isGeneratedResume = generatedResumeSchema.safeParse(editedContent).success;

    try {
        const result = await withTransaction(async (client) => {
            if (!(await verifyOwnedActiveResume(client, resumeId, ownerHash))) {
                return { forbidden: true as const };
            }

            await touchOwnedResume(client, resumeId, ownerHash);
            const resumeRes = await client.query('SELECT current_version_id, state, title, template_id FROM resumes WHERE id = $1 AND owner_hash = $2', [resumeId, ownerHash]);
            const currentRow = resumeRes.rows[0];
            const sourceVersionId = currentRow.current_version_id;

            const newVersionRes = await client.query(
                'INSERT INTO resume_versions (resume_id, content, created_from_version_id) VALUES ($1, $2, $3) RETURNING id',
                [resumeId, JSON.stringify(editedContent), sourceVersionId]
            );
            const newVersionId = Number(newVersionRes.rows[0].id);

            const nextTitle = !isGeneratedResume && 'title' in editedContent && editedContent.title
                ? editedContent.title
                : currentRow.title;
            const nextTemplate = !isGeneratedResume && 'templateId' in editedContent && editedContent.templateId
                ? editedContent.templateId
                : currentRow.template_id;
            const nextState = isGeneratedResume ? 'USER_EDITED' : currentRow.state;

            await client.query(
                'UPDATE resumes SET current_version_id = $1, state = $2, title = $3, template_id = $4, updated_at = NOW() WHERE id = $5 AND owner_hash = $6',
                [newVersionId, nextState, nextTitle, nextTemplate, resumeId, ownerHash]
            );

            return { forbidden: false as const, newVersionId, nextState };
        });

        if (result.forbidden) {
            logStepCheck('resume-save', 'ownership', 'failed', { traceId, resumeId, status: 403 });
            return NextResponse.json({ error: 'Forbidden: You do not own this resume.' }, { status: 403, headers: { 'X-Trace-Id': traceId } });
        }

        logStepCheck('resume-save', 'ownership', 'passed', { traceId, resumeId });
        logStepCheck('resume-save', 'database-commit', 'passed', { traceId, resumeId, status: result.nextState });
        
        return NextResponse.json({
            message: 'Edit saved successfully.',
            newVersionId: result.newVersionId,
        }, { headers: { 'X-Trace-Id': traceId } });

    } catch (error) {
        logStepCheck('resume-save', 'database-commit', 'failed', { traceId, resumeId, status: 500 });
        console.error(`Failed to save edit for resume ${resumeId}:`, error);
        const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
        return NextResponse.json({ error: `Internal Server Error: ${errorMessage}` }, { status: 500, headers: { 'X-Trace-Id': traceId } });
    }
}
