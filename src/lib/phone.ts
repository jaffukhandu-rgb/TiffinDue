export function normalizePhone(raw: string): string {
  let phone = raw.trim().replace(/[ ()-]/g, "");
  if (/^0?[6-9]\d{9}$/.test(phone)) phone = "+91" + phone.slice(-10);
  if (/^91[6-9]\d{9}$/.test(phone)) phone = "+" + phone;
  const valid = phone.startsWith("+91")
    ? /^\+91[6-9]\d{9}$/.test(phone)
    : /^\+[1-9]\d{7,14}$/.test(phone);
  if (!valid) throw new Error("Provide an Indian mobile number or an international number with +country code.");
  return phone;
}

export const demoPhone = /^DEMO-\d{3}$/;
