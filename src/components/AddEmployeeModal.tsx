"use client";

import React, { FormEvent, useEffect, useState, useRef } from "react";
import { countries, currencies } from "@/lib/lookups";
import type { Employee as EmployeeSummary } from "@/lib/employees";
import type { Employee as EmployeeProfile, Role } from "@/lib/users";
import {
  UserCircle,
  IdentificationBadge,
  CurrencyDollar,
} from "@phosphor-icons/react";
import DepartmentDropdown from "./DepartmentDropdown";

type Mode = "add" | "edit";

type Props = {
  open: boolean;
  mode: Mode;
  onClose: () => void;
  onSave: (employee: any) => void;
  nextCode: string;
  employee?: EmployeeSummary | null;
};

type TabKey = "basic" | "details" | "billing";

function getTodayISODate(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function AddEmployeeModal({
  open,
  mode,
  onClose,
  onSave,
  nextCode,
  employee,
}: Props) {
  const isEdit = mode === "edit";

  const [activeTab, setActiveTab] = useState<TabKey>("basic");

  const dropdownRef = useRef<HTMLDivElement>(null);
  const [isRolesOpen, setIsRolesOpen] = useState(false);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsRolesOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Basic
  const [email, setEmail] = useState("");
  const [code, setCode] = useState(nextCode); // internal only
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>(["employee"]);
  const [department, setDepartment] = useState("Default Department");
  const [departmentId, setDepartmentId] = useState<number | undefined>();
  const [location, setLocation] = useState("Office");
  const [shift, setShift] = useState<"day" | "evening" | "night">("day");

  // Details
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateRegion, setStateRegion] = useState("");
  const [country, setCountry] = useState("India");
  const [zip, setZip] = useState("");
  const [phone, setPhone] = useState("");
  const [hireDate, setHireDate] = useState("");
  const [terminationDate, setTerminationDate] = useState("");
  const [dob, setDob] = useState("");

  // Billing
  const [workType, setWorkType] = useState<"standard" | "overtime">("standard");
  const [billingType, setBillingType] = useState<"hourly" | "monthly">(
    "hourly"
  );
  const [employeeRate, setEmployeeRate] = useState("");
  const [employeeCurrency, setEmployeeCurrency] = useState(
    "INR - Indian Rupee"
  );
  const [billingRateType, setBillingRateType] = useState<"fixed" | "hourly">(
    "fixed"
  );
  const [billingCurrency, setBillingCurrency] = useState(
    "INR - Indian Rupee"
  );
  const [billingStart, setBillingStart] = useState("");
  const [billingEnd, setBillingEnd] = useState("");

  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    if (isEdit && employee) {
      setEmail(employee.email);
      setCode(employee.code);
      setFirstName(employee.firstName);
      setMiddleName(employee.middleName || "");
      setLastName(employee.lastName);
      setSelectedRoles(employee.role ? employee.role.split(",") : ["employee"]);
      setDepartment(employee.department || "Default Department");
      setDepartmentId(employee.departmentId || undefined);
      setLocation(employee.location || "Office");
      setShift((employee.shift as any) || "day");
      setAddress(employee.address || "");
      setCity(employee.city || "");
      setStateRegion(employee.stateRegion || "");
      setCountry(employee.country || "India");
      setZip(employee.zip || "");
      setPhone(employee.phone || "");
      setHireDate(employee.hireDate || "");
      setTerminationDate(employee.terminationDate || "");
      setDob((employee as any).dob || "");
      setWorkType((employee.workType as any) || "standard");
      setBillingType((employee.billingType as any) || "hourly");
      setEmployeeRate(employee.employeeRate || "");
      setEmployeeCurrency(employee.employeeCurrency || "INR - Indian Rupee");
      setBillingRateType((employee.billingRateType as any) || "fixed");
      setBillingCurrency(employee.billingCurrency || "INR - Indian Rupee");
      setBillingStart(employee.billingStart || "");
      setBillingEnd(employee.billingEnd || "");
      setActiveTab("basic");
      setError("");
    } else if (!isEdit) {
      setEmail("");
      setCode(nextCode);
      setFirstName("");
      setMiddleName("");
      setLastName("");
      setPassword("");
      setSelectedRoles(["employee"]);
      setDepartment("Default Department");
      setDepartmentId(undefined);
      setLocation("Office");
      setShift("day"); // default shift
      setAddress("");
      setCity("");
      setStateRegion("");
      setCountry("India");
      setZip("");
      setPhone("");
      setHireDate(getTodayISODate()); // default today
      setTerminationDate("");
      setDob("");
      setWorkType("standard");
      setBillingType("hourly");
      setEmployeeRate("");
      setEmployeeCurrency("INR - Indian Rupee");
      setBillingRateType("fixed");
      setBillingCurrency("INR - Indian Rupee");
      setBillingStart("");
      setBillingEnd("");
      setActiveTab("basic");
      setError("");
    }
  }, [open, isEdit, employee, nextCode]);

  if (!open) return null;

  const fullName = [firstName, middleName, lastName].filter(Boolean).join(" ");

  const validateBasic = () => {
    if (!email || !code || !department) {
      setError("Please fill all required Basic fields (*) before continuing.");
      return false;
    }
    if (!isEdit && (!firstName || !lastName)) {
      setError("Please complete all required Basic fields for a new employee.");
      return false;
    }
    return true;
  };

  const validateDetails = () => {
    // all optional now; no blocking validation
    return true;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!validateBasic()) return;
    if (!validateDetails()) return;

    const baseName = fullName || employee?.name || email;

    const fullEmployeeData: any = {
      firstName,
      middleName,
      lastName,
      email,
      role: selectedRoles.join(","),
      department,
      location,
      shift,
      address,
      city,
      stateRegion,
      country,
      zip,
      phone,
      hireDate,
      terminationDate,
      dob,
      workType,
      billingType,
      employeeRate,
      employeeCurrency,
      billingRateType,
      billingCurrency,
      billingStart,
      billingEnd,
      code,
      departmentId,
    };

    onSave(fullEmployeeData);
    onClose();
  };

  const resetAndClose = () => {
    setError("");
    onClose();
  };

  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    {
      key: "basic",
      label: "Basic",
      icon: <UserCircle className="w-4 h-4" />,
    },
    {
      key: "details",
      label: "Details",
      icon: <IdentificationBadge className="w-4 h-4" />,
    },
    {
      key: "billing",
      label: "Billing",
      icon: <CurrencyDollar className="w-4 h-4" />,
    },
  ];

  const goNext = () => {
    if (activeTab === "basic") {
      if (!validateBasic()) return;
      setError("");
      setActiveTab("details");
    } else if (activeTab === "details") {
      if (!validateDetails()) return;
      setError("");
      setActiveTab("billing");
    }
  };

  const goBack = () => {
    if (activeTab === "details") setActiveTab("basic");
    else if (activeTab === "billing") setActiveTab("details");
  };

  const isFirstStep = activeTab === "basic";
  const isLastStep = activeTab === "billing";

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
      <div className="relative w-full max-w-4xl rounded-2xl bg-card text-foreground shadow-2xl border border-border max-h-[90vh] overflow-visible flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold">
            {isEdit ? "Edit Employee" : "Add Employee"}
          </h2>
          <button
            onClick={resetAndClose}
            className="h-7 w-7 rounded-full border border-border text-muted hover:bg-muted"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border px-6">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`relative flex items-center gap-2 px-3 py-3 text-sm font-medium ${activeTab === tab.key
                ? "text-emerald-500"
                : "text-muted hover:text-foreground"
                }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {activeTab === tab.key && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 bg-emerald-500" />
              )}
            </button>
          ))}
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
        >
          {activeTab === "basic" && (
            <>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Employee Email<span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  placeholder="email@example.com"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    First Name
                    {!isEdit && <span className="text-red-500">*</span>}
                  </label>
                  <input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                    required={!isEdit}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Middle Name
                  </label>
                  <input
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Last Name
                    {!isEdit && <span className="text-red-500">*</span>}
                  </label>
                  <input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus-border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                    required={!isEdit}
                  />
                </div>


                <div className="space-y-1 relative" ref={dropdownRef}>
                  <label className="text-xs font-medium text-foreground">
                    Roles<span className="text-red-500">*</span>
                  </label>
                  <div
                    onClick={() => setIsRolesOpen(!isRolesOpen)}
                    className="flex items-center justify-between w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none cursor-pointer focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  >
                    <span className="text-foreground capitalize truncate">
                      {selectedRoles.length > 0
                        ? selectedRoles
                            .map((r) => (r === "teamLead" ? "Team Lead" : r))
                            .join(", ")
                        : "Select Roles"}
                    </span>
                    <svg
                      className={`h-4 w-4 text-muted transition-transform duration-200 ${
                        isRolesOpen ? "rotate-180" : ""
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>

                  {isRolesOpen && (
                    <div className="absolute left-0 right-0 z-50 mt-1 w-full rounded-lg border border-border bg-background shadow-lg p-2 space-y-1 max-h-60 overflow-y-auto">
                      {[
                        { value: "employee", label: "Employee" },
                        { value: "teamLead", label: "Team Lead" },
                        { value: "admin", label: "Admin" }
                      ].map((option) => {
                        const isChecked = selectedRoles.includes(option.value);
                        return (
                          <label
                            key={option.value}
                            className="flex items-center space-x-2 rounded-md px-2 py-1.5 text-sm text-foreground hover:bg-muted/50 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                if (isChecked) {
                                  if (selectedRoles.length > 1) {
                                    setSelectedRoles(selectedRoles.filter((r) => r !== option.value));
                                  }
                                } else {
                                  setSelectedRoles([...selectedRoles, option.value]);
                                }
                              }}
                              className="rounded border-border bg-background text-emerald-600 focus:ring-emerald-500/40"
                            />
                            <span>{option.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Department<span className="text-red-500">*</span>
                  </label>
                  <DepartmentDropdown
                    selectedId={departmentId}
                    onSelect={(dept) => {
                      setDepartmentId(dept.id);
                      setDepartment(dept.name);
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Location
                  </label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  >
                    <option value="Office">Office</option>
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Shift
                  </label>
                  <select
                    value={shift}
                    onChange={(e) =>
                      setShift(e.target.value as "day" | "evening" | "night")
                    }
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  >
                    <option value="day">Day Shift</option>
                    <option value="evening">Evening Shift</option>
                    <option value="night">Night Shift</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {activeTab === "details" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Address
                </label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  City
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  State
                </label>
                <input
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Country
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                >
                  {countries.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Zip Code
                </label>
                <input
                  value={zip}
                  onChange={(e) => setZip(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Phone Number
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Hire Date
                </label>
                <input
                  type="date"
                  value={hireDate}
                  onChange={(e) => setHireDate(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Date of Birth (Optional)
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
              </div>

              {isEdit && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Termination Date
                  </label>
                  <input
                    type="date"
                    value={terminationDate}
                    onChange={(e) => setTerminationDate(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === "billing" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Work Type
                </label>
                <select
                  value={workType}
                  onChange={(e) =>
                    setWorkType(e.target.value as "standard" | "overtime")
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                >
                  <option value="standard">Standard</option>
                  <option value="overtime">Overtime</option>
                </select>
                <p className="text-[11px] text-muted">
                  Standard is typical full‑time/part‑time; Overtime is for extra
                  billable hours.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Billing Type
                </label>
                <select
                  value={billingType}
                  onChange={(e) =>
                    setBillingType(e.target.value as "hourly" | "monthly")
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                >
                  <option value="hourly">Hourly</option>
                  <option value="monthly">Monthly</option>
                </select>
                <p className="text-[11px] text-muted">
                  Hourly is calculated per logged hour; Monthly is a fixed rate
                  per month.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Employee Rate
                </label>
                <input
                  type="number"
                  min={0}
                  value={employeeRate}
                  onChange={(e) => setEmployeeRate(e.target.value)}
                  placeholder="e.g. 50"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
                <p className="text-[11px] text-muted">
                  The rate paid to the employee for their work.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Employee Currency
                </label>
                <select
                  value={employeeCurrency}
                  onChange={(e) => setEmployeeCurrency(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                >
                  {currencies.map((curr) => (
                    <option key={curr} value={curr}>
                      {curr}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-muted">
                  Currency for the employee rate.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Billing Rate
                </label>
                <select
                  value={billingRateType}
                  onChange={(e) =>
                    setBillingRateType(e.target.value as "fixed" | "hourly")
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                >
                  <option value="fixed">Fixed</option>
                  <option value="hourly">Hourly</option>
                </select>
                <p className="text-[11px] text-muted">
                  The rate billed to clients for this employee.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Billing Rate Currency
                </label>
                <select
                  value={billingCurrency}
                  onChange={(e) => setBillingCurrency(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                >
                  {currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Billing Rate Start Date
                </label>
                <input
                  type="date"
                  value={billingStart}
                  onChange={(e) => setBillingStart(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Billing Rate End Date
                </label>
                <input
                  type="date"
                  value={billingEnd}
                  onChange={(e) => setBillingEnd(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-red-500 bg-red-500/10 border border-red-500/30 rounded-md px-3 py-2">
              {error}
            </p>
          )}
        </form>

        {/* Footer (step controls) */}
        <div className="flex items-center justify-between border-t border-border px-6 py-3">
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg border border-border bg-background px-4 py-2 text-sm text-foreground hover:bg-muted"
          >
            Cancel
          </button>

          <div className="flex items-center gap-3">
            {!isFirstStep && (
              <button
                type="button"
                onClick={goBack}
                className="rounded-lg border border-border bg-background px-4 py-2 text-sm text-foreground hover:bg-muted"
              >
                Back
              </button>
            )}

            {!isLastStep && (
              <button
                type="button"
                onClick={goNext}
                className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
              >
                Next
              </button>
            )}

            {isLastStep && (
              <button
                type="submit"
                onClick={(e) => {
                  const form =
                    (e.currentTarget.parentElement
                      ?.parentElement?.previousElementSibling as HTMLFormElement) ||
                    null;
                  form?.requestSubmit();
                }}
                className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
              >
                Save
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
