import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/staff-zones")({
  component: StaffZonesRedirect,
});

function StaffZonesRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", replace: true });
  }, [navigate]);
  return null;
}
