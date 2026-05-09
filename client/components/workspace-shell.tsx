"use client";

import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileUp, LoaderCircle, Lock, LogOut, MessageSquareText, Sparkles } from "lucide-react";

import {
  askQuestion,
  createWorkspace,
  exportConversation,
  generateResearchBrief,
  fetchConversationDetail,
  fetchConversations,
  fetchDocuments,
  fetchWorkspaces,
  generateDocumentSummary,
  login,
  register,
  type AuthResponse,
  type ConversationBriefResponse,
  type ChatResponse,
  type ConversationSummary,
  type DocumentSummary,
  type User,
  uploadDocument,
} from "@/lib/api";
import { cn } from "@/lib/utils";

type ConversationTurn = {
  question: string;
  answer: string;
  citations: ChatResponse["citations"];
  matchedChunks: number;
  mode: string;
  retrievalStrategy: string;
};

const AUTH_TOKEN_STORAGE_KEY = "docmind-auth-token";
const AUTH_USER_STORAGE_KEY = "docmind-auth-user";
const CONVERSATION_STORAGE_KEY = "docmind-conversation-id";
const WORKSPACE_STORAGE_KEY = "docmind-workspace-id";

const modes = [
  { id: "standard", label: "Standard", description: "Best for normal Q&A over your selected documents." },
  { id: "compare", label: "Compare Papers", description: "Balances evidence across documents and highlights differences." },
  { id: "beginner", label: "Beginner Mode", description: "Explains the answer in simpler language." },
] as const;

