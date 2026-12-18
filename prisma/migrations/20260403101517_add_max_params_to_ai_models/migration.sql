-- AlterTable
ALTER TABLE "AiModels" ADD COLUMN     "maxFrequencyPenalty" DOUBLE PRECISION NOT NULL DEFAULT 2.0,
ADD COLUMN     "maxMinP" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
ADD COLUMN     "maxPresencePenalty" DOUBLE PRECISION NOT NULL DEFAULT 2.0,
ADD COLUMN     "maxRepetitionPenalty" DOUBLE PRECISION NOT NULL DEFAULT 2.0,
ADD COLUMN     "maxTemperature" DOUBLE PRECISION NOT NULL DEFAULT 2.0,
ADD COLUMN     "maxTokens" INTEGER NOT NULL DEFAULT 8192,
ADD COLUMN     "maxTopA" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
ADD COLUMN     "maxTopK" INTEGER NOT NULL DEFAULT 64,
ADD COLUMN     "maxTopP" DOUBLE PRECISION NOT NULL DEFAULT 1.0;

-- Seed correct max values for existing models
-- Gemma 3 (google/gemma-3-27b-it): 96k context, topK=64, standard penalties
UPDATE "AiModels"
SET
  "maxTokens"            = 96000,
  "maxTemperature"       = 2.0,
  "maxTopP"              = 1.0,
  "maxTopK"              = 64,
  "maxFrequencyPenalty"  = 2.0,
  "maxPresencePenalty"   = 2.0,
  "maxRepetitionPenalty" = 2.0,
  "maxMinP"              = 1.0,
  "maxTopA"              = 1.0
WHERE "modelCode" = 'google/gemma-3-27b-it';

-- GPT-4o (openai/gpt-4o): 128k context, topK/minP/topA not supported (0)
UPDATE "AiModels"
SET
  "maxTokens"            = 128000,
  "maxTemperature"       = 2.0,
  "maxTopP"              = 1.0,
  "maxTopK"              = 0,
  "maxFrequencyPenalty"  = 2.0,
  "maxPresencePenalty"   = 2.0,
  "maxRepetitionPenalty" = 2.0,
  "maxMinP"              = 0.0,
  "maxTopA"              = 0.0
WHERE "modelCode" = 'openai/gpt-4o';
