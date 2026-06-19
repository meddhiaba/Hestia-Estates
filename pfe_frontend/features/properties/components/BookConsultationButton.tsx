"use client";

import { useRouter } from "next/navigation";

import Button from "@/components/ui/Button";

type Props = {
  mobile?: boolean;
};

const PROPERTIES_DESTINATION = "/properties";

// Renders the book consultation button component.
export default function BookConsultationButton({ mobile = false }: Props) {
  const router = useRouter();

  // Handles on click.
  function onClick() {
    router.push(PROPERTIES_DESTINATION);
  }

  return (
    <Button
      onClick={onClick}
      variant="primary"
      size={mobile ? "sm" : "md"}
      className={mobile ? "px-3 py-2" : undefined}
    >
      <span data-i18n="actions.exploreProperties">Explore Properties</span>
    </Button>
  );
}
