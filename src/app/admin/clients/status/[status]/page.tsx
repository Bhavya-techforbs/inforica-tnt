"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Client } from "@/lib/clients";
import {
  fetchClientsAction,
  updateClientAction,
  deleteClientAction,
} from "@/app/actions";
import ClientModal from "@/components/ClientModal";
import ActionMenu from "@/components/ActionMenu";
import { ArrowLeft, Eye, Pencil, Trash2, FileDown, ChevronUp, ChevronDown } from "lucide-react";
import { SkeletonTableBody } from "@/components/Skeleton";
import { toast } from "react-hot-toast";

// ── maps ─────────────────────────────────────────────────────────────────────
const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
};

const STATUS_BADGE_CLS: Record<string, string> = {
  Active: "bg-emerald-500/10 text-emerald-500 border-emerald-500/40",
  Inactive: "bg-muted text-muted-foreground border-border",
};

// CSV export function
function exportClientsCSV(clients: Client[], slug: string) {
  const header = ["Company Name", "Client Name", "Email", "Country", "City", "Contact Number", "Default Rate"];
  const rows = clients.map((c) => [
    c.name,
    c.nickname || "",
    c.email || "",
    c.country || "",
    c.city || "",
    c.contactNumber || "",
    c.defaultRate || "",
  ]);
  const csv = [header, ...rows]
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
    download: `clients-status-${slug}.csv`,
  });
  a.click();
}

