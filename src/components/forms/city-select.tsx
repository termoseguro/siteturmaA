import type { ComponentProps } from "react";

import { NativeSelect } from "@/components/ui/native-select";
import { CITIES } from "@/lib/cities";

/** Nome da cidade sem a bandeira (emoji) que vem em `CITIES`: a interface não usa emoji como ícone. */
export function cityName(label: string) {
  return label.replace(/\s*\p{Regional_Indicator}{2}/gu, "").trim();
}

/** Select nativo das cidades da fronteira (envia `city`). */
export function CitySelect(props: Omit<ComponentProps<typeof NativeSelect>, "children">) {
  return (
    <NativeSelect name="city" {...props}>
      <option value="" disabled>
        Escolha...
      </option>
      {CITIES.map((c) => (
        <option key={c.value} value={c.value}>
          {cityName(c.label)}
        </option>
      ))}
    </NativeSelect>
  );
}
