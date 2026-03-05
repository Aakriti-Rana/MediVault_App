/**
 * Medical RAG Bot API Client
 * Connects to the medical-ragbot microservice (port 8000).
 * Provides patient-isolated document ingestion and RAG-based Q&A.
 */
import axios, { AxiosInstance } from 'axios';

// RAG bot runs on its own port, separate from the main backend (port 5000).
// Override with EXPO_PUBLIC_RAGBOT_URL in .env for staging / production.
const RAGBOT_BASE_URL =
  process.env.EXPO_PUBLIC_RAGBOT_URL || 'http://localhost:8000';

const ragbotClient: AxiosInstance = axios.create({
  baseURL: RAGBOT_BASE_URL,
  // RAG pipeline has a cold-start penalty (~15 s for sentence-transformers model
  // load + embedding + Groq LLM call). Allow up to 2 minutes.
  timeout: 120_000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Response types ──────────────────────────────────────────────────────────

/** A document stored in the RAG vector store for a patient. */
export interface RagDocument {
  doc_id: string;
  filename: string;
  /** prescription | lab_report | discharge_summary | consultation_note | other */
  document_type: string;
  document_date: string | null;
  /** Number of text chunks this document was split into. */
  chunks: number;
  ingested_at: string | null;
}

/** A source chunk returned alongside a RAG answer. */
export interface RagSource {
  filename: string;
  document_type: string;
  document_date: string | null;
  section_type: string;
  relevance_score: number;
}

/** Result from /chat/query */
export interface RagQueryResult {
  answer: string;
  sources: RagSource[];
}

/** Result from /ingest/pdf */
export interface RagIngestResult {
  doc_id: string;
  filename: string;
  chunks_created: number;
  document_type: string;
}

/** File descriptor accepted by ingestPdf (from expo-document-picker output). */
export interface RagFileInput {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
}

/** A single turn in the conversation history accepted by /chat/query. */
export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
}

// ── API object ──────────────────────────────────────────────────────────────

export const ragbotApi = {
  /**
   * POST /chat/query
   * Ask a question about the patient's uploaded medical documents.
   * Returns the AI answer and source document references.
   *
   * @param patientId   MongoDB _id of the logged-in patient.
   * @param question    Natural-language question.
   * @param history     Previous turns (max last 10 recommended to avoid token overflows).
   * @param sectionFilter  Optional: "medications" | "diagnosis" | "lab_results" | "allergies" | ...
   */
  query: async (
    patientId: string,
    question: string,
    history: ConversationTurn[] = [],
    sectionFilter?: string,
  ): Promise<RagQueryResult> => {
    const res = await ragbotClient.post('/chat/query', {
      patient_id: patientId,
      question,
      conversation_history: history,
      section_filter: sectionFilter ?? null,
    });
    const body = res.data;
    if (!body.success) throw new Error(body.message || 'RAG query failed');
    return body.data as RagQueryResult;
  },

  /**
   * POST /ingest/pdf  (multipart/form-data)
   * Upload a PDF (or image) and ingest it into the patient's RAG vector store.
   * The file is chunked, embedded, and stored in MongoDB Atlas for future queries.
   *
   * @param patientId       MongoDB _id of the logged-in patient.
   * @param file            File descriptor from DocumentPicker.
   * @param documentType    Hint for the RAG pipeline (lab_report | prescription | etc.).
   * @param sessionId       Optional: tags chunks with the encounter/session they belong to.
   */
  ingestPdf: async (
    patientId: string,
    file: RagFileInput,
    documentType = 'other',
    sessionId?: string,
  ): Promise<RagIngestResult> => {
    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.mimeType ?? 'application/pdf',
    } as any);
    formData.append('patient_id', patientId);
    formData.append('document_type', documentType);
    if (sessionId) formData.append('source_encounter_id', sessionId);

    const res = await ragbotClient.post('/ingest/pdf', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      // Large PDFs can take a while — extend timeout for uploads only
      timeout: 180_000,
    });
    const body = res.data;
    if (!body.success) throw new Error(body.message || 'PDF upload failed');
    return body.data as RagIngestResult;
  },

  /**
   * GET /ingest/status/{patient_id}
   * List all documents currently in the vector store for this patient.
   * Used to populate the Reports tab.
   */
  getDocuments: async (patientId: string): Promise<RagDocument[]> => {
    const res = await ragbotClient.get(`/ingest/status/${patientId}`);
    const body = res.data;
    if (!body.success) return [];
    return (body.data?.documents ?? []) as RagDocument[];
  },

  /**
   * DELETE /ingest/document/{patient_id}/{doc_id}
   * Remove all chunks for a specific document from the patient's vector store.
   */
  deleteDocument: async (patientId: string, docId: string): Promise<void> => {
    const res = await ragbotClient.delete(
      `/ingest/document/${patientId}/${docId}`,
    );
    const body = res.data;
    if (!body.success) throw new Error(body.message || 'Document deletion failed');
  },

  /**
   * POST /chat/summarize
   * Generate a structured health summary from all the patient's documents.
   *
   * @param patientId   MongoDB _id.
   * @param summaryType "full" | "medications" | "conditions" | "recent"
   */
  summarize: async (
    patientId: string,
    summaryType: 'full' | 'medications' | 'conditions' | 'recent' = 'full',
  ): Promise<{ summary: string; documents_analyzed: number }> => {
    const res = await ragbotClient.post('/chat/summarize', {
      patient_id: patientId,
      summary_type: summaryType,
    });
    const body = res.data;
    if (!body.success) throw new Error(body.message || 'Summarization failed');
    return body.data;
  },

  /**
   * GET /health
   * Quick liveness check — resolves true if the RAG service is up and MongoDB is connected.
   */
  healthCheck: async (): Promise<boolean> => {
    try {
      const res = await ragbotClient.get('/health', { timeout: 5_000 });
      return res.data?.status === 'healthy';
    } catch {
      return false;
    }
  },
};