export function WorkspaceShell() {
  const queryClient = useQueryClient();
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authToken, setAuthToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  });
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(AUTH_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  });
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [mode, setMode] = useState<(typeof modes)[number]["id"]>("standard");
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [briefPreview, setBriefPreview] = useState<ConversationBriefResponse | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(CONVERSATION_STORAGE_KEY);
  });
  const [workspaceId, setWorkspaceId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
  });

  const registerMutation = useMutation({
    mutationFn: register,
    onSuccess: handleAuthSuccess,
  });

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: handleAuthSuccess,
  });

  const workspacesQuery = useQuery({
    queryKey: ["workspaces", authToken],
    queryFn: () => fetchWorkspaces(authToken!),
    enabled: Boolean(authToken),
  });

  const documentsQuery = useQuery({
    queryKey: ["documents", authToken, workspaceId],
    queryFn: () => fetchDocuments(authToken!, workspaceId!),
    enabled: Boolean(authToken && workspaceId),
  });

  const conversationsQuery = useQuery({
    queryKey: ["conversations", authToken, workspaceId],
    queryFn: () => fetchConversations(authToken!, workspaceId!),
    enabled: Boolean(authToken && workspaceId),
  });

  const uploadMutation = useMutation({
    mutationFn: ({ file, workspaceId }: { file: File; workspaceId: string }) =>
      uploadDocument(authToken!, file, workspaceId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["documents", authToken, workspaceId] });
    },
  });

  const chatMutation = useMutation({
    mutationFn: (input: {
      workspace_id: string;
      message: string;
      document_ids: string[];
      conversation_id?: string | null;
      mode?: string;
    }) => askQuestion(authToken!, input),
    onSuccess: (data, variables) => {
      if (data.conversation_id) {
        setConversationId(data.conversation_id);
        window.localStorage.setItem(CONVERSATION_STORAGE_KEY, data.conversation_id);
      }
      setTurns((current) => [
        {
          question: variables.message,
          answer: data.answer,
          citations: data.citations,
          matchedChunks: data.matched_chunks,
          mode: data.mode,
          retrievalStrategy: data.retrieval_strategy,
        },
        ...current,
      ]);
      setQuestion("");
      void queryClient.invalidateQueries({ queryKey: ["conversations", authToken, workspaceId] });
    },
  });

  const summaryMutation = useMutation({
    mutationFn: ({ documentId, force }: { documentId: string; force?: boolean }) =>
      generateDocumentSummary(authToken!, workspaceId!, documentId, force),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["documents", authToken, workspaceId] });
    },
  });

  const createWorkspaceMutation = useMutation({
    mutationFn: (name: string) => createWorkspace(authToken!, name),
    onSuccess: async (workspace) => {
      await queryClient.invalidateQueries({ queryKey: ["workspaces", authToken] });
      handleWorkspaceChange(workspace.workspace_id);
      setNewWorkspaceName("");
    },
  });

  const exportMutation = useMutation({
    mutationFn: ({
      conversationId,
      format,
    }: {
      conversationId: string;
      format: "markdown" | "txt";
    }) => exportConversation(authToken!, workspaceId!, conversationId, format),
    onSuccess: (data) => {
      const blob = new Blob([data.content], {
        type: data.format === "markdown" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = data.filename;
      link.click();
      window.URL.revokeObjectURL(url);
    },
  });

  const briefMutation = useMutation({
    mutationFn: (conversationIdToBrief: string) =>
      generateResearchBrief(authToken!, workspaceId!, conversationIdToBrief),
    onSuccess: (data) => {
      setBriefPreview(data);
    },
  });

  const workspaces = workspacesQuery.data?.workspaces ?? [];
  const documents = documentsQuery.data?.documents ?? [];
  const conversations = conversationsQuery.data?.conversations ?? [];

  const selectedDocuments = useMemo(
    () => documents.filter((document) => selectedDocumentIds.includes(document.document_id)),
    [documents, selectedDocumentIds],
  );

  useEffect(() => {
    if (!workspaceId && workspaces.length > 0) {
      const nextWorkspaceId = workspaces[0].workspace_id;
      setWorkspaceId(nextWorkspaceId);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(WORKSPACE_STORAGE_KEY, nextWorkspaceId);
      }
    }
  }, [workspaceId, workspaces]);

  function handleAuthSuccess(response: AuthResponse) {
    setAuthToken(response.access_token);
    setCurrentUser(response.user);
    setAuthPassword("");
    if (typeof window !== "undefined") {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, response.access_token);
      window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(response.user));
    }
  }

  function handleWorkspaceChange(nextWorkspaceId: string) {
    setWorkspaceId(nextWorkspaceId);
    setConversationId(null);
    setTurns([]);
    setSelectedDocumentIds([]);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, nextWorkspaceId);
      window.localStorage.removeItem(CONVERSATION_STORAGE_KEY);
    }
  }

  function handleLogout() {
    setAuthToken(null);
    setCurrentUser(null);
    setWorkspaceId(null);
    setConversationId(null);
    setTurns([]);
    setSelectedDocumentIds([]);
    queryClient.clear();
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
      window.localStorage.removeItem(CONVERSATION_STORAGE_KEY);
    }
  }

  function toggleDocument(documentId: string) {
    setSelectedDocumentIds((current) =>
      current.includes(documentId) ? current.filter((id) => id !== documentId) : [...current, documentId],
    );
  }

  function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !workspaceId) return;
    uploadMutation.mutate({ file, workspaceId });
    event.target.value = "";
  }

  function handleAsk() {
    if (!question.trim() || !workspaceId) return;
    chatMutation.mutate({
      workspace_id: workspaceId,
      message: question.trim(),
      document_ids: selectedDocumentIds,
      conversation_id: conversationId,
      mode,
    });
  }

  function handleNewConversation() {
    setConversationId(null);
    setTurns([]);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(CONVERSATION_STORAGE_KEY);
    }
  }

  async function handleOpenConversation(item: ConversationSummary) {
    if (!authToken || !workspaceId) return;
    const detail = await fetchConversationDetail(authToken, workspaceId, item.conversation_id);
    setConversationId(detail.conversation_id);
    setTurns(
      detail.turns.map((turn) => ({
        question: turn.question,
        answer: turn.answer,
        citations: [],
        matchedChunks: 0,
        mode: "standard",
        retrievalStrategy: "saved-history",
      })),
    );
    if (typeof window !== "undefined") {
      window.localStorage.setItem(CONVERSATION_STORAGE_KEY, detail.conversation_id);
    }
  }

  function handleCreateWorkspace() {
    if (!newWorkspaceName.trim()) return;
    createWorkspaceMutation.mutate(newWorkspaceName.trim());
  }

  function handleExportConversation(conversationIdToExport: string, format: "markdown" | "txt") {
    if (!workspaceId) return;
    exportMutation.mutate({
      conversationId: conversationIdToExport,
      format,
    });
  }

  function handleDownloadBrief() {
    if (!briefPreview) return;
    const blob = new Blob([briefPreview.content], {
      type: "text/markdown;charset=utf-8",
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = briefPreview.filename;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  function handleAuthSubmit() {
    if (authMode === "register") {
      registerMutation.mutate({
        name: authName.trim(),
        email: authEmail.trim(),
        password: authPassword,
      });
      return;
    }

    loginMutation.mutate({
      email: authEmail.trim(),
      password: authPassword,
    });
  }

  if (!authToken || !currentUser) {
    const authError = (registerMutation.error || loginMutation.error) as Error | null;
    const authPending = registerMutation.isPending || loginMutation.isPending;

    return (
      <section className="mx-auto w-full max-w-xl rounded-[2rem] border border-slate-200 bg-white p-8 shadow-[0_18px_50px_rgba(15,23,42,0.12)]">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-cyan-100 p-3 text-cyan-900">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-cyan-900">
              Authentication
            </p>
            <h2 className="mt-1 text-2xl font-semibold text-slate-900">
              Sign in to your research workspace
            </h2>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setAuthMode("login")}
            className={cn(
              "rounded-[1.25rem] border px-4 py-4 text-left",
              authMode === "login" ? "border-cyan-900 bg-cyan-50" : "border-slate-200 bg-slate-50",
            )}
          >
            <p className="font-semibold text-slate-900">Sign In</p>
            <p className="mt-1 text-sm text-slate-600">Use your existing account.</p>
          </button>
          <button
            type="button"
            onClick={() => setAuthMode("register")}
            className={cn(
              "rounded-[1.25rem] border px-4 py-4 text-left",
              authMode === "register" ? "border-cyan-900 bg-cyan-50" : "border-slate-200 bg-slate-50",
            )}
          >
            <p className="font-semibold text-slate-900">Create Account</p>
            <p className="mt-1 text-sm text-slate-600">Start with your own private workspace.</p>
          </button>
        </div>

        <div className="mt-6 space-y-4">
          {authMode === "register" ? (
            <input
              value={authName}
              onChange={(event) => setAuthName(event.target.value)}
              placeholder="Your name"
              className="w-full rounded-[1.25rem] border border-slate-300 px-4 py-3 text-sm text-slate-900"
            />
          ) : null}
          <input
            value={authEmail}
            onChange={(event) => setAuthEmail(event.target.value)}
            placeholder="Email address"
            className="w-full rounded-[1.25rem] border border-slate-300 px-4 py-3 text-sm text-slate-900"
          />
          <input
            type="password"
            value={authPassword}
            onChange={(event) => setAuthPassword(event.target.value)}
            placeholder="Password"
            className="w-full rounded-[1.25rem] border border-slate-300 px-4 py-3 text-sm text-slate-900"
          />
          {authError ? <p className="text-sm text-rose-600">{authError.message}</p> : null}
          <button
            type="button"
            onClick={handleAuthSubmit}
            disabled={authPending}
            className="inline-flex rounded-full bg-cyan-900 px-5 py-3 text-sm font-semibold text-white"
          >
            {authPending ? "Please wait..." : authMode === "register" ? "Create Account" : "Sign In"}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_14px_40px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-cyan-900">Workspace</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Keep research separated by project</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Signed in as {currentUser.name} ({currentUser.email}). Each workspace has its own documents, summaries, and chat memory.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <select
                value={workspaceId ?? ""}
                onChange={(event) => handleWorkspaceChange(event.target.value)}
                className="rounded-full border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900"
              >
                {workspaces.map((workspace) => (
                  <option key={workspace.workspace_id} value={workspace.workspace_id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
              <input
                value={newWorkspaceName}
                onChange={(event) => setNewWorkspaceName(event.target.value)}
                placeholder="New workspace name"
                className="rounded-full border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900"
              />
              <button
                type="button"
                onClick={handleCreateWorkspace}
                disabled={createWorkspaceMutation.isPending}
                className="rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
              >
                {createWorkspaceMutation.isPending ? "Creating..." : "Create Workspace"}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </section>

      <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_14px_40px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-cyan-900">History</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Saved conversations</h2>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600">
            {conversations.length} threads
          </span>
        </div>

        <div className="mt-5 space-y-3">
          {conversationsQuery.isLoading ? (
            <div className="inline-flex items-center gap-2 text-sm text-slate-600">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Loading conversation history...
            </div>
          ) : null}
          {!conversationsQuery.isLoading && conversations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
              No saved conversations yet. Ask your first question to create one.
            </div>
          ) : null}
          {conversations.map((conversation) => (
            <div
              key={conversation.conversation_id}
              className={cn(
                "w-full rounded-[1.5rem] border p-4 transition",
                conversation.conversation_id === conversationId
                  ? "border-cyan-500 bg-cyan-50"
                  : "border-slate-200 bg-slate-50 hover:bg-slate-100",
              )}
            >
              <button
                type="button"
                onClick={() => void handleOpenConversation(conversation)}
                className="w-full text-left"
              >
                <p className="font-semibold text-slate-900">{conversation.title}</p>
                <p className="mt-2 text-sm text-slate-600">
                  {conversation.turn_count} turns - last updated {new Date(conversation.updated_at).toLocaleString()}
                </p>
              </button>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleExportConversation(conversation.conversation_id, "markdown")}
                  className="rounded-full bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
                >
                  Export MD
                </button>
                <button
                  type="button"
                  onClick={() => handleExportConversation(conversation.conversation_id, "txt")}
                  className="rounded-full border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  Export TXT
                </button>
                <button
                  type="button"
                  onClick={() => briefMutation.mutate(conversation.conversation_id)}
                  className="rounded-full bg-cyan-900 px-3 py-2 text-xs font-semibold text-white"
                >
                  Research Brief
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {briefPreview ? (
        <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_14px_40px_rgba(15,23,42,0.06)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.22em] text-cyan-900">Research Brief</p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">{briefPreview.title}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadBrief}
                className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Download Brief
              </button>
              <button
                type="button"
                onClick={() => setBriefPreview(null)}
                className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
          <div className="mt-5 rounded-[1.5rem] bg-slate-50 p-5 text-sm leading-7 text-slate-700">
            <div className="whitespace-pre-wrap">{briefPreview.content}</div>
          </div>
        </section>
      ) : null}

      <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_14px_40px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-cyan-900">Upload</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Add a PDF to your workspace</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Upload a research paper, then ask questions against one file or across all uploaded files.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-glow">
            <FileUp className="h-4 w-4" />
            Upload PDF
            <input type="file" accept="application/pdf" className="hidden" onChange={handleUpload} />
          </label>
        </div>

        <div className="mt-4 min-h-7 text-sm">
          {uploadMutation.isPending ? (
            <span className="inline-flex items-center gap-2 text-slate-600">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Parsing PDF, chunking text, and generating embeddings...
            </span>
          ) : null}
          {uploadMutation.isError ? <span className="text-rose-600">{(uploadMutation.error as Error).message}</span> : null}
          {uploadMutation.isSuccess ? (
            <span className="text-emerald-700">
              Uploaded {uploadMutation.data.filename} with {uploadMutation.data.chunk_count} chunks via {uploadMutation.data.extraction_method}.
            </span>
          ) : null}
        </div>
      </section>

      <section className="mx-auto w-full max-w-4xl rounded-[2rem] border border-slate-200 bg-slate-950 p-6 text-slate-50 shadow-[0_18px_50px_rgba(15,23,42,0.12)]">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-cyan-400/15 p-3 text-cyan-300">
            <MessageSquareText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-amber-300">Ask Questions</p>
            <h2 className="mt-1 text-2xl font-semibold">Chat with your uploaded documents</h2>
          </div>
        </div>

        <div className="mt-5 rounded-[1.5rem] border border-white/10 bg-white/5 p-4 text-sm text-slate-200">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {selectedDocuments.length > 0 ? (
                <p>Searching in: {selectedDocuments.map((document) => document.filename).join(", ")}</p>
              ) : (
                <p>No specific files selected. Questions will search across every uploaded document.</p>
              )}
              {conversationId ? <p className="mt-2 text-xs text-slate-400">Memory is active for this conversation.</p> : null}
              {workspaceId ? (
                <p className="mt-2 text-xs text-slate-400">
                  Workspace: {workspaces.find((item) => item.workspace_id === workspaceId)?.name ?? workspaceId}
                </p>
              ) : null}
              <p className="mt-2 text-xs text-slate-400">Retrieval: hybrid reranking combines semantic meaning with keyword overlap.</p>
            </div>
            <button
              type="button"
              onClick={handleNewConversation}
              className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-200 transition hover:bg-white/10"
            >
              New Chat
            </button>
          </div>
          {conversationId ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleExportConversation(conversationId, "markdown")}
                className="rounded-full bg-amber-300 px-3 py-2 text-xs font-semibold text-slate-950"
              >
                Download Markdown
              </button>
              <button
                type="button"
                onClick={() => handleExportConversation(conversationId, "txt")}
                className="rounded-full border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200"
              >
                Download Text
              </button>
              <button
                type="button"
                onClick={() => briefMutation.mutate(conversationId)}
                className="rounded-full bg-cyan-900 px-3 py-2 text-xs font-semibold text-white"
              >
                Generate Brief
              </button>
              {exportMutation.isError ? (
                <span className="self-center text-xs text-rose-300">
                  {(exportMutation.error as Error).message}
                </span>
              ) : null}
              {briefMutation.isError ? (
                <span className="self-center text-xs text-rose-300">
                  {(briefMutation.error as Error).message}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {modes.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setMode(option.id)}
                className={cn(
                  "rounded-[1.25rem] border px-4 py-4 text-left transition",
                  mode === option.id
                    ? "border-amber-300 bg-amber-300 text-slate-950"
                    : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10",
                )}
              >
                <p className="text-sm font-semibold">{option.label}</p>
                <p className={cn("mt-2 text-xs leading-5", mode === option.id ? "text-slate-800" : "text-slate-400")}>
                  {option.description}
                </p>
              </button>
            ))}
          </div>
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={
              mode === "compare"
                ? "Ask a comparison like: Compare the methodology and results of these papers."
                : mode === "beginner"
                  ? "Ask for a simple explanation like: Explain this paper in beginner-friendly words."
                  : "Ask a question like: What is the main contribution of this paper?"
            }
            className="min-h-36 w-full rounded-[1.5rem] border border-white/10 bg-white/5 px-4 py-4 text-sm text-white outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={handleAsk}
            disabled={chatMutation.isPending}
            className="inline-flex items-center gap-2 rounded-full bg-amber-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-200 disabled:opacity-60"
          >
            {chatMutation.isPending ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Searching
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Ask DocMind
              </>
            )}
          </button>
        </div>

        <div className="mt-8 grid gap-4">
          {turns.length === 0 ? (
            <div className="rounded-[1.5rem] border border-dashed border-white/15 bg-white/5 p-5 text-sm leading-6 text-slate-300">
              Your newest answer will appear at the top, with older questions moving down automatically.
            </div>
          ) : null}

          {turns.map((turn, index) => (
            <div key={`${turn.question}-${index}`} className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5">
              <div className="rounded-[1.5rem] bg-white/6 p-4 text-sm leading-7 text-slate-100">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-200">
                  {turn.mode === "compare" ? "Comparison" : turn.mode === "beginner" ? "Simple Answer" : "Answer"}
                </p>
                <div className="whitespace-pre-wrap">{turn.answer}</div>
              </div>

              <div className="mt-4 rounded-[1.5rem] bg-cyan-400/15 p-4 text-sm leading-7 text-cyan-50">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200">Question</p>
                <div className="whitespace-pre-wrap">{turn.question}</div>
              </div>

              {turn.citations.length > 0 ? (
                <div className="mt-4 rounded-[1.5rem] border border-cyan-400/20 bg-cyan-400/10 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-200">Citations</p>
                  <p className="mt-2 text-xs text-slate-300">
                    Matched {turn.matchedChunks} relevant chunks via {turn.retrievalStrategy}
                  </p>
                  <div className="mt-3 grid gap-3">
                    {turn.citations.map((citation, citationIndex) => (
                      <div key={`${citation.document_id}-${citationIndex}`} className="rounded-2xl bg-slate-950/40 p-4">
                        <p className="text-sm font-semibold text-slate-100">
                          {citation.filename ?? citation.document_id}
                          {citation.page_number ? ` - page ${citation.page_number}` : ""}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          score {citation.final_score ?? "-"} | semantic {citation.semantic_score ?? "-"} | lexical {citation.lexical_score ?? "-"}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-slate-300">{citation.snippet}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_14px_40px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-cyan-900">Documents</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Select sources for retrieval</h2>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600">{documents.length} loaded</span>
        </div>

        <div className="mt-5 space-y-3">
          {documentsQuery.isLoading ? (
            <div className="inline-flex items-center gap-2 text-sm text-slate-600">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Loading document index...
            </div>
          ) : null}
          {!documentsQuery.isLoading && documents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
              No PDFs uploaded yet. Add one above to start using local RAG.
            </div>
          ) : null}
          {documents.map((document) => (
            <DocumentCard
              key={document.document_id}
              document={document}
              selected={selectedDocumentIds.includes(document.document_id)}
              onToggle={() => toggleDocument(document.document_id)}
              onSummarize={(force) => summaryMutation.mutate({ documentId: document.document_id, force })}
              isSummarizing={summaryMutation.isPending && summaryMutation.variables?.documentId === document.document_id}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function DocumentCard({
  document,
  selected,
  onToggle,
  onSummarize,
  isSummarizing,
}: {
  document: DocumentSummary;
  selected: boolean;
  onToggle: () => void;
  onSummarize: (force?: boolean) => void;
  isSummarizing: boolean;
}) {
  return (
    <div
      className={cn(
        "w-full rounded-[1.5rem] border p-4 text-left transition",
        selected ? "border-cyan-500 bg-cyan-50" : "border-slate-200 bg-slate-50 hover:bg-slate-100",
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <button type="button" onClick={onToggle} className="flex-1 text-left">
          <p className="font-semibold text-slate-900">{document.filename}</p>
          <p className="mt-2 text-sm text-slate-600">
            {document.page_count} pages - {document.chunk_count} chunks - {document.status}
          </p>
          <p className="mt-2 text-xs uppercase tracking-[0.16em] text-slate-500">
            {document.ocr_used ? "OCR used" : "Text extracted directly"} - {document.extraction_method}
          </p>
          <p className="mt-2 text-xs uppercase tracking-[0.16em] text-slate-500">
            Summary: {document.summary_status.replaceAll("_", " ")}
          </p>
        </button>
        <div className="flex flex-col items-end gap-2">
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              selected ? "bg-cyan-900 text-white" : "bg-white text-slate-600",
            )}
          >
            {selected ? "Selected" : "Select"}
          </span>
          <button
            type="button"
            onClick={() => onSummarize(Boolean(document.summary))}
            disabled={isSummarizing}
            className="rounded-full bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {isSummarizing ? "Summarizing..." : document.summary ? "Refresh Summary" : "Generate Summary"}
          </button>
        </div>
      </div>

      {document.summary ? (
        <div className="mt-4 rounded-[1.25rem] bg-white/80 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-900">Paper Summary</p>
          <div className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{document.summary}</div>
        </div>
      ) : null}
    </div>
  );
}
