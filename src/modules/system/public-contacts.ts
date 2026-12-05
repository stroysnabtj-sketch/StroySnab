export const publicContacts = {
  phone: "+992 17 808 05 05",
  phoneHref: "tel:+992178080505",
  whatsappHref: "https://wa.me/992178080505",
  officeEmail: "office@stroysnab.tj",
  supportEmail: "support@stroysnab.tj",
  address: "Душанбе, район Шохмансур, ул. Айни, дом 51, кв. 186",
} as const;

export function whatsappInquiryHref(text?: string): string {
  const trimmed = text?.trim();
  return trimmed
    ? `${publicContacts.whatsappHref}?text=${encodeURIComponent(trimmed)}`
    : publicContacts.whatsappHref;
}
