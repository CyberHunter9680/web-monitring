import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { connectToDatabase } from "./db/mongoose.js";
import { startMonitoringService } from "./services/monitoringService.js";

const start = async () => {
  await connectToDatabase();
  startMonitoringService();
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`ShieldScope backend listening on http://localhost:${env.port}`);
  });
};

start();
