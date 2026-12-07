"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Client } from "@/lib/clients";
import {
  fetchClientsAction,
  createClientAction,
  updateClientAction,
  deleteClientAction,
  importClientsAction,
} from "@/app/actions";
import { ChevronUp, ChevronDown, Filter, Upload } from "lucide-react";
import ClientModal from "@/components/ClientModal";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import ActionMenu from "@/components/ActionMenu";
import ImportModal from "@/components/ImportModal";
import { toast } from "react-hot-toast";
import { SkeletonTableBody } from "@/components/Skeleton";

function StatusBadge({ status }: { status: Client["status"] }) {
  const isActive = status === "Active";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border ${isActive
        ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/40"
        : "bg-muted text-muted-foreground border-border"
        }`}
    >
      {status}
    </span>
  );
}

export default function AdminClients() {
  const router = useRouter();

  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const actionButtonRefs = useRef<{ [key: number]: HTMLButtonElement | null }>({});

  useEffect(() => {
    fetchClientsAction().then((data) => {
      setClients(data);
      setIsLoading(false);
    });
  }, []);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{
    key: keyof Client | "name";
    direction: "asc" | "desc";
  }>({ key: "name", direction: "asc" });

  // Filter states
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterCountries, setActiveFilterCountries] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const countryFilterRef = useRef<HTMLButtonElement>(null);

  const handleRowClick = (id: number) => {
    router.push(`/admin/clients/${id}`);
  };

  const toggleMenu = (id: number) => {
    setOpenMenuId((prev) => (prev === id ? null : id));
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

  const handleAddClientClick = () => {
    setSelectedClient(null);
    setModalMode("add");
    setIsModalOpen(true);
  };

  const handleSaveClient = async (client: Client) => {
    try {
      if (modalMode === "add") {
        const { id, ...data } = client;
        const created: any = await createClientAction(data);
        if (created.error) {
          toast.error(created.error);
          return;
        }
        setClients((prev) => [...prev, created]);
      } else {
        const { id, ...data } = client;
        const updated: any = await updateClientAction(id, data);
        if (updated.error) {
          toast.error(updated.error);
          return;
        }
        setClients((prev) =>
          prev.map((c) => (c.id === id ? updated : c))
        );
      }
      setIsModalOpen(false);
      setSelectedClient(null);
      toast.success(modalMode === "add" ? "Client added successfully" : "Client updated successfully");
    } catch (err: any) {
      console.error("Failed to save client:", err);
      toast.error(err.message || "Failed to save client. Please try again.");
    }
  };

  const handleSort = (key: keyof Client | "name") => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const SortIcon = ({ column }: { column: string }) => {
    if (sortConfig.key !== column) return null;
    return sortConfig.direction === "asc" ? (
      <ChevronUp className="h-3 w-3" />
    ) : (
      <ChevronDown className="h-3 w-3" />
    );
  };

  const nextId =
    clients.length === 0 ? 1 : Math.max(...clients.map((c) => c.id)) + 1;

  // Dropdown options
  const statusOptions = useMemo(() => [
    { id: "Active", name: "Active" },
    { id: "Inactive", name: "Inactive" },
  ], []);

  const countryOptions = useMemo(() => {
    const countries = new Set(clients.map((c) => c.country).filter(Boolean));
    return Array.from(countries).sort().map((c) => ({ id: c, name: c }));
  }, [clients]);

  const filteredClients = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    let items = clients.filter((client) => {
      const matchesSearch =
        !term ||
        client.name.toLowerCase().includes(term) ||
        (client.nickname ?? "").toLowerCase().includes(term) ||
        client.email.toLowerCase().includes(term) ||
        client.country.toLowerCase().includes(term);

      const matchesStatus = !activeFilterStatuses || activeFilterStatuses.has(client.status);
      const matchesCountry = !activeFilterCountries || activeFilterCountries.has(client.country);

      return matchesSearch && matchesStatus && matchesCountry;
    });

    if (sortConfig.key) {
      items.sort((a, b) => {
        const aVal = (a as any)[sortConfig.key] ?? "";
        const bVal = (b as any)[sortConfig.key] ?? "";
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [clients, searchTerm, sortConfig, activeFilterStatuses, activeFilterCountries]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clients</h1>
          <p className="text-sm text-muted">
            All active and inactive clients managed by the admin.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted/50 transition-all active:scale-95 cursor-pointer shadow-sm"
          >
            <Upload className="h-4 w-4 text-emerald-500" />
            Import
          </button>
          <button
            onClick={handleAddClientClick}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400 active:scale-95 cursor-pointer"
          >
            + Add Client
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
            {searchTerm && (
              <span className="text-[11px] text-muted">
                (filtered from {clients.length})
              </span>
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search by company name, client name, email, country..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:w-56 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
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
                  onClick={() => handleSort("status")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Status <SortIcon column="status" />
                    </div>
                    <button
                      ref={statusFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "status" ? null : "status");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterStatuses !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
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
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Country <SortIcon column="country" />
                    </div>
                    <button
                      ref={countryFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "country" ? null : "country");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterCountries !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {filteredClients.map((client) => (
                <tr
                  key={client.id}
                  className="hover:bg-background/60 cursor-pointer"
                  onClick={() => handleRowClick(client.id)}
                >
                  <td className="px-4 py-3 text-foreground">
                    {client.name}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={client.status} />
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
              ))}

              {(filteredClients.length === 0 && !isLoading) && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    No clients found.
                  </td>
                </tr>
              )}

              {isLoading && <SkeletonTableBody cols={6} />}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Client Modal */}
      <ClientModal
        open={isModalOpen}
        mode={modalMode}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveClient}
        nextId={nextId}
        client={selectedClient ?? undefined}
      />

      {/* Column Filter Dropdowns */}
      <ColumnFilterDropdown
        title="Filter by Status"
        options={statusOptions}
        activeSelection={activeFilterStatuses}
        onApply={(sel) => setActiveFilterStatuses(sel as Set<string> | null)}
        triggerRef={statusFilterRef}
        isOpen={openFilterColumn === "status"}
        onClose={() => setOpenFilterColumn(null)}
      />

      <ColumnFilterDropdown
        title="Filter by Country"
        options={countryOptions}
        activeSelection={activeFilterCountries}
        onApply={(sel) => setActiveFilterCountries(sel as Set<string> | null)}
        triggerRef={countryFilterRef}
        isOpen={openFilterColumn === "country"}
        onClose={() => setOpenFilterColumn(null)}
      />

      {/* Reusable Import Modal */}
      <ImportModal
        open={isImportModalOpen}
        title="Import Clients"
        entityName="Clients"
        description="Upload CSV or Excel (.xlsx/.xls) files. Supports raw Timelive clients reports directly."
        expectedColumns={["Client Id", "Client Name", "Email Address", "Country", "Telephone1"]}
        sampleTemplateData={[
          {
            "Client Id": 97256,
            "Client Nick": "TF",
            "Client Name": "Techforbs",
            "Email Address": "info@techforbs.com",
            "Country": "India",
            "State": "Gujarat",
            "City": "Ahmedabad",
            "Zip Code": "380001",
            "Address1": "E-1219, Ganesh Glory 11",
            "Address2": "",
            "Telephone1": "9876543210",
            "Telephone2": "",
            "Fax": "",
            "Website": "https://techforbs.com/",
            "Notes": "Technology services client"
          }
        ]}
        onClose={() => setIsImportModalOpen(false)}
        onImport={importClientsAction}
        onSuccess={() => {
          fetchClientsAction().then((data) => setClients(data));
        }}
      />
    </div>
  );
}
