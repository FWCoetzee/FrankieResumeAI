
'use client';

import { ResumeBuilder } from "@/components/resume-builder";
import { useParams, useRouter } from 'next/navigation';
import { useResumeStore } from "@/hooks/use-resume-store";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { authFetch } from "@/lib/auth-fetch";
import { useToast } from "@/hooks/use-toast";

export default function EditorPage() {
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { setCurrentResume, setGenerationResult, clearCurrentResume } = useResumeStore();
    const [isLoading, setIsLoading] = useState(true);

    const resumeId = params.resumeId as string;

    useEffect(() => {
        let cancelled = false;

        const loadResume = async () => {
            setIsLoading(true);

            if (!resumeId || resumeId === 'new') {
                clearCurrentResume();
                if (!cancelled) setIsLoading(false);
                return;
            }

            try {
                const response = await authFetch(`/api/resumes/${encodeURIComponent(resumeId)}`);
                if (!response.ok) {
                    throw new Error('Could not load saved resume for this session.');
                }
                const data = await response.json();
                if (cancelled) return;

                const { generatedResume, ...resumeFields } = data;
                setCurrentResume(resumeFields);
                if (generatedResume) {
                    setGenerationResult({
                        resume: generatedResume,
                        savedResumeId: Number(data.resumeId),
                    });
                }
            } catch (error) {
                if (!cancelled) {
                    clearCurrentResume();
                    toast({
                        variant: "destructive",
                        title: "Resume unavailable",
                        description: error instanceof Error ? error.message : 'Starting a fresh draft.',
                    });
                    router.replace('/editor/new');
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };

        loadResume();
        return () => {
            cancelled = true;
        };
    }, [resumeId, router, setCurrentResume, setGenerationResult, clearCurrentResume, toast]);
    

    if (isLoading) {
        return (
            <div className="container mx-auto px-4 py-12 md:py-16">
                <div className="grid lg:grid-cols-2 gap-12 items-start">
                    <div className="space-y-8 print-hidden">
                         <Skeleton className="h-48 w-full" />
                         <Skeleton className="h-96 w-full" />
                    </div>
                    <div className="lg:sticky top-24">
                        <Skeleton className="h-[500px] lg:h-[calc(100vh-8rem)] w-full" />
                    </div>
                </div>
            </div>
        );
    }
    
    return (
        <div id="resume-builder" className="container mx-auto px-4 py-12 md:py-16">
            <ResumeBuilder />
        </div>
    );
}
