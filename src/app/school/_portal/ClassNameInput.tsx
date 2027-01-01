"use client";
// Where a class's name is typed. It takes so many letters and no more, and says so once it is full.
import type { ComponentProps } from "react";
import { CLASS_NAME_MAX } from "@/lib/school/terms";
import s from "./school.module.css";

export function ClassNameInput({
  value,
  onValue,
  ...rest
}: Pick<ComponentProps<"input">, "id" | "placeholder"> & {
  "data-first"?: boolean;
  value: string;
  onValue: (value: string) => void;
}) {
  return (
    <>
      <input
        {...rest}
        className={s.input}
        name="name"
        required
        maxLength={CLASS_NAME_MAX}
        autoComplete="off"
        value={value}
        onChange={(e) => onValue(e.target.value)}
      />
      {value.length >= CLASS_NAME_MAX && (
        <small className={s.full} role="status">
          A name has up to {CLASS_NAME_MAX} letters.
        </small>
      )}
    </>
  );
}
