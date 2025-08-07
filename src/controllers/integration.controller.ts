import { Hono } from "hono";
import { ReservationService } from "../service/intergration/reservation.service.js";

const integrationRoutes = new Hono().basePath("/integration");

const reservationService = new ReservationService();

integrationRoutes.put("/reservation", async (c) => {
  const data = await c.req.json();
  await reservationService.updateReservation(data);
  return c.json({
    succes: true,
  });
});

export { integrationRoutes };
