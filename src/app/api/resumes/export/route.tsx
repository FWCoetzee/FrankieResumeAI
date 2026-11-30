/**
 * @author Franklin Coetzee
 * @id 8510305083081
 * @email salazar3593@gmail.com
 * @credit AI assistance
 */

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { verifyDownloadToken } from '@/lib/payments/store';
import { PdfService } from '@/lib/pdf/pdf-service';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

const ResumePdfTemplate = ({ title, content }: { title: string; content: any }) => {
  const header = content?.header ?? {};
  const headings = content?.headings ?? {
    summary: 'Summary',
    skills: 'Skills',
    experience: 'Experience',
    education: 'Education',
    projects: 'Projects',
    certifications: 'Certifications',
    references: 'References',
  };
  const summary = typeof content?.summary === 'string'
    ? content.summary
    : content?.sections?.summary?.content ?? '';
  const experience = Array.isArray(content?.experience)
    ? content.experience
    : content?.sections?.experience ?? [];
  const education = Array.isArray(content?.education)
    ? content.education
    : content?.sections?.education ?? [];
  const skills = Array.isArray(content?.skills)
    ? content.skills
    : content?.sections?.skills ?? [];
  const projects = Array.isArray(content?.projects)
    ? content.projects
    : content?.sections?.projects ?? [];
  const certifications = Array.isArray(content?.certifications)
    ? content.certifications
    : content?.sections?.certifications ?? [];
  const references = Array.isArray(content?.references)
    ? content.references
    : content?.sections?.references ?? [];

  const contactParts = [
    header.email || content?.email,
    header.phone || content?.phone,
    header.location || content?.location,
    header.website || content?.website,
  ].filter(Boolean);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBlock}>
          <Text style={styles.title}>{header.name || content?.fullName || title || 'Resume'}</Text>
          {title ? <Text style={styles.roleSubtitle}>{title}</Text> : null}
          {contactParts.length > 0 ? (
            <Text style={styles.subtitle}>{contactParts.join('  |  ')}</Text>
          ) : null}
        </View>

        {summary ? (
          <View style={styles.section}>
            <Text style={styles.heading}>{headings.summary || 'Summary'}</Text>
            <Text style={styles.body}>{summary}</Text>
          </View>
        ) : null}

        {skills.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.heading}>{headings.skills || 'Skills'}</Text>
            <Text style={styles.body}>{skills.join(', ')}</Text>
          </View>
        ) : null}

        {experience.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.heading}>{headings.experience || 'Experience'}</Text>
            {experience.map((exp: any, idx: number) => (
              <View key={idx} style={styles.entry}>
                <Text style={styles.entryTitle}>
                  {exp.title || exp.role || ''}{exp.company ? ` — ${exp.company}` : ''}
                </Text>
                {(exp.dates || exp.startDate || exp.endDate) ? (
                  <Text style={styles.entryMeta}>
                    {exp.dates || [exp.startDate, exp.endDate || 'Present'].filter(Boolean).join(' - ')}
                  </Text>
                ) : null}
                {(exp.bulletPoints || exp.bullets || []).map((b: string, bi: number) => (
                  <Text key={bi} style={styles.bullet}>• {b}</Text>
                ))}
              </View>
            ))}
          </View>
        ) : null}

        {education.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.heading}>{headings.education || 'Education'}</Text>
            {education.map((edu: any, idx: number) => (
              <View key={idx} style={styles.entry}>
                <Text style={styles.entryTitle}>{edu.degree || ''}</Text>
                <Text style={styles.entryMeta}>
                  {[edu.institution, edu.year || [edu.startYear, edu.endYear].filter(Boolean).join(' - ')].filter(Boolean).join(' | ')}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {projects.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.heading}>{headings.projects || 'Projects'}</Text>
            {projects.map((proj: any, idx: number) => (
              <View key={idx} style={styles.entry}>
                <Text style={styles.entryTitle}>{proj.title || ''}</Text>
                {proj.description ? <Text style={styles.body}>{proj.description}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}

        {certifications.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.heading}>{headings.certifications || 'Certifications'}</Text>
            {certifications.map((cert: string, idx: number) => (
              <Text key={idx} style={styles.bullet}>• {cert}</Text>
            ))}
          </View>
        ) : null}

        {references.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.heading}>{headings.references || 'References'}</Text>
            {references.map((ref: any, idx: number) => (
              <Text key={idx} style={styles.body}>
                {[ref.name, ref.contact].filter(Boolean).join(' — ')}
              </Text>
            ))}
          </View>
        ) : null}
      </Page>
    </Document>
  );
};

