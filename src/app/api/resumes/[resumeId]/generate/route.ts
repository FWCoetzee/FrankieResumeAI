import { NextResponse } from 'next/server';
import { getDb, withTransaction } from '@/lib/db';
import { z } from 'zod';
import {
    generateResumeFromData,
    type GenerateResumeFromDataInput,
} from '@/ai/flows/generate-resume-from-data';
import { GenerateResumeFromDataInputSchema } from '@/ai/flows/generate-resume-from-data.schema';
import {
    experienceLevelSchema,
    languageSchema,
    resumeIntentSchema,
    resumeStyleSchema,
    type ResumeData,
} from '@/lib/schema';
import { getAnonymousOwnerHashFromRequest } from '@/lib/anonymous-session';
import { beginGeneration, createEnforcementKey, finishGeneration, getClientIp } from '@/lib/abuse-limit';
import {
    classifyProviderError,
    logGenerationCheck,
    verifyGeneratedResume,
} from '@/lib/generation-verification';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

// This is a partial schema, as the full resume data will be sent.
// We just validate that the 'sections' part exists.
const generateSchema = z.object({
    resumeData: z.object({
      title: z.string(),
      sections: z.object({}).passthrough(),
    }).passthrough(),
});


async function verifyOwnership(resumeId: number, ownerHash: string) {
    const db = await getDb();
    const res = await db.query('SELECT id FROM resumes WHERE id = $1 AND owner_hash = $2 AND expires_at > NOW()', [resumeId, ownerHash]);
    return res.rows.length > 0;
}


