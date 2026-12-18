import type { Customer, Workspace } from "@/types";
import { customerBalance, orderTotal } from "./billing";
import { demoPhone, normalizePhone } from "./phone";

function rupees(paise: number) {
  const digits = paise.toString().padStart(3, "0");
  return `₹${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

export function clickToChat(customer: Customer, message: string) {
  if (customer.id.startsWith("demo-") || demoPhone.test(customer.phone)) return null;
  const phone = normalizePhone(customer.phone).slice(1);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function preview(workspace: Workspace, customerId: string, body: string) {
  const customer = workspace.customers.find((c) => c.id === customerId);
  if (!customer) throw new Error("Unknown customer");
  const message = `Hello ${customer.name}, ${body}\nThank you, ${workspace.settings.businessName}`;
  return { message, url: clickToChat(customer, message) };
}

export function paymentReminder(workspace: Workspace, customerId: string) {
  const balance = customerBalance(workspace, customerId);
  if (balance <= 0) throw new Error("No outstanding balance");
  return preview(workspace, customerId, `your outstanding tiffin balance is ${rupees(balance)}. Please arrange payment.`);
}

export function orderConfirmation(workspace: Workspace, orderId: string) {
  const order = workspace.orders.find((o) => o.id === orderId);
  if (!order || order.status === "cancelled") throw new Error("No confirmable order");
  return preview(workspace, order.customerId,
    `your ${order.meal} order for ${order.date} is confirmed. Quantity ${order.quantity}, total ${rupees(orderTotal(order))}.`);
}
