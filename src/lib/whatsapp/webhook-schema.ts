import { z } from "zod";

/**
 * Payload do webhook "Ao receber" da Z-API (type = "ReceivedCallback").
 * Só os campos que o bot usa; o resto passa sem validar. Campos documentados em
 * https://developer.z-api.io/webhooks/on-message-received-examples
 * (chatLid/senderLid/participantLid aparecem quando o WhatsApp esconde o número com "@lid").
 */
const optStr = z.string().nullish();
const optBool = z.union([z.boolean(), z.string().transform((v) => v === "true")]).nullish();

export const receivedCallbackSchema = z.looseObject({
  type: z.string(),
  instanceId: optStr,
  messageId: optStr,
  phone: optStr,
  connectedPhone: optStr,
  fromMe: optBool,
  fromApi: optBool,
  isGroup: optBool,
  isNewsletter: optBool,
  broadcast: optBool,
  isStatusReply: optBool,
  isEdit: optBool,
  chatLid: optStr,
  senderLid: optStr,
  participantPhone: optStr,
  participantLid: optStr,
  senderName: optStr,
  text: z.looseObject({ message: optStr }).nullish(),
  mentioned: z.array(z.string()).nullish(),
  /** Id da mensagem citada quando a pessoa responde a uma mensagem (usado para "responder ao bot"). */
  referenceMessageId: optStr,
  pollVote: z.unknown().optional(),
  audio: z.unknown().optional(),
  image: z.unknown().optional(),
  video: z.unknown().optional(),
  document: z.unknown().optional(),
  sticker: z.unknown().optional(),
});

export type ReceivedCallback = z.infer<typeof receivedCallbackSchema>;