export async function POST(request: Request, { params }: { params: Promise<{ resumeId: string }> }) {
    const traceId = createTraceId();
    const ownerHash = getAnonymousOwnerHashFromRequest(request);
    if (!ownerHash) {
        logStepCheck('ai-generation', 'session', 'failed', { traceId, status: 401 });
        return NextResponse.json({ error: 'Unauthorized: No anonymous session found.' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
    }

    const { resumeId: resumeIdParam } = await params;
    const resumeId = parseInt(resumeIdParam, 10);
    if (isNaN(resumeId)) {
        logStepCheck('ai-generation', 'id-validation', 'failed', { traceId, status: 400 });
        return NextResponse.json({ error: 'Invalid resume ID' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
    }
    
    const body = await request.json();
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) {
        logGenerationCheck('request', 'failed', { resumeId });
        return NextResponse.json({ error: 'Invalid input', details: parsed.error.errors }, { status: 400, headers: { 'X-Trace-Id': traceId } });
    }
    logGenerationCheck('request', 'passed', { resumeId });

    const { resumeData } = parsed.data as { resumeData: ResumeData };

    const db = await getDb();
    if (!(await verifyOwnership(resumeId, ownerHash))) {
        logGenerationCheck('ownership', 'failed', { resumeId });
        return NextResponse.json({ error: 'Forbidden: You do not own this resume.' }, { status: 403, headers: { 'X-Trace-Id': traceId } });
    }
    logGenerationCheck('ownership', 'passed', { resumeId });

    const enforcementKey = createEnforcementKey(ownerHash, getClientIp(request.headers), request.headers.get('user-agent') ?? 'unknown');
    const limit = await beginGeneration(db, enforcementKey);
    if (limit.allowed === false) {
        const denied = limit as Extract<typeof limit, { allowed: false }>;
        logGenerationCheck('rate-limit', 'failed', { resumeId });
        return NextResponse.json(
            { error: denied.message, retryAfterSeconds: denied.retryAfterSeconds },
            { status: denied.status, headers: { 'Retry-After': String(denied.retryAfterSeconds), 'X-Trace-Id': traceId } }
        );
    }
    const granted = limit as Extract<typeof limit, { allowed: true }>;
    logGenerationCheck('rate-limit', 'passed', { resumeId, requestId: granted.requestId });

    let providerCompleted = false;
    try {
        const resumeRes = await db.query('SELECT current_version_id FROM resumes WHERE id = $1', [resumeId]);
        const sourceVersionId = resumeRes.rows[0].current_version_id;

        const parsedIntent = resumeIntentSchema.safeParse(resumeData.intent);
        const parsedLevel = experienceLevelSchema.safeParse(resumeData.experienceLevel);
        const parsedStyle = resumeStyleSchema.safeParse(resumeData.style);
        const parsedLanguage = languageSchema.safeParse(resumeData.language);

        // This payload MUST match the GenerateResumeFromDataInput schema
        const aiPayload: GenerateResumeFromDataInput = {
            target_job_title: resumeData.title,
            resume_intent: parsedIntent.success ? parsedIntent.data : 'Tech (ATS-Optimized)',
            experience_level: parsedLevel.success ? parsedLevel.data : 'Mid-level',
            resume_style: parsedStyle.success ? parsedStyle.data : 'Modern',
            language: parsedLanguage.success ? parsedLanguage.data : 'English',
            personal_info: {
                full_name: resumeData.fullName || "",
                email: resumeData.email || "",
                phone: resumeData.phone || "",
                location: resumeData.location || "",
                website: resumeData.website || "",
                summary: resumeData.sections.summary?.content || "",
            },
            work_experience: resumeData.sections.experience?.map(exp => ({
                job_title: exp.role,
                company: exp.company,
                start_date: exp.startDate,
                end_date: exp.endDate || undefined,
                responsibilities: exp.bullets?.join('\n') || '',
                achievements: exp.bullets?.join('\n') || '',
            })) || [],
            education: resumeData.sections.education?.map(edu => ({
                degree: edu.degree,
                institution: edu.institution,
                start_year: edu.startYear,
                end_year: edu.endYear,
            })) || [],
            skills: resumeData.sections.skills || [],
            projects: resumeData.sections.projects?.map(proj => ({
                title: proj.title,
                description: proj.description || '',
                technologies: [], // Can be extracted from description if needed in future
            })) || [],
            certifications: resumeData.sections.certifications || [],
            references: resumeData.sections.references?.map(ref => ({ name: ref.name, contact: ref.contact })) || [],
        };

        const parsedPayload = GenerateResumeFromDataInputSchema.safeParse(aiPayload);
        if (!parsedPayload.success) {
            await finishGeneration(db, enforcementKey, granted.requestId, false);
            logGenerationCheck('input-validation', 'failed', { resumeId, requestId: granted.requestId });
            return NextResponse.json(
                { error: 'Resume data exceeds the supported generation limits.', details: parsedPayload.error.flatten() },
                { status: 400, headers: { 'X-Trace-Id': traceId } }
            );
        }
        logGenerationCheck('input-validation', 'passed', { resumeId, requestId: granted.requestId });

        const resumeResult = await generateResumeFromData(aiPayload);
        logGenerationCheck('provider', 'passed', { resumeId, requestId: granted.requestId });
        providerCompleted = true;

        if (!verifyGeneratedResume(resumeResult)) {
            await finishGeneration(db, enforcementKey, granted.requestId, false);
            logGenerationCheck('output-validation', 'failed', { resumeId, requestId: granted.requestId });
            return NextResponse.json(
                { error: 'The AI provider returned an invalid resume. Please try again.' },
                { status: 502, headers: { 'X-Trace-Id': traceId } }
            );
        }
        logGenerationCheck('output-validation', 'passed', { resumeId, requestId: granted.requestId });

        await withTransaction(async (client) => {
            const newVersionRes = await client.query(
                'INSERT INTO resume_versions (resume_id, content, created_from_version_id) VALUES ($1, $2, $3) RETURNING id',
                [resumeId, JSON.stringify(resumeResult), sourceVersionId]
            );
            const newVersionId = newVersionRes.rows[0].id;

            await client.query(
                'UPDATE resumes SET current_version_id = $1, state = $2, updated_at = NOW() WHERE id = $3',
                [newVersionId, 'AI_GENERATED', resumeId]
            );
        });

        await finishGeneration(db, enforcementKey, granted.requestId, true);
        logGenerationCheck('database', 'passed', { resumeId, requestId: granted.requestId });
        logGenerationCheck('completed', 'passed', { resumeId, requestId: granted.requestId });
        
        return NextResponse.json({
            resume: resumeResult,
            savedResumeId: resumeId,
        }, { headers: { 'X-Trace-Id': traceId } });

    } catch (error) {
        await finishGeneration(db, enforcementKey, granted.requestId, false);
        const providerMessage = error instanceof Error ? error.message : String(error);
        const providerCategory = classifyProviderError(providerMessage);
        logGenerationCheck(providerCompleted ? 'database' : 'provider', 'failed', { resumeId, requestId: granted.requestId });
        console.error(`[AI generation] category=${providerCategory} resumeId=${resumeId} requestId=${granted.requestId}`);
        return NextResponse.json(
            { error: 'AI generation is temporarily unavailable. Please try again shortly.' },
            { status: 503, headers: { 'X-Trace-Id': traceId } }
        );
    }
}
