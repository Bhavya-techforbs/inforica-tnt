"use client";

import React, { useEffect, useState, FormEvent } from "react";
import { X } from "lucide-react";

type Mode = "add" | "edit";

type CoordinatorFormData = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  code: string;
  department: string;
  shift: string;
  location: string;
  clientId: string;
};

const initialFormData: CoordinatorFormData = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  code: "",
  department: "",
  shift: "",
  location: "",
  clientId: "",
};

type Props = {
  open: boolean;
  mode: Mode;
  onClose: () => void;
  onSave: (data: CoordinatorFormData) => void;
  nextCode?: string;
  coordinator?: any;
  clients?: any[];
  showClientField?: boolean;
};

export default function CoordinatorModal({
  open,
  mode,
  onClose,
  onSave,
  nextCode = "",
  coordinator = null,
  clients = [],
  showClientField = false,
}: Props) {
  const isEdit = mode === "edit";
  const [formData, setFormData] = useState<CoordinatorFormData>(initialFormData);

  useEffect(() => {
    if (!open) return;

    if (isEdit && coordinator) {
      setFormData({
        firstName: coordinator.firstName || "",
        lastName: coordinator.lastName || "",
        email: coordinator.email || "",
        phone: coordinator.phone || "",
        code: coordinator.code || "",
        department: coordinator.department || "",
        shift: coordinator.shift || "",
        location: coordinator.location || "",
        clientId: coordinator.clientId ? String(coordinator.clientId) : "",
      });
    } else {
      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        code: nextCode || "",
        department: "",
        shift: "day",
        location: "",
        clientId: "",
      });
    }
  }, [open, isEdit, coordinator, nextCode]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-2xl bg-card border border-border shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {isEdit ? "Edit Coordinator" : "Add Coordinator"}
          </h2>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full border border-border flex items-center justify-center text-muted hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">First Name</label>
              <input
                type="text"
                required
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Last Name</label>
              <input
                type="text"
                required
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Email</label>
            <input
              type="email"
              required
              value={formData.email}
              disabled={isEdit}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:opacity-50"
            />
          </div>

          {showClientField && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Company Association</label>
              <select
                value={formData.clientId}
                onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
              >
                <option value="">No Company (Unassociated)</option>
                {clients && clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Code (ID)</label>
              <input
                type="text"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="e.g. COORD01"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Phone</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Dept</label>
              <input
                type="text"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                placeholder="Ops"
                className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Shift</label>
              <input
                type="text"
                value={formData.shift}
                onChange={(e) => setFormData({ ...formData, shift: e.target.value })}
                placeholder="Day"
                className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Location</label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="NY"
                className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs outline-none focus:border-emerald-500"
              />
            </div>
          </div> */}

          <div className="flex justify-end gap-2 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
