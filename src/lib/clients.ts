import pool from "./db";
import { Client, ClientStatus } from "@/types";

export type { ClientStatus, Client };

export async function getClients(organizationId?: string | null): Promise<Client[]> {
  const whereClause: any = {};
  if (organizationId) {
    whereClause.organizationId = organizationId;
  }

  const clients = await pool.client.findMany({
    where: whereClause,
    orderBy: {
      id: "asc"
    }
  });

  return clients.map((c) => ({
    id: c.id,
    name: c.name,
    nickname: c.nickname ?? undefined,
    timeliveId: c.timeliveId ?? undefined,
    email: c.email ?? "",
    country: c.country ?? "",
    address: c.address ?? undefined,
    address2: c.address2 ?? undefined,
    city: c.city ?? undefined,
    stateRegion: c.stateRegion ?? undefined,
    zip: c.zip ?? undefined,
    contactNumber: c.contactNumber ?? undefined,
    telephone2: c.telephone2 ?? undefined,
    fax: c.fax ?? undefined,
    website: c.website ?? undefined,
    notes: c.notes ?? undefined,
    defaultRate: c.defaultRate ?? undefined,
    fixedBidMode: c.fixedBidMode,
    status: c.status as ClientStatus,
    organizationId: c.organizationId,
  }));
}

export async function getClientById(id: number): Promise<Client | null> {
  const c = await pool.client.findUnique({
    where: { id },
  });
  if (!c) return null;
  return {
    id: c.id,
    name: c.name,
    nickname: c.nickname ?? undefined,
    timeliveId: c.timeliveId ?? undefined,
    email: c.email ?? "",
    country: c.country ?? "",
    address: c.address ?? undefined,
    address2: c.address2 ?? undefined,
    city: c.city ?? undefined,
    stateRegion: c.stateRegion ?? undefined,
    zip: c.zip ?? undefined,
    contactNumber: c.contactNumber ?? undefined,
    telephone2: c.telephone2 ?? undefined,
    fax: c.fax ?? undefined,
    website: c.website ?? undefined,
    notes: c.notes ?? undefined,
    defaultRate: c.defaultRate ?? undefined,
    fixedBidMode: c.fixedBidMode,
    status: c.status as ClientStatus,
    organizationId: c.organizationId,
  };
}

export async function createClient(data: Omit<Client, "id">): Promise<Client> {
  try {
    const client = await pool.client.create({
      data: {
        name: data.name,
        nickname: data.nickname || null,
        timeliveId: data.timeliveId || null,
        email: data.email || null,
        country: data.country || null,
        address: data.address || null,
        address2: data.address2 || null,
        city: data.city || null,
        stateRegion: data.stateRegion || null,
        zip: data.zip || null,
        contactNumber: data.contactNumber || null,
        telephone2: data.telephone2 || null,
        fax: data.fax || null,
        website: data.website || null,
        notes: data.notes || null,
        defaultRate: data.defaultRate || null,
        fixedBidMode: data.fixedBidMode ?? false,
        status: data.status || "Active",
        organizationId: data.organizationId || null,
      },
    });
    return {
      id: client.id,
      name: client.name,
      nickname: client.nickname ?? undefined,
      timeliveId: client.timeliveId ?? undefined,
      email: client.email ?? "",
      country: client.country ?? "",
      address: client.address ?? undefined,
      address2: client.address2 ?? undefined,
      city: client.city ?? undefined,
      stateRegion: client.stateRegion ?? undefined,
      zip: client.zip ?? undefined,
      contactNumber: client.contactNumber ?? undefined,
      telephone2: client.telephone2 ?? undefined,
      fax: client.fax ?? undefined,
      website: client.website ?? undefined,
      notes: client.notes ?? undefined,
      defaultRate: client.defaultRate ?? undefined,
      fixedBidMode: client.fixedBidMode,
      status: client.status as ClientStatus,
      organizationId: client.organizationId,
    };
  } catch (err: any) {
    throw new Error(`DB Error: ${err.message}`);
  }
}

export async function updateClient(id: number, data: Partial<Client>): Promise<Client> {
  try {
    const client = await pool.client.update({
      where: { id },
      data: {
        name: data.name !== undefined ? data.name : undefined,
        nickname: data.nickname !== undefined ? (data.nickname || null) : undefined,
        timeliveId: data.timeliveId !== undefined ? (data.timeliveId || null) : undefined,
        email: data.email !== undefined ? (data.email || null) : undefined,
        country: data.country !== undefined ? (data.country || null) : undefined,
        address: data.address !== undefined ? (data.address || null) : undefined,
        address2: data.address2 !== undefined ? (data.address2 || null) : undefined,
        city: data.city !== undefined ? (data.city || null) : undefined,
        stateRegion: data.stateRegion !== undefined ? (data.stateRegion || null) : undefined,
        zip: data.zip !== undefined ? (data.zip || null) : undefined,
        contactNumber: data.contactNumber !== undefined ? (data.contactNumber || null) : undefined,
        telephone2: data.telephone2 !== undefined ? (data.telephone2 || null) : undefined,
        fax: data.fax !== undefined ? (data.fax || null) : undefined,
        website: data.website !== undefined ? (data.website || null) : undefined,
        notes: data.notes !== undefined ? (data.notes || null) : undefined,
        defaultRate: data.defaultRate !== undefined ? (data.defaultRate || null) : undefined,
        fixedBidMode: data.fixedBidMode !== undefined ? data.fixedBidMode : undefined,
        status: data.status !== undefined ? data.status : undefined,
      },
    });
    return {
      id: client.id,
      name: client.name,
      nickname: client.nickname ?? undefined,
      timeliveId: client.timeliveId ?? undefined,
      email: client.email ?? "",
      country: client.country ?? "",
      address: client.address ?? undefined,
      address2: client.address2 ?? undefined,
      city: client.city ?? undefined,
      stateRegion: client.stateRegion ?? undefined,
      zip: client.zip ?? undefined,
      contactNumber: client.contactNumber ?? undefined,
      telephone2: client.telephone2 ?? undefined,
      fax: client.fax ?? undefined,
      website: client.website ?? undefined,
      notes: client.notes ?? undefined,
      defaultRate: client.defaultRate ?? undefined,
      fixedBidMode: client.fixedBidMode,
      status: client.status as ClientStatus,
      organizationId: client.organizationId,
    };
  } catch (err: any) {
    throw new Error(`DB Error: ${err.message}`);
  }
}

