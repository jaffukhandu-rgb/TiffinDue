import type { z } from "zod";
import type { customer, meal, order, payment, records, schedule, settings } from "@/lib/models";

export type Customer = z.infer<typeof customer>;
export type Meal = z.infer<typeof meal>;
export type Order = z.infer<typeof order>;
export type Payment = z.infer<typeof payment>;
export type Schedule = z.infer<typeof schedule>;
export type BusinessSettings = z.infer<typeof settings>;
export type Workspace = z.infer<typeof records>;
