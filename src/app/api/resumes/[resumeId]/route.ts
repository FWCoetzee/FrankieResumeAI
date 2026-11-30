import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getAnonymousOwnerHashFromRequest } from '@/lib/anonymous-session';
import { touchOwnedResume, verifyOwnedActiveResume } from '@/lib/resume-owner';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

export async function GET(request: Request, { params }: { params: Promise<{ resumeId: string }> }) {
    const traceId = createTraceId();
    const ownerHash = getAnonymousOwnerHashFromRequest(request);
    if (!ownerHash) {
        logStepCheck('resume-load', 'session', 'failed', { traceId, status: 401 });
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
    }

    const { resumeId: resumeIdParam } = await params;
    const resumeId = parseInt(resumeIdParam, 10);
    if (isNaN(resumeId)) {
        logStepCheck('resume-load', 'id-validation', 'failed', { traceId, status: 400 });
        return NextResponse.json({ error: 'Invalid resume ID' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
    }

    const db = await getDb();
    try {
        if (!(await verifyOwnedActiveResume(db, resumeId, ownerHash))) {
            logStepCheck('resume-load', 'ownership', 'failed', { traceId, resumeId, status: 403 });
            return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: { 'X-Trace-Id': traceId } });
        }
        logStepCheck('resume-load', 'ownership', 'passed', { traceId, resumeId });

        await touchOwnedResume(db, resumeId, ownerHash);

        const resumeRes = await db.query(
            `SELECT
                r.id AS "resumeId",
                r.owner_hash AS "ownerHash",
                r.title,
                r.template_id as "templateId",
                r.state as "status",
                r.created_at as "createdAt",
                r.updated_at as "updatedAt",
                r.is_paid as "isPaid",
                rv.content as content
             FROM resumes r
             JOIN resume_versions rv ON r.current_version_id = rv.id
             WHERE r.id = $1`,
            [resumeId]
        );

        if (resumeRes.rows.length === 0) {
            logStepCheck('resume-load', 'database-fetch', 'failed', { traceId, resumeId, status: 404 });
            return NextResponse.json({ error: 'Resume not found' }, { status: 404, headers: { 'X-Trace-Id': traceId } });
        }
        logStepCheck('resume-load', 'database-fetch', 'passed', { traceId, resumeId });

        const resume = resumeRes.rows[0];
        const rawContent = typeof resume.content === 'string'
            ? JSON.parse(resume.content)
            : (resume.content || {});

        const isGenerated = Boolean(rawContent?.header && rawContent?.headings);
        const sections = isGenerated
            ? {
                summary: { content: rawContent.summary || '' },
                experience: Array.isArray(rawContent.experience)
                    ? rawContent.experience.map((exp: any) => ({
                        role: exp.title || '',
                        company: exp.company || '',
                        startDate: '',
                        endDate: '',
                        bullets: exp.bulletPoints || [],
                    }))
                    : [],
                education: Array.isArray(rawContent.education)
                    ? rawContent.education.map((edu: any) => ({
                        degree: edu.degree || '',
                        institution: edu.institution || '',
                        startYear: '',
                        endYear: edu.year || '',
                    }))
                    : [],
                skills: rawContent.skills || [],
                projects: rawContent.projects || [],
                certifications: rawContent.certifications || [],
                references: rawContent.references || [],
            }
            : (rawContent.sections || {});

        logStepCheck('resume-load', 'completed', 'passed', { traceId, resumeId, status: resume.status });

        return NextResponse.json({
            resumeId: Number(resume.resumeId),
            ownerId: resume.ownerHash,
            title: rawContent.title || resume.title,
            templateId: rawContent.templateId || resume.templateId,
            status: resume.status,
            createdAt: resume.createdAt,
            updatedAt: resume.updatedAt,
            isPaid: resume.isPaid,
            fullName: isGenerated ? rawContent.header?.name : rawContent.fullName,
            email: isGenerated ? rawContent.header?.email : rawContent.email,
            phone: isGenerated ? rawContent.header?.phone : rawContent.phone,
            location: isGenerated ? rawContent.header?.location : rawContent.location,
            website: isGenerated ? rawContent.header?.website : rawContent.website,
            jobDescription: rawContent.jobDescription,
            language: rawContent.language || 'English',
            intent: rawContent.intent || 'Tech (ATS-Optimized)',
            experienceLevel: rawContent.experienceLevel || 'Mid-level',
            style: rawContent.style || 'Modern',
            sections,
            settings: rawContent.settings || { fontSize: 10, spacing: 'normal' },
            ...(isGenerated ? { generatedResume: rawContent } : {}),
        }, { headers: { 'X-Trace-Id': traceId } });
    } catch (error) {
        logStepCheck('resume-load', 'completed', 'failed', { traceId, resumeId, status: 500 });
        console.error(`Failed to fetch resume ${resumeId}:`, error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500, headers: { 'X-Trace-Id': traceId } });
    }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ resumeId: string }> }) {
    const traceId = createTraceId();
    const ownerHash = getAnonymousOwnerHashFromRequest(request);
    if (!ownerHash) {
        logStepCheck('resume-load', 'delete-session', 'failed', { traceId, status: 401 });
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
    }

    const { resumeId: resumeIdParam } = await params;
    const resumeId = parseInt(resumeIdParam, 10);
    if (isNaN(resumeId)) {
        return NextResponse.json({ error: 'Invalid resume ID' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
    }

    const db = await getDb();
    try {
        if (!(await verifyOwnedActiveResume(db, resumeId, ownerHash))) {
            logStepCheck('resume-load', 'delete-ownership', 'failed', { traceId, resumeId, status: 403 });
            return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: { 'X-Trace-Id': traceId } });
        }

        await db.query(
            'UPDATE resumes SET is_deleted = true, updated_at = NOW() WHERE id = $1 AND owner_hash = $2',
            [resumeId, ownerHash]
        );
        logStepCheck('resume-load', 'delete-completed', 'passed', { traceId, resumeId });

        return NextResponse.json({ message: 'Resume deleted successfully' }, { status: 200, headers: { 'X-Trace-Id': traceId } });
    } catch (error) {
        logStepCheck('resume-load', 'delete-completed', 'failed', { traceId, resumeId, status: 500 });
        console.error(`Failed to delete resume ${resumeId}:`, error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500, headers: { 'X-Trace-Id': traceId } });
    }
}
