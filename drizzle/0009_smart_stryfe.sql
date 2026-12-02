-- Cambios del 2026-11-27 (escrito a mano: drizzle-kit 0.31 falla al renombrar una tabla que además cambia).
-- Requiere las tablas vacías (TRUNCATE antes de migrar).

-- ---------- Servicios → Contratos ----------
ALTER TYPE "public"."service_status" RENAME TO "contract_status";--> statement-breakpoint
ALTER TABLE "services" RENAME TO "contracts";--> statement-breakpoint
ALTER SEQUENCE "public"."services_id_seq" RENAME TO "contracts_id_seq";--> statement-breakpoint
ALTER TABLE "contracts" RENAME CONSTRAINT "services_pkey" TO "contracts_pkey";--> statement-breakpoint
ALTER TABLE "contracts" RENAME COLUMN "agreed_price" TO "price";--> statement-breakpoint
ALTER TABLE "contracts" RENAME CONSTRAINT "services_customer_id_customers_id_fk" TO "contracts_customer_id_customers_id_fk";--> statement-breakpoint
ALTER TABLE "contracts" RENAME CONSTRAINT "services_plan_id_plans_id_fk" TO "contracts_plan_id_plans_id_fk";--> statement-breakpoint
ALTER TABLE "contracts" RENAME CONSTRAINT "services_address_id_addresses_id_fk" TO "contracts_address_id_addresses_id_fk";--> statement-breakpoint
ALTER TABLE "contracts" RENAME CONSTRAINT "services_site_id_sites_id_fk" TO "contracts_site_id_sites_id_fk";--> statement-breakpoint
ALTER INDEX "services_customer_id_idx" RENAME TO "contracts_customer_id_idx";--> statement-breakpoint
ALTER INDEX "services_site_id_idx" RENAME TO "contracts_site_id_idx";--> statement-breakpoint
ALTER INDEX "services_ip_unique" RENAME TO "contracts_ip_unique";--> statement-breakpoint

-- ---------- Equipos ----------
ALTER TABLE "devices" RENAME COLUMN "service_id" TO "contract_id";--> statement-breakpoint
ALTER TABLE "devices" RENAME CONSTRAINT "devices_service_id_services_id_fk" TO "devices_contract_id_contracts_id_fk";--> statement-breakpoint
ALTER INDEX "devices_service_id_idx" RENAME TO "devices_contract_id_idx";--> statement-breakpoint
ALTER TABLE "devices" DROP CONSTRAINT "devices_installed_check";--> statement-breakpoint
ALTER TYPE "public"."device_status" RENAME VALUE 'damaged' TO 'retired';--> statement-breakpoint
ALTER TABLE "devices" DROP COLUMN "code";--> statement-breakpoint
ALTER TABLE "devices" ALTER COLUMN "mac" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "devices" ALTER COLUMN "serial_number" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_serial_number_unique" UNIQUE("serial_number");--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_installed_check" CHECK (("devices"."status" = 'installed') = ("devices"."contract_id" IS NOT NULL OR "devices"."site_id" IS NOT NULL));--> statement-breakpoint

-- ---------- Tickets ----------
ALTER TABLE "tickets" RENAME COLUMN "service_id" TO "contract_id";--> statement-breakpoint
ALTER TABLE "tickets" RENAME CONSTRAINT "tickets_service_id_services_id_fk" TO "tickets_contract_id_contracts_id_fk";--> statement-breakpoint
ALTER INDEX "tickets_service_id_idx" RENAME TO "tickets_contract_id_idx";--> statement-breakpoint

-- ---------- Clientes ----------
CREATE TYPE "public"."customer_type" AS ENUM('individual', 'company');--> statement-breakpoint
CREATE TYPE "public"."id_type" AS ENUM('dni', 'passport', 'rtn');--> statement-breakpoint
ALTER TABLE "customers" RENAME COLUMN "dni" TO "id_number";--> statement-breakpoint
ALTER TABLE "customers" DROP CONSTRAINT "customers_dni_unique";--> statement-breakpoint
ALTER TABLE "customers" ALTER COLUMN "id_number" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ALTER COLUMN "last_name" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "customer_type" "customer_type" DEFAULT 'individual' NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "id_type" "id_type" NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_id_type_id_number_unique" UNIQUE("id_type","id_number");--> statement-breakpoint

-- ---------- Nodos ----------
ALTER TABLE "sites" ADD COLUMN "sector" varchar(100);--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "neighborhood" varchar(150);
