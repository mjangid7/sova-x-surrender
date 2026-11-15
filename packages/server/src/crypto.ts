/**
 * Message bodies are encrypted by the server before they are stored, with keys kept
 * outside the database (docs/implementation/05-security-and-privacy.md). AES-256-GCM
 * through WebCrypto, which both Node and Deno provide.
 *
 * Envelope: v1.<keyId>.<iv base64url>.<ciphertext base64url>
 */
export interface Envelope {
  encrypt(plaintext: string): Promise<string>;
  decrypt(envelope: string): Promise<string>;
}

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const fromB64url = (text: string) => {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) =>
    c.charCodeAt(0),
  );
};

/**
 * Keys are given as "id:base64key" pairs separated by commas. The first is used to
 * encrypt; all are kept to decrypt, so keys can be rotated every six months.
 */
export async function createEnvelope(keySpec: string): Promise<Envelope> {
  const keys = new Map<string, CryptoKey>();
  let current: string | undefined;
  for (const pair of keySpec
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)) {
    const [id, material] = pair.split(":");
    if (!id || !material || !/^[a-z0-9]{1,16}$/i.test(id))
      throw new Error("Invalid MESSAGE_KEYS entry");
    const raw = fromB64url(material);
    if (raw.length !== 32) throw new Error("Each message key must be 32 bytes");
    keys.set(
      id,
      await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]),
    );
    current ??= id;
  }
  if (!current) throw new Error("MESSAGE_KEYS is empty");
  const encryptKeyId = current;

  return {
    async encrypt(plaintext) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = keys.get(encryptKeyId) as CryptoKey;
      const data = new Uint8Array(
        await crypto.subtle.encrypt(
          { name: "AES-GCM", iv },
          key,
          new TextEncoder().encode(plaintext),
        ),
      );
      return `v1.${encryptKeyId}.${b64url(iv)}.${b64url(data)}`;
    },
    async decrypt(envelope) {
      const [version, id, iv, data] = envelope.split(".");
      const key = id ? keys.get(id) : undefined;
      if (version !== "v1" || !key || !iv || !data) throw new Error("Unreadable envelope");
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: fromB64url(iv) },
        key,
        fromB64url(data),
      );
      return new TextDecoder().decode(plain);
    },
  };
}

/** A fresh random key, for setting up an environment: `id:base64url`. */
export function newKey(id: string): string {
  return `${id}:${b64url(crypto.getRandomValues(new Uint8Array(32)))}`;
}
