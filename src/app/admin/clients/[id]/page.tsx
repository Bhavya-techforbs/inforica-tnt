"use client";

import React, { useEffect, useState, useMemo } from "react";
import { notFound, useParams } from "next/navigation";
import { Client, Project, fetchClientsAction, fetchProjectsAction, updateClientAction } from "@/app/actions";
import {
  UserCircle2,
  Mail,
  Globe2,
  BadgeInfo,
  Briefcase,
  Pencil,
} from "lucide-react";
import ClientModal from "@/components/ClientModal";
import { toast } from "react-hot-toast";

export default function ClientDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const clientId = Number(id);

  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const loadData = () => {
    Promise.all([fetchClientsAction(), fetchProjectsAction()]).then(([c, p]) => {
      setClients(c);
      setProjects(p);
      setIsLoading(false);
    });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveClient = async (clientPayload: Client) => {
    try {
      const saved = await updateClientAction(clientId, clientPayload);
      if (saved && "error" in saved) {
        toast.error(saved.error as string);
        return;
      }
      toast.success("Client updated successfully");
      setIsEditModalOpen(false);
      loadData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to update client");
    }
  };

  const client = useMemo(() => clients.find((c) => c.id === clientId), [clients, clientId]);

  const clientProjects = useMemo(() =>
    projects.filter((p) => p.clientId === clientId),
    [projects, clientId]
  );

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading client details...
      </main>
    );
  }

  if (!client) return notFound();

  return (
    <main className="space-y-6">
      {/* Header */}
      <header className="flex items-center gap-3">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
          <UserCircle2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <span>{client.name}</span>
            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              className="inline-flex items-center justify-center p-1 rounded-lg hover:bg-muted text-muted hover:text-foreground transition-colors cursor-pointer"
              title="Edit Client"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </h1>
          <p className="text-sm text-muted">
            Client profile and projects created for this customer.
          </p>
        </div>
      </header>

      {/* Client details */}
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold text-foreground mb-3">
          Client details
        </h2>
        <dl className="grid gap-3 md:grid-cols-2 text-sm">
          <div className="flex items-center gap-2">
            <BadgeInfo className="h-4 w-4 text-emerald-500" />
            <dt className="text-muted text-xs w-24">Client Name</dt>
            <dd className="text-foreground text-sm font-medium">
              {client.nickname || "-"}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-emerald-500" />
            <dt className="text-muted text-xs w-24">Email</dt>
            <dd className="text-foreground text-sm font-medium">
              <span className="font-mono text-[11px] sm:text-xs">
                {client.email}
              </span>
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-emerald-500" />
            <dt className="text-muted text-xs w-24">Country</dt>
            <dd className="text-foreground text-sm font-medium">
              {client.country}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <BadgeInfo className="h-4 w-4 text-emerald-500" />
            <dt className="text-muted text-xs w-24">Status</dt>
            <dd className="text-foreground text-sm font-medium">
              {client.status}
            </dd>
          </div>
        </dl>
      </section>

      {/* Projects for this client */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-background text-emerald-500">
            <Briefcase className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-semibold text-foreground">
            Projects for this client
          </h2>
          <span className="text-[11px] text-muted">
            ({clientProjects.length})
          </span>
        </div>

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {clientProjects.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted">
              No projects have been created for this client yet.
            </p>
          ) : (
            <table className="min-w-full text-left text-xs sm:text-sm">
              <thead className="bg-background/80 text-muted border-b border-border">
                <tr>
                  <th className="px-4 py-3 font-medium">Project</th>
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Start date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {clientProjects.map((p) => (
                  <tr key={p.id} className="hover:bg-background/60">
                    <td className="px-4 py-3 text-foreground">{p.name}</td>
                    <td className="px-4 py-3 text-muted">{p.code}</td>
                    <td className="px-4 py-3 text-muted">{p.status}</td>
                    <td className="px-4 py-3 text-muted">
                      {p.startDate || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {client && (
        <ClientModal
          open={isEditModalOpen}
          mode="edit"
          client={client}
          onClose={() => setIsEditModalOpen(false)}
          onSave={handleSaveClient}
          nextId={client.id}
        />
      )}
    </main>
  );
}
