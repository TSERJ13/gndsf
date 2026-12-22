-- Apple Wallet devices that added an athlete's pass (live pass updates).
CREATE TABLE IF NOT EXISTS "WalletDevice" (
  "id" TEXT NOT NULL,
  "deviceId" TEXT NOT NULL,
  "pushToken" TEXT NOT NULL,
  "serial" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WalletDevice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "WalletDevice_deviceId_serial_key" ON "WalletDevice" ("deviceId", "serial");
CREATE INDEX IF NOT EXISTS "WalletDevice_serial_idx" ON "WalletDevice" ("serial");
ALTER TABLE "WalletDevice" ENABLE ROW LEVEL SECURITY;
