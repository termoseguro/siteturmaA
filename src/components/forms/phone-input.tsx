"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PHONE_COUNTRIES, type PhoneCountry } from "@/lib/phone-countries";

/** Celular com código do país (Brasil, Paraguai, Argentina). Envia `phone_country` + `phone`. */
export function PhoneInput({
  id,
  defaultCountry = "BR",
  defaultValue,
  invalid,
  describedBy,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: {
  id: string;
  defaultCountry?: PhoneCountry;
  /** Número já salvo (formato nacional), para edição do perfil. */
  defaultValue?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Preenchidos automaticamente quando usado dentro de <Field>. */
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
}) {
  const [country, setCountry] = useState<PhoneCountry>(defaultCountry);
  const current = PHONE_COUNTRIES.find((c) => c.code === country)!;

  return (
    <div className="flex gap-2">
      <NativeSelect
        name="phone_country"
        value={country}
        onChange={(e) => setCountry(e.target.value as PhoneCountry)}
        aria-label="País do número"
        className="w-[7.5rem] shrink-0 tabular-nums"
      >
        {PHONE_COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} {c.dial}
          </option>
        ))}
      </NativeSelect>
      <Input
        id={id}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={current.placeholder}
        required
        defaultValue={defaultValue}
        className="h-11 tabular-nums"
        aria-invalid={invalid ?? ariaInvalid}
        aria-describedby={describedBy ?? ariaDescribedBy}
      />
    </div>
  );
}
