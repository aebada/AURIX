import { Router } from "express";
import { z } from "zod";
import { nextId } from "../../data/mock-db.js";
import { getDbClient } from "../../db/client.js";
import { inquiries } from "../../db/schema.js";

export const inquiriesRouter = Router();

const inquirySchema = z
  .object({
    type: z.enum(["investor", "partner", "business", "contact", "waitlist"]).optional(),
    kind: z.enum(["investor", "partner", "business", "contact", "waitlist"]).optional(),
    name: z.string().min(1),
    email: z.string().email(),
    organization: z.string().optional(),
    ticketSize: z.string().optional(),
    message: z.string().optional(),
    role: z.string().optional(),
    vertical: z.string().optional(),
    locale: z.string().optional(),
  })
  .refine((data) => Boolean(data.type || data.kind), {
    message: "Either type or kind must be provided",
    path: ["type"],
  });

inquiriesRouter.post("/", async (req, res, next) => {
  try {
    const data = inquirySchema.parse(req.body);
    const inqType = data.type ?? data.kind ?? "contact";
    const id = nextId("inq");
    const now = new Date();

    const record = {
      id,
      type: inqType,
      name: data.name,
      email: data.email.toLowerCase(),
      organization: data.organization ?? null,
      message: data.message ?? null,
      status: "new",
      createdAt: now,
    };

    try {
      const db = await getDbClient();
      await db.insert(inquiries).values(record);
    } catch {
      // Allow in-memory fallback if needed
    }

    res.status(201).json({
      inquiry: {
        ...record,
        ticketSize: data.ticketSize,
        role: data.role,
        vertical: data.vertical,
      },
    });
  } catch (err) {
    next(err);
  }
});
