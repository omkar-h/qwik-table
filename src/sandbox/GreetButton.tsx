import { component$ } from "@builder.io/qwik";
import type { User } from "./types";

export const GreetButton = component$<{ user: User; disabled?: boolean }>(
  (props) => {
    const count = props.user.greetCount ?? 0;

    return (
      <button
        disabled={props.disabled}
        onClick$={() => {
          props.user.greetCount = count + 1;
        }}
      >
        Greet {props.user.firstName} ({count})
      </button>
    );
  },
);
