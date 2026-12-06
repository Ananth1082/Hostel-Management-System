-- CreateEnum
CREATE TYPE "enum_maintenance_requests_category" AS ENUM ('Electrical', 'Plumbing', 'Furniture', 'Cleaning', 'Internet', 'Other');

-- CreateEnum
CREATE TYPE "enum_maintenance_requests_status" AS ENUM ('Open', 'In Progress', 'Resolved', 'Cancelled');

-- CreateTable
CREATE TABLE "maintenance_requests" (
    "id" SERIAL NOT NULL,
    "reference" VARCHAR(20) NOT NULL,
    "userId" TEXT NOT NULL,
    "roomId" INTEGER,
    "category" "enum_maintenance_requests_category" NOT NULL,
    "description" TEXT NOT NULL,
    "status" "enum_maintenance_requests_status" NOT NULL DEFAULT 'Open',
    "resolvedAt" TIMESTAMP(3),
    "resolvedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_requests_reference_key" ON "maintenance_requests"("reference");

-- CreateIndex
CREATE INDEX "maintenance_requests_status_idx" ON "maintenance_requests"("status");

-- CreateIndex
CREATE INDEX "maintenance_requests_userId_idx" ON "maintenance_requests"("userId");

-- AddForeignKey
ALTER TABLE "maintenance_requests" ADD CONSTRAINT "maintenance_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_requests" ADD CONSTRAINT "maintenance_requests_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
