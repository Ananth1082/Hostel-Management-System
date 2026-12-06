-- CreateTable
CREATE TABLE "fee_accounts" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "academicYear" VARCHAR(16) NOT NULL,
    "totalFee" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_instalments" (
    "id" SERIAL NOT NULL,
    "accountId" INTEGER NOT NULL,
    "sequence" INTEGER NOT NULL,
    "dueDate" DATE NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "paidOn" DATE,
    "receipt" VARCHAR(20),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_instalments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fee_accounts_userId_academicYear_key" ON "fee_accounts"("userId", "academicYear");

-- CreateIndex
CREATE UNIQUE INDEX "fee_instalments_receipt_key" ON "fee_instalments"("receipt");

-- CreateIndex
CREATE INDEX "fee_instalments_dueDate_idx" ON "fee_instalments"("dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "fee_instalments_accountId_sequence_key" ON "fee_instalments"("accountId", "sequence");

-- AddForeignKey
ALTER TABLE "fee_accounts" ADD CONSTRAINT "fee_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_instalments" ADD CONSTRAINT "fee_instalments_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "fee_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

