"use client";

import { useRef, useState } from "react";
import type * as React from "react";

/** Arrastou mais que isso (px) ou rápido o bastante (px/ms) para baixo: fecha. */
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 0.6;
/** Só vira "folha arrastável" no celular (abaixo do breakpoint `sm` do Tailwind). */
const SHEET_QUERY = "(max-width: 39.99rem)";

type DragState = { startY: number; lastY: number; lastT: number; velocity: number };

/**
 * Arrastar para baixo para fechar uma "bottom sheet".
 *
 * Espalhe `handlers` na área de arrasto (alça/cabeçalho, com `touch-none select-none`)
 * e aplique `style` no elemento que se move. Enquanto `dragging` for true, desligue a
 * transição de `transform` para o painel acompanhar o dedo; ao soltar, ele volta com
 * transição (interrompível) ou chama `onDismiss` (distância ou velocidade).
 * Toques em botões dentro da área são ignorados. Em telas largas não faz nada.
 */
export function useSheetDrag({
  onDismiss,
  distance = DISMISS_DISTANCE,
  velocity = DISMISS_VELOCITY,
}: {
  onDismiss: () => void;
  distance?: number;
  velocity?: number;
}) {
  const drag = useRef<DragState | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  function onPointerDown(e: React.PointerEvent<HTMLElement>) {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
    if (!window.matchMedia(SHEET_QUERY).matches) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, velocity: 0 };
    setDragging(true);
  }

  function onPointerMove(e: React.PointerEvent<HTMLElement>) {
    const d = drag.current;
    if (!d) return;
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.velocity = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    const dy = e.clientY - d.startY;
    // Para cima, resiste (efeito elástico); para baixo, acompanha o dedo.
    setOffset(dy > 0 ? dy : dy / 4);
  }

  function onPointerUp() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    const dy = d.lastY - d.startY;
    if (dy > distance || (dy > 0 && d.velocity > velocity)) onDismiss();
    else setOffset(0);
  }

  return {
    offset,
    dragging,
    /** Zera o deslocamento (chame depois que a folha fechar). */
    reset: () => setOffset(0),
    style: offset ? ({ transform: `translateY(${offset}px)` } as React.CSSProperties) : undefined,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}
