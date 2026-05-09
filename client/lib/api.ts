export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1";

export type User = {
  user_id: string;
  name: string;
  email: string;
};

export type AuthResponse = {
  access_token: string;
  token_type: string;
  user: User;
};

export type Workspace = {
  workspace_id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type WorkspaceListResponse = {
  workspaces: Workspace[];
};

export type DocumentSummary = {
  document_id: string;
  workspace_id: string;
  filename: string;
  status: string;
  page_count: number;
  chunk_count: number;
  created_at: string;
  summary?: string | null;
  summary_status: string;
  ocr_used: boolean;
  extraction_method: string;
};

export type DocumentListResponse = {
  documents: DocumentSummary[];
};

export type UploadResponse = {
  document_id: string;
  workspace_id: string;
  filename: string;
  status: string;
  page_count: number;
  chunk_count: number;
  ocr_used: boolean;
  extraction_method: string;
};

export type DocumentSummaryResponse = {
  document_id: string;
  workspace_id: string;
  filename: string;
  summary: string;
  summary_status: string;
};

export type Citation = {
  document_id: string;
  filename?: string | null;
  page_number?: number | null;
  snippet: string;
  semantic_score?: number | null;
  lexical_score?: number | null;
  final_score?: number | null;
};

export type ChatResponse = {
  answer: string;
  citations: Citation[];
  workspace_id: string;
  conversation_id?: string | null;
  matched_chunks: number;
  mode: string;
  retrieval_strategy: string;
};

export type ConversationSummary = {
  conversation_id: string;
  workspace_id: string;
  title: string;
  updated_at: string;
  turn_count: number;
};

export type ConversationListResponse = {
  conversations: ConversationSummary[];
};

export type ConversationTurn = {
  question: string;
  answer: string;
  created_at: string;
};

export type ConversationDetailResponse = {
  conversation_id: string;
  workspace_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  turns: ConversationTurn[];
};

export type ConversationExportResponse = {
  conversation_id: string;
  workspace_id: string;
  title: string;
  format: string;
  filename: string;
  content: string;
};

export type ConversationBriefResponse = {
  conversation_id: string;
  workspace_id: string;
  title: string;
  filename: string;
  content: string;
};

function withAuth(token: string, headers?: HeadersInit): HeadersInit {
  return {
    ...headers,
    Authorization: `Bearer ${token}`,
  };
}

export async function register(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(data?.detail ?? "Registration failed.");
  }

  return response.json();
}

export async function login(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(data?.detail ?? "Login failed.");
  }

  return response.json();
}

export async function fetchWorkspaces(token: string): Promise<WorkspaceListResponse> {
  const response = await fetch(`${API_BASE_URL}/workspaces`, {
    cache: "no-store",
    headers: withAuth(token),
  });

  if (!response.ok) {
    throw new Error("Failed to load workspaces.");
  }

  return response.json();
}

export async function createWorkspace(token: string, name: string): Promise<Workspace> {
  const response = await fetch(`${API_BASE_URL}/workspaces`, {
    method: "POST",
    headers: withAuth(token, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({ name }),
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(data?.detail ?? "Workspace creation failed.");
  }

  return response.json();
}

export async function fetchDocuments(
  token: string,
  workspaceId: string,
): Promise<DocumentListResponse> {
  const response = await fetch(
    `${API_BASE_URL}/documents?workspace_id=${encodeURIComponent(workspaceId)}`,
    {
      cache: "no-store",
      headers: withAuth(token),
    },
  );

  if (!response.ok) {
    throw new Error("Failed to load documents.");
  }

  return response.json();
}

export async function uploadDocument(
  token: string,
  file: File,
  workspaceId: string,
): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE_URL}/documents/upload?workspace_id=${encodeURIComponent(workspaceId)}`,
    {
      method: "POST",
      headers: withAuth(token),
      body: formData,
    },
  );

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(data?.detail ?? "Upload failed.");
  }

  return response.json();
}

export async function generateDocumentSummary(
  token: string,
  workspaceId: string,
  documentId: string,
  force = false,
): Promise<DocumentSummaryResponse> {
  const response = await fetch(
    `${API_BASE_URL}/documents/${documentId}/summary?workspace_id=${encodeURIComponent(workspaceId)}&force=${force ? "true" : "false"}`,
    {
      method: "POST",
      headers: withAuth(token),
    },
  );

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(data?.detail ?? "Summary generation failed.");
  }

  return response.json();
}

export async function askQuestion(
  token: string,
  input: {
    workspace_id: string;
    message: string;
    document_ids: string[];
    conversation_id?: string | null;
    mode?: string;
  },
): Promise<ChatResponse> {
  const response = await fetch(`${API_BASE_URL}/chat`, {
    method: "POST",
    headers: withAuth(token, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(data?.detail ?? "Chat request failed.");
  }

  return response.json();
}

export async function fetchConversations(
  token: string,
  workspaceId: string,
): Promise<ConversationListResponse> {
  const response = await fetch(
    `${API_BASE_URL}/conversations?workspace_id=${encodeURIComponent(workspaceId)}`,
    {
      cache: "no-store",
      headers: withAuth(token),
    },
  );

  if (!response.ok) {
    throw new Error("Failed to load conversations.");
  }

  return response.json();
}

export async function fetchConversationDetail(
  token: string,
  workspaceId: string,
  conversationId: string,
): Promise<ConversationDetailResponse> {
  const response = await fetch(
    `${API_BASE_URL}/conversations/${conversationId}?workspace_id=${encodeURIComponent(workspaceId)}`,
    {
      cache: "no-store",
      headers: withAuth(token),
    },
  );

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(data?.detail ?? "Failed to load conversation.");
  }

  return response.json();
}

export async function exportConversation(
  token: string,
  workspaceId: string,
  conversationId: string,
  format: "markdown" | "txt",
): Promise<ConversationExportResponse> {
  const response = await fetch(
    `${API_BASE_URL}/conversations/${conversationId}/export?workspace_id=${encodeURIComponent(workspaceId)}&format=${encodeURIComponent(format)}`,
    {
      cache: "no-store",
      headers: withAuth(token),
    },
  );

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(data?.detail ?? "Failed to export conversation.");
  }

  return response.json();
}

export async function generateResearchBrief(
  token: string,
  workspaceId: string,
  conversationId: string,
): Promise<ConversationBriefResponse> {
  const response = await fetch(
    `${API_BASE_URL}/conversations/${conversationId}/brief?workspace_id=${encodeURIComponent(workspaceId)}`,
    {
      cache: "no-store",
      headers: withAuth(token),
    },
  );

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(data?.detail ?? "Failed to generate research brief.");
  }

  return response.json();
}
