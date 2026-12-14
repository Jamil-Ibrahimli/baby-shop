-- CreateTable
CREATE TABLE "AnnouncementItem" (
    "id" TEXT NOT NULL,
    "textRu" TEXT NOT NULL,
    "textAz" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnnouncementItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AnnouncementItem_isActive_sortOrder_idx" ON "AnnouncementItem"("isActive", "sortOrder");
