-- AlterTable
ALTER TABLE "public"."user"
ADD COLUMN "lemonCustomerId" TEXT;

-- AlterTable
ALTER TABLE "public"."subscriptions"
ADD COLUMN "lemonCustomerId" TEXT,
ADD COLUMN "lemonSubscriptionId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_referenceId_key" ON "public"."subscriptions"("referenceId");
