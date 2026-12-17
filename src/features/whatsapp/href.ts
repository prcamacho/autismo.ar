import { getProvinceName } from "../../lib/geography";

export function whatsappHref(province?: string) {
  return getProvinceName(province)
    ? `/whatsapp?province=${province}#${province}`
    : "/whatsapp";
}
