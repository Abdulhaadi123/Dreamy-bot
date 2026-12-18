-- CreateTable
CREATE TABLE "AiConfigRevision" (
    "id" TEXT NOT NULL,
    "configId" TEXT NOT NULL,
    "changedBy" TEXT NOT NULL,
    "changesSummary" TEXT,
    "promptTitle" TEXT,
    "model" TEXT,
    "systemPrompt" TEXT,
    "maxTokens" INTEGER,
    "temperature" DOUBLE PRECISION,
    "topP" DOUBLE PRECISION,
    "topK" INTEGER,
    "frequencyPenalty" DOUBLE PRECISION,
    "presencePenalty" DOUBLE PRECISION,
    "repetitionPenalty" DOUBLE PRECISION,
    "minP" DOUBLE PRECISION,
    "topA" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiConfigRevision_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "AiConfigRevision" ADD CONSTRAINT "AiConfigRevision_configId_fkey" FOREIGN KEY ("configId") REFERENCES "AiConfiguration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
