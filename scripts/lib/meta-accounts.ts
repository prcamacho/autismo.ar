// Public identifiers from the Meta app's tester table and the Page in Business Suite.
// Never select a destination by a partial username match or a position in a list.
export const destinations = {
  instagram: { id: "17841479903336777", name: "_autismo.ar" },
  facebook: { id: "1434935156373665", name: "Autismo.ar" },
} as const;

export type Network = keyof typeof destinations;

export async function verifyAccount(
  network: Network,
  token: string,
  request: typeof fetch = fetch,
) {
  if (!/^[A-Za-z0-9_.~+/=-]{20,4096}$/.test(token)) {
    throw new Error(`Falta una credencial válida de ${network}.`);
  }
  const expected = destinations[network];
  // The general list of pages can be empty even with a valid grant.
  // Check Instagram directly. Facebook must answer as the Page itself.
  const instagram = network === "instagram";
  const path = instagram
    ? expected.id + "?fields=id,username"
    : "me?fields=id,name,category,can_post,instagram_business_account{id,username}";
  async function read(resource: string) {
    const response = await request(
      "https://graph.facebook.com/v27.0/" + resource,
      {
        method: "GET",
        headers: { Authorization: "Bearer " + token },
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      },
    ).catch(() => null);
    if (!response) {
      throw new Error(
        `No se pudo verificar ${network}. Revisá la conexión con Meta.`,
      );
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const code = Number.isSafeInteger(body?.error?.code)
        ? body.error.code
        : 0;
      throw new Error(
        `No se pudo verificar ${network}. HTTP ${response.status}, código de Meta ${code}.`,
      );
    }
    return body;
  }
  const data = await read(path);
  if (
    !data ||
    data.error ||
    data.id !== expected.id ||
    (instagram
      ? data.username !== expected.name
      : data.name !== expected.name || !data.category)
  ) {
    throw new Error(
      `La credencial no identifica el perfil oficial de ${network}.`,
    );
  }
  if (instagram) {
    const quota = await read(
      expected.id + "/content_publishing_limit?fields=quota_usage,config",
    );
    const entry = quota?.data?.[0];
    if (
      quota?.error ||
      !Number.isSafeInteger(entry?.quota_usage) ||
      entry.quota_usage < 0 ||
      !Number.isSafeInteger(entry.config?.quota_total) ||
      entry.config.quota_total <= 0
    ) {
      throw new Error(
        "No se pudo verificar la cuota de publicación de Instagram.",
      );
    }
    if (entry.quota_usage >= entry.config?.quota_total) {
      throw new Error(
        "Revisá la cuota de Instagram. Se alcanzó el límite de publicaciones.",
      );
    }
  } else {
    if (data.can_post !== true) {
      throw new Error(
        "Falta el permiso para publicar como página de Facebook.",
      );
    }
    const linked = data.instagram_business_account;
    if (
      linked?.id !== destinations.instagram.id ||
      linked.username !== destinations.instagram.name
    ) {
      throw new Error(
        "Revisá el vínculo de la página con la cuenta oficial de Instagram.",
      );
    }
  }
  return expected;
}
