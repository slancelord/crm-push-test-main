import { Hono } from "hono";
import { UserService } from "../service/user/user.service.js";

const testRoutes = new Hono().basePath("/test");

const userService = new UserService();

testRoutes.post("/user", async (c) => {
  const data = await c.req.json();
  await userService.createUser(data);

  return c.json({
    succes: true,
  });
});

testRoutes.get("/user", async (c) => {
  const result = await userService.getUsers();

  return c.json(result);
});

export { testRoutes };
