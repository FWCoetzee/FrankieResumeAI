
import { NextResponse } from 'next/server';
import { getDb, withTransaction } from '@/lib/db';
import { z } from 'zod';
import { getAnonymousOwnerHashFromRequest } from '@/lib/anonymous-session';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

const createResumeSchema = z.object({
    title: z.string().min(1, 'Title is required'),
});

export async function POST(request: Request) {
    const traceId = createTraceId();
    const ownerHash = getAnonymousOwnerHashFromRequest(request);
    if (!ownerHash) {
        logStepCheck('resume-create', 'session', 'failed', { traceId, status: 401 });
        return NextResponse.json({ error: 'Unauthorized: No anonymous session found.' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
    }
    logStepCheck('resume-create', 'session', 'passed', { traceId });

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        logStepCheck('resume-create', 'input-validation', 'failed', { traceId, status: 400, reason: 'invalid-json' });
        return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
    }

    const parsed = createResumeSchema.safeParse(body);

    if (!parsed.success) {
        logStepCheck('resume-create', 'input-validation', 'failed', { traceId, status: 400 });
        return NextResponse.json({ error: 'Invalid input', details: parsed.error.format() }, { status: 400, headers: { 'X-Trace-Id': traceId } });
    }
    logStepCheck('resume-create', 'input-validation', 'passed', { traceId });

    const { title } = parsed.data;

    try {
        const { resumeId, versionId } = await withTransaction(async (client) => {
            const resumeRes = await client.query(
                'INSERT INTO resumes (owner_hash, title, state, expires_at) VALUES ($1, $2, $3, NOW() + INTERVAL \'1 day\') RETURNING id',
                [ownerHash, title, 'DRAFT']
            );
            const createdResumeId = Number(resumeRes.rows[0].id);

            const versionRes = await client.query(
                'INSERT INTO resume_versions (resume_id, content) VALUES ($1, $2) RETURNING id',
                [createdResumeId, JSON.stringify({ sections: {} })]
            );
            const createdVersionId = Number(versionRes.rows[0].id);

            await client.query('UPDATE resumes SET current_version_id = $1 WHERE id = $2', [createdVersionId, createdResumeId]);

            return { resumeId: createdResumeId, versionId: createdVersionId };
        });

        logStepCheck('resume-create', 'database-commit', 'passed', { traceId, resumeId });

        return NextResponse.json({ resumeId, versionId }, { status: 201, headers: { 'X-Trace-Id': traceId } });
    } catch (error) {
        logStepCheck('resume-create', 'database-commit', 'failed', { traceId, status: 500 });
        console.error('Failed to create resume:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500, headers: { 'X-Trace-Id': traceId } });
    }
}

export async function GET(request: Request) {
    const traceId = createTraceId();
    const ownerHash = getAnonymousOwnerHashFromRequest(request);
    if (!ownerHash) {
        logStepCheck('resume-load', 'session', 'failed', { traceId, status: 401 });
        return NextResponse.json({ error: 'Unauthorized: No anonymous session found.' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
    }

    const db = await getDb();
    try {
        const resumesRes = await db.query(
            'SELECT id as "resumeId", title, template_id as "templateId", state, updated_at as "updatedAt" FROM resumes WHERE owner_hash = $1 AND is_deleted = false AND expires_at > NOW() ORDER BY updated_at DESC',
            [ownerHash]
        );
        logStepCheck('resume-load', 'list', 'passed', { traceId, count: resumesRes.rows.length });

        return NextResponse.json(
            resumesRes.rows.map((row) => ({
                ...row,
                resumeId: Number(row.resumeId),
            })),
            { headers: { 'X-Trace-Id': traceId } }
        );
    } catch (error) {
        logStepCheck('resume-load', 'list', 'failed', { traceId, status: 500 });
        console.error('Failed to fetch resumes:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500, headers: { 'X-Trace-Id': traceId } });
    }
}
