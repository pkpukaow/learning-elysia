import { Elysia } from "elysia";

const app = new Elysia();

app.get("/", () => "Hello Elysia").listen(3000);
app.post("/", ({ body }) => body);

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
);
