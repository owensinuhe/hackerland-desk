CREATE TYPE "public"."device_status" AS ENUM('in_stock', 'installed', 'damaged');--> statement-breakpoint
CREATE TABLE "devices" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "devices_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"model_id" integer NOT NULL,
	"code" varchar(50) NOT NULL,
	"mac" "macaddr" NOT NULL,
	"serial_number" varchar(100),
	"ip" "inet",
	"status" "device_status" DEFAULT 'in_stock' NOT NULL,
	"service_id" integer,
	"site_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "devices_code_unique" UNIQUE("code"),
	CONSTRAINT "devices_mac_unique" UNIQUE("mac"),
	CONSTRAINT "devices_location_check" CHECK (NOT ("devices"."service_id" IS NOT NULL AND "devices"."site_id" IS NOT NULL)),
	CONSTRAINT "devices_installed_check" CHECK ("devices"."status" <> 'installed' OR "devices"."service_id" IS NOT NULL OR "devices"."site_id" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "device_id" integer;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_model_id_equipment_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."equipment_models"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "devices_service_id_idx" ON "devices" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "devices_site_id_idx" ON "devices" USING btree ("site_id");--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE set null ON UPDATE no action;