const styles = StyleSheet.create({
  page: { padding: 36, fontFamily: 'Helvetica', fontSize: 10, color: '#1e293b' },
  headerBlock: { marginBottom: 16, borderBottomWidth: 1, borderBottomColor: '#cbd5e1', paddingBottom: 10 },
  title: { fontSize: 20, fontWeight: 'bold', marginBottom: 2 },
  roleSubtitle: { fontSize: 12, color: '#334155', marginBottom: 4 },
  subtitle: { fontSize: 9, color: '#64748b' },
  section: { marginBottom: 12 },
  heading: { fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 5, color: '#0f172a' },
  body: { fontSize: 10, lineHeight: 1.4 },
  entry: { marginBottom: 6 },
  entryTitle: { fontSize: 10, fontWeight: 'bold' },
  entryMeta: { fontSize: 9, color: '#64748b', marginBottom: 2 },
  bullet: { fontSize: 9.5, lineHeight: 1.35, marginLeft: 8 },
});

export async function GET(request: Request) {
  const traceId = createTraceId();
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');

  if (!token) {
    logStepCheck('pdf-export', 'token-presence', 'failed', { traceId, status: 400 });
    return NextResponse.json({ error: 'Missing download token.' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }

  const db = await getDb();
  let verifiedTransactionId: string | null = null;
  let verifiedResumeId: number | undefined;

  try {
    // 1. Verify the token
    const paymentInfo = await verifyDownloadToken(db, token);
    if (!paymentInfo) {
      logStepCheck('pdf-export', 'token-verify', 'failed', { traceId, status: 402 });
      return NextResponse.json({ error: 'Invalid or expired download token. Payment required.' }, { status: 402, headers: { 'X-Trace-Id': traceId } });
    }

    const { transactionId, resumeId, ownerHash } = paymentInfo;
    verifiedTransactionId = transactionId;
    verifiedResumeId = resumeId;
    logStepCheck('pdf-export', 'token-verify', 'passed', { traceId, resumeId, transactionId });

    // 2. Fetch the latest version of the resume
    const resumeRes = await db.query(
      `SELECT r.title, v.content 
       FROM resumes r
       JOIN resume_versions v ON r.current_version_id = v.id
       WHERE r.id = $1 AND r.owner_hash = $2 AND r.is_deleted = FALSE`,
      [resumeId, ownerHash]
    );

    if (resumeRes.rows.length === 0) {
      logStepCheck('pdf-export', 'resume-fetch', 'failed', { traceId, resumeId, transactionId, status: 404 });
      return NextResponse.json({ error: 'Resume not found.' }, { status: 404, headers: { 'X-Trace-Id': traceId } });
    }
    logStepCheck('pdf-export', 'resume-fetch', 'passed', { traceId, resumeId, transactionId });

    const resumeData = resumeRes.rows[0];
    const content = typeof resumeData.content === 'string'
      ? JSON.parse(resumeData.content)
      : resumeData.content;

    // 3. Generate the PDF
    const pdfBuffer = await PdfService.generatePdf({
      document: <ResumePdfTemplate title={resumeData.title} content={content} />,
    });
    logStepCheck('pdf-export', 'pdf-render', 'passed', {
      traceId,
      resumeId,
      transactionId,
      count: pdfBuffer.byteLength,
    });

    // 4. Mark as exported
    await db.query(
      `UPDATE public.payment_transactions 
       SET status = 'exported', updated_at = NOW() 
       WHERE id = $1 AND status IN ('paid', 'paid_export_failed', 'exported')`,
      [transactionId]
    );
    logStepCheck('pdf-export', 'completed', 'passed', { traceId, resumeId, transactionId });

    // 5. Return the PDF
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="resume_${resumeId}.pdf"`,
        'X-Trace-Id': traceId,
      },
    });
  } catch (error) {
    logStepCheck('pdf-export', 'pdf-render', 'failed', {
      traceId,
      resumeId: verifiedResumeId,
      transactionId: verifiedTransactionId ?? undefined,
      status: 500,
    });
    console.error(`Export Error traceId=${traceId}:`, error);
    if (verifiedTransactionId) {
      await db.query(
        `UPDATE public.payment_transactions
         SET status = 'paid_export_failed', updated_at = NOW()
         WHERE id = $1 AND status IN ('paid', 'paid_export_failed')`,
        [verifiedTransactionId]
      ).catch(() => {});
    }
    return NextResponse.json(
      { error: 'PDF export failed after payment verification. Your payment is preserved and you can retry.' },
      { status: 500, headers: { 'X-Trace-Id': traceId } }
    );
  }
}
