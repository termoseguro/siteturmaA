// Pix "copia e cola" estático (BR Code / EMV-QRCPS), sem dependências.
// O portal só GERA o código: o pagamento vai direto do banco do aluno para a chave do organizador.

function field(id: string, value: string): string {
  const len = value.length;
  if (len > 99) throw new Error(`Campo ${id} longo demais`);
  return `${id}${String(len).padStart(2, "0")}${value}`;
}

/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), como pede o BR Code. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Sem acentos, só ASCII imprimível (bancos recusam alguns caracteres no nome/cidade). */
export function pixText(value: string, max: number): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 .,-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .slice(0, max);
}

/** Normaliza a chave: telefone vira +55..., CPF/CNPJ só dígitos, e-mail minúsculo, aleatória como está. */
export function normalizePixKey(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return v.toLowerCase(); // aleatória
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return v.toLowerCase(); // e-mail
  if (v.startsWith("+")) {
    const digits = v.replace(/\D/g, "");
    return digits.length >= 12 && digits.length <= 13 ? `+${digits}` : null;
  }
  const digits = v.replace(/\D/g, "");
  if (digits.length === 11 || digits.length === 14) return digits; // CPF / CNPJ (ou celular sem +55: ambíguo)
  return null;
}

export type PixInput = {
  key: string;
  name: string;
  city: string;
  amount?: number | null;
  /** Identificador curto (letras/números, até 25). "***" quando vazio. */
  txid?: string;
  description?: string;
};

/** Monta o código "copia e cola" (o mesmo texto vira o QR Code). */
export function buildPixPayload({ key, name, city, amount, txid, description }: PixInput): string {
  const account =
    field("00", "br.gov.bcb.pix") + field("01", key) + (description ? field("02", pixText(description, 40)) : "");
  const id = (txid ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  let payload =
    field("00", "01") +
    field("26", account) +
    field("52", "0000") +
    field("53", "986") +
    (amount && amount > 0 ? field("54", amount.toFixed(2)) : "") +
    field("58", "BR") +
    field("59", pixText(name, 25) || "RECEBEDOR") +
    field("60", pixText(city, 15) || "FOZ DO IGUACU") +
    field("62", field("05", id));
  payload += "6304";
  return payload + crc16(payload);
}
