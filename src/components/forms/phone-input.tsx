"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PHONE_COUNTRIES, type PhoneCountry } from "@/lib/phone-countries";

/** Celular com código do país (Brasil, Paraguai, Argentina). Envia `phone_country` + `phone`. */
export function PhoneInput({
  id,
  defaultCountry = "BR",
  invalid,
  describedBy,
}: {
  id: string;
  defaultCountry?: PhoneCountry;
  invalid?: boolean;
  describedBy?: string;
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
        className="w-28 shrink-0"
      >
        {PHONE_COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.flag} {c.dial}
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
        aria-invalid={invalid}
        aria-describedby={describedBy}
      />
    </div>
  );
}
