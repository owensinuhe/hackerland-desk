import ExcelJS from "exceljs";
import type { NextRequest } from "next/server";
import { count, ne } from "drizzle-orm";
import { db } from "@/db";
import { contracts } from "@/db/schema/contracts";
import { formatCoordinates } from "@/lib/coordinates";
import {
  contractStatusLabels,
  customerName,
  customerTypeLabels,
  deviceStatusLabels,
  equipmentTypeLabels,
  formatPhone,
  idTypeLabels,
} from "@/lib/format";
import {
  contractFilters,
  customerFilters,
  deviceFilters,
  EXPORT_LIMIT,
  type ExportModule,
  type QueryParams,
} from "@/lib/search";
import { requireSession } from "@/lib/session";

// Descarga de Excel de las listas: /dashboard/export/customers?q=…&status=…
// Usa los mismos filtros que la lista (lib/search.ts), sin el límite de 25 por página.

type Column = { header: string; key: string; width: number; numFmt?: string };
type Sheet = { title: string; fileName: string; columns: Column[]; rows: Record<string, unknown>[] };

const MONEY = "#,##0.00";
const DAY = "dd/mm/yyyy";

// Columna date ("2026-11-24") → fecha de Excel
const excelDay = (value: string | null) => (value ? new Date(`${value}T00:00:00Z`) : null);

// Dirección en columnas separadas
type Place = {
  sector: string | null;
  neighborhood: string | null;
  municipality: { name: string; department: { name: string } };
};
const placeColumns: Column[] = [
  { header: "Departamento", key: "department", width: 18 },
  { header: "Municipio", key: "municipality", width: 22 },
  { header: "Sector", key: "sector", width: 20 },
  { header: "Colonia", key: "neighborhood", width: 26 },
];
const placeValues = (place: Place | undefined) => ({
  department: place?.municipality.department.name,
  municipality: place?.municipality.name,
  sector: place?.sector,
  neighborhood: place?.neighborhood,
});