export async function deleteClient(id: number): Promise<void> {
  try {
    await pool.client.delete({
      where: { id },
    });
  } catch (err: any) {
    if (err.code === 'P2003' || err.message?.includes('foreign key')) {
      throw new Error(`Cannot delete this client because they are currently assigned to one or more projects. Please delete or reassign those projects first.`);
    }
    throw new Error(`DB Error: ${err.message}`);
  }
}

export async function importClients(
  clients: any[],
  organizationId?: string | null
): Promise<{ count: number; imported: any[] }> {
  let count = 0;
  const imported: any[] = [];

  for (const raw of clients) {
    // ID from various casings
    const rawId = raw.id ?? raw.Id ?? raw["Client Id"] ?? raw["client id"] ?? raw["ClientId"] ?? raw["client_id"];
    const id = rawId && !isNaN(Number(rawId)) ? Number(rawId) : undefined;

    // Name
    const rawName = raw.name ?? raw.Name ?? raw["Client Name"] ?? raw["client name"] ?? raw["ClientName"] ?? raw["client_name"];
    const name = String(rawName || "").trim();

    if (!name) continue;

    // Nickname
    const rawNick = raw.nickname ?? raw.Nickname ?? raw["Client Nick"] ?? raw["client nick"] ?? raw["ClientNick"] ?? raw["client_nick"];
    const nickname = rawNick ? String(rawNick).trim() || null : null;

    // Email
    const rawEmail = raw.email ?? raw.Email ?? raw["Email Address"] ?? raw["email address"] ?? raw["EmailAddress"];
    const email = rawEmail ? String(rawEmail).trim() || null : null;

    // Country
    const rawCountry = raw.country ?? raw.Country;
    const country = rawCountry ? String(rawCountry).trim() || null : null;

    // State / Region
    const rawState = raw.stateRegion ?? raw.State ?? raw.state ?? raw.Region ?? raw.region;
    const stateRegion = rawState ? String(rawState).trim() || null : null;

    // City
    const rawCity = raw.city ?? raw.City;
    const city = rawCity ? String(rawCity).trim() || null : null;

    // Zip
    const rawZip = raw.zip ?? raw.Zip ?? raw["Zip Code"] ?? raw["zip code"] ?? raw["ZipCode"];
    const zip = rawZip ? String(rawZip).trim() || null : null;

    // Address1 & Address2
    const rawAddr1 = raw.address ?? raw.Address ?? raw.Address1 ?? raw["Address 1"] ?? raw.address1;
    const address = rawAddr1 ? String(rawAddr1).trim() || null : null;

    const rawAddr2 = raw.address2 ?? raw.Address2 ?? raw["Address 2"];
    const address2 = rawAddr2 ? String(rawAddr2).trim() || null : null;

    // Telephone1 / Contact Number
    const rawPhone1 = raw.contactNumber ?? raw.Telephone1 ?? raw.telephone1 ?? raw.Phone ?? raw.phone;
    const contactNumber = rawPhone1 ? String(rawPhone1).trim() || null : null;

    // Telephone2
    const rawPhone2 = raw.telephone2 ?? raw.Telephone2 ?? raw["Telephone 2"];
    const telephone2 = rawPhone2 ? String(rawPhone2).trim() || null : null;

    // Fax
    const rawFax = raw.fax ?? raw.Fax;
    const fax = rawFax ? String(rawFax).trim() || null : null;

    // Website
    const rawWeb = raw.website ?? raw.Website;
    const website = rawWeb ? String(rawWeb).trim() || null : null;

    // Notes
    const rawNotes = raw.notes ?? raw.Notes;
    const notes = rawNotes ? String(rawNotes).trim() || null : null;

    const clientData = {
      name,
      nickname,
      timeliveId: id,
      email,
      country,
      address,
      address2,
      city,
      stateRegion,
      zip,
      contactNumber,
      telephone2,
      fax,
      website,
      notes,
      status: "Active",
      organizationId: organizationId || null,
    };

    if (id !== undefined) {
      const record = await pool.client.upsert({
        where: { id },
        update: clientData,
        create: {
          id,
          ...clientData,
        },
      });
      imported.push(record);
      count++;
    } else {
      const existing = await pool.client.findFirst({
        where: { name, organizationId: organizationId || null },
      });
      if (existing) {
        const record = await pool.client.update({
          where: { id: existing.id },
          data: clientData,
        });
        imported.push(record);
      } else {
        const record = await pool.client.create({
          data: clientData,
        });
        imported.push(record);
      }
      count++;
    }
  }

  return { count, imported };
}
