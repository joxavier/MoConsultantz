import { permanentRedirect } from "next/navigation";

// MoOS is now part of the home page (the "Mo ecosystem" section).
export default function MoOS() {
  permanentRedirect("/#mo");
}