const sheets: Record<ExportModule, (params: QueryParams) => Promise<Sheet>> = {
  async customers(params) {
    const { where } = customerFilters(params);
    const rows = await db.query.customers.findMany({
      where,
      orderBy: (customers, { desc }) => [desc(customers.id)],
      limit: EXPORT_LIMIT,
      with: {
        addresses: {
          limit: 1,
          orderBy: (addresses, { asc }) => [asc(addresses.id)],
          with: { municipality: { with: { department: true } } },
        },
      },
    });
    return {
      title: "Clientes",
      fileName: "clientes",
      columns: [
        { header: "N.º", key: "id", width: 8 },
        { header: "Tipo", key: "type", width: 12 },
        { header: "Nombre", key: "name", width: 34 },
        { header: "Identificación", key: "idType", width: 14 },
        { header: "Número", key: "idNumber", width: 18 },
        { header: "Teléfono", key: "phone", width: 18 },
        { header: "Teléfono 2", key: "phone2", width: 18 },
        { header: "Correo", key: "email", width: 28 },
        ...placeColumns,
      ],
      rows: rows.map((c) => ({
        id: c.id,
        type: customerTypeLabels[c.customerType],
        name: customerName(c),
        idType: idTypeLabels[c.idType],
        idNumber: c.idNumber,
        phone: formatPhone(c.phone),
        phone2: c.phone2 && formatPhone(c.phone2),
        email: c.email,
        ...placeValues(c.addresses[0]),
      })),
    };
  },

  async contracts(params) {
    const { where } = contractFilters(params);
    const rows = await db.query.contracts.findMany({
      where,
      orderBy: (contracts, { desc }) => [desc(contracts.id)],
      limit: EXPORT_LIMIT,
      with: {
        customer: true,
        plan: true,
        site: true,
        address: { with: { municipality: { with: { department: true } } } },
      },
    });
    return {
      title: "Contratos",
      fileName: "contratos",
      columns: [
        { header: "N.º", key: "id", width: 8 },
        { header: "Cliente", key: "customer", width: 34 },
        { header: "Plan", key: "plan", width: 22 },
        { header: "Precio (L)", key: "price", width: 12, numFmt: MONEY },
        { header: "Estado", key: "status", width: 12 },
        { header: "Nodo", key: "site", width: 22 },
        { header: "IP", key: "ip", width: 16 },
        ...placeColumns,
        { header: "Instalado el", key: "installedAt", width: 14, numFmt: DAY },
      ],
      rows: rows.map((c) => ({
        id: c.id,
        customer: customerName(c.customer),
        plan: c.plan.name,
        price: Number(c.price),
        status: contractStatusLabels[c.status],
        site: c.site?.name,
        ip: c.ip,
        ...placeValues(c.address),
        installedAt: excelDay(c.installedAt),
      })),
    };
  },

  async equipment(params) {
    const { where } = deviceFilters(params);
    const rows = await db.query.devices.findMany({
      where,
      orderBy: (devices, { desc }) => [desc(devices.id)],
      limit: EXPORT_LIMIT,
      with: { model: true, site: true, contract: { with: { customer: true } } },
    });
    return {
      title: "Equipos",
      fileName: "equipos",
      columns: [
        { header: "Tipo", key: "type", width: 8 },
        { header: "Marca", key: "brand", width: 16 },
        { header: "Modelo", key: "model", width: 20 },
        { header: "N.º de serie", key: "serialNumber", width: 22 },
        { header: "MAC", key: "mac", width: 20 },
        { header: "IP", key: "ip", width: 16 },
        { header: "Estado", key: "status", width: 12 },
        { header: "Ubicación", key: "location", width: 40 },
      ],
      rows: rows.map((d) => ({
        type: equipmentTypeLabels[d.model.type],
        brand: d.model.brand,
        model: d.model.model,
        serialNumber: d.serialNumber,
        mac: d.mac,
        ip: d.ip,
        status: deviceStatusLabels[d.status],
        location: d.site
          ? `Nodo ${d.site.name}`
          : d.contract
            ? `Contrato N.º ${d.contract.id} — ${customerName(d.contract.customer)}`
            : null,
      })),
    };
  },

  async network() {
    const [rows, contractCounts] = await Promise.all([
      db.query.sites.findMany({
        orderBy: (sites, { asc }) => [asc(sites.name)],
        limit: EXPORT_LIMIT,
        with: { municipality: { with: { department: true } } },
      }),
      db
        .select({ siteId: contracts.siteId, total: count() })
        .from(contracts)
        .where(ne(contracts.status, "cancelled"))
        .groupBy(contracts.siteId),
    ]);
    const contractsBySite = new Map(contractCounts.map((row) => [row.siteId, row.total]));
    return {
      title: "Nodos",
      fileName: "nodos",
      columns: [
        { header: "Nombre", key: "name", width: 26 },
        ...placeColumns,
        { header: "Coordenadas", key: "coordinates", width: 26 },
        { header: "Contratos vigentes", key: "contracts", width: 12 },
        { header: "Descripción", key: "description", width: 40 },
      ],
      rows: rows.map((s) => ({
        name: s.name,
        ...placeValues(s),
        coordinates: formatCoordinates(s.latitude, s.longitude) || null,
        contracts: contractsBySite.get(s.id) ?? 0,
        description: s.description,
      })),
    };
  },

  async plans() {
    const rows = await db.query.plans.findMany({
      orderBy: (plans, { asc, desc }) => [desc(plans.active), asc(plans.price)],
      limit: EXPORT_LIMIT,
      with: { equipment: true },
    });
    const quantity = (plan: (typeof rows)[number], type: "lan" | "tv") =>
      plan.equipment.find((item) => item.type === type)?.quantity ?? 0;
    return {
      title: "Planes",
      fileName: "planes",
      columns: [
        { header: "Nombre", key: "name", width: 26 },
        { header: "Bajada (Mbps)", key: "download", width: 14 },
        { header: "Subida (Mbps)", key: "upload", width: 14 },
        { header: "Precio (L)", key: "price", width: 12, numFmt: MONEY },
        { header: "Equipos LAN", key: "lan", width: 12 },
        { header: "Cajas de TV", key: "tv", width: 12 },
        { header: "Activo", key: "active", width: 8 },
      ],
      rows: rows.map((p) => ({
        name: p.name,
        download: p.downloadMbps,
        upload: p.uploadMbps,
        price: Number(p.price),
        lan: quantity(p, "lan"),
        tv: quantity(p, "tv"),
        active: p.active ? "Sí" : "No",
      })),
    };
  },
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ module: string }> }) {
  await requireSession();

  const { module } = await params;
  if (!Object.hasOwn(sheets, module)) return new Response("No encontrado", { status: 404 });

  const sheet = await sheets[module as ExportModule](Object.fromEntries(request.nextUrl.searchParams));

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheet.title, { views: [{ state: "frozen", ySplit: 1 }] });
  worksheet.columns = sheet.columns.map(({ header, key, width, numFmt }) => ({
    header,
    key,
    width,
    style: numFmt ? { numFmt } : undefined,
  }));
  worksheet.getRow(1).font = { bold: true };
  worksheet.addRows(sheet.rows);

  // Nombre del archivo con la fecha de hoy en Honduras: clientes-2026-11-27.xlsx
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Tegucigalpa" }).format(new Date());
  const buffer = await workbook.xlsx.writeBuffer();

  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${sheet.fileName}-${today}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
