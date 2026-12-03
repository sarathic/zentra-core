import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { INGEST_QUEUE_NAME, processIngestJob } from "./processors/ingest.processor.js";

function startWorker(): void {
  const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

  const worker = new Worker(
    INGEST_QUEUE_NAME,
    async (job) => {
      return processIngestJob(job.data);
    },
    { connection, concurrency: 4 },
  );

  worker.on("completed", (job) => {
    console.log(`Completed ingestion job ${job.id}`);
  });

  worker.on("failed", (job, err) => {
    console.error(`Failed ingestion job ${job?.id}:`, err.message);
  });

  console.log(`ZENTRA worker listening on queue ${INGEST_QUEUE_NAME}`);
}

startWorker();
