
// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

"use server";

// This file is being deprecated for resume actions.
// All resume-related data operations should go through the /api/resumes endpoints.
// This enforces a strict client-server boundary and improves security and data integrity.

import { editResumeText, type EditResumeTextInput } from "@/ai/flows/edit-resume-text";

export { editResumeText, type EditResumeTextInput };
