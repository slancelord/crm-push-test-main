import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { integrationRoutes } from "./controllers/integration.controller.js";
import { testRoutes } from "./controllers/test.controller.js";

const app = new Hono();

app.route("/", integrationRoutes);
app.route("/", testRoutes);

serve(
  {
    fetch: app.fetch,
    port: 3000,
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`);
  }
);
