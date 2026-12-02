/**
 * The small part of Google Identity Services (https://accounts.google.com/gsi/client) we use.
 * Types written by hand: the script is loaded at runtime, not from npm.
 */

export type GoogleCredentialResponse = { credential?: string; select_by?: string };

type IdConfiguration = {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  nonce?: string;
  ux_mode?: "popup" | "redirect";
  use_fedcm_for_button?: boolean;
  auto_select?: boolean;
  context?: "signin" | "signup" | "use";
  itp_support?: boolean;
};

type ButtonConfiguration = {
  type?: "standard" | "icon";
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  shape?: "rectangular" | "pill" | "circle" | "square";
  logo_alignment?: "left" | "center";
  width?: number;
  locale?: string;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(config: IdConfiguration): void;
          renderButton(parent: HTMLElement, options: ButtonConfiguration): void;
          disableAutoSelect(): void;
          cancel(): void;
        };
      };
    };
  }
}

export const GSI_SCRIPT = "https://accounts.google.com/gsi/client";

/** On log out: stop Google from signing this browser straight back in. A no-op if GIS isn't loaded. */
export function forgetGoogleAutoSelect() {
  try {
    window.google?.accounts.id.disableAutoSelect();
  } catch {
    // Never block logging out.
  }
}
