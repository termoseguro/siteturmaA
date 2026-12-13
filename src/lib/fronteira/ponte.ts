/**
 * Câmera ao vivo da Ponte da Amizade.
 *
 * Não existe câmera oficial aberta (a da Receita/PRF é interna). A transmissão pública
 * mais estável hoje é o canal "Transmissão Ao Vivo Cidade" (@TVC-BR) no YouTube, 24h,
 * com câmeras na ponte, na aduana e em Ciudad del Este.
 *
 * O id do vídeo muda sempre que a live reinicia, por isso usamos o endereço do CANAL:
 * `embed/live_stream?channel=…` e `@canal/live` sempre apontam para a live do momento.
 * Para trocar de fonte, basta mudar estas constantes.
 */
export const PONTE_CAM = {
  channelName: "Transmissão Ao Vivo Cidade",
  channelId: "UCak21Edmz9LDZ_3-bl3TNyA",
  watchUrl: "https://www.youtube.com/@TVC-BR/live",
} as const;

/** Player sem cookies de rastreio (youtube-nocookie), já tocando e mudo. */
export const PONTE_EMBED_URL = `https://www.youtube-nocookie.com/embed/live_stream?channel=${PONTE_CAM.channelId}&autoplay=1&mute=1&playsinline=1&rel=0`;
