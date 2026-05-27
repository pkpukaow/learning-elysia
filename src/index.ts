import { Elysia, t } from "elysia";

type Ticket = {
  id: string;
  name: string;
  capacity: number;
  booked: number;
  bookings: Array<{
    bookingId: string;
    customerName: string;
    bookedAt: string;
  }>;
};

class Mutex {
  private locked = false;
  private waiting: Array<() => void> = [];

  async acquire() {
    if (this.locked) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }

    this.locked = true;

    return () => {
      const next = this.waiting.shift();

      if (next) {
        next();
        return;
      }

      this.locked = false;
    };
  }
}

const tickets = new Map<string, Ticket>([
  [
    "race-day-001",
    {
      id: "race-day-001",
      name: "Race Day Grandstand",
      capacity: 5,
      booked: 0,
      bookings: [],
    },
  ],
]);

const bookingLock = new Mutex();
const port = Number(process.env.PORT ?? 3000);

const app = new Elysia()
  .get("/", () => "Hello Elysia")
  .get("/tickets", () =>
    Array.from(tickets.values()).map(({ bookings, ...ticket }) => ({
      ...ticket,
      remaining: ticket.capacity - ticket.booked,
    })),
  )
  .get("/tickets/:ticketId", ({ params, set }) => {
    const ticket = tickets.get(params.ticketId);

    if (!ticket) {
      set.status = 404;
      return { error: "Ticket not found" };
    }

    return {
      ...ticket,
      remaining: ticket.capacity - ticket.booked,
    };
  })
  .post(
    "/tickets/:ticketId/book",
    async ({ params, body, set }) => {
      const release = await bookingLock.acquire();

      try {
        const ticket = tickets.get(params.ticketId);

        if (!ticket) {
          set.status = 404;
          return { error: "Ticket not found" };
        }

        if (ticket.booked >= ticket.capacity) {
          set.status = 409;
          return { error: "Ticket sold out" };
        }

        await Bun.sleep(25);

        const booking = {
          bookingId: crypto.randomUUID(),
          customerName: body.customerName,
          bookedAt: new Date().toISOString(),
        };

        ticket.booked += 1;
        ticket.bookings.push(booking);

        set.status = 201;

        return {
          ticketId: ticket.id,
          booking,
          remaining: ticket.capacity - ticket.booked,
        };
      } finally {
        release();
      }
    },
    {
      body: t.Object({
        customerName: t.String({ minLength: 1 }),
      }),
    },
  )
  .listen(port);

console.log(
  `Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
);