export default function ClientsByStatusPage() {
  const params = useParams();
  const router = useRouter();
  const slug = (params?.status as string) ?? "";
  const statusValue = STATUS_LABELS[slug] ?? slug;

  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const actionButtonRefs = useRef<{ [key: number]: HTMLButtonElement | null }>({});

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: keyof Client | "name"; direction: "asc" | "desc" }>({ key: "name", direction: "asc" });

  useEffect(() => {
    fetchClientsAction().then((data) => {
      setClients(data);
      setIsLoading(false);
    });
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (openMenuId === null) return;
      const btn = actionButtonRefs.current[openMenuId];
      if (btn && !btn.contains(e.target as Node)) setOpenMenuId(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openMenuId]);

  const filteredClients = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return clients.filter((c) => {
      if (c.status !== statusValue) return false;
      return (
        !term ||
        c.name.toLowerCase().includes(term) ||
        (c.nickname && c.nickname.toLowerCase().includes(term)) ||
        (c.email && c.email.toLowerCase().includes(term)) ||
        (c.country && c.country.toLowerCase().includes(term))
      );
    });
  }, [clients, statusValue, searchTerm]);

  // Sorting
  const sortedClients = useMemo(() => {
    const items = [...filteredClients];
    if (sortConfig.key) {
      items.sort((a, b) => {
        let aVal = (a as any)[sortConfig.key] || "";
        let bVal = (b as any)[sortConfig.key] || "";
        if (typeof aVal === "string") aVal = aVal.toLowerCase();
        if (typeof bVal === "string") bVal = bVal.toLowerCase();
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }
    return items;
  }, [filteredClients, sortConfig]);

  const handleSort = (key: keyof Client | "name") => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const SortIcon = ({ column }: { column: keyof Client | "name" }) => {
    if (sortConfig.key !== column) return null;
    return sortConfig.direction === "asc" ? (
      <ChevronUp className="h-3 w-3" />
    ) : (
      <ChevronDown className="h-3 w-3" />
    );
  };

  const handleRowClick = (id: number) => {
    router.push(`/admin/clients/${id}`);
  };

  const toggleMenu = (id: number) => {
    setOpenMenuId((prev) => (prev === id ? null : id));
  };

  const handleView = (client: Client) => {
    router.push(`/admin/clients/${client.id}`);
    setOpenMenuId(null);
  };

  const handleEdit = (client: Client) => {
    setSelectedClient(client);
    setModalMode("edit");
    setIsModalOpen(true);
    setOpenMenuId(null);
  };

  const handleRemove = async (id: number) => {
    if (!confirm("Are you sure you want to remove this client?")) return;
    try {
      const res: any = await deleteClientAction(id);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      setClients((prev) => prev.filter((c) => c.id !== id));
      setOpenMenuId(null);
      toast.success("Client removed successfully");
    } catch (err: any) {
      console.error("Failed to delete client:", err);
      toast.error(err.message || "Failed to delete client. Please try again.");
    }
  };

  const handleSaveClient = async (data: Client) => {
    try {
      const { id } = data;
      const updated: any = await updateClientAction(id, data);
      if (updated.error) {
        toast.error(updated.error);
        return;
      }
      setClients((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setIsModalOpen(false);
      setSelectedClient(null);
      toast.success("Client updated successfully");
    } catch (err: any) {
      console.error("Failed to save client:", err);
      toast.error(err.message || "Failed to save client. Please try again.");
    }
  };

  const badgeCls = STATUS_BADGE_CLS[statusValue] ?? "bg-slate-500/10 text-slate-500 border-slate-500/20";
  const nextId = clients.length === 0 ? 1 : Math.max(...clients.map((c) => c.id)) + 1;

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6 md:p-8 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/clients"
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Clients
          </Link>
          <span className="text-muted">/</span>
          <h1 className="text-xl font-bold text-foreground">
            Status:{" "}
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ml-1 ${badgeCls}`}>
              {statusValue}
            </span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">
            {isLoading ? "—" : filteredClients.length} client{filteredClients.length !== 1 ? "s" : ""}
          </span>
          <button
            onClick={() => exportClientsCSV(filteredClients, slug)}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Container */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="font-medium text-foreground">
              {filteredClients.length}
            </span>
            <span>clients</span>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search by company name, client name, email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:w-64 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("name")}
                >
                  <div className="flex items-center gap-1">
                    Company Name <SortIcon column="name" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("nickname")}
                >
                  <div className="flex items-center gap-1">
                    Client Name <SortIcon column="nickname" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("email")}
                >
                  <div className="flex items-center gap-1">
                    Email <SortIcon column="email" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("country")}
                >
                  <div className="flex items-center gap-1">
                    Country <SortIcon column="country" />
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <SkeletonTableBody cols={5} />
              ) : sortedClients.length > 0 ? (
                sortedClients.map((client) => (
                  <tr
                    key={client.id}
                    className="hover:bg-background/60 cursor-pointer"
                    onClick={() => handleRowClick(client.id)}
                  >
                    <td className="px-4 py-3 text-foreground">
                      {client.name}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {client.nickname || "-"}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      <span className="font-mono text-[11px] sm:text-xs">
                        {client.email}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {client.country}
                    </td>
                    <td
                      className="relative px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        ref={(el) => {
                          actionButtonRefs.current[client.id] = el;
                        }}
                        onClick={() => toggleMenu(client.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-card"
                      >
                        ⋮
                      </button>

                      <ActionMenu
                        isOpen={openMenuId === client.id}
                        onClose={() => setOpenMenuId(null)}
                        triggerRef={{ current: actionButtonRefs.current[client.id] ?? null }}
                      >
                        <button
                          onClick={() => handleView(client)}
                          className="block w-full px-3 py-2 text-left hover:bg-background/70"
                        >
                          View details
                        </button>
                        <button
                          onClick={() => handleEdit(client)}
                          className="block w-full px-3 py-2 text-left hover:bg-background/70"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleRemove(client.id)}
                          className="block w-full px-3 py-2 text-left text-red-500 hover:bg-red-500/10"
                        >
                          Remove
                        </button>
                      </ActionMenu>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    No clients found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Client Modal */}
      <ClientModal
        open={isModalOpen}
        mode={modalMode}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedClient(null);
        }}
        onSave={handleSaveClient}
        nextId={nextId}
        client={selectedClient ?? undefined}
      />
    </div>
  );
}
